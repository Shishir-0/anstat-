<?php
/**
 * ANSTAT x SCOOPFUL — Server-Authoritative Scoop Racer Deterministic Replay Engine
 *
 * Mirrors src/game/scoopRacer/simulation.js tick-for-tick using pure integer arithmetic
 * so browser score submissions are verified independently from random_seed + input log.
 */

declare(strict_types=1);

const SR_TICK_HZ = 30;
const SR_ROUND_DURATION_SEC = 60;
const SR_TOTAL_TICKS = SR_TICK_HZ * SR_ROUND_DURATION_SEC; // 1800 ticks
const SR_INITIAL_LIVES = 3;
const SR_INVULN_TICKS = 45;
const SR_LANE_COOLDOWN_TICKS = 3;
const SR_SPAWN_Z = 110;
const SR_DESPAWN_Z = -10;
const SR_HIT_Z_MIN_MICRO = -1600;
const SR_HIT_Z_MAX_MICRO = 1900;
const SR_MAX_INPUT_EVENTS = 360;

class SrSeededRng
{
    private int $state;

    public function __construct(int $seed)
    {
        $u = $seed & 0xFFFFFFFF;
        $this->state = $u !== 0 ? $u : 2463534242;
    }

    public function nextU32(): int
    {
        $this->state = (($this->state * 1664525) + 1013904223) & 0xFFFFFFFF;
        return ($this->state ^ ($this->state >> 16)) & 0xFFFFFFFF;
    }

    public function nextInt(int $maxExclusive): int
    {
        if ($maxExclusive <= 1) {
            return 0;
        }
        return $this->nextU32() % $maxExclusive;
    }
}

function srGetMultiplierQuarters(int $streak): int
{
    if ($streak >= 15) {
        return 8;
    }
    if ($streak >= 10) {
        return 6;
    }
    if ($streak >= 5) {
        return 5;
    }
    return 4;
}

function srGetStepMicroUnits(int $tick): int
{
    $speedUnitsPerSec = 26 + intdiv(22 * $tick, SR_TOTAL_TICKS);
    return intdiv($speedUnitsPerSec * 1000, SR_TICK_HZ);
}

function srGetWaveSpacingMicro(int $tick): int
{
    return 18500 - intdiv(5500 * $tick, SR_TOTAL_TICKS);
}

function srPickCollectibleDef(SrSeededRng $rng): array
{
    $roll = $rng->nextInt(100);
    if ($roll < 8) {
        return ['type' => 'golden', 'basePoints' => 50, 'category' => 'golden'];
    }
    if ($roll < 24) {
        return ['type' => 'special', 'basePoints' => 25, 'category' => 'special'];
    }
    $sub = $rng->nextInt(3);
    if ($sub === 0) {
        return ['type' => 'cone', 'basePoints' => 10, 'category' => 'ordinary'];
    }
    if ($sub === 1) {
        return ['type' => 'cup', 'basePoints' => 10, 'category' => 'ordinary'];
    }
    return ['type' => 'scoop', 'basePoints' => 10, 'category' => 'ordinary'];
}

function srPickObstacleDef(SrSeededRng $rng): array
{
    $sub = $rng->nextInt(3);
    if ($sub === 0) {
        return ['type' => 'traffic'];
    }
    if ($sub === 1) {
        return ['type' => 'barrier'];
    }
    return ['type' => 'pothole'];
}

function srSpawnWave(array &$state): void
{
    /** @var SrSeededRng $rng */
    $rng = $state['rng'];
    $tick = $state['tick'];
    $progressPct = intdiv($tick * 100, SR_TOTAL_TICKS);

    $candidateSafeLanes = [];
    for ($l = 0; $l < 3; $l++) {
        if (($state['prevSafeLaneMask'] & (1 << $l)) !== 0) {
            $candidateSafeLanes[] = $l;
        }
    }
    $guaranteedSafeLane = count($candidateSafeLanes) > 0
        ? $candidateSafeLanes[$rng->nextInt(count($candidateSafeLanes))]
        : 1;

    $doubleChance = $progressPct < 20 ? 15 : ($progressPct < 60 ? 38 : 52);
    $obstacleCount = $rng->nextInt(100) < $doubleChance ? 2 : 1;

    $otherLanes = array_values(array_filter([0, 1, 2], fn($l) => $l !== $guaranteedSafeLane));
    if ($obstacleCount === 2) {
        $obstacleLanes = $otherLanes;
    } else {
        $obstacleLanes = [$otherLanes[$rng->nextInt(count($otherLanes))]];
    }

    $newSafeMask = 0b111;
    foreach ($obstacleLanes as $laneIdx) {
        $newSafeMask &= ~(1 << $laneIdx);
        $obsDef = srPickObstacleDef($rng);
        $state['entities'][] = [
            'kind' => 'obstacle',
            'subType' => $obsDef['type'],
            'lane' => $laneIdx,
            'zMicro' => SR_SPAWN_Z * 1000,
            'basePoints' => 0,
            'category' => 'obstacle',
            'consumed' => false,
        ];
    }
    $state['prevSafeLaneMask'] = $newSafeMask;

    $openLanes = array_values(array_filter([0, 1, 2], fn($l) => !in_array($l, $obstacleLanes, true)));
    if (count($openLanes) > 0) {
        $primaryOpen = $openLanes[$rng->nextInt(count($openLanes))];
        $colDef = srPickCollectibleDef($rng);
        $state['entities'][] = [
            'kind' => 'collectible',
            'subType' => $colDef['type'],
            'lane' => $primaryOpen,
            'zMicro' => SR_SPAWN_Z * 1000,
            'basePoints' => $colDef['basePoints'],
            'category' => $colDef['category'],
            'consumed' => false,
        ];

        if (count($openLanes) > 1 && $rng->nextInt(100) < 42) {
            $secondaryOpen = null;
            foreach ($openLanes as $candidate) {
                if ($candidate !== $primaryOpen) {
                    $secondaryOpen = $candidate;
                    break;
                }
            }
            if ($secondaryOpen !== null) {
                $bonusDef = srPickCollectibleDef($rng);
                $state['entities'][] = [
                    'kind' => 'collectible',
                    'subType' => $bonusDef['type'],
                    'lane' => $secondaryOpen,
                    'zMicro' => (SR_SPAWN_Z + 4) * 1000,
                    'basePoints' => $bonusDef['basePoints'],
                    'category' => $bonusDef['category'],
                    'consumed' => false,
                ];
            }
        }
    }
}

/**
 * Authoritative server-side run validation and score computation.
 *
 * @param int $seed Seed issued at /register
 * @param array $rawInputs List of [tick, dir] events recorded during gameplay
 * @return array{ok:bool, reason?:string, status?:string, verifiedScore?:int, iceCreamsCollected?:int, maxStreak?:int, ticksSimulated?:int, durationSeconds?:float}
 */
function srVerifyAndReplayRun(int $seed, array $rawInputs): array
{
    if (count($rawInputs) > SR_MAX_INPUT_EVENTS) {
        return ['ok' => false, 'reason' => 'Excessive input count'];
    }

    $actionMap = [];
    $prevTick = -1;

    foreach ($rawInputs as $evt) {
        if (!is_array($evt) || count($evt) < 2) {
            return ['ok' => false, 'reason' => 'Malformed input tuple'];
        }
        if (!is_int($evt[0]) && !ctype_digit((string)$evt[0])) {
            return ['ok' => false, 'reason' => 'Non-integer input tick'];
        }
        $t = (int)$evt[0];
        $dir = (int)$evt[1];
        if ($t < 0 || $t >= SR_TOTAL_TICKS || ($dir !== -1 && $dir !== 1)) {
            return ['ok' => false, 'reason' => 'Out-of-bounds input tick or direction'];
        }
        if ($t <= $prevTick) {
            return ['ok' => false, 'reason' => 'Non-chronological or duplicate input tick'];
        }
        $prevTick = $t;
        $actionMap[$t] = $dir;
    }

    $state = [
        'rng' => new SrSeededRng($seed),
        'tick' => 0,
        'lane' => 1,
        'lives' => SR_INITIAL_LIVES,
        'score' => 0,
        'iceCreamsCollected' => 0,
        'streak' => 0,
        'maxStreak' => 0,
        'invulnTicks' => 0,
        'lastLaneChangeTick' => -SR_LANE_COOLDOWN_TICKS,
        'distSinceWaveMicro' => 14000,
        'prevSafeLaneMask' => 0b111,
        'entities' => [],
        'status' => 'playing',
    ];

    $despawnMicro = SR_DESPAWN_Z * 1000;

    while ($state['status'] === 'playing' && $state['tick'] < SR_TOTAL_TICKS) {
        $actionDir = $actionMap[$state['tick']] ?? 0;

        if (($actionDir === -1 || $actionDir === 1) && ($state['tick'] - $state['lastLaneChangeTick']) >= SR_LANE_COOLDOWN_TICKS) {
            $target = $state['lane'] + $actionDir;
            if ($target >= 0 && $target <= 2) {
                $state['lane'] = $target;
                $state['lastLaneChangeTick'] = $state['tick'];
            }
        }

        if ($state['invulnTicks'] > 0) {
            $state['invulnTicks'] -= 1;
        }

        $stepMicro = srGetStepMicroUnits($state['tick']);
        $remaining = [];

        foreach ($state['entities'] as $ent) {
            $ent['zMicro'] -= $stepMicro;

            if (!$ent['consumed'] && $ent['lane'] === $state['lane'] && $ent['zMicro'] >= SR_HIT_Z_MIN_MICRO && $ent['zMicro'] <= SR_HIT_Z_MAX_MICRO) {
                if ($ent['kind'] === 'collectible') {
                    $ent['consumed'] = true;
                    $state['streak'] += 1;
                    if ($state['streak'] > $state['maxStreak']) {
                        $state['maxStreak'] = $state['streak'];
                    }
                    $multQuarters = srGetMultiplierQuarters($state['streak']);
                    $points = intdiv($ent['basePoints'] * $multQuarters, 4);
                    $state['score'] += $points;
                    $state['iceCreamsCollected'] += 1;
                } elseif ($ent['kind'] === 'obstacle' && $state['invulnTicks'] === 0) {
                    $ent['consumed'] = true;
                    $state['lives'] -= 1;
                    $state['streak'] = 0;
                    $state['invulnTicks'] = SR_INVULN_TICKS;
                    if ($state['lives'] <= 0) {
                        $state['status'] = 'gameover';
                    }
                }
            }

            if (!$ent['consumed'] && $ent['zMicro'] > $despawnMicro) {
                $remaining[] = $ent;
            }
        }
        $state['entities'] = $remaining;

        $state['distSinceWaveMicro'] += $stepMicro;
        $waveSpacing = srGetWaveSpacingMicro($state['tick']);
        if ($state['status'] === 'playing' && $state['distSinceWaveMicro'] >= $waveSpacing) {
            $state['distSinceWaveMicro'] -= $waveSpacing;
            srSpawnWave($state);
        }

        $state['tick'] += 1;
        if ($state['status'] === 'playing' && $state['tick'] >= SR_TOTAL_TICKS) {
            $state['status'] = 'completed';
        }
    }

    return [
        'ok' => true,
        'status' => $state['status'],
        'verifiedScore' => $state['score'],
        'iceCreamsCollected' => $state['iceCreamsCollected'],
        'maxStreak' => $state['maxStreak'],
        'livesRemaining' => $state['lives'],
        'ticksSimulated' => $state['tick'],
        'durationSeconds' => round($state['tick'] / SR_TICK_HZ, 2),
    ];
}
