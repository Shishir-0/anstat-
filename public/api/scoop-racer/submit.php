<?php
/**
 * ANSTAT x SCOOPFUL — Server-Authoritative Run Submission & Verification
 * POST /api/scoop-racer/submit.php
 */

declare(strict_types=1);

require_once __DIR__ . '/_bootstrap.php';
require_once __DIR__ . '/lib/replay.php';

srHandleCors();

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    srJsonError(405, 'Method not allowed.', 'method_not_allowed');
}

srEnforceRateLimit('sr_submit', 30, 600);

$data = srReadJsonBody(131072);

$runId = trim((string)($data['runId'] ?? ''));
$runToken = trim((string)($data['runToken'] ?? ''));
$submittedScore = isset($data['submittedScore']) ? (int)$data['submittedScore'] : -1;
$inputEvents = $data['inputEvents'] ?? null;

if ($runId === '' || $runToken === '' || !is_array($inputEvents) || $submittedScore < 0) {
    srJsonError(422, 'Missing required run submission parameters.', 'invalid_submission');
}

$claims = srVerifyRunToken($runToken);
if (!$claims || ($claims['runId'] ?? '') !== $runId) {
    srLogSuspicious(null, null, null, 'invalid_token', 'Failed HMAC run_token verification', ['runId' => $runId]);
    srJsonError(403, 'Invalid or tampered game session token.', 'invalid_token');
}

if (time() > (int)($claims['exp'] ?? 0)) {
    srJsonError(403, 'Game session token has expired.', 'session_expired');
}

$pdo = srDb();
$campaign = srGetCampaignConfig($pdo);
$campaignState = srEvaluateCampaignState($campaign);

if ($campaignState['hasEnded']) {
    srJsonError(
        403,
        'The Scoop Racer campaign ended on ' . $campaignState['endDateFormatted'] . '. Score submissions are now closed; the leaderboard remains available in read-only mode.',
        'campaign_ended'
    );
}

if (!$campaignState['isActive']) {
    srJsonError(403, 'The Scoop Racer competition is currently paused or closed.', 'campaign_inactive');
}

$tokenHash = hash('sha256', $runToken);

try {
    $pdo->beginTransaction();

    $runStmt = $pdo->prepare(
        'SELECT r.*, UNIX_TIMESTAMP(r.started_at) AS started_unix, UNIX_TIMESTAMP(r.expires_at) AS expires_unix,
                p.status AS player_status, p.public_display_username
         FROM sr_game_runs r
         INNER JOIN sr_players p ON p.id = r.player_id
         WHERE r.public_run_id = :rid
         LIMIT 1
         FOR UPDATE'
    );
    $runStmt->execute([':rid' => $runId]);
    $run = $runStmt->fetch();

    if (!$run) {
        $pdo->rollBack();
        srJsonError(404, 'Game session not found.', 'run_not_found');
    }

    $internalRunId = (int)$run['id'];
    $playerId = (int)$run['player_id'];

    if (!hash_equals((string)$run['run_token_hash'], $tokenHash) || $playerId !== (int)$claims['playerId']) {
        $pdo->rollBack();
        srLogSuspicious($pdo, $playerId, $internalRunId, 'ownership_mismatch', 'Run token hash or player mismatch');
        srJsonError(403, 'Session ownership verification failed.', 'ownership_mismatch');
    }

    if ($run['player_status'] !== 'active') {
        $pdo->rollBack();
        srJsonError(403, 'Player account is inactive.', 'player_inactive');
    }

    if ($run['run_status'] !== 'issued') {
        $pdo->rollBack();
        srLogSuspicious($pdo, $playerId, $internalRunId, 'duplicate_submit', 'Attempted duplicate run submission', [
            'existing_status' => $run['run_status'],
        ]);
        srJsonError(409, 'This game run has already been completed or invalidated.', 'duplicate_submission');
    }

    if (time() > (int)$run['expires_unix']) {
        $expStmt = $pdo->prepare('UPDATE sr_game_runs SET run_status = \'expired\', verification_status = \'rejected\' WHERE id = :id');
        $expStmt->execute([':id' => $internalRunId]);
        $pdo->commit();
        srJsonError(403, 'Game session expired on server.', 'session_expired');
    }

    // Authoritative server-side simulation replay
    $replay = srVerifyAndReplayRun((int)$run['random_seed'], $inputEvents);
    if (empty($replay['ok'])) {
        $reason = (string)($replay['reason'] ?? 'Input verification failed');
        $rejStmt = $pdo->prepare(
            'UPDATE sr_game_runs
             SET submitted_score = :sub,
                 suspicious_flags_json = :flags,
                 run_status = \'rejected\',
                 verification_status = \'rejected\',
                 completed_at = UTC_TIMESTAMP()
             WHERE id = :id'
        );
        $rejStmt->execute([
            ':sub' => $submittedScore,
            ':flags' => json_encode(['reason' => $reason], JSON_UNESCAPED_SLASHES),
            ':id' => $internalRunId,
        ]);
        srLogSuspicious($pdo, $playerId, $internalRunId, 'replay_rejected', $reason, [
            'submittedScore' => $submittedScore,
        ]);
        $pdo->commit();
        srJsonError(422, 'Run verification rejected: ' . $reason, 'verification_failed');
    }

    $verifiedScore = (int)$replay['verifiedScore'];
    $verifiedDurationSec = (float)$replay['durationSeconds'];
    $wallElapsedSec = max(0, time() - (int)$run['started_unix']);

    // Wall-clock anti-speedhack check: 60s simulated run cannot finish in e.g. 5 seconds real time
    $minExpectedWall = (int)floor($verifiedDurationSec * 0.65);
    if ($verifiedDurationSec >= 10 && $wallElapsedSec < $minExpectedWall) {
        $rejStmt = $pdo->prepare(
            'UPDATE sr_game_runs
             SET submitted_score = :sub,
                 verified_score = :ver,
                 duration = :dur,
                 suspicious_flags_json = :flags,
                 run_status = \'rejected\',
                 verification_status = \'rejected\',
                 completed_at = UTC_TIMESTAMP()
             WHERE id = :id'
        );
        $rejStmt->execute([
            ':sub' => $submittedScore,
            ':ver' => $verifiedScore,
            ':dur' => (int)round($verifiedDurationSec),
            ':flags' => json_encode([
                'reason' => 'Impossible elapsed wall-clock duration',
                'wallElapsedSec' => $wallElapsedSec,
                'verifiedDurationSec' => $verifiedDurationSec,
            ], JSON_UNESCAPED_SLASHES),
            ':id' => $internalRunId,
        ]);
        srLogSuspicious($pdo, $playerId, $internalRunId, 'speedhack_suspected', 'Submitted faster than real time allows', [
            'wallElapsedSec' => $wallElapsedSec,
            'verifiedDurationSec' => $verifiedDurationSec,
        ]);
        $pdo->commit();
        srJsonError(422, 'Run timing integrity check failed.', 'invalid_timing');
    }

    // Score manipulation check: browser must never inflate score past deterministic simulation
    if ($submittedScore > $verifiedScore) {
        $rejStmt = $pdo->prepare(
            'UPDATE sr_game_runs
             SET submitted_score = :sub,
                 verified_score = :ver,
                 duration = :dur,
                 suspicious_flags_json = :flags,
                 run_status = \'rejected\',
                 verification_status = \'rejected\',
                 completed_at = UTC_TIMESTAMP()
             WHERE id = :id'
        );
        $rejStmt->execute([
            ':sub' => $submittedScore,
            ':ver' => $verifiedScore,
            ':dur' => (int)round($verifiedDurationSec),
            ':flags' => json_encode([
                'reason' => 'Submitted score exceeds authoritative replay',
                'submittedScore' => $submittedScore,
                'verifiedScore' => $verifiedScore,
            ], JSON_UNESCAPED_SLASHES),
            ':id' => $internalRunId,
        ]);
        srLogSuspicious($pdo, $playerId, $internalRunId, 'score_tamper', 'Browser submitted inflated score', [
            'submittedScore' => $submittedScore,
            'verifiedScore' => $verifiedScore,
        ]);
        $pdo->commit();
        srJsonError(422, 'Score manipulation detected and rejected.', 'score_mismatch');
    }

    $updateRun = $pdo->prepare(
        'UPDATE sr_game_runs
         SET submitted_score = :sub,
             verified_score = :ver,
             ice_creams_collected = :ice,
             max_streak = :streak,
             duration = :dur,
             input_events_json = :inputs,
             run_status = \'completed\',
             verification_status = \'verified\',
             completed_at = UTC_TIMESTAMP()
         WHERE id = :id'
    );
    $updateRun->execute([
        ':sub' => $submittedScore,
        ':ver' => $verifiedScore,
        ':ice' => (int)$replay['iceCreamsCollected'],
        ':streak' => (int)$replay['maxStreak'],
        ':dur' => (int)round($verifiedDurationSec),
        ':inputs' => json_encode($inputEvents, JSON_UNESCAPED_SLASHES),
        ':id' => $internalRunId,
    ]);

    $period = (string)$run['competition_period'];
    $monthlyRank = null;
    $allTimeRank = null;
    $bestMonthly = 0;

    if ($verifiedScore > 0) {
        $lbInsert = $pdo->prepare(
            'INSERT INTO sr_leaderboard_entries (
                player_id, game_run_id, score, ice_creams_collected, competition_period, created_at
             ) VALUES (
                :pid, :rid, :score, :ice, :period, UTC_TIMESTAMP()
             )'
        );
        $lbInsert->execute([
            ':pid' => $playerId,
            ':rid' => $internalRunId,
            ':score' => $verifiedScore,
            ':ice' => (int)$replay['iceCreamsCollected'],
            ':period' => $period,
        ]);
    }

    // Player's monthly best entry + deterministic rank (distinct players in period)
    $playerBestStmt = $pdo->prepare(
        'SELECT id, score, created_at
         FROM sr_leaderboard_entries
         WHERE player_id = :pid AND competition_period = :period
         ORDER BY score DESC, created_at ASC, id ASC
         LIMIT 1'
    );
    $playerBestStmt->execute([':pid' => $playerId, ':period' => $period]);
    $bestEntry = $playerBestStmt->fetch();

    if ($bestEntry) {
        $bestMonthly = (int)$bestEntry['score'];
        $rankStmt = $pdo->prepare(
            'SELECT COUNT(*) + 1 FROM (
                SELECT e.player_id, e.score, e.created_at, e.id
                FROM sr_leaderboard_entries e
                INNER JOIN sr_players p ON p.id = e.player_id
                WHERE p.status = \'active\' AND e.competition_period = :period
                  AND NOT EXISTS (
                    SELECT 1 FROM sr_leaderboard_entries e2
                    WHERE e2.player_id = e.player_id AND e2.competition_period = e.competition_period
                      AND (e2.score > e.score OR (e2.score = e.score AND e2.created_at < e.created_at) OR (e2.score = e.score AND e2.created_at = e.created_at AND e2.id < e.id))
                  )
             ) ranked
             WHERE ranked.score > :bscore
                OR (ranked.score = :bscore2 AND ranked.created_at < :bcreated)
                OR (ranked.score = :bscore3 AND ranked.created_at = :bcreated2 AND ranked.id < :bid)'
        );
        $rankStmt->execute([
            ':period' => $period,
            ':bscore' => $bestMonthly,
            ':bscore2' => $bestMonthly,
            ':bcreated' => $bestEntry['created_at'],
            ':bscore3' => $bestMonthly,
            ':bcreated2' => $bestEntry['created_at'],
            ':bid' => (int)$bestEntry['id'],
        ]);
        $monthlyRank = (int)$rankStmt->fetchColumn();
    }

    $pdo->commit();

    srJsonOk([
        'verified' => true,
        'runId' => $runId,
        'endReason' => $replay['status'],
        'verifiedScore' => $verifiedScore,
        'iceCreamsCollected' => (int)$replay['iceCreamsCollected'],
        'maxStreak' => (int)$replay['maxStreak'],
        'durationSeconds' => $verifiedDurationSec,
        'competitionPeriod' => $period,
        'bestMonthlyScore' => $bestMonthly,
        'monthlyRank' => $monthlyRank,
        'displayUsername' => $run['public_display_username'],
    ]);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('[ANSTAT Scoop Racer Submit Error] ' . $e->getMessage());
    srJsonError(500, 'Could not verify and store score.', 'submit_failed');
}
