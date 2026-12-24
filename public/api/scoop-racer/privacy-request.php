<?php
/**
 * ANSTAT x SCOOPFUL — Player Data Deletion & Privacy Request Endpoint
 * POST /api/scoop-racer/privacy-request.php
 */

declare(strict_types=1);

require_once __DIR__ . '/_bootstrap.php';

srHandleCors();

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    srJsonError(405, 'Method not allowed.', 'method_not_allowed');
}

srEnforceRateLimit('sr_privacy', 10, 600);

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

    $stmt = $pdo->prepare('SELECT id FROM sr_players WHERE instagram_username = :u LIMIT 1 FOR UPDATE');
    $stmt->execute([':u' => $normalized]);
    $playerId = $stmt->fetchColumn();

    if ($playerId !== false) {
        $upd = $pdo->prepare(
            'UPDATE sr_players
             SET status = \'deletion_requested\',
                 deletion_requested_at = UTC_TIMESTAMP(),
                 updated_at = UTC_TIMESTAMP()
             WHERE id = :id'
        );
        $upd->execute([':id' => (int)$playerId]);
    }

    $logStmt = $pdo->prepare(
        'INSERT INTO sr_data_requests (player_id, instagram_username, notes, status, requested_at)
         VALUES (:pid, :u, :notes, \'open\', UTC_TIMESTAMP())'
    );
    $logStmt->execute([
        ':pid' => $playerId !== false ? (int)$playerId : null,
        ':u' => $normalized,
        ':notes' => $notes,
    ]);

    $pdo->commit();

    srJsonOk([
        'message' => 'Your data removal request has been recorded. Public leaderboard visibility for this handle has been suspended immediately and permanent erasure will be finalized by ANSTAT Data Governance.',
    ]);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('[ANSTAT Scoop Racer Privacy Request Error] ' . $e->getMessage());
    srJsonError(500, 'Could not submit privacy request.', 'privacy_request_failed');
}
