<?php
/**
 * ANSTAT x SCOOPFUL — Safe Database Connectivity & Schema Health Check
 * GET /api/scoop-racer/health.php
 *
 * Returns strictly:
 * - API availability ('api')
 * - Database connection status ('database')
 * - Schema compatibility status ('schema')
 *
 * NEVER exposes credentials, hostnames, usernames, SQL errors, or secret tokens.
 */

declare(strict_types=1);

require_once __DIR__ . '/_bootstrap.php';

srHandleCors();

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    srJsonError(405, 'Method not allowed.', 'method_not_allowed');
}

srEnforceRateLimit('sr_health', 60, 60);

$result = srCheckDatabaseHealth();
$isHealthy = ($result['database'] ?? '') === 'connected' && ($result['schema'] ?? '') === 'compatible';

srJsonHeaders($isHealthy ? 200 : 503);
echo json_encode([
    'api' => $result['api'],
    'database' => $result['database'],
    'schema' => $result['schema'],
], JSON_UNESCAPED_SLASHES);
exit;
