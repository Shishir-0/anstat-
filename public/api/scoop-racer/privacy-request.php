<?php
/**
 * ANSTAT x SCOOPFUL — Player Data Removal Request Intake Endpoint
 * POST /api/scoop-racer/privacy-request.php
 *
 * SECURITY MODEL (Request-Only):
 * - Public visitors can ONLY submit a removal/privacy review request into sr_data_requests.
 * - NEVER mutates sr_players.status, deletes records, or hides leaderboard entries automatically.
 * - Only an authenticated 'admin' in /scoop-racer/admin (admin-winners.php) can approve
 *   deactivation or deletion after verifying account ownership.
 */

declare(strict_types=1);

require_once __DIR__ . '/_bootstrap.php';

srHandleCors();

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    srJsonError(405, 'Method not allowed.', 'method_not_allowed');
}

srEnforceRateLimit('sr_privacy', 5, 600);

$data = srReadJsonBody(4096);
$rawUsername = (string)($data['instagramUsername'] ?? '');
$normalized = srNormalizeInstagramUsername($rawUsername);

if ($normalized === null) {
    srJsonError(422, 'Provide the valid Instagram username you registered with.', 'invalid_username');
}

$notes = substr(trim(strip_tags((string)($data['notes'] ?? ''))), 0, 480);
$pdo = srDb();

try {
    $pdo->beginTransaction();

    // Prevent spam flooding duplicate open requests for the same handle within 1 hour
    $dupStmt = $pdo->prepare(
        'SELECT id FROM sr_data_requests
         WHERE instagram_username = :u
           AND status = \'open\'
           AND requested_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 HOUR)
         LIMIT 1'
    );
    $dupStmt->execute([':u' => $normalized]);
    $existingOpenReq = $dupStmt->fetchColumn();

    if ($existingOpenReq === false) {
        $stmt = $pdo->prepare('SELECT id FROM sr_players WHERE instagram_username = :u LIMIT 1');
        $stmt->execute([':u' => $normalized]);
        $playerId = $stmt->fetchColumn();

        $logStmt = $pdo->prepare(
            'INSERT INTO sr_data_requests (player_id, instagram_username, notes, status, requested_at)
             VALUES (:pid, :u, :notes, \'open\', UTC_TIMESTAMP())'
        );
        $logStmt->execute([
            ':pid' => $playerId !== false ? (int)$playerId : null,
            ':u' => $normalized,
            ':notes' => $notes,
        ]);
    }

    $pdo->commit();

    // Neutral response prevents account enumeration and keeps leaderboard untouched until admin review
    srJsonOk([
        'message' => 'Your data removal request has been sent to ANSTAT administrators for verification. Your leaderboard listing remains unchanged until ownership is verified and approved by the administrator.',
    ]);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('[ANSTAT Scoop Racer Privacy Request Error] ' . $e->getMessage());
    srJsonError(500, 'Could not submit data removal request.', 'privacy_request_failed');
}
