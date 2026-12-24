<?php
/**
 * ANSTAT x SCOOPFUL — Shared Hostinger MySQL/MariaDB PDO Bootstrap & Security Helpers
 */

declare(strict_types=1);

if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === '_bootstrap.php') {
    http_response_code(403);
    exit;
}

function srJsonHeaders(int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-cache, no-store, must-revalidate');
    header('Pragma: no-cache');
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('X-Robots-Tag: noindex, nofollow');
}

function srJsonError(int $status, string $message, string $code = 'error'): void
{
    srJsonHeaders($status);
    echo json_encode([
        'ok' => false,
        'code' => $code,
        'error' => $message,
    ], JSON_UNESCAPED_SLASHES);
    exit;
}

function srJsonOk(array $payload = [], int $status = 200): void
{
    srJsonHeaders($status);
    echo json_encode(array_merge(['ok' => true], $payload), JSON_UNESCAPED_SLASHES);
    exit;
}

function srHandleCors(): void
{
    $allowedOriginPatterns = [
        '/^https:\/\/(?:www\.)?anstat\.co\.in$/i',
        '/^http:\/\/localhost(?::\d+)?$/i',
        '/^https:\/\/localhost(?::\d+)?$/i',
        '/^http:\/\/127\.0\.0\.1(?::\d+)?$/i',
        '/^https:\/\/127\.0\.0\.1(?::\d+)?$/i',
    ];

    $origin = $_SERVER['HTTP_ORIGIN'] ?? null;
    if ($origin !== null && $origin !== '') {
        $allowed = false;
        foreach ($allowedOriginPatterns as $pattern) {
            if (preg_match($pattern, $origin)) {
                $allowed = true;
                header("Access-Control-Allow-Origin: {$origin}");
                header('Access-Control-Allow-Credentials: true');
                header('Vary: Origin');
                break;
            }
        }
        if (!$allowed) {
            srJsonError(403, 'Untrusted request origin.', 'forbidden_origin');
        }
    }

    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
        header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type, Accept, X-CSRF-Token');
        http_response_code(204);
        exit;
    }
}

function srLoadConfig(): array
{
    static $cached = null;
    if ($cached !== null) {
        return $cached;
    }

    $localConfig = [];
    $candidateFiles = [
        dirname(__DIR__, 3) . '/scoop-racer.config.php',
        __DIR__ . '/config.local.php',
    ];
    foreach ($candidateFiles as $file) {
        if (is_file($file)) {
            $loaded = require $file;
            if (is_array($loaded)) {
                $localConfig = array_merge($localConfig, $loaded);
            }
        }
    }

    $envOrConfig = static function (string $key, string $default = '') use ($localConfig): string {
        if (isset($localConfig[$key]) && $localConfig[$key] !== '') {
            return (string)$localConfig[$key];
        }
        $val = getenv($key);
        if ($val !== false && $val !== '') {
            return (string)$val;
        }
        if (isset($_ENV[$key]) && $_ENV[$key] !== '') {
            return (string)$_ENV[$key];
        }
        if (isset($_SERVER[$key]) && $_SERVER[$key] !== '') {
            return (string)$_SERVER[$key];
        }
        return $default;
    };

    $cached = [
        'db_host' => $envOrConfig('DB_HOST', 'localhost'),
        'db_port' => $envOrConfig('DB_PORT', '3306'),
        'db_name' => $envOrConfig('DB_NAME', ''),
        'db_user' => $envOrConfig('DB_USER', ''),
        'db_pass' => $envOrConfig('DB_PASS', ''),
        'hmac_secret' => $envOrConfig('SCOOP_RACER_HMAC_SECRET', ''),
        'admin_setup_token' => $envOrConfig('SCOOP_RACER_ADMIN_SETUP_TOKEN', ''),
    ];

    return $cached;
}

function srDb(): PDO
{
    static $pdo = null;
    if ($pdo !== null) {
        return $pdo;
    }

    $cfg = srLoadConfig();
    if ($cfg['db_name'] === '' || $cfg['db_user'] === '') {
        srJsonError(
            503,
            'Database service is not configured yet. Set DB_NAME, DB_USER, DB_PASS, DB_HOST in Hostinger environment or scoop-racer.config.php.',
            'db_not_configured'
        );
    }

    $dsn = sprintf(
        'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
        $cfg['db_host'],
        $cfg['db_port'],
        $cfg['db_name']
    );

    try {
        $pdo = new PDO($dsn, $cfg['db_user'], $cfg['db_pass'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
        $pdo->exec("SET time_zone = '+00:00'");
        return $pdo;
    } catch (Throwable $e) {
        error_log('[ANSTAT Scoop Racer DB Error] ' . $e->getMessage());
        srJsonError(503, 'Unable to connect to competition database right now.', 'db_unavailable');
    }
}

function srGetHmacSecret(): string
{
    $cfg = srLoadConfig();
    if (strlen($cfg['hmac_secret']) >= 16) {
        return $cfg['hmac_secret'];
    }
    if ($cfg['db_pass'] !== '' && $cfg['db_name'] !== '') {
        // Fallback keyed derivation only when explicit secret is omitted on fresh deploy
        return hash('sha256', 'anstat-sr:' . $cfg['db_name'] . '|' . $cfg['db_user'] . '|' . $cfg['db_pass']);
    }
    srJsonError(503, 'Server signing secret is not configured.', 'secret_missing');
}

function srClientIp(): string
{
    $ip = $_SERVER['HTTP_X_FORWARDED_FOR'] ?? $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1';
    if (strpos($ip, ',') !== false) {
        $ip = trim(explode(',', $ip)[0]);
    }
    return $ip;
}

function srClientIpHash(): string
{
    return hash_hmac('sha256', srClientIp(), srGetHmacSecret());
}

/**
 * File-based IP rate limiter guarding endpoints before DB round-trips
 */
function srEnforceRateLimit(string $bucket, int $maxRequests, int $windowSec): void
{
    $key = sys_get_temp_dir() . '/sr_rl_' . preg_replace('/[^a-z0-9_]/i', '', $bucket) . '_' . md5(srClientIp()) . '.json';
    $now = time();
    $times = [];

    if (is_file($key)) {
        $raw = @file_get_contents($key);
        $decoded = $raw ? @json_decode($raw, true) : null;
        if (is_array($decoded)) {
            $times = array_values(array_filter($decoded, fn($t) => ($now - (int)$t) < $windowSec));
        }
    }

    if (count($times) >= $maxRequests) {
        header("Retry-After: {$windowSec}");
        srJsonError(429, 'Too many requests. Please wait a moment and try again.', 'rate_limited');
    }

    $times[] = $now;
    @file_put_contents($key, json_encode($times), LOCK_EX);
}

function srReadJsonBody(int $maxBytes = 131072): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || $raw === '' || strlen($raw) > $maxBytes) {
        srJsonError(400, 'Invalid or oversized JSON request payload.', 'invalid_payload');
    }
    $data = @json_decode($raw, true);
    if (!is_array($data)) {
        srJsonError(400, 'Malformed JSON payload.', 'malformed_json');
    }
    return $data;
}

/**
 * Validates and normalizes an Instagram username.
 * Allowed: 1..30 chars [a-z0-9._], no consecutive dots, cannot start or end with a dot.
 */
function srNormalizeInstagramUsername(string $raw): ?string
{
    $trimmed = trim($raw);
    if (strpos($trimmed, '@') === 0) {
        $trimmed = substr($trimmed, 1);
    }
    $normalized = strtolower($trimmed);
    if (strlen($normalized) < 2 || strlen($normalized) > 30) {
        return null;
    }
    if (!preg_match('/^[a-z0-9._]+$/', $normalized)) {
        return null;
    }
    if ($normalized[0] === '.' || substr($normalized, -1) === '.' || strpos($normalized, '..') !== false) {
        return null;
    }
    // Reject obvious URLs or email-like strings even if altered
    if (strpos($normalized, 'http') === 0 || strpos($normalized, 'instagram.com') !== false) {
        return null;
    }
    return $normalized;
}

/**
 * Default privacy-preserving public handle mask: e.g. shishir -> @shi***r, abcd -> @a***d
 */
function srMaskInstagramUsername(string $normalized): string
{
    $len = strlen($normalized);
    if ($len <= 2) {
        return '@' . $normalized[0] . '***';
    }
    if ($len <= 4) {
        return '@' . $normalized[0] . '***' . $normalized[$len - 1];
    }
    $prefixLen = $len >= 7 ? 3 : 2;
    return '@' . substr($normalized, 0, $prefixLen) . '***' . $normalized[$len - 1];
}

function srSignRunToken(array $claims): string
{
    $payloadB64 = rtrim(strtr(base64_encode(json_encode($claims, JSON_UNESCAPED_SLASHES)), '+/', '-_'), '=');
    $sig = hash_hmac('sha256', $payloadB64, srGetHmacSecret());
    return $payloadB64 . '.' . $sig;
}

function srVerifyRunToken(string $token): ?array
{
    $parts = explode('.', $token);
    if (count($parts) !== 2) {
        return null;
    }
    [$payloadB64, $sig] = $parts;
    $expected = hash_hmac('sha256', $payloadB64, srGetHmacSecret());
    if (!hash_equals($expected, $sig)) {
        return null;
    }
    $padded = strtr($payloadB64, '-_', '+/') . str_repeat('=', (4 - (strlen($payloadB64) % 4)) % 4);
    $decoded = base64_decode($padded, true);
    if ($decoded === false) {
        return null;
    }
    $claims = @json_decode($decoded, true);
    return is_array($claims) ? $claims : null;
}

function srLogSuspicious(?PDO $pdo, ?int $playerId, ?int $gameRunId, string $eventType, string $reason, array $details = []): void
{
    if ($pdo === null) {
        return;
    }
    try {
        $stmt = $pdo->prepare(
            'INSERT INTO sr_suspicious_logs (player_id, game_run_id, event_type, reason, client_ip_hash, details_json, created_at)
             VALUES (:pid, :rid, :etype, :reason, :iphash, :details, UTC_TIMESTAMP())'
        );
        $stmt->execute([
            ':pid' => $playerId,
            ':rid' => $gameRunId,
            ':etype' => substr($eventType, 0, 64),
            ':reason' => substr($reason, 0, 255),
            ':iphash' => srClientIpHash(),
            ':details' => json_encode($details, JSON_UNESCAPED_SLASHES),
        ]);
    } catch (Throwable $e) {
        error_log('[ANSTAT Scoop Racer Suspicious Log Error] ' . $e->getMessage());
    }
}

function srStartAdminSession(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['SERVER_PORT'] ?? '') === '443');
    session_name('anstat_sr_staff');
    session_set_cookie_params([
        'lifetime' => 14400,
        'path' => '/',
        'domain' => '',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
    session_start();
}

function srRequireStaffAuth(): array
{
    srStartAdminSession();
    if (empty($_SESSION['sr_staff_id']) || empty($_SESSION['sr_staff_username'])) {
        srJsonError(401, 'Staff authentication required.', 'unauthorized');
    }
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
        $csrfHeader = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
        $expectedCsrf = $_SESSION['sr_csrf_token'] ?? '';
        if ($expectedCsrf === '' || !hash_equals($expectedCsrf, $csrfHeader)) {
            srJsonError(403, 'Invalid CSRF security token.', 'invalid_csrf');
        }
    }
    return [
        'id' => (int)$_SESSION['sr_staff_id'],
        'username' => (string)$_SESSION['sr_staff_username'],
        'fullName' => (string)($_SESSION['sr_staff_fullname'] ?? 'Staff'),
        'role' => (string)($_SESSION['sr_staff_role'] ?? 'staff'),
    ];
}

function srGetCampaignConfig(PDO $pdo): array
{
    $stmt = $pdo->query('SELECT * FROM sr_campaign_config WHERE id = 1 LIMIT 1');
    $row = $stmt->fetch();
    if (!$row) {
        return [
            'campaign_name' => 'ANSTAT x SCOOPFUL | Scoop Racer',
            'start_date' => '2026-12-01 00:00:00',
            'end_date' => '2027-03-31 23:59:59',
            'campaign_status' => 'active',
            'attempt_limit' => 15,
            'round_duration_seconds' => 60,
            'prize_description' => 'Complimentary Scoopful handcrafted ice cream reward pack for top verified monthly leaderboard finishers.',
            'delivery_eligibility' => 'Bengaluru serviceable zones or participating Scoopful outlets.',
            'rules_version' => 'sr-rules-2026-12',
        ];
    }
    return $row;
}
