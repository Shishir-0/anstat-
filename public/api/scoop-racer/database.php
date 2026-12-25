<?php
/**
 * ANSTAT x SCOOPFUL — Shared Hostinger MySQL/MariaDB PDO Database Configuration
 *
 * Security & Connection Architecture:
 * - Uses normalized canonical config (db_host, db_port, db_name, db_user, db_pass) from config.php.
 * - Never substitutes 'localhost' silently when DB_HOST is missing or configured to a remote host.
 * - Never hardcodes credentials and never logs or exposes DSN/secrets.
 * - Logs safe diagnostic categories + SQLSTATE/driver error codes server-side only.
 * - Reuses a single per-request PDO instance with utf8mb4 and exception mode.
 */

declare(strict_types=1);

if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === 'database.php') {
    http_response_code(403);
    exit;
}

require_once __DIR__ . '/config.php';

/**
 * Validate required database configuration fields without exposing secrets or overriding DB_HOST.
 */
function srGetDatabaseConfig(): array
{
    $cfg = srResolveConfig();
    $host = trim((string)($cfg['db_host'] ?? ''));
    $portRaw = trim((string)($cfg['db_port'] ?? '3306'));
    $port = preg_match('/^\d{1,5}$/', $portRaw) ? $portRaw : '3306';
    $name = trim((string)($cfg['db_name'] ?? ''));
    $user = trim((string)($cfg['db_user'] ?? ''));
    $pass = (string)($cfg['db_pass'] ?? '');

    return [
        'host' => $host,
        'port' => $port,
        'name' => $name,
        'user' => $user,
        'pass' => $pass,
    ];
}

/**
 * Map a PDOException to a non-sensitive diagnostic category without exposing credentials or SQL.
 * Separately classifies SQLSTATE 28000 / MySQL 1045 authentication & privilege errors.
 */
function srClassifyPdoException(PDOException $e): array
{
    $sqlstate = (string)$e->getCode();
    $driverCode = isset($e->errorInfo[1]) ? (int)$e->errorInfo[1] : 0;
    $msg = $e->getMessage();

    if ($driverCode === 1045 || $sqlstate === '28000' || $sqlstate === '1045' || stripos($msg, '[1045]') !== false) {
        $category = 'auth_failed_1045';
    } elseif ($driverCode === 1044 || $driverCode === 1049 || $sqlstate === '42000') {
        $category = 'database_not_found_or_denied';
    } elseif ($driverCode === 2002 || $driverCode === 2003 || $driverCode === 2006) {
        $category = 'host_unreachable_or_socket_error';
    } elseif ($driverCode === 2005) {
        $category = 'unknown_host';
    } elseif ($sqlstate === 'IM001' || stripos($msg, 'could not find driver') !== false) {
        $category = 'pdo_mysql_extension_missing';
    } else {
        $category = 'pdo_connection_error';
    }

    return [
        'category' => $category,
        'sqlstate' => $sqlstate !== '' ? $sqlstate : 'unknown',
        'driverCode' => $driverCode,
    ];
}

/**
 * Shared PDO singleton across all Scoop Racer PHP API endpoints.
 * Returns null gracefully when unconfigured or unreachable, without leaking credentials.
 */
function srGetPdoConnectionOrNull(): ?PDO
{
    static $pdo = null;
    static $attempted = false;

    if ($pdo !== null) {
        return $pdo;
    }
    if ($attempted) {
        return null;
    }
    $attempted = true;

    $dbCfg = srGetDatabaseConfig();
    $diag = srGetConfigDiagnostics();

    if ($dbCfg['host'] === '' || $dbCfg['name'] === '' || $dbCfg['user'] === '' || trim($dbCfg['pass']) === '') {
        error_log(sprintf(
            '[ANSTAT Scoop Racer DB] category=credentials_missing source=%s open_basedir_blocked=%d missing=[%s]',
            (string)$diag['source'],
            !empty($diag['openBasedirBlocked']) ? 1 : 0,
            implode(',', $diag['missingKeys'] ?? [])
        ));
        return null;
    }

    if (!extension_loaded('pdo_mysql')) {
        error_log('[ANSTAT Scoop Racer DB] category=pdo_mysql_extension_missing sqlstate=IM001');
        return null;
    }

    $dsn = sprintf(
        'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
        $dbCfg['host'],
        $dbCfg['port'],
        $dbCfg['name']
    );

    $options = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ];
    if (defined('PDO::MYSQL_ATTR_INIT_COMMAND')) {
        $options[PDO::MYSQL_ATTR_INIT_COMMAND] = "SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci";
    }

    try {
        $pdo = new PDO($dsn, $dbCfg['user'], $dbCfg['pass'], $options);
        $pdo->exec("SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci");
        $pdo->exec("SET time_zone = '+00:00'");
        return $pdo;
    } catch (PDOException $e) {
        $info = srClassifyPdoException($e);
        $hint = $info['category'] === 'auth_failed_1045'
            ? ' hint="Verify DB_USER/DB_PASS and Hostinger MySQL user host privileges for configured DB_NAME and DB_HOST"'
            : '';
        error_log(sprintf(
            '[ANSTAT Scoop Racer DB] category=%s sqlstate=%s driver_code=%d source=%s%s',
            $info['category'],
            $info['sqlstate'],
            $info['driverCode'],
            (string)$diag['source'],
            $hint
        ));
        $pdo = null;
        return null;
    } catch (Throwable $e) {
        error_log('[ANSTAT Scoop Racer DB] category=unexpected_init_error source=' . (string)$diag['source']);
        $pdo = null;
        return null;
    }
}

/**
 * Require a live PDO connection or throw RuntimeException for upstream JSON handling.
 */
function srGetPdoConnection(): PDO
{
    $pdo = srGetPdoConnectionOrNull();
    if ($pdo === null) {
        throw new RuntimeException('Scoop Racer database connection unavailable.');
    }
    return $pdo;
}

/**
 * Safe database connectivity and schema-compatibility check.
 * Returns strictly API availability, DB connection status, and schema compatibility.
 * Never returns hostnames, DB names, usernames, passwords, SQL errors, or tokens.
 */
function srCheckDatabaseHealth(): array
{
    try {
        $pdo = srGetPdoConnectionOrNull();
        if ($pdo === null) {
            return [
                'api' => 'available',
                'database' => 'disconnected',
                'schema' => 'incompatible',
            ];
        }

        $ping = $pdo->query('SELECT 1')->fetchColumn();
        if ((int)$ping !== 1) {
            error_log('[ANSTAT Scoop Racer DB Health] category=ping_failed');
            return [
                'api' => 'available',
                'database' => 'disconnected',
                'schema' => 'incompatible',
            ];
        }

        $requiredTables = [
            'sr_campaign_config',
            'sr_data_requests',
            'sr_game_runs',
            'sr_leaderboard_entries',
            'sr_players',
            'sr_prize_redemptions',
            'sr_schema_migrations',
            'sr_staff_users',
            'sr_suspicious_logs',
        ];

        $stmt = $pdo->query('SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()');
        $existingTables = $stmt ? $stmt->fetchAll(PDO::FETCH_COLUMN) : [];
        $missingTables = array_values(array_diff($requiredTables, $existingTables));

        if (count($missingTables) > 0) {
            error_log('[ANSTAT Scoop Racer DB Health] category=schema_missing_tables missing=[' . implode(',', $missingTables) . ']');
        }

        return [
            'api' => 'available',
            'database' => 'connected',
            'schema' => count($missingTables) === 0 ? 'compatible' : 'incompatible',
        ];
    } catch (PDOException $e) {
        $info = srClassifyPdoException($e);
        error_log(sprintf(
            '[ANSTAT Scoop Racer DB Health] category=%s sqlstate=%s driver_code=%d',
            $info['category'],
            $info['sqlstate'],
            $info['driverCode']
        ));
        return [
            'api' => 'available',
            'database' => 'disconnected',
            'schema' => 'incompatible',
        ];
    } catch (Throwable $e) {
        error_log('[ANSTAT Scoop Racer DB Health] category=health_probe_exception');
        return [
            'api' => 'available',
            'database' => 'disconnected',
            'schema' => 'incompatible',
        ];
    }
}
