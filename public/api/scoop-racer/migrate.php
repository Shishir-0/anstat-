<?php
/**
 * ANSTAT x SCOOPFUL — Protected One-Time Database Migration & Staff Seeding Endpoint
 * Requires header: X-Setup-Token matching SCOOP_RACER_ADMIN_SETUP_TOKEN env var.
 * Should only be invoked by Hostinger site administrator during initial setup.
 */

declare(strict_types=1);

require_once __DIR__ . '/_bootstrap.php';

srHandleCors();

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    srJsonError(405, 'Method not allowed.', 'method_not_allowed');
}

$cfg = srLoadConfig();
$expectedToken = (string)($cfg['admin_setup_token'] ?? '');
$providedToken = (string)($_SERVER['HTTP_X_SETUP_TOKEN'] ?? '');

if (strlen($expectedToken) < 24 || !hash_equals($expectedToken, $providedToken)) {
    srJsonError(403, 'Invalid or missing SCOOP_RACER_ADMIN_SETUP_TOKEN.', 'forbidden_setup');
}

$pdo = srDb();
$migrationFile = dirname(__DIR__, 3) . '/database/migrations/001_scoop_racer_schema.sql';
if (!is_file($migrationFile)) {
    // Also check relative deployed path if migrations folder placed beside api/
    $alt = __DIR__ . '/migrations/001_scoop_racer_schema.sql';
    $migrationFile = is_file($alt) ? $alt : '';
}
if ($migrationFile === '') {
    srJsonError(500, 'Migration SQL file 001_scoop_racer_schema.sql not found.', 'migration_missing');
}

$sqlRaw = file_get_contents($migrationFile);
$statements = array_filter(array_map('trim', explode(";\n", str_replace("\r\n", "\n", (string)$sqlRaw))));

$executed = 0;
foreach ($statements as $stmt) {
    $clean = trim(preg_replace('/^--.*$/m', '', $stmt) ?? '');
    if ($clean === '') {
        continue;
    }
    $pdo->exec($clean);
    $executed++;
}

$data = @json_decode((string)file_get_contents('php://input'), true);
$adminSeeded = false;
if (is_array($data) && !empty($data['seedAdmin']) && is_array($data['seedAdmin'])) {
    $u = strtolower(trim((string)($data['seedAdmin']['username'] ?? '')));
    $pw = (string)($data['seedAdmin']['password'] ?? '');
    $fullName = trim((string)($data['seedAdmin']['fullName'] ?? 'ANSTAT Staff Admin'));
    if (strlen($u) >= 3 && strlen($pw) >= 12) {
        $hash = password_hash($pw, PASSWORD_DEFAULT);
        $stmt = $pdo->prepare(
            'INSERT INTO sr_staff_users (username, password_hash, full_name, role, is_active, created_at)
             VALUES (:u, :ph, :fn, \'admin\', 1, UTC_TIMESTAMP())
             ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), full_name = VALUES(full_name), is_active = 1'
        );
        $stmt->execute([':u' => $u, ':ph' => $hash, ':fn' => $fullName]);
        $adminSeeded = true;
    }
}

srJsonOk([
    'message' => 'Scoop Racer database schema migrated successfully.',
    'statementsExecuted' => $executed,
    'staffAdminSeeded' => $adminSeeded,
]);
