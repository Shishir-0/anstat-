<?php
/**
 * ANSTAT x SCOOPFUL — Staff Authentication Endpoint
 * GET/POST /api/scoop-racer/admin-auth.php
 */

declare(strict_types=1);

require_once __DIR__ . '/_bootstrap.php';

srHandleCors();
srStartAdminSession();

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    if (!empty($_SESSION['sr_staff_id']) && !empty($_SESSION['sr_staff_username'])) {
        if (empty($_SESSION['sr_csrf_token'])) {
            $_SESSION['sr_csrf_token'] = bin2hex(random_bytes(32));
        }
        srJsonOk([
            'authenticated' => true,
            'csrfToken' => $_SESSION['sr_csrf_token'],
            'staff' => [
                'username' => $_SESSION['sr_staff_username'],
                'fullName' => $_SESSION['sr_staff_fullname'] ?? 'Staff',
                'role' => $_SESSION['sr_staff_role'] ?? 'staff',
            ],
        ]);
    }
    srJsonOk(['authenticated' => false]);
}

if ($method !== 'POST') {
    srJsonError(405, 'Method not allowed.', 'method_not_allowed');
}

$data = srReadJsonBody(4096);
$action = (string)($data['action'] ?? 'login');

if ($action === 'logout') {
    if (!empty($_SESSION['sr_staff_id'])) {
        $csrfHeader = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
        $expectedCsrf = $_SESSION['sr_csrf_token'] ?? '';
        if ($expectedCsrf === '' || !hash_equals($expectedCsrf, $csrfHeader)) {
            srJsonError(403, 'Invalid CSRF security token.', 'invalid_csrf');
        }
    }
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(
            session_name(),
            '',
            time() - 42000,
            $params['path'],
            $params['domain'],
            $params['secure'],
            $params['httponly']
        );
    }
    session_destroy();
    srJsonOk(['authenticated' => false]);
}

srEnforceRateLimit('sr_staff_login', 10, 900);

$username = strtolower(trim((string)($data['username'] ?? '')));
$password = (string)($data['password'] ?? '');

if ($username === '' || $password === '') {
    srJsonError(422, 'Username and password are required.', 'missing_credentials');
}

$pdo = srDb();
$stmt = $pdo->prepare('SELECT * FROM sr_staff_users WHERE username = :u AND is_active = 1 LIMIT 1');
$stmt->execute([':u' => $username]);
$user = $stmt->fetch();

if (!$user || !password_verify($password, (string)$user['password_hash'])) {
    srLogSuspicious($pdo, null, null, 'admin_login_failed', 'Invalid staff credentials attempt', ['username' => $username]);
    srJsonError(401, 'Invalid username or password.', 'invalid_credentials');
}

session_regenerate_id(true);
$_SESSION['sr_staff_id'] = (int)$user['id'];
$_SESSION['sr_staff_username'] = (string)$user['username'];
$_SESSION['sr_staff_fullname'] = (string)$user['full_name'];
$_SESSION['sr_staff_role'] = (string)$user['role'];
$_SESSION['sr_csrf_token'] = bin2hex(random_bytes(32));

$upd = $pdo->prepare('UPDATE sr_staff_users SET last_login_at = UTC_TIMESTAMP() WHERE id = :id');
$upd->execute([':id' => (int)$user['id']]);

srJsonOk([
    'authenticated' => true,
    'csrfToken' => $_SESSION['sr_csrf_token'],
    'staff' => [
        'username' => (string)$user['username'],
        'fullName' => (string)$user['full_name'],
        'role' => (string)$user['role'],
    ],
]);
