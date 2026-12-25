/**
 * ANSTAT x SCOOPFUL — Scoop Racer 3D Three.js Arcade Rendering Engine
 *
 * Syncs smoothly at display refresh rate with the deterministic 30 Hz simulation
 * in src/game/scoopRacer/simulation.js. Procedurally generates cohesive stylized
 * 3D assets (car, 3-lane track, kiosks, trees, cones, cups, sundaes, golden scoops,
 * obstacles, particles) with pooled reuse and strict memory disposal.
 */

import * as THREE from "three";
import {
  TICK_HZ,
  TOTAL_TICKS,
  SPAWN_Z,
  formatMultiplier,
  createSimulationState,
  stepSimulationTick,
  getStepMicroUnits,
} from "./simulation";

// Camera is at z = -9.8..-11 looking toward +Z (+Y up).
// In Three.js world space when looking along +Z, +X is SCREEN LEFT and -X is SCREEN RIGHT.
// Therefore lane 0 (Left) -> +3.2, lane 1 (Center) -> 0, lane 2 (Right) -> -3.2.
const LANE_X = [3.2, 0, -3.2];
const ROAD_WIDTH = 10.8;

export function isWebGLAvailable() {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl") || canvas.getContext("experimental-webgl"))
    );
  } catch {
    return false;
  }
}

export class ScoopRacerEngine {
  constructor({ canvas, onHudUpdate, onRoundEnd, soundEngine }) {
    this.canvas = canvas;
    this.onHudUpdate = onHudUpdate;
    this.onRoundEnd = onRoundEnd;
    this.soundEngine = soundEngine;

    this.qualityTier = this.detectQualityTier();
    this.simState = createSimulationState(20261224);
    this.inputQueue = [];
    this.recordedInputs = [];

    this.meshMap = new Map();
    this.particles = [];
    this.roadDashes = [];
    this.sceneryProps = [];
    this.wheelMeshes = [];

    this.isRunning = false;
    this.isPaused = false;
    this.rafId = null;
    this.lastFrameTime = 0;
    this.accumulator = 0;
    this.cameraShake = 0;
    this.carVisualX = 0;
    this.carTiltZ = 0;
    this.elapsedAnim = 0;
    this.hudPublishCounter = 0;

    this.disposed = false;
    this.initThree();
    this.buildEnvironment();
    this.buildPlayerCar();
    this.buildParticlePool();
    this.handleResize();

    this.resizeHandler = () => this.handleResize();
    window.addEventListener("resize", this.resizeHandler);
    window.addEventListener("orientationchange", this.resizeHandler);
    document.addEventListener("fullscreenchange", this.resizeHandler);
    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.canvas);
    }

    // Render idle attract frame cleanly on initial mount
    this.renderSingleAttractFrame();
  }

  detectQualityTier() {
    if (typeof window === "undefined") return "high";
    const mobile = window.innerWidth < 768;
    const lowMem = typeof navigator !== "undefined" && navigator.deviceMemory && navigator.deviceMemory <= 4;
    return mobile || lowMem ? "balanced" : "high";
  }

  initThree() {
    const width = this.canvas.clientWidth || 960;
    const height = this.canvas.clientHeight || 540;

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: this.qualityTier === "high",
      powerPreference: "high-performance",
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.qualityTier === "high" ? 2 : 1.5));
    this.renderer.setSize(width, height, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#E8F5EE");
    this.scene.fog = new THREE.Fog("#E8F5EE", 42, 118);

    this.camera = new THREE.PerspectiveCamera(52, width / height, 0.2, 160);
    this.cameraBaseY = 6.2;
    this.cameraBaseZ = -9.8;
    this.camera.position.set(0, this.cameraBaseY, this.cameraBaseZ);
    this.camera.lookAt(0, 1.4, 14);

    // Sunlit Arcade Lighting
    const hemi = new THREE.HemisphereLight("#FFFFFF", "#A7D7B8", 0.95);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight("#FFF7E8", 1.65);
    sun.position.set(16, 28, -10);
    sun.castShadow = true;
    const shadowSize = this.qualityTier === "high" ? 1024 : 512;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 90;
    sun.shadow.camera.left = -18;
    sun.shadow.camera.right = 18;
    sun.shadow.camera.top = 55;
    sun.shadow.camera.bottom = -16;
    sun.shadow.bias = -0.0008;
    this.scene.add(sun);

    const rimLight = new THREE.DirectionalLight("#8FE3B0", 0.55);
    rimLight.position.set(-14, 10, 24);
    this.scene.add(rimLight);
  }

  buildEnvironment() {
    // Grass shoulders
    const groundGeo = new THREE.PlaneGeometry(180, 200);
    const groundMat = new THREE.MeshStandardMaterial({
      color: "#D8EFE0",
      roughness: 0.95,
      metalness: 0,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.04, 55);
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Three-lane dark asphalt surface
    const roadGeo = new THREE.PlaneGeometry(ROAD_WIDTH, 160);
    const roadMat = new THREE.MeshStandardMaterial({
      color: "#222C28",
      roughness: 0.85,
      metalness: 0.05,
    });
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, 56);
    road.receiveShadow = true;
    this.scene.add(road);

    // Raised Left & Right Emerald/Cream Curbs
    const curbGeo = new THREE.BoxGeometry(0.55, 0.24, 160);
    const curbMat = new THREE.MeshStandardMaterial({
      color: "#16804A",
      roughness: 0.4,
    });
    [-ROAD_WIDTH / 2 - 0.25, ROAD_WIDTH / 2 + 0.25].forEach((x) => {
      const curb = new THREE.Mesh(curbGeo, curbMat);
      curb.position.set(x, 0.1, 56);
      curb.receiveShadow = true;
      this.scene.add(curb);
    });

    // Lane Divider Dashes (2 dividers x 16 dashes)
    const dashGeo = new THREE.BoxGeometry(0.16, 0.02, 3.2);
    const dashMat = new THREE.MeshBasicMaterial({ color: "#F6FAF7" });
    for (let z = -6; z < 114; z += 7.5) {
      [-1.6, 1.6].forEach((x) => {
        const dash = new THREE.Mesh(dashGeo, dashMat);
        dash.position.set(x, 0.015, z);
        this.scene.add(dash);
        this.roadDashes.push(dash);
      });
    }

    // Stylized Scrolling Roadside Scenery (Ice Cream Kiosks, Trees, Archway Pillars)
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.26, 1.6, 8);
    const trunkMat = new THREE.MeshStandardMaterial({ color: "#7D5A44", roughness: 0.9 });
    const crownGeo = new THREE.SphereGeometry(1.15, 12, 10);
    const treeMats = [
      new THREE.MeshStandardMaterial({ color: "#1B8F56", roughness: 0.7 }),
      new THREE.MeshStandardMaterial({ color: "#34A86F", roughness: 0.7 }),
      new THREE.MeshStandardMaterial({ color: "#F38FB1", roughness: 0.6 }), // Scoopful cherry-pink accent tree
    ];

    const kioskBaseGeo = new THREE.BoxGeometry(2.6, 2.1, 2.4);
    const kioskBaseMat = new THREE.MeshStandardMaterial({ color: "#FFFDF9", roughness: 0.5 });
    const awningGeo = new THREE.ConeGeometry(2.15, 1.1, 4);
    const awningMats = [
      new THREE.MeshStandardMaterial({ color: "#E96C95", roughness: 0.45 }),
      new THREE.MeshStandardMaterial({ color: "#16804A", roughness: 0.45 }),
      new THREE.MeshStandardMaterial({ color: "#F4B942", roughness: 0.45 }),
    ];

    for (let i = 0; i < 16; i++) {
      const z = i * 7.5;
      [-1, 1].forEach((side, sIdx) => {
        const group = new THREE.Group();
        const isKiosk = i % 4 === 0;
        const x = side * (ROAD_WIDTH / 2 + 2.8 + ((i + sIdx) % 2) * 1.3);

        if (isKiosk) {
          const base = new THREE.Mesh(kioskBaseGeo, kioskBaseMat);
          base.position.y = 1.05;
          base.castShadow = true;
          const roof = new THREE.Mesh(awningGeo, awningMats[(i + sIdx) % awningMats.length]);
          roof.position.y = 2.65;
          roof.rotation.y = Math.PI / 4;
          roof.castShadow = true;
          group.add(base, roof);
        } else {
          const trunk = new THREE.Mesh(trunkGeo, trunkMat);
          trunk.position.y = 0.8;
          trunk.castShadow = true;
          const crown = new THREE.Mesh(crownGeo, treeMats[(i + sIdx) % treeMats.length]);
          crown.position.y = 2.25;
          crown.scale.set(1, 1.15, 1);
          crown.castShadow = true;
          group.add(trunk, crown);
        }

        group.position.set(x, 0, z);
        this.scene.add(group);
        this.sceneryProps.push(group);
      });
    }
  }

  buildPlayerCar() {
    const car = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({
      color: "#16804A",
      roughness: 0.24,
      metalness: 0.35,
    });
    const accentCreamMat = new THREE.MeshStandardMaterial({
      color: "#FFF9EE",
      roughness: 0.3,
      metalness: 0.1,
    });
    const cabinMat = new THREE.MeshStandardMaterial({
      color: "#18372A",
      roughness: 0.15,
      metalness: 0.7,
    });
    const wheelMat = new THREE.MeshStandardMaterial({ color: "#151917", roughness: 0.85 });
    const rimMat = new THREE.MeshStandardMaterial({ color: "#E5EFE8", roughness: 0.2, metalness: 0.8 });

    // Main Chassis
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.54, 3.35), bodyMat);
    chassis.position.y = 0.52;
    chassis.castShadow = true;
    car.add(chassis);

    // Center Racing Stripe
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 3.38), accentCreamMat);
    stripe.position.y = 0.525;
    car.add(stripe);

    // Aerodynamic Cabin
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.44, 1.55), cabinMat);
    cabin.position.set(0, 0.96, -0.15);
    cabin.castShadow = true;
    car.add(cabin);

    // Rear Spoiler Wing + Uprights
    const spoilerWing = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.1, 0.42), accentCreamMat);
    spoilerWing.position.set(0, 1.06, -1.48);
    spoilerWing.castShadow = true;
    car.add(spoilerWing);
    [-0.55, 0.55].forEach((ux) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 0.16), bodyMat);
      post.position.set(ux, 0.88, -1.46);
      car.add(post);
    });

    // Nose Ice-Cream Emblem Scoop Dot
    const emblem = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 12, 10),
      new THREE.MeshStandardMaterial({ color: "#F472B6", roughness: 0.3 })
    );
    emblem.position.set(0, 0.82, 1.25);
    car.add(emblem);

    // Glowing Headlights & Taillights
    const headLightMat = new THREE.MeshBasicMaterial({ color: "#FFF8C9" });
    const tailLightMat = new THREE.MeshBasicMaterial({ color: "#FF4D6D" });
    [-0.58, 0.58].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.08), headLightMat);
      hl.position.set(lx, 0.54, 1.68);
      car.add(hl);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.08), tailLightMat);
      tl.position.set(lx, 0.56, -1.68);
      car.add(tl);
    });

    // Four Rotating Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.3, 12);
    rimGeo.rotateZ(Math.PI / 2);

    const wheelOffsets = [
      [-0.92, 0.36, 1.02],
      [0.92, 0.36, 1.02],
      [-0.92, 0.36, -1.02],
      [0.92, 0.36, -1.02],
    ];
    for (const [wx, wy, wz] of wheelOffsets) {
      const wGroup = new THREE.Group();
      wGroup.add(new THREE.Mesh(wheelGeo, wheelMat));
      wGroup.add(new THREE.Mesh(rimGeo, rimMat));
      wGroup.position.set(wx, wy, wz);
      car.add(wGroup);
      this.wheelMeshes.push(wGroup);
    }

    car.position.set(0, 0, 0);
    this.carGroup = car;
    this.scene.add(car);
  }

  buildParticlePool() {
    const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const colors = ["#F472B6", "#4ADE80", "#FACC15", "#38BDF8", "#FFFFFF"];
    const poolCount = this.qualityTier === "high" ? 48 : 24;

    for (let i = 0; i < poolCount; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: colors[i % colors.length] });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        life: 0,
        maxLife: 0.45,
        vx: 0,
        vy: 0,
        vz: 0,
      });
    }
  }

  spawnParticleBurst(x, y, z, colorOverride = null) {
    let spawned = 0;
    const limit = this.qualityTier === "high" ? 12 : 7;
    for (const p of this.particles) {
      if (p.life <= 0) {
        p.life = 0.42;
        p.maxLife = 0.42;
        p.mesh.visible = true;
        p.mesh.position.set(x, y, z);
        p.mesh.scale.setScalar(1);
        if (colorOverride) {
          p.mesh.material.color.set(colorOverride);
        }
        const angle = (spawned / limit) * Math.PI * 2;
        p.vx = Math.cos(angle) * (2.2 + (spawned % 3));
        p.vy = 2.8 + (spawned % 4) * 0.9;
        p.vz = Math.sin(angle) * 2.2;
        spawned += 1;
        if (spawned >= limit) break;
      }
    }
  }

  createEntityMesh(ent) {
    const g = new THREE.Group();

    if (ent.kind === "collectible") {
      if (ent.subType === "cone") {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(0.42, 0.95, 12),
          new THREE.MeshStandardMaterial({ color: "#E0A458", roughness: 0.7 })
        );
        cone.rotation.x = Math.PI;
        cone.position.y = 0.52;
        cone.castShadow = true;

        const scoop = new THREE.Mesh(
          new THREE.SphereGeometry(0.44, 14, 12),
          new THREE.MeshStandardMaterial({ color: "#F472B6", roughness: 0.35 })
        );
        scoop.position.y = 1.08;
        scoop.castShadow = true;

        const cherry = new THREE.Mesh(
          new THREE.SphereGeometry(0.12, 10, 8),
          new THREE.MeshStandardMaterial({ color: "#E11D48", roughness: 0.2 })
        );
        cherry.position.y = 1.52;
        g.add(cone, scoop, cherry);
      } else if (ent.subType === "cup") {
        const cup = new THREE.Mesh(
          new THREE.CylinderGeometry(0.46, 0.34, 0.65, 14),
          new THREE.MeshStandardMaterial({ color: "#FFFFFF", roughness: 0.45 })
        );
        cup.position.y = 0.5;
        cup.castShadow = true;

        const scoopA = new THREE.Mesh(
          new THREE.SphereGeometry(0.36, 12, 10),
          new THREE.MeshStandardMaterial({ color: "#5EEAD4", roughness: 0.35 })
        );
        scoopA.position.set(-0.14, 0.92, 0);
        const scoopB = new THREE.Mesh(
          new THREE.SphereGeometry(0.34, 12, 10),
          new THREE.MeshStandardMaterial({ color: "#FDE68A", roughness: 0.35 })
        );
        scoopB.position.set(0.16, 0.96, 0);
        g.add(cup, scoopA, scoopB);
      } else if (ent.subType === "scoop") {
        const base = new THREE.Mesh(
          new THREE.CylinderGeometry(0.5, 0.5, 0.14, 14),
          new THREE.MeshStandardMaterial({ color: "#D1FAE5", roughness: 0.5 })
        );
        base.position.y = 0.22;
        const s1 = new THREE.Mesh(
          new THREE.SphereGeometry(0.42, 14, 10),
          new THREE.MeshStandardMaterial({ color: "#C084FC", roughness: 0.32 })
        );
        s1.position.y = 0.56;
        const s2 = new THREE.Mesh(
          new THREE.SphereGeometry(0.34, 14, 10),
          new THREE.MeshStandardMaterial({ color: "#FFFDF5", roughness: 0.32 })
        );
        s2.position.y = 1.02;
        g.add(base, s1, s2);
      } else if (ent.subType === "special") {
        const goblet = new THREE.Mesh(
          new THREE.CylinderGeometry(0.52, 0.24, 0.68, 14),
          new THREE.MeshStandardMaterial({ color: "#A855F7", roughness: 0.3, metalness: 0.2 })
        );
        goblet.position.y = 0.52;
        goblet.castShadow = true;

        const gemScoop = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.44, 1),
          new THREE.MeshStandardMaterial({
            color: "#38BDF8",
            emissive: "#0284C7",
            emissiveIntensity: 0.35,
            roughness: 0.2,
          })
        );
        gemScoop.position.y = 1.15;
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.68, 0.05, 8, 22),
          new THREE.MeshBasicMaterial({ color: "#38BDF8" })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 1.05;
        g.add(goblet, gemScoop, ring);
      } else {
        // Golden Ice Cream (50 pts)
        const goldMat = new THREE.MeshStandardMaterial({
          color: "#FACC15",
          emissive: "#B45309",
          emissiveIntensity: 0.38,
          metalness: 0.85,
          roughness: 0.16,
        });
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.02, 14), goldMat);
        cone.rotation.x = Math.PI;
        cone.position.y = 0.56;
        cone.castShadow = true;

        const crownScoop = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 14), goldMat);
        crownScoop.position.y = 1.18;
        crownScoop.castShadow = true;

        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(0.76, 0.06, 8, 24),
          new THREE.MeshBasicMaterial({ color: "#FDE047" })
        );
        halo.rotation.x = Math.PI / 2.6;
        halo.position.y = 1.15;
        g.add(cone, crownScoop, halo);
      }
    } else {
      // Obstacles
      if (ent.subType === "traffic") {
        const vanMat = new THREE.MeshStandardMaterial({ color: "#475569", roughness: 0.4, metalness: 0.25 });
        const glassMat = new THREE.MeshStandardMaterial({ color: "#0F172A", roughness: 0.15, metalness: 0.6 });
        const vanBody = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.92, 2.7), vanMat);
        vanBody.position.y = 0.64;
        vanBody.castShadow = true;
        const vanCab = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 1.55), glassMat);
        vanCab.position.set(0, 1.25, -0.1);
        vanCab.castShadow = true;
        const tailGlow = new THREE.Mesh(
          new THREE.BoxGeometry(1.4, 0.16, 0.08),
          new THREE.MeshBasicMaterial({ color: "#EF4444" })
        );
        tailGlow.position.set(0, 0.55, -1.36);
        g.add(vanBody, vanCab, tailGlow);
      } else if (ent.subType === "barrier") {
        const barOrange = new THREE.MeshStandardMaterial({ color: "#F97316", roughness: 0.45 });
        const barWhite = new THREE.MeshStandardMaterial({ color: "#FFFFFF", roughness: 0.45 });
        const plank = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.52, 0.35), barOrange);
        plank.position.y = 0.72;
        plank.castShadow = true;
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.54, 0.38), barWhite);
        stripe.position.y = 0.72;
        [-0.75, 0.75].forEach((lx) => {
          const leg = new THREE.Mesh(
            new THREE.BoxGeometry(0.18, 0.52, 0.45),
            new THREE.MeshStandardMaterial({ color: "#1E293B" })
          );
          leg.position.set(lx, 0.26, 0);
          g.add(leg);
        });
        g.add(plank, stripe);
      } else {
        // Road pothole hazard
        const rim = new THREE.Mesh(
          new THREE.RingGeometry(0.65, 0.96, 18),
          new THREE.MeshStandardMaterial({ color: "#F59E0B", roughness: 0.8 })
        );
        rim.rotation.x = -Math.PI / 2;
        rim.position.y = 0.025;
        const hole = new THREE.Mesh(
          new THREE.CircleGeometry(0.68, 18),
          new THREE.MeshBasicMaterial({ color: "#0B0F0E" })
        );
        hole.rotation.x = -Math.PI / 2;
        hole.position.y = 0.03;
        g.add(rim, hole);
      }
    }

    g.position.set(LANE_X[ent.lane], 0, ent.zMicro / 1000);
    return g;
  }

  startNewRound(seed) {
    this.clearDynamicEntities();
    this.simState = createSimulationState(seed);
    this.inputQueue = [];
    this.recordedInputs = [];
    this.isRunning = true;
    this.isPaused = false;
    this.accumulator = 0;
    this.carVisualX = LANE_X[1];
    this.carTiltZ = 0;
    this.carGroup.position.set(LANE_X[1], 0, 0);
    this.carGroup.visible = true;
    this.lastFrameTime = performance.now();

    if (this.soundEngine) {
      this.soundEngine.startEngine();
      this.soundEngine.startMusic();
    }

    this.publishHud(true);
    this.startLoop();
  }

  queueLaneMove(dir) {
    if (!this.isRunning || this.isPaused || this.simState.status !== "playing") return;
    if (this.inputQueue.length < 4) {
      this.inputQueue.push(dir === -1 ? -1 : 1);
    }
  }

  setPaused(paused) {
    if (!this.isRunning) return;
    this.isPaused = Boolean(paused);
    if (this.soundEngine) {
      this.soundEngine.updateEngineSpeed(this.simState.tick / TOTAL_TICKS, this.isPaused);
    }
    if (!this.isPaused) {
      this.lastFrameTime = performance.now();
    }
  }

  abortRound() {
    this.isRunning = false;
    this.isPaused = false;
    this.inputQueue = [];
    this.soundEngine?.stopEngine();
    this.soundEngine?.stopMusic();
  }

  clearDynamicEntities() {
    for (const mesh of this.meshMap.values()) {
      this.scene.remove(mesh);
    }
    this.meshMap.clear();
  }

  publishHud(force = false) {
    this.hudPublishCounter += 1;
    if (!force && this.hudPublishCounter % 3 !== 0) return;

    const remainingTicks = Math.max(0, TOTAL_TICKS - this.simState.tick);
    const timeRemaining = Math.ceil(remainingTicks / TICK_HZ);

    if (this.canvas && this.camera) {
      const projected = new THREE.Vector3(this.carVisualX, 0.5, 0).project(this.camera);
      this.canvas.dataset.laneIndex = String(this.simState.lane);
      this.canvas.dataset.laneWorldX = String(LANE_X[this.simState.lane]);
      this.canvas.dataset.screenX = projected.x.toFixed(4);
    }

    this.onHudUpdate?.({
      score: this.simState.score,
      lane: this.simState.lane,
      lives: this.simState.lives,
      streak: this.simState.streak,
      multiplierLabel: formatMultiplier(this.simState.streak),
      iceCreamsCollected: this.simState.iceCreamsCollected,
      timeRemaining,
      progressPct: Math.min(100, Math.round((this.simState.tick / TOTAL_TICKS) * 100)),
    });
  }

  startLoop() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    const stepTime = 1 / TICK_HZ;

    const animate = (now) => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(animate);

      const rawDt = Math.min(0.08, Math.max(0, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;
      this.elapsedAnim += rawDt;

      if (this.isRunning && !this.isPaused && this.simState.status === "playing") {
        this.accumulator += rawDt;

        while (this.accumulator >= stepTime && this.simState.status === "playing") {
          const dir = this.inputQueue.shift() || 0;
          const prevLane = this.simState.lane;
          const tickBefore = this.simState.tick;

          const events = stepSimulationTick(this.simState, dir);
          if (dir !== 0 && this.simState.lane !== prevLane) {
            this.recordedInputs.push([tickBefore, dir]);
            this.soundEngine?.playLaneSwitch();
          }

          for (const evt of events) {
            if (evt.type === "collect") {
              this.spawnParticleBurst(
                LANE_X[evt.lane],
                1.0,
                0.5,
                evt.category === "golden" ? "#FACC15" : evt.category === "special" ? "#38BDF8" : "#F472B6"
              );
              this.soundEngine?.playCollect(evt.category, evt.streak);
            } else if (evt.type === "collision") {
              this.cameraShake = 0.55;
              this.spawnParticleBurst(LANE_X[evt.lane], 0.8, 0.2, "#EF4444");
              this.soundEngine?.playCollision();
            }
          }

          this.accumulator -= stepTime;
          this.publishHud(false);

          if (this.simState.status !== "playing") {
            this.finishRound();
            break;
          }
        }

        this.updateVisualFrame(rawDt);
      } else {
        this.updateVisualFrame(rawDt * 0.25);
      }

      this.renderer.render(this.scene, this.camera);
    };

    this.rafId = requestAnimationFrame(animate);
  }

  finishRound() {
    this.isRunning = false;
    this.carGroup.visible = true;
    this.publishHud(true);
    this.soundEngine?.stopEngine();
    this.soundEngine?.stopMusic();

    if (this.simState.status === "completed") {
      this.soundEngine?.playVictory(this.simState.score >= 300);
    } else {
      this.soundEngine?.playGameOver();
    }

    this.onRoundEnd?.({
      endReason: this.simState.status,
      submittedScore: this.simState.score,
      iceCreamsCollected: this.simState.iceCreamsCollected,
      maxStreak: this.simState.maxStreak,
      durationSeconds: Math.round((this.simState.tick / TICK_HZ) * 100) / 100,
      inputEvents: [...this.recordedInputs],
    });
  }

  updateVisualFrame(dt) {
    // 1. Sync entity 3D meshes with simulation state
    const activeIds = new Set();
    for (const ent of this.simState.entities) {
      activeIds.add(ent.id);
      let mesh = this.meshMap.get(ent.id);
      if (!mesh) {
        mesh = this.createEntityMesh(ent);
        this.meshMap.set(ent.id, mesh);
        this.scene.add(mesh);
      }
      mesh.position.x = LANE_X[ent.lane];
      mesh.position.z = ent.zMicro / 1000;
      if (ent.kind === "collectible") {
        mesh.rotation.y = this.elapsedAnim * 2.4 + ent.id * 0.4;
        mesh.position.y = Math.sin(this.elapsedAnim * 4 + ent.id) * 0.14;
      }
    }

    for (const [id, mesh] of this.meshMap.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(mesh);
        this.meshMap.delete(id);
      }
    }

    // 2. Smooth player car lateral transition & banking
    const targetX = LANE_X[this.simState.lane];
    const diff = targetX - this.carVisualX;
    this.carVisualX += diff * Math.min(1, dt * 16);
    this.carTiltZ = THREE.MathUtils.lerp(this.carTiltZ, -diff * 0.12, Math.min(1, dt * 14));
    this.carGroup.position.x = this.carVisualX;
    this.carGroup.rotation.z = this.carTiltZ;
    this.carGroup.position.y = this.isRunning && !this.isPaused ? Math.sin(this.elapsedAnim * 18) * 0.025 : 0;

    // Invulnerability flicker
    if (this.simState.invulnTicks > 0) {
      this.carGroup.visible = Math.floor(this.simState.invulnTicks / 3) % 2 === 0;
    } else {
      this.carGroup.visible = true;
    }

    // Spin wheels & scroll road markings
    const worldSpeed = this.isRunning && !this.isPaused ? (getStepMicroUnits(this.simState.tick) / 1000) * TICK_HZ : 12;
    this.soundEngine?.updateEngineSpeed(this.simState.tick / TOTAL_TICKS, this.isPaused);

    for (const w of this.wheelMeshes) {
      w.rotation.x += worldSpeed * dt * 0.48;
    }

    for (const dash of this.roadDashes) {
      dash.position.z -= worldSpeed * dt;
      if (dash.position.z < -8) {
        dash.position.z += 120;
      }
    }

    for (const prop of this.sceneryProps) {
      prop.position.z -= worldSpeed * dt;
      if (prop.position.z < -8) {
        prop.position.z += 120;
      }
    }

    // 3. Update particle pool
    for (const p of this.particles) {
      if (p.life > 0) {
        p.life -= dt;
        if (p.life <= 0) {
          p.mesh.visible = false;
        } else {
          p.mesh.position.x += p.vx * dt;
          p.mesh.position.y += p.vy * dt;
          p.mesh.position.z += p.vz * dt;
          p.vy -= 9.5 * dt;
          p.mesh.scale.setScalar(Math.max(0.1, p.life / p.maxLife));
        }
      }
    }

    // 4. Camera follow + shake decay
    let shakeX = 0;
    let shakeY = 0;
    if (this.cameraShake > 0) {
      shakeX = (Math.sin(this.elapsedAnim * 65) * this.cameraShake) * 0.35;
      shakeY = (Math.cos(this.elapsedAnim * 55) * this.cameraShake) * 0.25;
      this.cameraShake = Math.max(0, this.cameraShake - dt * 1.8);
    }

    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, this.carVisualX * 0.48, Math.min(1, dt * 6)) + shakeX;
    this.camera.position.y = (this.cameraBaseY || 6.2) + shakeY;
    this.camera.position.z = this.cameraBaseZ || -9.8;
    this.camera.lookAt(this.carVisualX * 0.3, 1.35, 14);
  }

  renderSingleAttractFrame() {
    this.renderer.render(this.scene, this.camera);
  }

  handleResize() {
    if (this.disposed || !this.canvas || !this.renderer) return;
    const width = this.canvas.clientWidth || window.innerWidth || 960;
    const height = this.canvas.clientHeight || window.innerHeight || 540;
    if (width <= 0 || height <= 0) return;
    const aspect = width / height;
    const isPortrait = aspect < 1;
    this.camera.aspect = aspect;
    // Widen FOV slightly on narrow portrait phones so all 3 lanes stay crisp and never clipped
    this.camera.fov = isPortrait ? 65 : 52;
    this.cameraBaseY = isPortrait ? 6.8 : 6.2;
    this.cameraBaseZ = isPortrait ? -11.0 : -9.8;
    this.camera.position.y = this.cameraBaseY;
    this.camera.position.z = this.cameraBaseZ;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  dispose() {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener("resize", this.resizeHandler);
    window.removeEventListener("orientationchange", this.resizeHandler);
    document.removeEventListener("fullscreenchange", this.resizeHandler);
    this.resizeObserver?.disconnect();
    this.clearDynamicEntities();

    this.scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    this.renderer.dispose();
  }
}
