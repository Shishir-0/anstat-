/**
 * ANSTAT x SCOOPFUL — Scoop Racer Deterministic Simulation Core
 *
 * Shared pure-integer rules engine mirrored identically on Hostinger PHP backend
 * (public/api/scoop-racer/lib/replay.php) for server-authoritative score verification.
 * Zero Math.random() or floating-point rounding drift in scoring or spawns.
 */

export const TICK_HZ = 30;
export const ROUND_DURATION_SEC = 60;
export const TOTAL_TICKS = TICK_HZ * ROUND_DURATION_SEC; // 1800 ticks
export const INITIAL_LIVES = 3;
export const INVULN_TICKS = 45; // 1.5s grace after collision
export const LANE_COOLDOWN_TICKS = 3;
export const SPAWN_Z = 110;
export const DESPAWN_Z = -10;
export const HIT_Z_MIN = -1.6;
export const HIT_Z_MAX = 1.9;
export const MAX_INPUT_EVENTS = 360;

export const COLLECTIBLE_TYPES = {
  cone: { type: "cone", label: "Classic Cone", basePoints: 10, category: "ordinary" },
  cup: { type: "cup", label: "Artisan Cup", basePoints: 10, category: "ordinary" },
  scoop: { type: "scoop", label: "Triple Scoop", basePoints: 10, category: "ordinary" },
  special: { type: "special", label: "Berry Sundae", basePoints: 25, category: "special" },
  golden: { type: "golden", label: "Golden Scoop", basePoints: 50, category: "golden" },
};

export const OBSTACLE_TYPES = {
  traffic: { type: "traffic", label: "City Van" },
  barrier: { type: "barrier", label: "Road Barrier" },
  pothole: { type: "pothole", label: "Road Pothole" },
};

/**
 * Pure 32-bit unsigned PRNG matching PHP server implementation bit-for-bit.
 * State transition: (1664525 * state + 1013904223) mod 2^32
 */
export function createSeededRng(seed) {
  let state = (Number(seed) >>> 0) || 2463534242;
  return {
    nextU32() {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      const tempered = (state ^ (state >>> 16)) >>> 0;
      return tempered;
    },
    nextInt(maxExclusive) {
      if (maxExclusive <= 1) return 0;
      return this.nextU32() % maxExclusive;
    },
  };
}

/**
 * Returns streak multiplier expressed in quarters (4 = 1.0x, 5 = 1.25x, 6 = 1.5x, 8 = 2.0x).
 */
export function getMultiplierQuarters(streak) {
  if (streak >= 15) return 8;
  if (streak >= 10) return 6;
  if (streak >= 5) return 5;
  return 4;
}

export function formatMultiplier(streak) {
  const q = getMultiplierQuarters(streak);
  return `${(q / 4).toFixed(q % 4 === 0 ? 0 : q % 2 === 0 ? 1 : 2)}x`;
}

/**
 * Forward speed in world units per tick (scaled x1000 integer micro-units for exact parity).
 * At tick 0: ~26 u/s (0.866 u/tick). At tick 1800: ~48 u/s (1.600 u/tick).
 */
export function getStepMicroUnits(tick) {
  const speedUnitsPerSec = 26 + Math.floor((22 * tick) / TOTAL_TICKS);
  return Math.floor((speedUnitsPerSec * 1000) / TICK_HZ);
}

/**
 * Spacing between waves in micro-units (18.5u early -> 13.0u late).
 */
export function getWaveSpacingMicro(tick) {
  return 18500 - Math.floor((5500 * tick) / TOTAL_TICKS);
}

/**
 * Creates initial deterministic simulation state for a given seed.
 */
export function createSimulationState(seed) {
  const rng = createSeededRng(seed);
  return {
    seed: Number(seed) >>> 0,
    rng,
    tick: 0,
    lane: 1, // Index 0 = Left (-1), 1 = Center (0), 2 = Right (+1)
    lives: INITIAL_LIVES,
    score: 0,
    iceCreamsCollected: 0,
    ordinaryCount: 0,
    specialCount: 0,
    goldenCount: 0,
    streak: 0,
    maxStreak: 0,
    invulnTicks: 0,
    lastLaneChangeTick: -LANE_COOLDOWN_TICKS,
    distSinceWaveMicro: 14000, // Spawn first wave shortly after start
    nextEntityId: 1,
    prevSafeLaneMask: 0b111, // All 3 lanes safe initially
    entities: [],
    status: "playing", // 'playing' | 'completed' | 'gameover'
  };
}

function pickCollectibleDef(rng) {
  const roll = rng.nextInt(100);
  if (roll < 8) return COLLECTIBLE_TYPES.golden; // 8% Golden (50 pts)
  if (roll < 24) return COLLECTIBLE_TYPES.special; // 16% Special (25 pts)
  const sub = rng.nextInt(3);
  if (sub === 0) return COLLECTIBLE_TYPES.cone;
  if (sub === 1) return COLLECTIBLE_TYPES.cup;
  return COLLECTIBLE_TYPES.scoop;
}

function pickObstacleDef(rng) {
  const sub = rng.nextInt(3);
  if (sub === 0) return OBSTACLE_TYPES.traffic;
  if (sub === 1) return OBSTACLE_TYPES.barrier;
  return OBSTACLE_TYPES.pothole;
}

function spawnWave(state) {
  const { rng, tick } = state;
  const progressPct = Math.floor((tick * 100) / TOTAL_TICKS);

  // Guarantee at least one shared safe lane with previous wave to avoid impossible walls
  let candidateSafeLanes = [];
  for (let l = 0; l < 3; l++) {
    if ((state.prevSafeLaneMask & (1 << l)) !== 0) {
      candidateSafeLanes.push(l);
    }
  }
  const guaranteedSafeLane =
    candidateSafeLanes.length > 0
      ? candidateSafeLanes[rng.nextInt(candidateSafeLanes.length)]
      : 1;

  // Determine obstacle count: early game mostly 1 obstacle; mid-late 1 or 2 obstacles
  const doubleChance = progressPct < 20 ? 15 : progressPct < 60 ? 38 : 52;
  const obstacleCount = rng.nextInt(100) < doubleChance ? 2 : 1;

  const otherLanes = [0, 1, 2].filter((l) => l !== guaranteedSafeLane);
  let obstacleLanes = [];
  if (obstacleCount === 2) {
    obstacleLanes = otherLanes;
  } else {
    obstacleLanes = [otherLanes[rng.nextInt(otherLanes.length)]];
  }

  let newSafeMask = 0b111;
  for (const laneIdx of obstacleLanes) {
    newSafeMask &= ~(1 << laneIdx);
    const obsDef = pickObstacleDef(rng);
    state.entities.push({
      id: state.nextEntityId++,
      kind: "obstacle",
      subType: obsDef.type,
      label: obsDef.label,
      lane: laneIdx,
      zMicro: SPAWN_Z * 1000,
      basePoints: 0,
      consumed: false,
    });
  }
  state.prevSafeLaneMask = newSafeMask;

  // Place 1 or 2 collectibles in open (non-obstacle) lanes
  const openLanes = [0, 1, 2].filter((l) => !obstacleLanes.includes(l));
  if (openLanes.length > 0) {
    const primaryOpen = openLanes[rng.nextInt(openLanes.length)];
    const colDef = pickCollectibleDef(rng);
    state.entities.push({
      id: state.nextEntityId++,
      kind: "collectible",
      subType: colDef.type,
      label: colDef.label,
      category: colDef.category,
      lane: primaryOpen,
      zMicro: SPAWN_Z * 1000,
      basePoints: colDef.basePoints,
      consumed: false,
    });

    // Occasional second bonus collectible in another free lane
    if (openLanes.length > 1 && rng.nextInt(100) < 42) {
      const secondaryOpen = openLanes.find((l) => l !== primaryOpen);
      const bonusDef = pickCollectibleDef(rng);
      state.entities.push({
        id: state.nextEntityId++,
        kind: "collectible",
        subType: bonusDef.type,
        label: bonusDef.label,
        category: bonusDef.category,
        lane: secondaryOpen,
        zMicro: (SPAWN_Z + 4) * 1000,
        basePoints: bonusDef.basePoints,
        consumed: false,
      });
    }
  }
}

/**
 * Advances simulation by one deterministic tick (1/30s).
 * @param {object} state Simulation state
 * @param {number} actionDir -1 (left), 1 (right), or 0 (none)
 * @returns {object[]} Array of events triggered during this tick (for visuals/audio)
 */
export function stepSimulationTick(state, actionDir = 0) {
  if (state.status !== "playing") return [];

  const tickEvents = [];

  // 1. Apply validated lane switch respecting cooldown
  if (
    (actionDir === -1 || actionDir === 1) &&
    state.tick - state.lastLaneChangeTick >= LANE_COOLDOWN_TICKS
  ) {
    const target = state.lane + actionDir;
    if (target >= 0 && target <= 2) {
      state.lane = target;
      state.lastLaneChangeTick = state.tick;
      tickEvents.push({ type: "lane_change", lane: target, dir: actionDir });
    }
  }

  // 2. Advance invulnerability timer
  if (state.invulnTicks > 0) {
    state.invulnTicks -= 1;
  }

  // 3. Move world entities & evaluate hit-box intersection
  const stepMicro = getStepMicroUnits(state.tick);
  const hitMinMicro = Math.round(HIT_Z_MIN * 1000);
  const hitMaxMicro = Math.round(HIT_Z_MAX * 1000);
  const despawnMicro = DESPAWN_Z * 1000;

  const remaining = [];
  for (let i = 0; i < state.entities.length; i++) {
    const ent = state.entities[i];
    ent.zMicro -= stepMicro;

    if (!ent.consumed && ent.lane === state.lane && ent.zMicro >= hitMinMicro && ent.zMicro <= hitMaxMicro) {
      if (ent.kind === "collectible") {
        ent.consumed = true;
        state.streak += 1;
        if (state.streak > state.maxStreak) {
          state.maxStreak = state.streak;
        }
        const multQuarters = getMultiplierQuarters(state.streak);
        const points = Math.floor((ent.basePoints * multQuarters) / 4);
        state.score += points;
        state.iceCreamsCollected += 1;
        if (ent.category === "golden") state.goldenCount += 1;
        else if (ent.category === "special") state.specialCount += 1;
        else state.ordinaryCount += 1;

        tickEvents.push({
          type: "collect",
          subType: ent.subType,
          category: ent.category,
          label: ent.label,
          points,
          streak: state.streak,
          multiplierLabel: formatMultiplier(state.streak),
          lane: ent.lane,
          z: ent.zMicro / 1000,
        });
      } else if (ent.kind === "obstacle" && state.invulnTicks === 0) {
        ent.consumed = true;
        state.lives -= 1;
        state.streak = 0;
        state.invulnTicks = INVULN_TICKS;

        tickEvents.push({
          type: "collision",
          subType: ent.subType,
          label: ent.label,
          livesRemaining: state.lives,
          lane: ent.lane,
          z: ent.zMicro / 1000,
        });

        if (state.lives <= 0) {
          state.status = "gameover";
        }
      }
    }

    if (!ent.consumed && ent.zMicro > despawnMicro) {
      remaining.push(ent);
    }
  }
  state.entities = remaining;

  // 4. Spawn deterministic waves based on distance traveled
  state.distSinceWaveMicro += stepMicro;
  const waveSpacing = getWaveSpacingMicro(state.tick);
  if (state.status === "playing" && state.distSinceWaveMicro >= waveSpacing) {
    state.distSinceWaveMicro -= waveSpacing;
    spawnWave(state);
  }

  // 5. Increment tick & end round cleanly at 60s
  state.tick += 1;
  if (state.status === "playing" && state.tick >= TOTAL_TICKS) {
    state.status = "completed";
  }

  return tickEvents;
}

/**
 * Full headless replay used by both tests and sanity verification.
 * @param {number} seed
 * @param {Array<[number, number]>} inputEvents sorted [tick, dir] tuples
 * @returns {object} Final authoritative run summary
 */
export function replaySimulation(seed, inputEvents = []) {
  const state = createSimulationState(seed);
  const actionMap = new Map();

  for (const evt of inputEvents) {
    if (!Array.isArray(evt) || evt.length < 2) continue;
    const t = Number(evt[0]);
    const dir = Number(evt[1]);
    if (Number.isInteger(t) && t >= 0 && t < TOTAL_TICKS && (dir === -1 || dir === 1)) {
      if (!actionMap.has(t)) {
        actionMap.set(t, dir);
      }
    }
  }

  while (state.status === "playing" && state.tick < TOTAL_TICKS) {
    const dir = actionMap.get(state.tick) || 0;
    stepSimulationTick(state, dir);
  }

  return {
    status: state.status,
    score: state.score,
    iceCreamsCollected: state.iceCreamsCollected,
    ordinaryCount: state.ordinaryCount,
    specialCount: state.specialCount,
    goldenCount: state.goldenCount,
    maxStreak: state.maxStreak,
    livesRemaining: state.lives,
    ticksSimulated: state.tick,
    durationSeconds: Math.round((state.tick / TICK_HZ) * 100) / 100,
  };
}
