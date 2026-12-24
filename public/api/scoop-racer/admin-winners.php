<?php
/**
 * ANSTAT x SCOOPFUL — Protected Staff Winner Management & Campaign Console API
 * GET/POST /api/scoop-racer/admin-winners.php
 */

declare(strict_types=1);

require_once __DIR__ . '/_bootstrap.php';

srHandleCors();
$staff = srRequireStaffAuth();
$pdo = srDb();

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    $nowUtc = new DateTimeImmutable('now', new DateTimeZone('UTC'));
    $currentPeriod = $nowUtc->format('Y-m');
    $period = trim((string)($_GET['period'] ?? $currentPeriod));
    if (!preg_match('/^\d{4}-\d{2}$/', $period)) {
        $period = $currentPeriod;
    }

    $winnersStmt = $pdo->prepare(
        'SELECT e.id AS leaderboard_entry_id, e.player_id, e.score, e.ice_creams_collected,
                e.competition_period, e.created_at AS achieved_at,
                p.instagram_username, p.public_display_username, p.public_username_opt_in,
                p.contact_consent, p.promo_opt_in, p.consent_version, p.consent_timestamp, p.status AS player_status,
                pr.winner_status, pr.contact_status, pr.redemption_status,
                pr.contacted_at, pr.redeemed_at, pr.internal_notes
         FROM sr_leaderboard_entries e
         INNER JOIN sr_players p ON p.id = e.player_id
         LEFT JOIN sr_prize_redemptions pr ON pr.leaderboard_entry_id = e.id
         WHERE e.competition_period = :period
           AND NOT EXISTS (
             SELECT 1 FROM sr_leaderboard_entries e2
             WHERE e2.player_id = e.player_id AND e2.competition_period = e.competition_period
               AND (e2.score > e.score OR (e2.score = e.score AND e2.created_at < e.created_at) OR (e2.score = e.score AND e2.created_at = e.created_at AND e2.id < e.id))
           )
         ORDER BY e.score DESC, e.created_at ASC, e.id ASC
         LIMIT 50'
    );
    $winnersStmt->execute([':period' => $period]);
    $rawWinners = $winnersStmt->fetchAll();

    $winners = [];
    foreach ($rawWinners as $idx => $row) {
        $winners[] = [
            'rank' => $idx + 1,
            'leaderboardEntryId' => (int)$row['leaderboard_entry_id'],
            'playerId' => (int)$row['player_id'],
            'instagramUsername' => '@' . (string)$row['instagram_username'],
            'publicDisplayUsername' => (string)$row['public_display_username'],
            'publicUsernameOptIn' => (int)$row['public_username_opt_in'] === 1,
            'contactConsent' => (int)$row['contact_consent'] === 1,
            'promoOptIn' => (int)$row['promo_opt_in'] === 1,
            'consentVersion' => (string)$row['consent_version'],
            'consentTimestamp' => (string)$row['consent_timestamp'],
            'playerStatus' => (string)$row['player_status'],
            'score' => (int)$row['score'],
            'iceCreamsCollected' => (int)$row['ice_creams_collected'],
            'achievedAt' => (string)$row['achieved_at'],
            'winnerStatus' => (string)($row['winner_status'] ?? 'eligible'),
            'contactStatus' => (string)($row['contact_status'] ?? 'pending'),
            'redemptionStatus' => (string)($row['redemption_status'] ?? 'unclaimed'),
            'contactedAt' => $row['contacted_at'],
            'redeemedAt' => $row['redeemed_at'],
            'internalNotes' => (string)($row['internal_notes'] ?? ''),
        ];
    }

    $periodsStmt = $pdo->query('SELECT DISTINCT competition_period FROM sr_leaderboard_entries ORDER BY competition_period DESC LIMIT 24');
    $periods = array_values(array_unique(array_merge([$currentPeriod], $periodsStmt->fetchAll(PDO::FETCH_COLUMN))));

    $suspiciousStmt = $pdo->query(
        'SELECT id, player_id, game_run_id, event_type, reason, details_json, created_at
         FROM sr_suspicious_logs
         ORDER BY created_at DESC
         LIMIT 25'
    );

    $privacyReqStmt = $pdo->query(
        'SELECT id, instagram_username, notes, status, requested_at
         FROM sr_data_requests
         ORDER BY requested_at DESC
         LIMIT 25'
    );

    srJsonOk([
        'staff' => $staff,
        'period' => $period,
        'availablePeriods' => $periods,
        'winners' => $winners,
        'campaign' => srGetCampaignConfig($pdo),
        'suspiciousLogs' => $suspiciousStmt->fetchAll(),
        'dataRequests' => $privacyReqStmt->fetchAll(),
    ]);
}

if ($method !== 'POST') {
    srJsonError(405, 'Method not allowed.', 'method_not_allowed');
}

$data = srReadJsonBody(16384);
$action = (string)($data['action'] ?? '');

if ($action === 'update_redemption') {
    $entryId = (int)($data['leaderboardEntryId'] ?? 0);
    if ($entryId <= 0) {
        srJsonError(422, 'Valid leaderboardEntryId is required.', 'invalid_entry');
    }

    $entryStmt = $pdo->prepare('SELECT id, player_id, competition_period FROM sr_leaderboard_entries WHERE id = :id LIMIT 1');
    $entryStmt->execute([':id' => $entryId]);
    $entry = $entryStmt->fetch();
    if (!$entry) {
        srJsonError(404, 'Leaderboard entry not found.', 'not_found');
    }

    $winnerStatus = in_array($data['winnerStatus'] ?? '', ['eligible', 'confirmed', 'disqualified'], true)
        ? $data['winnerStatus']
        : 'eligible';
    $contactStatus = in_array($data['contactStatus'] ?? '', ['pending', 'contacted', 'responded', 'unreachable'], true)
        ? $data['contactStatus']
        : 'pending';
    $redemptionStatus = in_array($data['redemptionStatus'] ?? '', ['unclaimed', 'scheduled', 'redeemed', 'expired'], true)
        ? $data['redemptionStatus']
        : 'unclaimed';
    $internalNotes = substr(trim((string)($data['internalNotes'] ?? '')), 0, 2000);

    $existingStmt = $pdo->prepare('SELECT id, contacted_at, redeemed_at FROM sr_prize_redemptions WHERE leaderboard_entry_id = :eid LIMIT 1');
    $existingStmt->execute([':eid' => $entryId]);
    $existing = $existingStmt->fetch();

    $setContactedNow = ($contactStatus !== 'pending' && (!$existing || empty($existing['contacted_at'])));
    $setRedeemedNow = ($redemptionStatus === 'redeemed' && (!$existing || empty($existing['redeemed_at'])));

    $upsert = $pdo->prepare(
        'INSERT INTO sr_prize_redemptions (
            player_id, leaderboard_entry_id, competition_period,
            winner_status, contact_status, redemption_status,
            contacted_at, redeemed_at, internal_notes, updated_at
         ) VALUES (
            :pid, :eid, :period,
            :ws, :cs, :rs,
            ' . ($setContactedNow ? 'UTC_TIMESTAMP()' : 'NULL') . ',
            ' . ($setRedeemedNow ? 'UTC_TIMESTAMP()' : 'NULL') . ',
            :notes, UTC_TIMESTAMP()
         )
         ON DUPLICATE KEY UPDATE
            winner_status = VALUES(winner_status),
            contact_status = VALUES(contact_status),
            redemption_status = VALUES(redemption_status),
            contacted_at = COALESCE(contacted_at, VALUES(contacted_at)),
            redeemed_at = COALESCE(redeemed_at, VALUES(redeemed_at)),
            internal_notes = VALUES(internal_notes),
            updated_at = UTC_TIMESTAMP()'
    );
    $upsert->execute([
        ':pid' => (int)$entry['player_id'],
        ':eid' => $entryId,
        ':period' => (string)$entry['competition_period'],
        ':ws' => $winnerStatus,
        ':cs' => $contactStatus,
        ':rs' => $redemptionStatus,
        ':notes' => $internalNotes,
    ]);

    srJsonOk(['message' => 'Winner redemption status updated.']);
}

if ($action === 'update_campaign') {
    $status = in_array($data['campaignStatus'] ?? '', ['active', 'paused', 'ended'], true)
        ? $data['campaignStatus']
        : 'active';
    $attemptLimit = max(1, min(100, (int)($data['attemptLimit'] ?? 15)));
    $prizeDesc = substr(trim((string)($data['prizeDescription'] ?? '')), 0, 1500);
    $deliveryEligibility = substr(trim((string)($data['deliveryEligibility'] ?? '')), 0, 1500);
    $endDate = trim((string)($data['endDate'] ?? ''));

    if ($prizeDesc === '' || $deliveryEligibility === '' || !preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/', $endDate)) {
        srJsonError(422, 'Provide valid prize description, delivery eligibility, and endDate (YYYY-MM-DD HH:MM:SS).', 'invalid_campaign_input');
    }

    $upd = $pdo->prepare(
        'UPDATE sr_campaign_config
         SET campaign_status = :st,
             attempt_limit = :lim,
             prize_description = :prize,
             delivery_eligibility = :deliv,
             end_date = :endd,
             updated_at = UTC_TIMESTAMP()
         WHERE id = 1'
    );
    $upd->execute([
        ':st' => $status,
        ':lim' => $attemptLimit,
        ':prize' => $prizeDesc,
        ':deliv' => $deliveryEligibility,
        ':endd' => $endDate,
    ]);

    srJsonOk(['message' => 'Campaign configuration updated.', 'campaign' => srGetCampaignConfig($pdo)]);
}

srJsonError(400, 'Unsupported staff action.', 'invalid_action');
