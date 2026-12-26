<?php
/**
 * ANSTAT x SCOOPFUL — Public Persistent Online Leaderboard
 * GET /api/scoop-racer/leaderboard.php
 *
 * Strictly privacy-safe: returns masked display names unless a player opted in.
 * Deterministic tie-breaking: highest score, earliest achieved timestamp, lowest entry ID.
 */

declare(strict_types=1);

require_once __DIR__ . '/_bootstrap.php';

srHandleCors();

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    srJsonError(405, 'Method not allowed.', 'method_not_allowed');
}

srEnforceRateLimit('sr_leaderboard', 120, 60);

$nowUtc = new DateTimeImmutable('now', new DateTimeZone('UTC'));
$nowIst = new DateTimeImmutable('now', new DateTimeZone(SR_CAMPAIGN_TIMEZONE));
$currentPeriod = $nowIst->format('Y-m');

$requestedPeriod = trim((string)($_GET['period'] ?? $currentPeriod));
if (!preg_match('/^\d{4}-\d{2}$/', $requestedPeriod)) {
    $requestedPeriod = $currentPeriod;
}

$page = max(1, (int)($_GET['page'] ?? 1));
$limit = max(5, min(50, (int)($_GET['limit'] ?? 15)));
$offset = ($page - 1) * $limit;

$pdo = srDb();
$campaign = srGetCampaignConfig($pdo);
$campaignState = srEvaluateCampaignState($campaign, $nowIst);
$timeRemainingSec = $requestedPeriod === $currentPeriod ? $campaignState['secondsRemaining'] : 0;

// Monthly ranked leaderboard (best verified score per active player in period)
$monthlySql = 'SELECT e.id AS entry_id, e.score, e.ice_creams_collected, e.competition_period, e.created_at,
                      p.public_display_username
               FROM sr_leaderboard_entries e
               INNER JOIN sr_players p ON p.id = e.player_id
               WHERE p.status = \'active\' AND e.competition_period = :period
                 AND NOT EXISTS (
                   SELECT 1 FROM sr_leaderboard_entries e2
                   WHERE e2.player_id = e.player_id AND e2.competition_period = e.competition_period
                     AND (e2.score > e.score OR (e2.score = e.score AND e2.created_at < e.created_at) OR (e2.score = e.score AND e2.created_at = e.created_at AND e2.id < e.id))
                 )
               ORDER BY e.score DESC, e.created_at ASC, e.id ASC
               LIMIT :lim OFFSET :off';

$monthlyStmt = $pdo->prepare($monthlySql);
$monthlyStmt->bindValue(':period', $requestedPeriod, PDO::PARAM_STR);
$monthlyStmt->bindValue(':lim', $limit, PDO::PARAM_INT);
$monthlyStmt->bindValue(':off', $offset, PDO::PARAM_INT);
$monthlyStmt->execute();
$monthlyRows = $monthlyStmt->fetchAll();

$monthlyCountStmt = $pdo->prepare(
    'SELECT COUNT(DISTINCT e.player_id)
     FROM sr_leaderboard_entries e
     INNER JOIN sr_players p ON p.id = e.player_id
     WHERE p.status = \'active\' AND e.competition_period = :period'
);
$monthlyCountStmt->execute([':period' => $requestedPeriod]);
$monthlyTotal = (int)$monthlyCountStmt->fetchColumn();

$formatRows = static function (array $rows, int $startOffset = 0): array {
    $out = [];
    foreach ($rows as $idx => $row) {
        $rank = $startOffset + $idx + 1;
        $out[] = [
            'rank' => $rank,
            'entryId' => (int)$row['entry_id'],
            'displayName' => (string)$row['public_display_username'],
            'score' => (int)$row['score'],
            'iceCreamsCollected' => (int)$row['ice_creams_collected'],
            'competitionPeriod' => (string)$row['competition_period'],
            'achievedAt' => gmdate('c', strtotime((string)$row['created_at'])),
        ];
    }
    return $out;
};

$monthlyLeaderboard = $formatRows($monthlyRows, $offset);

// All-time leaderboard (best verified score ever per active player)
$allTimeSql = 'SELECT e.id AS entry_id, e.score, e.ice_creams_collected, e.competition_period, e.created_at,
                      p.public_display_username
               FROM sr_leaderboard_entries e
               INNER JOIN sr_players p ON p.id = e.player_id
               WHERE p.status = \'active\'
                 AND NOT EXISTS (
                   SELECT 1 FROM sr_leaderboard_entries e2
                   WHERE e2.player_id = e.player_id
                     AND (e2.score > e.score OR (e2.score = e.score AND e2.created_at < e.created_at) OR (e2.score = e.score AND e2.created_at = e.created_at AND e2.id < e.id))
                 )
               ORDER BY e.score DESC, e.created_at ASC, e.id ASC
               LIMIT :lim OFFSET :off';

$allTimeStmt = $pdo->prepare($allTimeSql);
$allTimeStmt->bindValue(':lim', $limit, PDO::PARAM_INT);
$allTimeStmt->bindValue(':off', $offset, PDO::PARAM_INT);
$allTimeStmt->execute();
$allTimeLeaderboard = $formatRows($allTimeStmt->fetchAll(), $offset);

// Current Champion (#1 in requested/current monthly period)
$champStmt = $pdo->prepare(
    'SELECT e.id AS entry_id, e.score, e.ice_creams_collected, e.competition_period, e.created_at,
            p.public_display_username
     FROM sr_leaderboard_entries e
     INNER JOIN sr_players p ON p.id = e.player_id
     WHERE p.status = \'active\' AND e.competition_period = :period
     ORDER BY e.score DESC, e.created_at ASC, e.id ASC
     LIMIT 1'
);
$champStmt->execute([':period' => $requestedPeriod]);
$champRow = $champStmt->fetch();
$currentChampion = $champRow ? $formatRows([$champRow], 0)[0] : null;

// Recent High Scores
$recentStmt = $pdo->query(
    'SELECT e.id AS entry_id, e.score, e.ice_creams_collected, e.competition_period, e.created_at,
            p.public_display_username
     FROM sr_leaderboard_entries e
     INNER JOIN sr_players p ON p.id = e.player_id
     WHERE p.status = \'active\'
     ORDER BY e.created_at DESC, e.id DESC
     LIMIT 8'
);
$recentHighScores = $formatRows($recentStmt->fetchAll(), 0);

// Previous monthly winners (top 1 per past completed period, preserved across resets)
$prevWinnersStmt = $pdo->prepare(
    'SELECT e.id AS entry_id, e.score, e.ice_creams_collected, e.competition_period, e.created_at,
            p.public_display_username
     FROM sr_leaderboard_entries e
     INNER JOIN sr_players p ON p.id = e.player_id
     WHERE p.status = \'active\' AND e.competition_period < :currentPeriod
       AND NOT EXISTS (
         SELECT 1 FROM sr_leaderboard_entries e2
         INNER JOIN sr_players p2 ON p2.id = e2.player_id
         WHERE p2.status = \'active\' AND e2.competition_period = e.competition_period
           AND (e2.score > e.score OR (e2.score = e.score AND e2.created_at < e.created_at) OR (e2.score = e.score AND e2.created_at = e.created_at AND e2.id < e.id))
       )
     ORDER BY e.competition_period DESC
     LIMIT 12'
);
$prevWinnersStmt->execute([':currentPeriod' => $currentPeriod]);
$previousWinners = $formatRows($prevWinnersStmt->fetchAll(), 0);

// Available competition periods
$periodsStmt = $pdo->query('SELECT DISTINCT competition_period FROM sr_leaderboard_entries ORDER BY competition_period DESC LIMIT 24');
$availablePeriods = array_values(array_unique(array_merge([$currentPeriod], $periodsStmt->fetchAll(PDO::FETCH_COLUMN))));

$totalPlayers = (int)$pdo->query("SELECT COUNT(*) FROM sr_players WHERE status = 'active'")->fetchColumn();
$totalRuns = (int)$pdo->query("SELECT COUNT(*) FROM sr_game_runs WHERE verification_status = 'verified'")->fetchColumn();

srJsonOk([
    'competitionPeriod' => $requestedPeriod,
    'currentPeriod' => $currentPeriod,
    'availablePeriods' => $availablePeriods,
    'page' => $page,
    'limit' => $limit,
    'totalRankedInPeriod' => $monthlyTotal,
    'monthly' => $monthlyLeaderboard,
    'allTime' => $allTimeLeaderboard,
    'currentChampion' => $currentChampion,
    'recentHighScores' => $recentHighScores,
    'previousWinners' => $previousWinners,
    'stats' => [
        'totalRegisteredPlayers' => $totalPlayers,
        'totalVerifiedRuns' => $totalRuns,
        'timeRemainingSeconds' => $requestedPeriod === $currentPeriod ? $timeRemainingSec : 0,
        'lastUpdated' => $nowUtc->format('c'),
    ],
    'campaign' => [
        'campaignName' => (string)$campaign['campaign_name'],
        'startDate' => $campaignState['startDate'],
        'endDate' => $campaignState['endDate'],
        'startDateIso' => $campaignState['startDateIso'],
        'endDateIso' => $campaignState['endDateIso'],
        'endDateFormatted' => $campaignState['endDateFormatted'],
        'endTimestamp' => $campaignState['endTimestamp'],
        'timezone' => $campaignState['timezone'],
        'campaignStatus' => $campaignState['effectiveStatus'],
        'configuredStatus' => $campaignState['configuredStatus'],
        'hasEnded' => $campaignState['hasEnded'],
        'isReadOnly' => $campaignState['isReadOnly'],
        'serverNowIso' => $campaignState['serverNowIso'],
        'roundDurationSeconds' => (int)$campaign['round_duration_seconds'],
        'prizeDescription' => (string)$campaign['prize_description'],
        'deliveryEligibility' => (string)$campaign['delivery_eligibility'],
        'rulesVersion' => (string)$campaign['rules_version'],
    ],
]);
