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
        'SELECT id, player_id, instagram_username, notes, status, requested_at
         FROM sr_data_requests
         ORDER BY requested_at DESC
         LIMIT 25'
    );

    $campaign = srGetCampaignConfig($pdo);
    $campaignState = srEvaluateCampaignState($campaign);
    $campaign['effective_status'] = $campaignState['effectiveStatus'];
    $campaign['has_ended'] = $campaignState['hasEnded'];
    $campaign['timezone'] = $campaignState['timezone'];
    $campaign['end_date_iso'] = $campaignState['endDateIso'];
    $campaign['end_date_formatted'] = $campaignState['endDateFormatted'];
    $campaign['server_now_iso'] = $campaignState['serverNowIso'];

    srJsonOk([
        'staff' => $staff,
        'period' => $period,
        'availablePeriods' => $periods,
        'winners' => $winners,
        'campaign' => $campaign,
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
    $entryId = filter_var($data['leaderboardEntryId'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    if ($entryId === false) {
        srJsonError(422, 'Valid leaderboardEntryId is required.', 'invalid_entry');
    }
    $entryId = (int)$entryId;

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

    $parsedEnd = DateTimeImmutable::createFromFormat('Y-m-d H:i:s', $endDate, new DateTimeZone(SR_CAMPAIGN_TIMEZONE));
    if ($prizeDesc === '' || $deliveryEligibility === '' || !$parsedEnd || $parsedEnd->format('Y-m-d H:i:s') !== $endDate) {
        srJsonError(422, 'Provide valid prize description, delivery eligibility, and endDate in Asia/Kolkata (YYYY-MM-DD HH:MM:SS).', 'invalid_campaign_input');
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

    $updatedCampaign = srGetCampaignConfig($pdo);
    $updatedState = srEvaluateCampaignState($updatedCampaign);
    $updatedCampaign['effective_status'] = $updatedState['effectiveStatus'];
    $updatedCampaign['has_ended'] = $updatedState['hasEnded'];
    $updatedCampaign['timezone'] = $updatedState['timezone'];
    $updatedCampaign['end_date_iso'] = $updatedState['endDateIso'];
    $updatedCampaign['end_date_formatted'] = $updatedState['endDateFormatted'];
    $updatedCampaign['server_now_iso'] = $updatedState['serverNowIso'];

    srJsonOk(['message' => 'Campaign configuration updated.', 'campaign' => $updatedCampaign]);
}

if ($action === 'process_data_request') {
    $admin = srRequireAdminAuth();
    $requestId = filter_var($data['requestId'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    $decision = (string)($data['decision'] ?? '');
    if ($requestId === false || !in_array($decision, ['approve_hard_delete', 'approve_deactivate', 'restore_active', 'reject'], true)) {
        srJsonError(422, 'Valid requestId and administrator decision are required.', 'invalid_request_decision');
    }
    $requestId = (int)$requestId;

    $pdo->beginTransaction();
    try {
        $reqStmt = $pdo->prepare('SELECT id, player_id, instagram_username, notes, status FROM sr_data_requests WHERE id = :id LIMIT 1 FOR UPDATE');
        $reqStmt->execute([':id' => $requestId]);
        $reqRow = $reqStmt->fetch();
        if (!$reqRow) {
            $pdo->rollBack();
            srJsonError(404, 'Data removal request not found.', 'request_not_found');
        }

        $targetPid = !empty($reqRow['player_id']) ? (int)$reqRow['player_id'] : null;
        if ($targetPid === null) {
            $lookup = $pdo->prepare('SELECT id FROM sr_players WHERE instagram_username = :u LIMIT 1 FOR UPDATE');
            $lookup->execute([':u' => (string)$reqRow['instagram_username']]);
            $foundId = $lookup->fetchColumn();
            if ($foundId !== false) {
                $targetPid = (int)$foundId;
            }
        }

        $adminTag = '[admin:' . $admin['username'] . ':' . $decision . '] ';
        $updatedNotes = substr($adminTag . (string)($reqRow['notes'] ?? ''), 0, 500);

        if ($decision === 'approve_hard_delete' && $targetPid !== null) {
            $delLb = $pdo->prepare('DELETE FROM sr_leaderboard_entries WHERE player_id = :pid');
            $delLb->execute([':pid' => $targetPid]);
            $delRuns = $pdo->prepare('DELETE FROM sr_game_runs WHERE player_id = :pid');
            $delRuns->execute([':pid' => $targetPid]);
            $delPlayer = $pdo->prepare('DELETE FROM sr_players WHERE id = :pid');
            $delPlayer->execute([':pid' => $targetPid]);
            $targetPid = null;
        } elseif ($decision === 'approve_deactivate' && $targetPid !== null) {
            $upd = $pdo->prepare(
                'UPDATE sr_players
                 SET status = \'deletion_requested\',
                     deletion_requested_at = UTC_TIMESTAMP(),
                     updated_at = UTC_TIMESTAMP()
                 WHERE id = :pid'
            );
            $upd->execute([':pid' => $targetPid]);
        } elseif ($decision === 'restore_active' && $targetPid !== null) {
            $upd = $pdo->prepare(
                'UPDATE sr_players
                 SET status = \'active\',
                     deletion_requested_at = NULL,
                     updated_at = UTC_TIMESTAMP()
                 WHERE id = :pid'
            );
            $upd->execute([':pid' => $targetPid]);
        }

        $doneStmt = $pdo->prepare(
            'UPDATE sr_data_requests
             SET player_id = :pid,
                 status = \'completed\',
                 notes = :notes
             WHERE id = :id'
        );
        $doneStmt->execute([
            ':pid' => $targetPid,
            ':notes' => $updatedNotes,
            ':id' => $requestId,
        ]);

        $pdo->commit();
        srJsonOk(['message' => 'Data removal request processed by administrator.', 'decision' => $decision]);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        error_log('[ANSTAT Scoop Racer Admin Request Processing Error] ' . $e->getMessage());
        srJsonError(500, 'Failed to process removal request.', 'request_processing_failed');
    }
}

if ($action === 'admin_delete_player') {
    $admin = srRequireAdminAuth();
    $playerId = filter_var($data['playerId'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    $normalized = srNormalizeInstagramUsername((string)($data['instagramUsername'] ?? ''));
    if ($playerId === false || $normalized === null) {
        srJsonError(422, 'Valid playerId and matching Instagram username are required.', 'invalid_player_target');
    }
    $playerId = (int)$playerId;

    $pdo->beginTransaction();
    try {
        $pStmt = $pdo->prepare('SELECT id FROM sr_players WHERE id = :id AND instagram_username = :u LIMIT 1 FOR UPDATE');
        $pStmt->execute([':id' => $playerId, ':u' => $normalized]);
        if ($pStmt->fetchColumn() === false) {
            $pdo->rollBack();
            srJsonError(404, 'Matching player record not found.', 'player_not_found');
        }

        $pdo->prepare('DELETE FROM sr_leaderboard_entries WHERE player_id = :pid')->execute([':pid' => $playerId]);
        $pdo->prepare('DELETE FROM sr_game_runs WHERE player_id = :pid')->execute([':pid' => $playerId]);
        $pdo->prepare('DELETE FROM sr_players WHERE id = :pid')->execute([':pid' => $playerId]);

        srLogSuspicious($pdo, null, null, 'admin_player_deleted', 'Administrator removed player record', [
            'admin' => $admin['username'],
            'deletedPlayerId' => $playerId,
            'deletedHandle' => $normalized,
        ]);

        $pdo->commit();
        srJsonOk(['message' => 'Player record and gameplay entries removed by administrator.', 'playerId' => $playerId]);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        error_log('[ANSTAT Scoop Racer Admin Delete Error] ' . $e->getMessage());
        srJsonError(500, 'Could not delete player record.', 'admin_delete_failed');
    }
}

srJsonError(400, 'Unsupported staff action.', 'invalid_action');
