<?php
/**
 * ANSTAT x SCOOPFUL — Player Registration & Game Run Session Issuance
 * POST /api/scoop-racer/register.php
 */

declare(strict_types=1);

require_once __DIR__ . '/_bootstrap.php';
require_once __DIR__ . '/lib/replay.php';

srHandleCors();

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    srJsonError(405, 'Method not allowed.', 'method_not_allowed');
}

srEnforceRateLimit('sr_register', 30, 600);

$data = srReadJsonBody(16384);

// Reject unexpected password submissions immediately
if (isset($data['password']) && trim((string)$data['password']) !== '') {
    srJsonError(400, 'Never enter your Instagram password here.', 'password_not_allowed');
}

$rawUsername = (string)($data['instagramUsername'] ?? '');
$normalized = srNormalizeInstagramUsername($rawUsername);
if ($normalized === null) {
    srJsonError(
        422,
        'Enter a valid Instagram username (2-30 characters using letters, numbers, underscores, or single dots).',
        'invalid_username'
    );
}

$contactConsent = !empty($data['contactConsent']);
if (!$contactConsent) {
    srJsonError(
        422,
        'Competition contact consent is required to race for prizes.',
        'consent_required'
    );
}

$promoOptIn = !empty($data['promoOptIn']) ? 1 : 0;
$publicUsernameOptIn = !empty($data['publicUsernameOptIn']) ? 1 : 0;

$consentVersion = 'sr-consent-2026-12';
$consentText = 'I agree that ANSTAT and Scoopful may contact me through Instagram regarding competition results and prize fulfilment.';

$pdo = srDb();
$campaign = srGetCampaignConfig($pdo);

if (($campaign['campaign_status'] ?? 'active') !== 'active') {
    srJsonError(403, 'This Scoop Racer campaign is currently paused or ended.', 'campaign_inactive');
}

$nowUtc = new DateTimeImmutable('now', new DateTimeZone('UTC'));
$startDt = new DateTimeImmutable((string)$campaign['start_date'], new DateTimeZone('UTC'));
$endDt = new DateTimeImmutable((string)$campaign['end_date'], new DateTimeZone('UTC'));
if ($nowUtc < $startDt || $nowUtc > $endDt) {
    srJsonError(403, 'The Scoop Racer competition window is currently closed.', 'outside_campaign_window');
}

$period = $nowUtc->format('Y-m');
$attemptLimit = max(1, (int)($campaign['attempt_limit'] ?? 15));
$roundDurationSec = max(30, (int)($campaign['round_duration_seconds'] ?? SR_ROUND_DURATION_SEC));
$maskedDisplay = srMaskInstagramUsername($normalized);
$publicDisplay = $publicUsernameOptIn === 1 ? ('@' . $normalized) : $maskedDisplay;
$ipHash = srClientIpHash();

try {
    $pdo->beginTransaction();

    $selectPlayer = $pdo->prepare('SELECT * FROM sr_players WHERE instagram_username = :u LIMIT 1 FOR UPDATE');
    $selectPlayer->execute([':u' => $normalized]);
    $player = $selectPlayer->fetch();

    if ($player) {
        if ($player['status'] !== 'active') {
            $pdo->rollBack();
            srJsonError(
                403,
                'This player account is inactive or pending data removal.',
                'player_inactive'
            );
        }
        $playerId = (int)$player['id'];
        $updatePlayer = $pdo->prepare(
            'UPDATE sr_players
             SET public_display_username = :pub,
                 public_username_opt_in = :opt,
                 contact_consent = 1,
                 promo_opt_in = :promo,
                 consent_version = :cver,
                 consent_text = :ctext,
                 consent_timestamp = UTC_TIMESTAMP(),
                 updated_at = UTC_TIMESTAMP()
             WHERE id = :id'
        );
        $updatePlayer->execute([
            ':pub' => $publicDisplay,
            ':opt' => $publicUsernameOptIn,
            ':promo' => $promoOptIn,
            ':cver' => $consentVersion,
            ':ctext' => $consentText,
            ':id' => $playerId,
        ]);
    } else {
        $insertPlayer = $pdo->prepare(
            'INSERT INTO sr_players (
                instagram_username, public_display_username, public_username_opt_in,
                contact_consent, promo_opt_in, consent_version, consent_text,
                consent_timestamp, created_at, updated_at, status
             ) VALUES (
                :u, :pub, :opt, 1, :promo, :cver, :ctext,
                UTC_TIMESTAMP(), UTC_TIMESTAMP(), UTC_TIMESTAMP(), \'active\'
             )'
        );
        $insertPlayer->execute([
            ':u' => $normalized,
            ':pub' => $publicDisplay,
            ':opt' => $publicUsernameOptIn,
            ':promo' => $promoOptIn,
            ':cver' => $consentVersion,
            ':ctext' => $consentText,
        ]);
        $playerId = (int)$pdo->lastInsertId();
    }

    // Check player's daily run quota (last 24 hours)
    $countRunsStmt = $pdo->prepare(
        'SELECT COUNT(*) FROM sr_game_runs
         WHERE player_id = :pid AND started_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 24 HOUR)'
    );
    $countRunsStmt->execute([':pid' => $playerId]);
    $runsToday = (int)$countRunsStmt->fetchColumn();

    if ($runsToday >= $attemptLimit) {
        $pdo->rollBack();
        srJsonError(
            429,
            "Daily limit of {$attemptLimit} competition runs reached for this account. Try again tomorrow or explore the leaderboard.",
            'daily_limit_reached'
        );
    }

    // Generate cryptographically random seed & signed session token
    $randomSeed = random_int(100000, 2147483647);
    $bytes = random_bytes(16);
    $bytes[6] = chr((ord($bytes[6]) & 0x0f) | 0x40);
    $bytes[8] = chr((ord($bytes[8]) & 0x3f) | 0x80);
    $publicRunId = vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($bytes), 4));

    $issuedAtUnix = time();
    $expiresAtUnix = $issuedAtUnix + 720; // 12 minutes max run window
    $runToken = srSignRunToken([
        'runId' => $publicRunId,
        'playerId' => $playerId,
        'seed' => $randomSeed,
        'period' => $period,
        'iat' => $issuedAtUnix,
        'exp' => $expiresAtUnix,
    ]);
    $runTokenHash = hash('sha256', $runToken);

    $insertRun = $pdo->prepare(
        'INSERT INTO sr_game_runs (
            public_run_id, player_id, run_token_hash, random_seed, competition_period,
            client_ip_hash, run_status, started_at, expires_at, verification_status
         ) VALUES (
            :rid, :pid, :thash, :seed, :period,
            :iphash, \'issued\', UTC_TIMESTAMP(), FROM_UNIXTIME(:exp), \'pending\'
         )'
    );
    $insertRun->execute([
        ':rid' => $publicRunId,
        ':pid' => $playerId,
        ':thash' => $runTokenHash,
        ':seed' => $randomSeed,
        ':period' => $period,
        ':iphash' => $ipHash,
        ':exp' => $expiresAtUnix,
    ]);

    // Fetch player's best monthly & all-time verified score
    $bestMonthlyStmt = $pdo->prepare(
        'SELECT COALESCE(MAX(score), 0) FROM sr_leaderboard_entries
         WHERE player_id = :pid AND competition_period = :period'
    );
    $bestMonthlyStmt->execute([':pid' => $playerId, ':period' => $period]);
    $bestMonthly = (int)$bestMonthlyStmt->fetchColumn();

    $bestAllTimeStmt = $pdo->prepare(
        'SELECT COALESCE(MAX(score), 0) FROM sr_leaderboard_entries WHERE player_id = :pid'
    );
    $bestAllTimeStmt->execute([':pid' => $playerId]);
    $bestAllTime = (int)$bestAllTimeStmt->fetchColumn();

    $pdo->commit();

    srJsonOk([
        'player' => [
            'displayUsername' => $publicDisplay,
            'maskedUsername' => $maskedDisplay,
            'publicUsernameOptIn' => $publicUsernameOptIn === 1,
            'bestMonthlyScore' => $bestMonthly,
            'bestAllTimeScore' => $bestAllTime,
            'attemptsUsedToday' => $runsToday + 1,
            'attemptLimitPerDay' => $attemptLimit,
        ],
        'run' => [
            'runId' => $publicRunId,
            'runToken' => $runToken,
            'seed' => $randomSeed,
            'competitionPeriod' => $period,
            'roundDurationSeconds' => $roundDurationSec,
            'totalTicks' => SR_TOTAL_TICKS,
            'tickHz' => SR_TICK_HZ,
            'expiresAt' => gmdate('c', $expiresAtUnix),
        ],
    ], 201);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('[ANSTAT Scoop Racer Register Error] ' . $e->getMessage());
    srJsonError(500, 'Could not initialize competition session.', 'register_failed');
}
