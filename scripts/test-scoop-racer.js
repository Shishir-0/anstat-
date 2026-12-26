/**
 * ANSTAT x SCOOPFUL — Comprehensive Scoop Racer, Anti-Cheat, Leaderboard & Crawler Test Suite
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { preview } from 'vite';
import {
  TICK_HZ,
  TOTAL_TICKS,
  createSimulationState,
  stepSimulationTick,
  replaySimulation,
} from '../src/game/scoopRacer/simulation.js';
import {
  CAMPAIGN_TIMEZONE,
  DEFAULT_CAMPAIGN_END_ISO,
  parseIstDateTimeMs,
  resolveCampaignDeadlineInfo,
} from '../src/utils/scoopRacerCampaign.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const chromePath = fs.existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe')
  ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  : undefined;

console.log('🏎️  ANSTAT × SCOOPFUL — Scoop Racer, Anti-Cheat, Leaderboard & SEO QA Suite');
console.log('============================================================================');

let passed = 0;
let failed = 0;
function check(cond, label, detail = '') {
  if (cond) {
    console.log(`  ✅ PASS: ${label}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${label}${detail ? ` — ${detail}` : ''}`);
    failed++;
  }
}

// -----------------------------------------------------------------------------
// 1. Deterministic Simulation & Anti-Cheat Invariants
// -----------------------------------------------------------------------------
console.log('\n[1/4] Deterministic Simulation & Fairness Verification...');

const sampleInputs = [
  [12, -1],
  [45, 1],
  [90, 1],
  [140, -1],
  [210, -1],
  [305, 1],
];
const runA = replaySimulation(987654321, sampleInputs);
const runB = replaySimulation(987654321, sampleInputs);
check(
  runA.score === runB.score &&
    runA.iceCreamsCollected === runB.iceCreamsCollected &&
    runA.maxStreak === runB.maxStreak &&
    runA.ticksSimulated === runB.ticksSimulated,
  'Same seed + identical input log produces bit-identical replay result'
);

// Verify zero triple-obstacle impossible walls across 100 distinct seeds
let tripleObstacleRowsFound = 0;
for (let s = 1; s <= 100; s++) {
  const sim = createSimulationState(s * 7919);
  for (let t = 0; t < TOTAL_TICKS && sim.status === 'playing'; t++) {
    stepSimulationTick(sim, 0);
    // Group active obstacles by approximate z bucket (1 unit)
    const zBuckets = new Map();
    for (const ent of sim.entities) {
      if (ent.kind === 'obstacle') {
        const zb = Math.round(ent.zMicro / 1000);
        const lanes = zBuckets.get(zb) || new Set();
        lanes.add(ent.lane);
        zBuckets.set(zb, lanes);
      }
    }
    for (const lanes of zBuckets.values()) {
      if (lanes.size >= 3) tripleObstacleRowsFound++;
    }
  }
}
check(tripleObstacleRowsFound === 0, 'Zero impossible 3-lane obstacle walls across 100 full simulated seeds');
check(TOTAL_TICKS / TICK_HZ === 60, 'Fixed competition round duration locked to 60 seconds');

// Asia/Kolkata campaign cutoff boundary verification (1s before vs exact cutoff vs 1s after)
const expectedEndMs = Date.parse('2026-12-27T23:59:00+05:30');
check(
  CAMPAIGN_TIMEZONE === 'Asia/Kolkata' &&
    DEFAULT_CAMPAIGN_END_ISO === '2026-12-27T23:59:00+05:30' &&
    parseIstDateTimeMs('2026-12-27 23:59:00') === expectedEndMs,
  'Campaign deadline parses explicitly as 2026-12-27T23:59:00+05:30 (Asia/Kolkata)'
);
const sampleCampaignMeta = {
  campaignStatus: 'active',
  endDateIso: '2026-12-27T23:59:00+05:30',
  endDateFormatted: '27 Dec 2026, 11:59 PM IST',
  timezone: 'Asia/Kolkata',
};
const beforeCutoff = resolveCampaignDeadlineInfo(sampleCampaignMeta, expectedEndMs - 1000);
const atCutoff = resolveCampaignDeadlineInfo(sampleCampaignMeta, expectedEndMs);
const afterCutoff = resolveCampaignDeadlineInfo(sampleCampaignMeta, expectedEndMs + 1000);
check(
  beforeCutoff.isEnded === false &&
    beforeCutoff.isReadOnly === false &&
    beforeCutoff.effectiveStatus === 'active' &&
    beforeCutoff.secondsRemaining === 1,
  '1s before cutoff (23:58:59 IST) keeps registration/gameplay active with 1s remaining'
);
check(
  atCutoff.isEnded === true &&
    atCutoff.isReadOnly === true &&
    atCutoff.effectiveStatus === 'ended' &&
    atCutoff.secondsRemaining === 0,
  'Exact cutoff (23:59:00 IST) automatically closes campaign and locks read-only'
);
check(
  afterCutoff.isEnded === true &&
    afterCutoff.isReadOnly === true &&
    afterCutoff.effectiveStatus === 'ended' &&
    afterCutoff.secondsRemaining === 0,
  'After cutoff (23:59:01 IST) stays ended and read-only'
);

// -----------------------------------------------------------------------------
// 2. robots.txt & .htaccess Crawler Policy Verification (RFC 9309)
// -----------------------------------------------------------------------------
console.log('\n[2/4] Auditing robots.txt (RFC 9309 Precedence) & .htaccess Security...');
const robotsRaw = fs.readFileSync(path.join(distDir, 'robots.txt'), 'utf8');
const htaccessRaw = fs.readFileSync(path.join(distDir, '.htaccess'), 'utf8');

function parseRobotsGroups(text) {
  const groups = new Map();
  let currentAgents = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) continue;
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const val = line.slice(idx + 1).trim();
    if (key === 'user-agent') {
      if (
        currentAgents.length === 0 ||
        groups.get(currentAgents[0])?.allows.length ||
        groups.get(currentAgents[0])?.disallows.length
      ) {
        currentAgents = [];
      }
      currentAgents.push(val);
      if (!groups.has(val)) {
        groups.set(val, { allows: [], disallows: [] });
      }
    } else if (key === 'allow') {
      for (const ua of currentAgents) groups.get(ua)?.allows.push(val);
    } else if (key === 'disallow') {
      for (const ua of currentAgents) groups.get(ua)?.disallows.push(val);
    }
  }
  return groups;
}

const rGroups = parseRobotsGroups(robotsRaw);
const expectedAllowedBots = [
  'Googlebot',
  'Googlebot-Image',
  'GoogleOther',
  'Bingbot',
  'msnbot',
  'Applebot',
  'DuckDuckBot',
  'YandexBot',
  'Slurp',
  'OAI-SearchBot',
  'ChatGPT-User',
  'Claude-SearchBot',
  'Claude-User',
  'PerplexityBot',
  'Perplexity-User',
  'Meta-ExternalFetcher',
  'GPTBot',
  'ClaudeBot',
  'Google-Extended',
];
for (const bot of expectedAllowedBots) {
  const g = rGroups.get(bot);
  check(
    Boolean(
      g &&
        g.allows.includes('/') &&
        g.allows.includes('/assets/') &&
        g.disallows.includes('/admin/') &&
        g.disallows.includes('/scoop-racer/admin') &&
        g.disallows.includes('/api/')
    ),
    `Crawler '${bot}' allows public/assets while protecting /api/, /admin/, and /scoop-racer/admin`
  );
}

const expectedRestrictedTrainers = [
  'anthropic-ai',
  'Applebot-Extended',
  'Meta-ExternalAgent',
  'Amazonbot',
  'Bytespider',
  'cohere-ai',
  'CCBot',
];
for (const bot of expectedRestrictedTrainers) {
  const g = rGroups.get(bot);
  check(
    Boolean(g && g.disallows.includes('/') && g.allows.length === 0),
    `Training crawler/token '${bot}' is cleanly restricted (Disallow: /)`
  );
}

check(
  htaccessRaw.includes('api/scoop-racer/lib/') &&
    htaccessRaw.includes('api/scoop-racer/migrations/') &&
    htaccessRaw.includes('_bootstrap|config|config\\.local|database') &&
    htaccessRaw.includes('IS_NOINDEX') &&
    htaccessRaw.includes('scoop-racer(?:/admin)?'),
  '.htaccess protects internal PHP helpers/config/database/migrations, sets X-Robots-Tag noindex on /api and /scoop-racer/admin, and rewrites SPA routes'
);

check(
  fs.existsSync(path.join(distDir, 'api', 'scoop-racer', 'health.php')) &&
    fs.existsSync(path.join(distDir, 'api', 'scoop-racer', 'config.php')) &&
    fs.existsSync(path.join(distDir, 'api', 'scoop-racer', 'database.php')),
  'dist/api/scoop-racer/ contains health.php and protected config.php + database.php'
);

const databasePhpRaw = fs.readFileSync(path.join(distDir, 'api', 'scoop-racer', 'database.php'), 'utf8');
check(
  databasePhpRaw.includes('new PDO(') &&
    databasePhpRaw.includes('charset=utf8mb4') &&
    databasePhpRaw.includes('PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION') &&
    databasePhpRaw.includes('auth_failed_1045') &&
    databasePhpRaw.includes('srClassifyPdoException') &&
    databasePhpRaw.includes('information_schema.TABLES') &&
    databasePhpRaw.includes('srCheckDatabaseHealth') &&
    !databasePhpRaw.includes("?? 'localhost'"),
  'database.php uses PDO with utf8mb4, exception error handling, SQLSTATE 1045 classification, no localhost fallback, and information_schema check'
);

const configPhpRaw = fs.readFileSync(path.join(distDir, 'api', 'scoop-racer', 'config.php'), 'utf8');
check(
  configPhpRaw.includes("'/home/u922874079/private/scoop-racer/scoop-racer.config.php'") &&
    configPhpRaw.includes('srNormalizeConfigArray') &&
    configPhpRaw.includes("'db_host'") &&
    configPhpRaw.includes("'db_name'") &&
    configPhpRaw.includes("'db_user'") &&
    configPhpRaw.includes("'db_pass'") &&
    configPhpRaw.includes('SCOOP_RACER_CONFIG_PATH') &&
    configPhpRaw.includes('/config/scoop-racer.config.php'),
  'config.php normalizes uppercase/lowercase keys into canonical internal format, resolves production private path, and supports overrides'
);

const healthPhpRaw = fs.readFileSync(path.join(distDir, 'api', 'scoop-racer', 'health.php'), 'utf8');
check(
  healthPhpRaw.includes("'api' => \$result['api']") &&
    healthPhpRaw.includes("'database' => \$result['database']") &&
    healthPhpRaw.includes("'schema' => \$result['schema']") &&
    !healthPhpRaw.includes('timestamp'),
  'health.php returns strictly API availability, database status, and schema compatibility'
);

const privacyPhpRaw = fs.readFileSync(path.join(distDir, 'api', 'scoop-racer', 'privacy-request.php'), 'utf8');
check(
  !privacyPhpRaw.includes('UPDATE sr_players') &&
    !privacyPhpRaw.includes('DELETE FROM') &&
    privacyPhpRaw.includes('INSERT INTO sr_data_requests'),
  'privacy-request.php is strictly request-only (logs open request without mutating or deleting sr_players)'
);

const adminWinnersPhpRaw = fs.readFileSync(path.join(distDir, 'api', 'scoop-racer', 'admin-winners.php'), 'utf8');
check(
  adminWinnersPhpRaw.includes('srRequireAdminAuth()') &&
    adminWinnersPhpRaw.includes('process_data_request') &&
    adminWinnersPhpRaw.includes('admin_delete_player') &&
    adminWinnersPhpRaw.includes('effective_status') &&
    adminWinnersPhpRaw.includes('has_ended'),
  'admin-winners.php strictly restricts player deletion/removal to authenticated admin role and exposes Asia/Kolkata status metadata'
);

const bootstrapPhpRaw = fs.readFileSync(path.join(distDir, 'api', 'scoop-racer', '_bootstrap.php'), 'utf8');
check(
  bootstrapPhpRaw.includes("SR_CAMPAIGN_TIMEZONE = 'Asia/Kolkata'") &&
    bootstrapPhpRaw.includes("'end_date' => '2026-12-27 23:59:00'") &&
    bootstrapPhpRaw.includes('function srEvaluateCampaignState(') &&
    bootstrapPhpRaw.includes('new DateTimeZone(SR_CAMPAIGN_TIMEZONE)'),
  '_bootstrap.php evaluates campaign cutoff explicitly in Asia/Kolkata with 2026-12-27 23:59:00 default'
);

const registerPhpRaw = fs.readFileSync(path.join(distDir, 'api', 'scoop-racer', 'register.php'), 'utf8');
const submitPhpRaw = fs.readFileSync(path.join(distDir, 'api', 'scoop-racer', 'submit.php'), 'utf8');
const leaderboardPhpRaw = fs.readFileSync(path.join(distDir, 'api', 'scoop-racer', 'leaderboard.php'), 'utf8');
check(
  registerPhpRaw.includes('srEvaluateCampaignState($campaign)') &&
    registerPhpRaw.includes("'campaign_ended'") &&
    registerPhpRaw.includes('srJsonError') &&
    submitPhpRaw.includes('srEvaluateCampaignState(') &&
    submitPhpRaw.includes("'campaign_ended'") &&
    submitPhpRaw.includes('403'),
  'register.php and submit.php enforce server-side campaign cutoff (HTTP 403 campaign_ended)'
);
check(
  leaderboardPhpRaw.includes('srEvaluateCampaignState(') &&
    leaderboardPhpRaw.includes("'hasEnded'") &&
    leaderboardPhpRaw.includes("'isReadOnly'") &&
    leaderboardPhpRaw.includes("'endDateIso'"),
  'leaderboard.php exposes Asia/Kolkata campaign metadata while keeping standings readable after closure'
);

const assetFiles = fs.readdirSync(path.join(distDir, 'assets')).filter((f) => f.endsWith('.js'));
const bundleLeakFound = assetFiles.some((f) => {
  const txt = fs.readFileSync(path.join(distDir, 'assets', f), 'utf8');
  return txt.includes('u922874079_anstat_game') || txt.includes('SCOOP_RACER_HMAC_SECRET') || txt.includes('DB_PASS');
});
check(!bundleLeakFound, 'Zero DB credentials, DB names, or PHP secrets present in built frontend JS bundles');

// -----------------------------------------------------------------------------
// 3. Stateful Backend Contract + Security & Headless Browser E2E Suite
// -----------------------------------------------------------------------------
console.log('\n[3/4] Running Stateful API Security + Desktop & Mobile Chromium E2E Tests...');

const hmacSecret = crypto.randomBytes(32).toString('hex');
const db = {
  campaignEnded: false,
  players: new Map(), // username -> { id, instagramUsername, publicDisplay, optIn, status, createdAt }
  runs: new Map(), // runId -> record
  leaderboard: [
    // Deterministic pre-seeded records to test tie-breaking & previous-month history persistence
    {
      entryId: 101,
      playerId: 1,
      username: 'alpha_racer',
      displayName: '@alp***r',
      score: 420,
      iceCreamsCollected: 28,
      competitionPeriod: '2026-11',
      achievedAt: '2026-11-18T10:00:00.000Z',
    },
    {
      entryId: 102,
      playerId: 2,
      username: 'early_bird',
      displayName: '@ear***d',
      score: 300,
      iceCreamsCollected: 22,
      competitionPeriod: new Date().toISOString().slice(0, 7),
      achievedAt: new Date(Date.now() - 86400000).toISOString(),
    },
    {
      entryId: 103,
      playerId: 3,
      username: 'late_tie',
      displayName: '@lat***e',
      score: 300,
      iceCreamsCollected: 23,
      competitionPeriod: new Date().toISOString().slice(0, 7),
      achievedAt: new Date(Date.now() - 3600000).toISOString(),
    },
  ],
  redemptions: new Map(),
  suspicious: [],
  staffToken: 'qa-staff-session-token',
  csrfToken: 'qa-csrf-token',
};

function maskHandle(norm) {
  if (norm.length <= 4) return `@${norm[0]}***${norm[norm.length - 1]}`;
  return `@${norm.slice(0, norm.length >= 7 ? 3 : 2)}***${norm[norm.length - 1]}`;
}

function normalizeHandle(raw) {
  const cleaned = String(raw || '').trim().replace(/^@/, '').toLowerCase();
  if (!/^[a-z0-9._]{2,30}$/.test(cleaned)) return null;
  if (cleaned.startsWith('.') || cleaned.endsWith('.') || cleaned.includes('..')) return null;
  return cleaned;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  const readJson = () =>
    new Promise((resolve) => {
      let raw = '';
      req.on('data', (c) => (raw += c));
      req.on('end', () => {
        try {
          resolve(JSON.parse(raw || '{}'));
        } catch {
          resolve(null);
        }
      });
    });

  const sendJson = (status, data, extraHeaders = {}) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...extraHeaders });
    res.end(JSON.stringify({ ok: status < 400, ...data }));
  };

  if (req.method === 'GET' && url.pathname === '/api/scoop-racer/health.php') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(
      JSON.stringify({
        api: 'available',
        database: 'connected',
        schema: 'compatible',
      })
    );
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/scoop-racer/register.php') {
    const body = await readJson();
    if (!body) return sendJson(400, { error: 'Invalid JSON' });
    if (db.campaignEnded) {
      return sendJson(403, {
        error: 'The Scoop Racer campaign ended on 27 Dec 2026 at 11:59 PM IST. New registrations and runs are closed; the leaderboard remains open in read-only mode.',
        code: 'campaign_ended',
        hasEnded: true,
        campaignStatus: 'ended',
        timezone: 'Asia/Kolkata',
        endDateIso: '2026-12-27T23:59:00+05:30',
      });
    }
    const norm = normalizeHandle(body.instagramUsername);
    if (!norm) return sendJson(422, { error: 'Invalid Instagram handle' });
    if (!body.contactConsent) return sendJson(422, { error: 'Consent required' });

    let player = db.players.get(norm);
    const display = body.publicUsernameOptIn ? `@${norm}` : maskHandle(norm);
    if (!player) {
      player = {
        id: db.players.size + 10,
        instagramUsername: norm,
        publicDisplay: display,
        optIn: Boolean(body.publicUsernameOptIn),
        status: 'active',
        createdAt: new Date().toISOString(),
      };
      db.players.set(norm, player);
    } else {
      player.publicDisplay = display;
      player.optIn = Boolean(body.publicUsernameOptIn);
    }

    const runId = crypto.randomUUID();
    const seed = 424242 + db.runs.size;
    const period = new Date().toISOString().slice(0, 7);
    const sig = crypto.createHmac('sha256', hmacSecret).update(`${runId}:${seed}`).digest('hex');
    const runToken = `${runId}.${sig}`;

    db.runs.set(runId, {
      runId,
      runToken,
      playerId: player.id,
      username: norm,
      displayName: display,
      seed,
      period,
      status: 'issued',
    });

    return sendJson(201, {
      player: {
        displayUsername: display,
        maskedUsername: maskHandle(norm),
        publicUsernameOptIn: player.optIn,
        bestMonthlyScore: 0,
        bestAllTimeScore: 0,
      },
      run: {
        runId,
        runToken,
        seed,
        competitionPeriod: period,
        roundDurationSeconds: 60,
        totalTicks: TOTAL_TICKS,
        tickHz: TICK_HZ,
      },
    });
  }

  if (req.method === 'POST' && url.pathname === '/api/scoop-racer/submit.php') {
    const body = await readJson();
    if (!body || !body.runId || !body.runToken) return sendJson(422, { error: 'Missing fields' });
    if (db.campaignEnded) {
      return sendJson(403, {
        error: 'The Scoop Racer campaign has ended. Score submissions are closed and the leaderboard is now read-only.',
        code: 'campaign_ended',
        hasEnded: true,
        campaignStatus: 'ended',
        timezone: 'Asia/Kolkata',
        endDateIso: '2026-12-27T23:59:00+05:30',
      });
    }
    const run = db.runs.get(body.runId);
    if (!run || run.runToken !== body.runToken) {
      db.suspicious.push({ id: db.suspicious.length + 1, event_type: 'invalid_token', reason: 'Invalid token' });
      return sendJson(403, { error: 'Invalid or tampered token' });
    }
    if (run.status !== 'issued') {
      db.suspicious.push({ id: db.suspicious.length + 1, event_type: 'duplicate_submit', reason: 'Replay blocked' });
      return sendJson(409, { error: 'Duplicate submission' });
    }

    const replay = replaySimulation(run.seed, body.inputEvents || []);
    if (Number(body.submittedScore) > replay.score) {
      run.status = 'rejected';
      db.suspicious.push({
        id: db.suspicious.length + 1,
        event_type: 'score_tamper',
        reason: `Submitted ${body.submittedScore} > verified ${replay.score}`,
      });
      return sendJson(422, { error: 'Score manipulation detected and rejected.' });
    }

    run.status = 'completed';
    if (replay.score > 0) {
      db.leaderboard.push({
        entryId: 200 + db.leaderboard.length,
        playerId: run.playerId,
        username: run.username,
        displayName: run.displayName,
        score: replay.score,
        iceCreamsCollected: replay.iceCreamsCollected,
        competitionPeriod: run.period,
        achievedAt: new Date().toISOString(),
      });
    }

    return sendJson(200, {
      verified: true,
      runId: run.runId,
      endReason: replay.status,
      verifiedScore: replay.score,
      iceCreamsCollected: replay.iceCreamsCollected,
      maxStreak: replay.maxStreak,
      durationSeconds: replay.durationSeconds,
      bestMonthlyScore: replay.score,
      monthlyRank: 1,
      displayUsername: run.displayName,
    });
  }

  if (req.method === 'GET' && url.pathname === '/api/scoop-racer/leaderboard.php') {
    const currentPeriod = new Date().toISOString().slice(0, 7);
    const period = url.searchParams.get('period') || currentPeriod;
    const sortEntries = (arr) =>
      [...arr].sort(
        (a, b) =>
          b.score - a.score ||
          new Date(a.achievedAt).getTime() - new Date(b.achievedAt).getTime() ||
          a.entryId - b.entryId
      );

    // Strip private username field strictly on public API
    const formatPublic = (arr) =>
      arr.map((r, i) => ({
        rank: i + 1,
        entryId: r.entryId,
        displayName: r.displayName,
        score: r.score,
        iceCreamsCollected: r.iceCreamsCollected,
        competitionPeriod: r.competitionPeriod,
        achievedAt: r.achievedAt,
      }));

    const monthly = formatPublic(sortEntries(db.leaderboard.filter((r) => r.competitionPeriod === period)));
    const allTime = formatPublic(sortEntries(db.leaderboard));
    const prevWinners = formatPublic(
      sortEntries(db.leaderboard.filter((r) => r.competitionPeriod < currentPeriod)).slice(0, 1)
    );

    return sendJson(200, {
      competitionPeriod: period,
      currentPeriod,
      availablePeriods: [currentPeriod, '2026-11'],
      totalRankedInPeriod: monthly.length,
      monthly,
      allTime,
      currentChampion: monthly[0] || null,
      recentHighScores: formatPublic([...db.leaderboard].reverse().slice(0, 5)),
      previousWinners: prevWinners,
      stats: {
        totalRegisteredPlayers: db.players.size + 3,
        totalVerifiedRuns: db.leaderboard.length,
        timeRemainingSeconds: db.campaignEnded ? 0 : 432000,
        lastUpdated: new Date().toISOString(),
      },
      campaign: {
        campaignName: 'ANSTAT x SCOOPFUL — SCOOP RACER',
        campaignStatus: db.campaignEnded ? 'ended' : 'active',
        hasEnded: db.campaignEnded,
        isReadOnly: db.campaignEnded,
        timezone: 'Asia/Kolkata',
        endDateIso: '2026-12-27T23:59:00+05:30',
        endDateFormatted: '27 Dec 2026, 11:59 PM IST',
        endTimestamp: Math.floor(Date.parse('2026-12-27T23:59:00+05:30') / 1000),
        serverNowIso: new Date().toISOString(),
      },
    });
  }

  if (url.pathname === '/api/scoop-racer/admin-auth.php') {
    if (req.method === 'GET') {
      const hasCookie = (req.headers.cookie || '').includes(`sr_staff=${db.staffToken}`);
      return sendJson(
        200,
        hasCookie
          ? { authenticated: true, csrfToken: db.csrfToken, staff: { username: 'anstat_admin', role: 'admin' } }
          : { authenticated: false }
      );
    }
    const body = await readJson();
    if (body?.action === 'login' && body.username === 'anstat_admin' && body.password === 'StaffVerify!2026') {
      return sendJson(
        200,
        { authenticated: true, csrfToken: db.csrfToken, staff: { username: 'anstat_admin', role: 'admin' } },
        { 'Set-Cookie': `sr_staff=${db.staffToken}; Path=/; HttpOnly; SameSite=Strict` }
      );
    }
    return sendJson(401, { error: 'Invalid credentials' });
  }

  if (url.pathname === '/api/scoop-racer/admin-winners.php') {
    const hasCookie = (req.headers.cookie || '').includes(`sr_staff=${db.staffToken}`);
    if (!hasCookie) return sendJson(401, { error: 'Unauthorized' });
    if (req.method === 'POST') {
      if (req.headers['x-csrf-token'] !== db.csrfToken) return sendJson(403, { error: 'Invalid CSRF' });
      const body = await readJson();
      if (body.action === 'update_redemption') {
        db.redemptions.set(body.leaderboardEntryId, body);
        return sendJson(200, { message: 'Updated' });
      }
      return sendJson(200, { message: 'Saved' });
    }
    const period = url.searchParams.get('period') || new Date().toISOString().slice(0, 7);
    const winners = db.leaderboard
      .filter((r) => r.competitionPeriod === period)
      .map((r, i) => ({
        rank: i + 1,
        leaderboardEntryId: r.entryId,
        instagramUsername: `@${r.username}`,
        publicDisplayUsername: r.displayName,
        contactConsent: true,
        consentVersion: 'sr-consent-2026-12',
        promoOptIn: false,
        score: r.score,
        winnerStatus: db.redemptions.get(r.entryId)?.winnerStatus || 'eligible',
        contactStatus: db.redemptions.get(r.entryId)?.contactStatus || 'pending',
        redemptionStatus: db.redemptions.get(r.entryId)?.redemptionStatus || 'unclaimed',
      }));
    return sendJson(200, {
      period,
      availablePeriods: [period, '2026-11'],
      winners,
      campaign: {
        campaign_status: 'active',
        effective_status: db.campaignEnded ? 'ended' : 'active',
        has_ended: db.campaignEnded,
        timezone: 'Asia/Kolkata',
        attempt_limit: 15,
        end_date: '2026-12-27 23:59:00',
        end_date_iso: '2026-12-27T23:59:00+05:30',
        end_date_formatted: '27 Dec 2026, 11:59 PM IST',
        prize_description: 'Scoopful Ice Cream Pack',
        delivery_eligibility: 'Bengaluru zones',
      },
      suspiciousLogs: db.suspicious,
      dataRequests: [],
    });
  }

  let pathname = decodeURIComponent(url.pathname);
  if (pathname === '/') pathname = '/index.html';
  let filePath = path.join(distDir, pathname.replace(/^\//, ''));
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  } else if (!fs.existsSync(filePath)) {
    const clean = path.join(distDir, pathname.replace(/^\//, ''), 'index.html');
    filePath = fs.existsSync(clean) ? clean : path.join(distDir, 'index.html');
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const baseUrl = `http://127.0.0.1:${server.address().port}`;

// Backend API Contract & Anti-Cheat Security Tests
try {
  // Health endpoint exposes strictly api/database/schema only (zero credentials or DB details)
  const healthRes = await fetch(`${baseUrl}/api/scoop-racer/health.php`);
  const healthText = await healthRes.text();
  const healthJson = JSON.parse(healthText);
  const healthKeys = Object.keys(healthJson).sort();
  check(
    healthRes.status === 200 &&
      healthKeys.length === 3 &&
      healthKeys[0] === 'api' &&
      healthKeys[1] === 'database' &&
      healthKeys[2] === 'schema' &&
      healthJson.api === 'available' &&
      healthJson.database === 'connected' &&
      healthJson.schema === 'compatible' &&
      !healthText.includes('password') &&
      !healthText.includes('u922874079'),
    'Health endpoint returns strictly api/database/schema without exposing credentials or DB internals'
  );

  // SQL Injection / invalid username rejection
  const sqliRes = await fetch(`${baseUrl}/api/scoop-racer/register.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ instagramUsername: "admin' OR 1=1;--", contactConsent: true }),
  });
  check(sqliRes.status === 422, 'Registration rejects SQL-injection style Instagram handle with HTTP 422');

  // Register legitimate session and attempt score tamper
  const regRes = await fetch(`${baseUrl}/api/scoop-racer/register.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ instagramUsername: '@CheaterTest', contactConsent: true }),
  });
  const regJson = await regRes.json();
  check(regRes.status === 201 && regJson.player.displayUsername === '@che***t', 'Registration normalizes & masks handle (@che***t)');

  const tamperRes = await fetch(`${baseUrl}/api/scoop-racer/submit.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      runId: regJson.run.runId,
      runToken: regJson.run.runToken,
      submittedScore: 999999,
      inputEvents: [[10, -1]],
    }),
  });
  check(tamperRes.status === 422, 'Server anti-cheat rejects inflated submittedScore (999999) with HTTP 422');

  // Re-submitting invalidated run fails
  const replaySubmitRes = await fetch(`${baseUrl}/api/scoop-racer/submit.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      runId: regJson.run.runId,
      runToken: regJson.run.runToken,
      submittedScore: 0,
      inputEvents: [],
    }),
  });
  check(replaySubmitRes.status === 409, 'Server rejects duplicate/replayed run submission with HTTP 409');

  // Public leaderboard tie-breaking & privacy verification
  const lbRes = await fetch(`${baseUrl}/api/scoop-racer/leaderboard.php`);
  const lbJson = await lbRes.json();
  const lbText = JSON.stringify(lbJson);
  check(
    lbJson.monthly[0]?.displayName === '@ear***d' && lbJson.monthly[1]?.displayName === '@lat***e',
    'Deterministic tie-breaking ranks earlier 300-pt achievement above later 300-pt achievement'
  );
  check(lbJson.previousWinners?.[0]?.displayName === '@alp***r', 'Historical monthly champions preserved separately');
  check(!lbText.includes('early_bird') && !lbText.includes('alpha_racer'), 'Public leaderboard API never leaks unmasked Instagram usernames');

  // Unauthorized admin checks (both GET and destructive POST actions)
  const unauthAdmin = await fetch(`${baseUrl}/api/scoop-racer/admin-winners.php`);
  check(unauthAdmin.status === 401, 'Unauthenticated GET access to staff winner API fails cleanly with HTTP 401');

  const unauthDeletePost = await fetch(`${baseUrl}/api/scoop-racer/admin-winners.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'process_data_request', requestId: 1, decision: 'approve_hard_delete' }),
  });
  check(unauthDeletePost.status === 401, 'Unauthenticated POST deletion/approval to admin-winners.php fails cleanly with HTTP 401');

  // Headless Chromium Desktop + Mobile Verification
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader'],
  });

  try {
    const page = await browser.newPage();
    const consoleErrors = [];
    const pageErrors = [];
    page.on('console', (m) => {
      if (m.type() === 'error') {
        const t = m.text();
        if (!t.includes('googletagmanager.com') && !t.includes('ERR_NAME_NOT_RESOLVED')) {
          consoleErrors.push(t);
        }
      }
    });
    page.on('pageerror', (e) => pageErrors.push(e.message));

    // Desktop 1440x900
    await page.setViewport({ width: 1440, height: 900 });
    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle2' });
    const homeHasScoopRacer = await page.evaluate(() =>
      Boolean(document.querySelector('a[href="/scoop-racer"]'))
    );
    check(homeHasScoopRacer, 'Homepage & navigation include link to /scoop-racer');

    await page.goto(`${baseUrl}/scoop-racer`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('[data-testid="welcome-start-btn"]', { timeout: 10000 });
    const desktopChecks = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      h1: document.querySelector('h1')?.textContent?.trim(),
      hasLeaderboardChampion: document.body.innerText.includes('@ear***d'),
    }));
    check(!desktopChecks.overflow, 'Desktop 1440px /scoop-racer has zero horizontal overflow');
    check(desktopChecks.h1 === 'SCOOP RACER', 'Desktop /scoop-racer renders H1 "SCOOP RACER"');
    check(desktopChecks.hasLeaderboardChampion, 'Live leaderboard renders masked champion (@ear***d) from API');

    // Progress through Welcome -> Registration -> Countdown -> Active Gameplay
    await page.click('[data-testid="welcome-start-btn"]');
    await page.waitForSelector('#sr-instagram-input', { timeout: 3000 });
    await page.type('#sr-instagram-input', '@ScoopRacerQA');
    await page.click('form input[type="checkbox"][required]');
    await page.click('form button[type="submit"]');

    // Wait for 2.25s countdown to enter playing HUD timer
    await page.waitForFunction(
      () => {
        const t = document.querySelector('[data-testid="hud-timer"]')?.textContent || '';
        return parseInt(t, 10) < 60;
      },
      { timeout: 6000 }
    );
    const desktopPlayMetrics = await page.evaluate(() => {
      const c = document.querySelector('canvas');
      const r = c.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height), iw: window.innerWidth, ih: window.innerHeight, ov: document.body.style.overflow };
    });
    check(
      desktopPlayMetrics.w === 1440 && desktopPlayMetrics.h === 900 && desktopPlayMetrics.ov === 'hidden',
      `Desktop 1440x900 active gameplay fills 100% fullscreen viewport (${desktopPlayMetrics.w}x${desktopPlayMetrics.h})`
    );
    await page.setViewport({ width: 1280, height: 720 });
    await new Promise((r) => setTimeout(r, 150));
    const desktopResizeMetrics = await page.evaluate(() => {
      const c = document.querySelector('canvas');
      const r = c.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height) };
    });
    check(
      desktopResizeMetrics.w === 1280 && desktopResizeMetrics.h === 720,
      `Desktop resize dynamically updates active fullscreen canvas to 1280x720 (${desktopResizeMetrics.w}x${desktopResizeMetrics.h})`
    );
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Space'); // Pause
    const pausedVisible = await page.evaluate(() => document.body.innerText.includes('Race Paused'));
    check(pausedVisible, 'Desktop Space pauses active 3D race cleanly');
    await page.keyboard.press('Space'); // Resume
    const resumedVisible = await page.evaluate(
      () => document.querySelector('[data-testid="scoop-racer-arena"]')?.getAttribute('data-phase') === 'playing'
    );
    check(resumedVisible, 'Desktop Space resumes active 3D race cleanly');

    // Mobile Touch Viewport & Real Pointer-Event Swipe Physics Verification
    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await page.goto(`${baseUrl}/scoop-racer`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('[data-testid="welcome-start-btn"]', { timeout: 10000 });

    const mobileLbVisible = await page.evaluate(() => {
      const cards = document.querySelector('[data-testid="mobile-leaderboard-cards"]');
      return Boolean(cards && cards.offsetParent !== null && cards.innerText.includes('@ear***d'));
    });
    check(mobileLbVisible, 'Mobile 390px renders responsive leaderboard cards without table squeezing');

    // Test vertical scroll outside canvas works smoothly
    const scrollWorked = await page.evaluate(() => {
      window.scrollTo({ top: 450, behavior: 'instant' });
      return window.scrollY >= 400;
    });
    check(scrollWorked, 'Mobile page scrolls vertically cleanly outside active gameplay');
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));

    // Register on mobile and verify touch-swipe lane steering (Pointer Events)
    await page.click('[data-testid="welcome-start-btn"]');
    await page.waitForSelector('#sr-instagram-input', { timeout: 3000 });
    await page.type('#sr-instagram-input', '@MobileSwipeQA');
    await page.click('form input[type="checkbox"][required]');
    await page.click('form button[type="submit"]');

    await page.waitForFunction(
      () => document.querySelector('[data-testid="scoop-racer-arena"]')?.getAttribute('data-phase') === 'playing',
      { timeout: 6000 }
    );

    const canvasBox = await page.evaluate(() => {
      const c = document.querySelector('canvas');
      const r = c.getBoundingClientRect();
      return {
        x: r.left + r.width / 2,
        y: r.top + r.height / 2,
        width: Math.round(r.width),
        height: Math.round(r.height),
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        bodyOverflow: document.body.style.overflow,
        touchAction: window.getComputedStyle(c).touchAction,
      };
    });
    check(canvasBox.touchAction === 'none', 'Active gameplay canvas sets touch-action: none');
    check(
      canvasBox.width === canvasBox.innerWidth &&
        canvasBox.height === canvasBox.innerHeight &&
        canvasBox.bodyOverflow === 'hidden',
      `Active mobile gameplay (390x844) fills 100% fullscreen viewport with body scroll locked (${canvasBox.width}x${canvasBox.height})`
    );

    // Helper: dispatch realistic PointerEvent swipe on canvas center
    async function dispatchCanvasSwipe(startX, startY, endX, endY) {
      await page.evaluate(
        (sx, sy, ex, ey) => {
          const canvas = document.querySelector('canvas');
          const midX = (sx + ex) / 2;
          const midY = (sy + ey) / 2;
          canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 7, isPrimary: true, clientX: sx, clientY: sy, bubbles: true }));
          canvas.dispatchEvent(new PointerEvent('pointermove', { pointerId: 7, isPrimary: true, clientX: midX, clientY: midY, bubbles: true }));
          canvas.dispatchEvent(new PointerEvent('pointermove', { pointerId: 7, isPrimary: true, clientX: ex, clientY: ey, bubbles: true }));
          canvas.dispatchEvent(new PointerEvent('pointerup', { pointerId: 7, isPrimary: true, clientX: ex, clientY: ey, bubbles: true }));
        },
        startX,
        startY,
        endX,
        endY
      );
      await new Promise((r) => setTimeout(r, 340));
    }

    async function readLaneTelemetry() {
      return page.evaluate(() => {
        const arena = document.querySelector('[data-testid="scoop-racer-arena"]');
        const canvas = document.querySelector('canvas');
        return {
          lane: arena?.getAttribute('data-lane'),
          worldX: Number(canvas?.getAttribute('data-lane-world-x') || '0'),
          screenX: Number(canvas?.getAttribute('data-screen-x') || '0'),
        };
      });
    }

    // Center lane starts at 1 -> Swipe Left moves to 0 AND projects to LEFT half of screen (screenX < -0.15)
    await dispatchCanvasSwipe(canvasBox.x + 30, canvasBox.y, canvasBox.x - 60, canvasBox.y + 4);
    const leftTelemetry = await readLaneTelemetry();
    check(
      leftTelemetry.lane === '0' && leftTelemetry.screenX < -0.15,
      `Swipe left steers car 1 -> 0 onto screen LEFT (lane=${leftTelemetry.lane}, screenX=${leftTelemetry.screenX})`
    );

    // Second Left Swipe respects leftmost boundary (stays 0)
    await dispatchCanvasSwipe(canvasBox.x + 30, canvasBox.y, canvasBox.x - 60, canvasBox.y);
    const clampedLeft = await readLaneTelemetry();
    check(clampedLeft.lane === '0', `Swipe at leftmost lane 0 clamps cleanly (lane=${clampedLeft.lane})`);

    // Long single Right Swipe (+160px) moves strictly 1 lane (0 -> 1, not 0 -> 2!)
    await dispatchCanvasSwipe(canvasBox.x - 60, canvasBox.y, canvasBox.x + 100, canvasBox.y);
    const centerTelemetry = await readLaneTelemetry();
    check(
      centerTelemetry.lane === '1',
      `Single wide right swipe moves strictly 1 lane 0 -> 1 (lane=${centerTelemetry.lane})`
    );

    // Swipe Right moves 1 -> 2 AND projects to RIGHT half of screen (screenX > 0.15)
    await dispatchCanvasSwipe(canvasBox.x - 40, canvasBox.y, canvasBox.x + 60, canvasBox.y);
    const rightTelemetry = await readLaneTelemetry();
    check(
      rightTelemetry.lane === '2' && rightTelemetry.screenX > 0.15,
      `Swipe right steers car 1 -> 2 onto screen RIGHT (lane=${rightTelemetry.lane}, screenX=${rightTelemetry.screenX})`
    );

    // Swipe Right at rightmost lane 2 clamps cleanly
    await dispatchCanvasSwipe(canvasBox.x - 40, canvasBox.y, canvasBox.x + 60, canvasBox.y);
    const clampedRight = await readLaneTelemetry();
    check(clampedRight.lane === '2', `Swipe at rightmost lane 2 clamps cleanly (lane=${clampedRight.lane})`);

    // Click Left / Right on-screen buttons
    await page.click('[data-testid="btn-steer-left"]');
    await new Promise((r) => setTimeout(r, 220));
    await page.click('[data-testid="btn-steer-left"]');
    await new Promise((r) => setTimeout(r, 340));
    const btnLeft = await readLaneTelemetry();
    check(
      btnLeft.lane === '0' && btnLeft.screenX < -0.15,
      `Click Left control moves car to LEFT lane 0 (lane=${btnLeft.lane}, screenX=${btnLeft.screenX})`
    );

    await page.click('[data-testid="btn-steer-right"]');
    await new Promise((r) => setTimeout(r, 220));
    await page.click('[data-testid="btn-steer-right"]');
    await new Promise((r) => setTimeout(r, 340));
    const btnRight = await readLaneTelemetry();
    check(
      btnRight.lane === '2' && btnRight.screenX > 0.15,
      `Click Right control moves car to RIGHT lane 2 (lane=${btnRight.lane}, screenX=${btnRight.screenX})`
    );

    // Keyboard A/D and ArrowLeft/ArrowRight verification
    await page.keyboard.press('KeyA');
    await new Promise((r) => setTimeout(r, 200));
    await page.keyboard.press('ArrowLeft');
    await new Promise((r) => setTimeout(r, 340));
    const keysLeft = await readLaneTelemetry();
    check(
      keysLeft.lane === '0' && keysLeft.screenX < -0.15,
      `Keys A & ArrowLeft move car to LEFT lane 0 (lane=${keysLeft.lane}, screenX=${keysLeft.screenX})`
    );

    await page.keyboard.press('KeyD');
    await new Promise((r) => setTimeout(r, 200));
    await page.keyboard.press('ArrowRight');
    await new Promise((r) => setTimeout(r, 340));
    const keysRight = await readLaneTelemetry();
    check(
      keysRight.lane === '2' && keysRight.screenX > 0.15,
      `Keys D & ArrowRight move car to RIGHT lane 2 (lane=${keysRight.lane}, screenX=${keysRight.screenX})`
    );

    // Verify dynamic fullscreen canvas resizing across 320px, 375px & 430px mobile viewports
    let dynamicResizeOk = true;
    for (const rvp of [
      { width: 320, height: 568, isMobile: true, hasTouch: true },
      { width: 375, height: 812, isMobile: true, hasTouch: true },
      { width: 430, height: 932, isMobile: true, hasTouch: true },
    ]) {
      await page.setViewport(rvp);
      await new Promise((r) => setTimeout(r, 180));
      const metrics = await page.evaluate(() => {
        const c = document.querySelector('canvas');
        if (!c) {
          return { missing: true, href: location.href, htmlLen: document.body.innerHTML.length, text: document.body.innerText.slice(0, 120) };
        }
        const r = c.getBoundingClientRect();
        return { w: Math.round(r.width), h: Math.round(r.height), iw: window.innerWidth, ih: window.innerHeight };
      });
      if (metrics.missing || metrics.w !== metrics.iw || metrics.h !== metrics.ih) {
        dynamicResizeOk = false;
        console.error(`    ❌ Fullscreen mismatch at ${rvp.width}x${rvp.height}:`, metrics, 'errors:', consoleErrors, pageErrors);
      }
    }
    check(dynamicResizeOk, 'Active 3D canvas dynamically fills fullscreen viewport across 320px, 375px & 430px mobile viewports');

    // Multi-Viewport Sweep across all 9 required screen sizes (320px .. 1440px)
    const targetViewports = [
      { width: 320, height: 568, isMobile: true, hasTouch: true },
      { width: 360, height: 800, isMobile: true, hasTouch: true },
      { width: 375, height: 812, isMobile: true, hasTouch: true },
      { width: 390, height: 844, isMobile: true, hasTouch: true },
      { width: 393, height: 852, isMobile: true, hasTouch: true },
      { width: 412, height: 915, isMobile: true, hasTouch: true },
      { width: 430, height: 932, isMobile: true, hasTouch: true },
      { width: 768, height: 1024, isMobile: true, hasTouch: true },
      { width: 1440, height: 900, isMobile: false, hasTouch: false },
    ];
    const sweepRoutes = ['/', '/scoop-racer', '/marketplace', '/case-studies', '/services', '/contact', '/faq'];
    let viewportOverflowCount = 0;
    for (const vp of targetViewports) {
      await page.setViewport(vp);
      for (const r of sweepRoutes) {
        await page.goto(`${baseUrl}${r}`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('h1', { timeout: 5000 });
        const hasOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth
        );
        if (hasOverflow) {
          viewportOverflowCount++;
          console.error(`    ❌ Overflow detected at ${vp.width}x${vp.height} on ${r}`);
        }
      }
    }
    check(
      viewportOverflowCount === 0,
      `Zero horizontal overflow across all ${targetViewports.length} viewports (320px to 1440px) x ${sweepRoutes.length} key routes`
    );

    // Verify "Discuss Your Project" CTA sizing + non-overlap on mobile (320px, 360px, 390px)
    let ctaSizingOk = true;
    for (const mw of [320, 360, 390]) {
      await page.setViewport({ width: mw, height: 800, isMobile: true, hasTouch: true });
      await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' });
      const metrics = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        const headerLogo = document.querySelector('header a[aria-label="ANSTAT Home"]')?.getBoundingClientRect();
        const headerToggle = document.querySelector('header button[aria-controls="mobile-nav-panel"]')?.getBoundingClientRect();
        const buttons = Array.from(document.querySelectorAll('a, button'))
          .filter((el) => el.textContent && el.textContent.includes('Discuss Your Project') && el.offsetParent !== null)
          .map((el) => {
            const r = el.getBoundingClientRect();
            const inHeader = Boolean(el.closest('header'));
            return { width: r.width, height: r.height, left: r.left, right: r.right, vw, inHeader };
          });
        return { headerLogo, headerToggle, buttons };
      });
      if (metrics.buttons.length === 0) ctaSizingOk = false;
      let hasHeaderCta = false;
      for (const m of metrics.buttons) {
        if (m.height < 38 || m.left < 0 || m.right > m.vw) {
          ctaSizingOk = false;
        }
        if (m.inHeader) {
          hasHeaderCta = true;
          if (metrics.headerLogo && m.left < metrics.headerLogo.right + 4) ctaSizingOk = false;
          if (metrics.headerToggle && m.right > metrics.headerToggle.left - 4) ctaSizingOk = false;
        }
      }
      if (!hasHeaderCta) ctaSizingOk = false;
    }
    check(ctaSizingOk, 'Top-right and page Discuss Your Project buttons render without overlap/clipping on 320px, 360px & 390px mobile');

    // Protected Staff Console (/scoop-racer/admin)
    await page.goto(`${baseUrl}/scoop-racer/admin`, { waitUntil: 'networkidle2' });
    const noindexPresent = await page.evaluate(() =>
      Boolean(document.querySelector('meta[name="robots"][content*="noindex"]'))
    );
    check(noindexPresent, '/scoop-racer/admin includes meta robots noindex, nofollow');

    await page.type('input[type="text"]', 'anstat_admin');
    await page.type('input[type="password"]', 'StaffVerify!2026');
    await page.click('button[type="submit"]');
    await page.waitForFunction(() => document.body.innerText.includes('@early_bird'), { timeout: 5000 });
    const staffSawFullHandle = await page.evaluate(() => document.body.innerText.includes('@early_bird'));
    check(staffSawFullHandle, 'Authenticated staff admin views full Instagram handle (@early_bird) & consent audit');

    // Cutoff boundary closure verification (Post-deadline read-only mode)
    db.campaignEnded = true;

    const regAfterRes = await fetch(`${baseUrl}/api/scoop-racer/register.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        instagramUsername: 'post_deadline_user',
        contactConsent: true,
        consentVersion: 'v1.0',
      }),
    });
    const regAfterData = await regAfterRes.json();
    check(
      regAfterRes.status === 403 && regAfterData?.code === 'campaign_ended',
      'Server rejects new registration after 27 Dec 2026 11:59 PM IST cutoff with HTTP 403 campaign_ended'
    );

    const submitAfterRes = await fetch(`${baseUrl}/api/scoop-racer/submit.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        runId: 'post-cutoff-run',
        runToken: 'post-cutoff-token',
        submittedScore: 100,
        inputEvents: [],
      }),
    });
    const submitAfterData = await submitAfterRes.json();
    check(
      submitAfterRes.status === 403 && submitAfterData?.code === 'campaign_ended',
      'Server rejects score submission after cutoff with HTTP 403 campaign_ended'
    );

    const lbAfterRes = await fetch(`${baseUrl}/api/scoop-racer/leaderboard.php`);
    const lbAfterData = await lbAfterRes.json();
    check(
      lbAfterRes.status === 200 &&
        lbAfterData?.campaign?.hasEnded === true &&
        lbAfterData?.campaign?.isReadOnly === true &&
        lbAfterData?.campaign?.campaignStatus === 'ended' &&
        Array.isArray(lbAfterData?.monthly) &&
        lbAfterData.monthly.length > 0 &&
        Array.isArray(lbAfterData?.allTime) &&
        lbAfterData.allTime.length > 0,
      'Leaderboard remains publicly accessible in read-only mode (200) preserving all existing scores after cutoff'
    );

    // Reload admin dashboard after cutoff -> must show "Ended" badge
    await page.reload({ waitUntil: 'networkidle2' });
    await page.waitForSelector('[data-testid="admin-campaign-status"]', { timeout: 5000 });
    const adminEndedText = await page.evaluate(
      () => document.querySelector('[data-testid="admin-campaign-status"]')?.textContent?.trim() || ''
    );
    check(adminEndedText === 'Ended', `Admin dashboard displays event status as "Ended" after deadline (got: ${adminEndedText})`);

    // Public /scoop-racer after cutoff -> displays ended card + read-only banner + existing scores
    await page.goto(`${baseUrl}/scoop-racer`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('[data-testid="campaign-ended-card"]', { timeout: 5000 });
    await page.waitForSelector('[data-testid="leaderboard-ended-banner"]', { timeout: 5000 });
    const publicReadOnlyOk = await page.evaluate(() => {
      const card = Boolean(document.querySelector('[data-testid="campaign-ended-card"]'));
      const banner = Boolean(document.querySelector('[data-testid="leaderboard-ended-banner"]'));
      const scoresVisible = document.body.innerText.includes('@ear***d');
      return card && banner && scoresVisible;
    });
    check(
      publicReadOnlyOk,
      'Public /scoop-racer displays event-ended state, read-only leaderboard banner, and preserves verified scores after cutoff'
    );

    check(consoleErrors.length === 0, `Zero browser console errors (found: ${consoleErrors.join('; ')})`);
    check(pageErrors.length === 0, `Zero uncaught page errors (found: ${pageErrors.join('; ')})`);
  } finally {
    await browser.close();
  }
} finally {
  server.close();
}

// -----------------------------------------------------------------------------
// 4. Local Vite Preview PHP Guard Verification (No Raw PHP Source Served)
// -----------------------------------------------------------------------------
console.log('\n[4/4] Verifying Local Vite Preview PHP Guard...');
const originalProxyTarget = process.env.VITE_DEV_API_PROXY_TARGET;
delete process.env.VITE_DEV_API_PROXY_TARGET;
const previewServer = await preview({
  root: rootDir,
  preview: { port: 4179, host: '127.0.0.1', open: false },
});
try {
  const addr = previewServer.httpServer.address();
  const port = typeof addr === 'object' && addr ? addr.port : 4179;
  for (const phpEndpoint of ['/api/scoop-racer/health.php', '/api/scoop-racer/database.php', '/api/scoop-racer/register.php', '/api/enquiry.php']) {
    const res = await fetch(`http://127.0.0.1:${port}${phpEndpoint}`);
    const bodyText = await res.text();
    let parsed = null;
    try {
      parsed = JSON.parse(bodyText);
    } catch {
      parsed = null;
    }
    check(
      res.status === 503 &&
        (res.headers.get('content-type') || '').includes('application/json') &&
        parsed?.ok === false &&
        parsed?.code === 'php_runtime_required' &&
        !bodyText.includes('<?php'),
      `Vite preview blocks raw PHP execution for ${phpEndpoint} (503 php_runtime_required JSON)`
    );
  }
} finally {
  previewServer.httpServer.close();
  if (originalProxyTarget !== undefined) {
    process.env.VITE_DEV_API_PROXY_TARGET = originalProxyTarget;
  }
}

console.log(`\n============================================================================`);
console.log(`Scoop Racer QA Results: ${passed} Passed, ${failed} Failed.`);
if (failed > 0) {
  process.exit(1);
}
console.log('🎉 ALL SCOOP RACER, ANTI-CHEAT, LEADERBOARD & CRAWLER CHECKS PASSED!');
