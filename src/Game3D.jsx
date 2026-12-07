import { useEffect, useRef } from "react";
import * as THREE from "three";
import { POWER_UPS } from "./progression";
import { DIFFICULTIES } from "./multiplayer";

const ARENA_HALF_W = 10.5;
const GRAVITY = 46;
const JUMP_VY = 16.8;
const PLATFORM_MOVE_RANGE = 0.85;
const MAX_PLATFORM_CENTER_SHIFT = 3.5;
const METRES_PER_UNIT = 5;
const POWER_UP_ORDER = ["shield", "magnet", "speed", "double_jump", "extra_life"];

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function seededNoise(n, seed = 0) {
  const value = Math.sin((n + seed * 0.137) * 127.1 + seed * 31.7) * 43758.5453;
  return value - Math.floor(value);
}

function makePlatform(id, x, y, w, options = {}) {
  return {
    id,
    x,
    baseX: x,
    y,
    baseY: y,
    w,
    h: 0.56,
    d: id === 0 ? 3.2 : 2.6,
    moving: Boolean(options.moving),
    spikes: Boolean(options.spikes),
    secret: Boolean(options.secret),
    falling: Boolean(options.falling),
    disappearing: Boolean(options.disappearing),
    bouncing: Boolean(options.bouncing),
    discovered: !options.secret,
    solid: true,
    triggered: false,
    triggerTimer: 0,
    respawnTimer: 0,
    fallVy: 0,
    phase: seededNoise(id, options.seed || 0) * Math.PI * 2,
    mesh: null,
    bouncePad: null,
    materials: [],
  };
}

function makeReachablePlatform(previous, id, y, diffCfg, seed) {
  const width = diffCfg.widthMin + seededNoise(id * 3, seed) * diffCfg.widthRange;
  const shift = (seededNoise(id * 5, seed) * 2 - 1) * MAX_PLATFORM_CENTER_SHIFT;
  const minCenter = -ARENA_HALF_W + 1.2 + width / 2;
  const maxCenter = ARENA_HALF_W - 1.2 - width / 2;
  const center = clamp(previous.baseX + shift, minCenter, maxCenter);

  const roll = seededNoise(id * 11, seed);
  const moving = id > 4 && roll < diffCfg.movingChance;
  const hazardRoll = seededNoise(id * 19, seed);

  let spikes = false;
  let falling = false;
  let disappearing = false;
  let bouncing = false;

  if (!moving && id > 2) {
    if (hazardRoll < diffCfg.hazardChance * 0.34) spikes = true;
    else if (hazardRoll < diffCfg.hazardChance * 0.58) falling = true;
    else if (hazardRoll < diffCfg.hazardChance * 0.8) disappearing = true;
    else if (hazardRoll > 0.87) bouncing = true;
  }

  return makePlatform(id, center, y, width, {
    moving,
    spikes,
    falling,
    disappearing,
    bouncing,
    seed,
  });
}

function getLavaWave(x, z, time) {
  return (
    Math.sin(x * 0.48 + time * 3.1) * 0.22 +
    Math.cos(z * 0.52 - time * 2.4) * 0.16 +
    Math.sin((x + z) * 0.32 + time * 1.9) * 0.12
  );
}

function buildPlatformMesh(platform, shared) {
  const group = new THREE.Group();
  group.position.set(platform.x, platform.y - platform.h / 2, 0);

  if (platform.secret) {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x5b21b6,
      emissive: 0x7c3aed,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.28,
      roughness: 0.4,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xc084fc,
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.36,
      roughness: 0.3,
    });
    const body = new THREE.Mesh(shared.boxGeo, bodyMat);
    body.scale.set(platform.w, platform.h, platform.d);
    group.add(body);

    const topCap = new THREE.Mesh(shared.boxGeo, capMat);
    topCap.scale.set(platform.w + 0.08, 0.15, platform.d + 0.08);
    topCap.position.y = platform.h / 2 - 0.03;
    group.add(topCap);

    platform.materials = [bodyMat, capMat];
    return group;
  }

  let bodyMat = shared.rockBodyMat;
  let capMat = shared.rockCapMat;
  let deckMat = shared.goldDeckMat;

  if (platform.moving) {
    bodyMat = shared.movingBodyMat;
    capMat = shared.movingCapMat;
    deckMat = shared.movingDeckMat;
  } else if (platform.falling) {
    bodyMat = shared.fallingBodyMat;
    capMat = shared.fallingCapMat;
    deckMat = shared.fallingDeckMat;
  } else if (platform.disappearing) {
    const dBody = shared.disappearingBodyMat.clone();
    const dCap = shared.disappearingCapMat.clone();
    platform.materials = [dBody, dCap];
    bodyMat = dBody;
    capMat = dCap;
    deckMat = dCap;
  } else if (platform.bouncing) {
    bodyMat = shared.bouncingBodyMat;
    capMat = shared.bouncingCapMat;
    deckMat = shared.bouncingDeckMat;
  }

  const body = new THREE.Mesh(shared.boxGeo, bodyMat);
  body.scale.set(platform.w, platform.h, platform.d);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const topCap = new THREE.Mesh(shared.boxGeo, capMat);
  topCap.scale.set(platform.w + 0.08, 0.15, platform.d + 0.08);
  topCap.position.y = platform.h / 2 - 0.03;
  topCap.receiveShadow = true;
  group.add(topCap);

  const deck = new THREE.Mesh(shared.boxGeo, deckMat);
  deck.scale.set(Math.max(0.4, platform.w - 0.36), 0.06, Math.max(0.4, platform.d - 0.42));
  deck.position.y = platform.h / 2 + 0.04;
  deck.receiveShadow = true;
  group.add(deck);

  if (platform.bouncing) {
    const pad = new THREE.Mesh(shared.bounceGeo, shared.bouncingDeckMat);
    pad.position.set(0, platform.h / 2 + 0.14, 0);
    group.add(pad);
    platform.bouncePad = pad;
  }

  if (platform.spikes) {
    [-0.46, 0, 0.46].forEach((sx) => {
      const spike = new THREE.Mesh(shared.spikeGeo, shared.spikeMat);
      spike.position.set(sx, platform.h / 2 + 0.36, 0);
      spike.castShadow = true;
      group.add(spike);
    });
  }

  return group;
}

function buildObstacleMesh(obstacle, shared) {
  const group = new THREE.Group();
  if (obstacle.type === "pushing_block" || obstacle.type === "moving_block") {
    const mat = obstacle.type === "pushing_block" ? shared.pushBlockMat : shared.movingBlockMat;
    const block = new THREE.Mesh(shared.boxGeo, mat);
    block.scale.set(obstacle.w, obstacle.h, obstacle.d);
    block.castShadow = true;
    group.add(block);

    const stripe = new THREE.Mesh(shared.boxGeo, shared.hazardStripeMat);
    stripe.scale.set(obstacle.w + 0.04, 0.16, obstacle.d + 0.04);
    group.add(stripe);
    group.position.set(obstacle.x, obstacle.y, 0);
  } else if (obstacle.type === "hammer") {
    group.position.set(obstacle.pivotX, obstacle.pivotY, 0);
    const pivotOrb = new THREE.Mesh(shared.sphereGeo, shared.hazardStripeMat);
    pivotOrb.scale.setScalar(0.16);
    group.add(pivotOrb);

    const armGroup = new THREE.Group();
    const rod = new THREE.Mesh(shared.hammerRodGeo, shared.spikeMat);
    rod.position.y = -obstacle.length / 2;
    armGroup.add(rod);

    const head = new THREE.Mesh(shared.boxGeo, shared.pushBlockMat);
    head.scale.set(0.95, 0.54, 0.65);
    head.position.y = -obstacle.length;
    head.castShadow = true;
    armGroup.add(head);

    group.add(armGroup);
    obstacle.armGroup = armGroup;
  } else if (obstacle.type === "geyser") {
    group.position.set(obstacle.x, obstacle.y, 0);
    const vent = new THREE.Mesh(shared.geyserVentGeo, shared.geyserVentMat);
    vent.position.y = 0.08;
    group.add(vent);

    const flameMat = shared.geyserFlameMat.clone();
    const flame = new THREE.Mesh(shared.geyserFlameGeo, flameMat);
    flame.position.y = 1.25;
    flame.visible = false;
    group.add(flame);
    obstacle.flameMesh = flame;
    obstacle.flameMat = flameMat;
  }
  return group;
}

function buildCoinMesh(coin, shared) {
  const group = new THREE.Group();
  group.position.set(coin.x, coin.y, 0);

  const disc = new THREE.Mesh(shared.coinGeo, shared.coinMat);
  disc.rotation.x = Math.PI / 2;
  group.add(disc);

  const rim = new THREE.Mesh(shared.coinRimGeo, shared.coinRimMat);
  group.add(rim);

  return group;
}

function buildPowerUpMesh(powerUp, shared) {
  const group = new THREE.Group();
  group.position.set(powerUp.x, powerUp.y, 0);

  const colorHex = new THREE.Color(POWER_UPS[powerUp.type].color).getHex();
  const coreMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.9,
    roughness: 0.25,
    metalness: 0.35,
  });
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65 });

  let core;
  if (powerUp.type === "shield") {
    core = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), coreMat);
  } else if (powerUp.type === "magnet") {
    core = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.1, 10, 18, Math.PI * 1.4), coreMat);
    core.rotation.z = Math.PI * 0.8;
  } else if (powerUp.type === "speed") {
    core = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.62, 5), coreMat);
    core.rotation.z = -Math.PI / 4;
  } else if (powerUp.type === "double_jump") {
    core = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), coreMat);
  } else {
    core = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 14), coreMat);
  }
  group.add(core);

  const halo = new THREE.Mesh(shared.powerHaloGeo, ringMat);
  halo.rotation.x = Math.PI / 2.6;
  group.add(halo);

  powerUp.materials = [coreMat, ringMat];
  powerUp.geometries = [core.geometry];
  return group;
}

export function buildCharacterMesh(character) {
  const root = new THREE.Group();
  const pivot = new THREE.Group();
  root.add(pivot);

  const skinColor =
    character === "skeleton"
      ? 0xe2e8f0
      : character === "lava_king"
        ? 0x3b1822
        : character === "bot"
          ? 0x94a3b8
          : 0xffc184;
  const presets = {
    boy: { tunic: 0x6c38b1, highlight: 0x8f58df, hair: 0x47294d, limb: 0x382033, shoe: 0xffcf46 },
    girl: { tunic: 0xd63b7a, highlight: 0xff74ac, hair: 0x562447, limb: 0x382033, shoe: 0xffd85a },
    ninja: { tunic: 0x1b2033, highlight: 0xe63946, hair: 0x111524, limb: 0x161a2b, shoe: 0x3b425e },
    astronaut: { tunic: 0xf1f5f9, highlight: 0x38bdf8, hair: 0x94a3b8, limb: 0xdbeafe, shoe: 0xf59e0b },
    fire_hero: { tunic: 0xdc2626, highlight: 0xfb923c, hair: 0xfde047, limb: 0x7f1d1d, shoe: 0xfacc15 },
    skeleton: { tunic: 0x221f36, highlight: 0xf1f5f9, hair: 0xe2e8f0, limb: 0xcbd5e1, shoe: 0x94a3b8 },
    lava_king: { tunic: 0x2b121b, highlight: 0xff6b1a, hair: 0xffd447, limb: 0x1f0c14, shoe: 0xff922b },
    bot: { tunic: 0x2563eb, highlight: 0x38bdf8, hair: 0x64748b, limb: 0x334155, shoe: 0xf97316 },
  };
  const pal = presets[character] || presets.boy;

  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: character === "bot" ? 0.3 : 0.55, metalness: character === "bot" ? 0.5 : 0 });
  const tunicMat = new THREE.MeshStandardMaterial({ color: pal.tunic, roughness: 0.48, metalness: character === "bot" ? 0.35 : 0 });
  const highlightMat = new THREE.MeshStandardMaterial({
    color: pal.highlight,
    roughness: 0.35,
    emissive: character === "lava_king" || character === "fire_hero" || character === "bot" ? pal.highlight : 0x000000,
    emissiveIntensity: character === "lava_king" ? 0.55 : character === "fire_hero" || character === "bot" ? 0.38 : 0,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: pal.hair,
    roughness: 0.55,
    emissive: character === "fire_hero" ? 0xf97316 : character === "lava_king" ? 0xd97706 : 0x000000,
    emissiveIntensity: character === "fire_hero" || character === "lava_king" ? 0.35 : 0,
  });
  const limbMat = new THREE.MeshStandardMaterial({ color: pal.limb, roughness: 0.6 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: pal.shoe, roughness: 0.38, metalness: 0.2 });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const darkMat = new THREE.MeshBasicMaterial({ color: 0x180e24 });
  const eyeGlowMat = new THREE.MeshBasicMaterial({
    color: character === "lava_king" ? 0xffd166 : character === "ninja" ? 0xffe066 : character === "bot" ? 0x22d3ee : 0x180e24,
  });

  const torso = new THREE.Mesh(
    character === "girl"
      ? new THREE.CylinderGeometry(0.32, 0.52, 0.84, 16)
      : character === "bot"
        ? new THREE.BoxGeometry(0.76, 0.82, 0.58)
        : new THREE.CylinderGeometry(0.38, 0.4, 0.82, 16),
    tunicMat,
  );
  torso.position.y = 0.78;
  torso.castShadow = true;
  pivot.add(torso);

  if (character === "skeleton") {
    [0.64, 0.82, 1.0].forEach((ry) => {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.34), highlightMat);
      rib.position.set(0, ry, 0.16);
      pivot.add(rib);
    });
  } else {
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.28, 0.26), highlightMat);
    chest.position.set(0, 0.94, 0.24);
    pivot.add(chest);
  }

  const head = new THREE.Mesh(
    character === "bot" ? new THREE.BoxGeometry(0.68, 0.58, 0.58) : new THREE.SphereGeometry(0.4, 20, 16),
    skinMat,
  );
  head.position.y = 1.48;
  head.castShadow = true;
  pivot.add(head);

  let ponytail = null;

  if (character === "bot") {
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.22, 0.12), darkMat);
    visor.position.set(0, 1.5, 0.29);
    pivot.add(visor);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 8), hairMat);
    stem.position.set(0, 1.92, 0);
    pivot.add(stem);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), shoeMat);
    tip.position.set(0, 2.09, 0);
    pivot.add(tip);
  } else if (character === "girl") {
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.425, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
    hairCap.position.y = 1.52;
    hairCap.rotation.x = -0.18;
    pivot.add(hairCap);
    ponytail = new THREE.Group();
    ponytail.position.set(0, 1.52, -0.38);
    const tie = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), shoeMat);
    ponytail.add(tie);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.62, 12), hairMat);
    tail.position.set(0, -0.24, -0.14);
    tail.rotation.x = -2.55;
    ponytail.add(tail);
    pivot.add(ponytail);
  } else if (character === "ninja") {
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.425, 18, 14), hairMat);
    hood.position.y = 1.48;
    pivot.add(hood);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.435, 0.435, 0.14, 18), highlightMat);
    band.position.y = 1.62;
    pivot.add(band);
    ponytail = new THREE.Group();
    ponytail.position.set(0, 1.6, -0.4);
    const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.05), highlightMat);
    ribbon.position.set(0, -0.15, -0.12);
    ribbon.rotation.x = 0.55;
    ponytail.add(ribbon);
    pivot.add(ponytail);
    const katana = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.15, 8), shoeMat);
    katana.position.set(-0.18, 1.05, -0.36);
    katana.rotation.z = -0.55;
    pivot.add(katana);
  } else if (character === "astronaut") {
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 20, 16),
      new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.34, roughness: 0.1 }),
    );
    helmet.position.y = 1.49;
    pivot.add(helmet);
    const visor = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 18, 14, -Math.PI * 0.4, Math.PI * 0.8, Math.PI * 0.2, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.45, metalness: 0.65, roughness: 0.15 }),
    );
    visor.position.set(0, 1.49, 0.07);
    visor.rotation.y = Math.PI * 0.5;
    pivot.add(visor);
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.66, 0.32), tunicMat);
    pack.position.set(0, 0.86, -0.4);
    pivot.add(pack);
  } else if (character === "fire_hero") {
    [-0.14, 0, 0.14].forEach((fx, idx) => {
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.48 - Math.abs(idx - 1) * 0.08, 8), hairMat);
      flame.position.set(fx, 1.92, 0.02);
      flame.rotation.z = -fx * 0.9;
      pivot.add(flame);
    });
    [-0.46, 0.46].forEach((sx) => {
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 10), highlightMat);
      pauldron.position.set(sx, 1.12, 0);
      pivot.add(pauldron);
    });
  } else if (character === "skeleton") {
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.25), skinMat);
    jaw.position.set(0, 1.18, 0.2);
    pivot.add(jaw);
  } else if (character === "lava_king") {
    const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.16, 12), hairMat);
    crownBase.position.y = 1.84;
    pivot.add(crownBase);
    [0, 1, 2, 3].forEach((i) => {
      const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 6), hairMat);
      spike.position.set(Math.cos(angle) * 0.28, 2.02, Math.sin(angle) * 0.28);
      pivot.add(spike);
    });
    [-0.48, 0.48].forEach((sx) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 8), highlightMat);
      horn.position.set(sx, 1.16, 0);
      horn.rotation.z = sx > 0 ? -0.55 : 0.55;
      pivot.add(horn);
    });
  } else {
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.425, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
    hairCap.position.y = 1.52;
    hairCap.rotation.x = -0.18;
    pivot.add(hairCap);
    const tuft1 = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 8), hairMat);
    tuft1.position.set(0.06, 1.94, 0.14);
    tuft1.rotation.x = 0.35;
    pivot.add(tuft1);
  }

  if (character !== "astronaut") {
    [-0.14, 0.14].forEach((ex) => {
      const eyeWhite = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 10, 10),
        character === "skeleton" || character === "lava_king" || character === "bot" ? darkMat : whiteMat,
      );
      eyeWhite.position.set(ex, 1.5, 0.35);
      pivot.add(eyeWhite);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), eyeGlowMat);
      pupil.position.set(ex, 1.5, 0.415);
      pivot.add(pupil);
    });
  }

  function makeLeg(xOffset) {
    const legGroup = new THREE.Group();
    legGroup.position.set(xOffset, 0.42, 0);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.36, 10), limbMat);
    leg.position.y = -0.16;
    legGroup.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.34), shoeMat);
    shoe.position.set(0, -0.35, 0.07);
    legGroup.add(shoe);
    pivot.add(legGroup);
    return legGroup;
  }

  function makeArm(xOffset) {
    const armGroup = new THREE.Group();
    armGroup.position.set(xOffset, 1.04, 0);
    const arm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.075, 0.42, 10),
      character === "boy" || character === "girl" || character === "fire_hero" ? skinMat : tunicMat,
    );
    arm.position.y = -0.18;
    armGroup.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), skinMat);
    hand.position.y = -0.4;
    armGroup.add(hand);
    pivot.add(armGroup);
    return armGroup;
  }

  const leftLeg = makeLeg(-0.17);
  const rightLeg = makeLeg(0.17);
  const leftArm = makeArm(-0.46);
  const rightArm = makeArm(0.46);

  const shieldBubble = new THREE.Mesh(
    new THREE.SphereGeometry(1.16, 18, 14),
    new THREE.MeshBasicMaterial({ color: 0x38e8ff, transparent: true, opacity: 0.28, wireframe: true }),
  );
  shieldBubble.position.y = 0.96;
  shieldBubble.visible = false;
  root.add(shieldBubble);

  return {
    root,
    pivot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    ponytail,
    shieldBubble,
    dispose() {
      root.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) obj.material.dispose();
      });
    },
  };
}

function computeBotInput(player, platforms, obstacles, state, diffCfg) {
  const smart = diffCfg.botSmartness;
  const maxJumpY = player.y + (state.doubleJumpTimer > 0 ? 4.4 : 2.95);
  const minTargetY = player.grounded ? player.y + 0.35 : player.y - 1.2;

  let bestPlat = null;
  let bestTargetX = 0;
  let bestScore = -Infinity;

  for (let i = 0; i < platforms.length; i += 1) {
    const p = platforms[i];
    if (!p.solid || p.secret) continue;
    if (p.y > maxJumpY || p.y < minTargetY) continue;

    // Pick safe landing spot on this slab
    let landX = p.x;
    if (p.spikes) {
      const side = player.x >= p.x ? 1 : -1;
      landX = p.x + side * Math.max(0.95, p.w * 0.34);
    }

    const dx = Math.abs(landX - player.x);
    if (dx > 5.2 && !p.bouncing) continue;

    let score = (p.y - player.y) * 18 - dx * 3.4;
    if (p.bouncing) score += 16 * smart;
    if (p.spikes) score -= 12 * (1.2 - smart * 0.5);
    if (p.falling && p.triggered) score -= 45;
    if (p.disappearing && p.triggered) score -= 45;

    // Avoid slabs with active or about-to-erupt geyser / hammer near center
    if (smart > 0.55) {
      for (let j = 0; j < obstacles.length; j += 1) {
        const obs = obstacles[j];
        if (Math.abs(obs.y - p.y) < 1.6) {
          if (obs.type === "geyser" && Math.abs(obs.x - landX) < 0.9 && obs.active) {
            score -= 35 * smart;
          }
          if (obs.type === "pushing_block" && Math.abs(obs.x - landX) < 1.1) {
            landX = clamp(p.x + (obs.x > p.x ? -1.2 : 1.2), p.x - p.w * 0.38, p.x + p.w * 0.38);
          }
        }
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestPlat = p;
      bestTargetX = landX;
    }
  }

  // Fallback: stay centered on highest nearby safe slab
  if (!bestPlat && platforms.length > 0) {
    const safe = platforms.find((p) => p.solid && p.y >= state.lavaY + 1.2) || platforms[platforms.length - 1];
    bestPlat = safe;
    bestTargetX = safe.x;
  }

  const diffX = bestTargetX - player.x;
  const deadZone = 0.24;
  const left = diffX < -deadZone;
  const right = diffX > deadZone;

  let standingPlat = null;
  if (player.grounded) {
    for (let i = 0; i < platforms.length; i += 1) {
      const p = platforms[i];
      if (p.solid && Math.abs(p.y - player.y) < 0.25 && Math.abs(player.x - p.x) <= p.w / 2 + 0.15) {
        standingPlat = p;
        break;
      }
    }
  }

  let shouldJump = false;
  if (player.grounded && bestPlat) {
    const urgentSlab = standingPlat && (standingPlat.falling || standingPlat.disappearing) && standingPlat.triggered;
    const lavaClose = player.y - state.lavaY < 2.7;
    const closeEnoughX = Math.abs(diffX) < 3.6;
    const nearEdge = standingPlat && Math.abs(player.x - standingPlat.x) > standingPlat.w * 0.32;
    const targetHigher = bestPlat.y > player.y + 0.3;

    // Jump over approaching pushing block
    let blockThreat = false;
    if (smart > 0.45) {
      for (let j = 0; j < obstacles.length; j += 1) {
        const obs = obstacles[j];
        if (obs.type === "pushing_block" && Math.abs(obs.y - (player.y + 0.5)) < 1.0 && Math.abs(obs.x - player.x) < 1.35) {
          blockThreat = true;
          break;
        }
      }
    }

    if (urgentSlab || lavaClose || blockThreat || (targetHigher && (closeEnoughX || nearEdge))) {
      shouldJump = true;
    }
  } else if (!player.grounded && state.doubleJumpTimer > 0 && !player.usedAirJump && player.vy < -1.5) {
    if (bestPlat && player.y < bestPlat.y + 0.2) shouldJump = true;
  }

  return { left, right, jump: shouldJump };
}

export default function Game3D({
  paused = false,
  freezeInput = false,
  eliminated = false,
  character = "boy",
  difficulty = "medium",
  seed = null,
  mode = "local", // "local" | "bot" | "remote"
  remoteStateRef = null,
  sound,
  onStats,
  onLiveMetrics,
  onStateSync,
  onBanner,
  onEliminated,
  onGameOver,
  controlsRef,
}) {
  const containerRef = useRef(null);
  const pausedRef = useRef(paused);
  const freezeRef = useRef(freezeInput || eliminated);
  const characterRef = useRef(character);
  const callbacks = useRef({ onStats, onLiveMetrics, onStateSync, onBanner, onEliminated, onGameOver, sound });
  const keys = useRef({ left: false, right: false, jump: false, jumpPressed: false });

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    freezeRef.current = freezeInput || eliminated;
  }, [freezeInput, eliminated]);

  useEffect(() => {
    characterRef.current = character;
  }, [character]);

  useEffect(() => {
    callbacks.current = { onStats, onLiveMetrics, onStateSync, onBanner, onEliminated, onGameOver, sound };
  }, [onStats, onLiveMetrics, onStateSync, onBanner, onEliminated, onGameOver, sound]);

  useEffect(() => {
    if (!controlsRef) return undefined;
    controlsRef.current = {
      press(action) {
        if (action === "jump" && !keys.current.jump) keys.current.jumpPressed = true;
        keys.current[action] = true;
      },
      release(action) {
        keys.current[action] = false;
      },
    };
    return () => {
      controlsRef.current = null;
    };
  }, [controlsRef]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const diffCfg = DIFFICULTIES[difficulty] || DIFFICULTIES.medium;
    const worldSeed = seed ?? Math.floor(Math.random() * 100000);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x160c27);
    scene.fog = new THREE.FogExp2(0x1a0d29, 0.022);

    const camera = new THREE.PerspectiveCamera(
      48,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      140,
    );
    camera.position.set(0, 4.4, 17.5);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    } catch {
      renderer = new THREE.WebGLRenderer({ antialias: false });
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const hemiLight = new THREE.HemisphereLight(0xd9b3ff, 0x4b1826, 0.95);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfff1d6, 1.35);
    dirLight.position.set(8, 16, 12);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    dirLight.shadow.camera.near = 1;
    dirLight.shadow.camera.far = 50;
    dirLight.shadow.camera.left = -16;
    dirLight.shadow.camera.right = 16;
    dirLight.shadow.camera.top = 18;
    dirLight.shadow.camera.bottom = -18;
    scene.add(dirLight);
    scene.add(dirLight.target);

    const lavaLight = new THREE.PointLight(0xff5518, 28, 28, 1.4);
    lavaLight.position.set(0, 0, 2);
    scene.add(lavaLight);

    const shared = {
      boxGeo: new THREE.BoxGeometry(1, 1, 1),
      spikeGeo: new THREE.ConeGeometry(0.22, 0.64, 6),
      bounceGeo: new THREE.CylinderGeometry(0.65, 0.72, 0.16, 16),
      hammerRodGeo: new THREE.CylinderGeometry(0.06, 0.06, 2.2, 8),
      geyserVentGeo: new THREE.CylinderGeometry(0.32, 0.44, 0.18, 12),
      geyserFlameGeo: new THREE.CylinderGeometry(0.18, 0.36, 2.4, 12),
      coinGeo: new THREE.CylinderGeometry(0.36, 0.36, 0.1, 20),
      coinRimGeo: new THREE.TorusGeometry(0.36, 0.045, 8, 20),
      powerHaloGeo: new THREE.TorusGeometry(0.5, 0.035, 8, 24),
      sphereGeo: new THREE.SphereGeometry(1, 12, 10),
      rockBodyMat: new THREE.MeshStandardMaterial({ color: 0x3b2646, roughness: 0.78 }),
      rockCapMat: new THREE.MeshStandardMaterial({ color: 0x8b6b96, roughness: 0.55 }),
      goldDeckMat: new THREE.MeshStandardMaterial({ color: 0xe3be6b, roughness: 0.45 }),
      movingBodyMat: new THREE.MeshStandardMaterial({ color: 0x2d2a5a, roughness: 0.6 }),
      movingCapMat: new THREE.MeshStandardMaterial({ color: 0x6280d8, roughness: 0.4, emissive: 0x1b2b66 }),
      movingDeckMat: new THREE.MeshStandardMaterial({ color: 0x99d6ff, roughness: 0.35, emissive: 0x224c78 }),
      fallingBodyMat: new THREE.MeshStandardMaterial({ color: 0x6b3416, roughness: 0.8 }),
      fallingCapMat: new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.5 }),
      fallingDeckMat: new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.45 }),
      disappearingBodyMat: new THREE.MeshStandardMaterial({ color: 0x3b1f6e, transparent: true, opacity: 0.86, roughness: 0.4 }),
      disappearingCapMat: new THREE.MeshStandardMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.92, emissive: 0x4c1d95 }),
      bouncingBodyMat: new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.5 }),
      bouncingCapMat: new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.4 }),
      bouncingDeckMat: new THREE.MeshStandardMaterial({ color: 0x6ee7b7, emissive: 0x059669, emissiveIntensity: 0.5, roughness: 0.3 }),
      pushBlockMat: new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.45, emissive: 0x450a0a }),
      movingBlockMat: new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.45, emissive: 0x431407 }),
      hazardStripeMat: new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xb45309, emissiveIntensity: 0.35 }),
      geyserVentMat: new THREE.MeshStandardMaterial({ color: 0x451a03, emissive: 0xea580c, emissiveIntensity: 0.45 }),
      geyserFlameMat: new THREE.MeshStandardMaterial({
        color: 0xffb703,
        emissive: 0xff4800,
        emissiveIntensity: 1.25,
        transparent: true,
        opacity: 0.9,
      }),
      spikeMat: new THREE.MeshStandardMaterial({ color: 0xf4ecf7, roughness: 0.28, metalness: 0.45 }),
      coinMat: new THREE.MeshStandardMaterial({ color: 0xffcf3d, roughness: 0.25, metalness: 0.65, emissive: 0x6e4300 }),
      coinRimMat: new THREE.MeshStandardMaterial({ color: 0xfff09a, roughness: 0.2, metalness: 0.75, emissive: 0x7a5100 }),
      lavaBubbleMat: new THREE.MeshStandardMaterial({
        color: 0xffc83b,
        emissive: 0xff6218,
        emissiveIntensity: 0.95,
        roughness: 0.25,
      }),
      lavaDropMat: new THREE.MeshStandardMaterial({
        color: 0xfff08a,
        emissive: 0xff5a14,
        emissiveIntensity: 1.2,
        roughness: 0.2,
      }),
    };

    const cavernGroup = new THREE.Group();
    const backWallGeo = new THREE.PlaneGeometry(54, 120);
    const backWallMat = new THREE.MeshStandardMaterial({ color: 0x221032, roughness: 0.92 });
    const backWall = new THREE.Mesh(backWallGeo, backWallMat);
    backWall.position.set(0, 20, -14);
    cavernGroup.add(backWall);

    const pillarGeo = new THREE.BoxGeometry(3.2, 120, 4.5);
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x2a1439, roughness: 0.88 });
    [-13.5, 13.5].forEach((px) => {
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.set(px, 20, -2.5);
      cavernGroup.add(pillar);
    });

    const chevronMat = new THREE.MeshBasicMaterial({ color: 0xff6b30, transparent: true, opacity: 0.22 });
    const chevronGeo = new THREE.TorusGeometry(0.7, 0.08, 6, 3);
    const chevrons = [];
    for (let i = 0; i < 16; i += 1) {
      const ch = new THREE.Mesh(chevronGeo, chevronMat);
      ch.position.set((i % 2 === 0 ? -1 : 1) * (8.5 + (i % 3) * 1.1), i * 5 - 10, -8 - (i % 3) * 1.5);
      ch.rotation.z = Math.PI / 2;
      cavernGroup.add(ch);
      chevrons.push(ch);
    }
    scene.add(cavernGroup);

    const lavaGeo = new THREE.PlaneGeometry(46, 30, 44, 24);
    lavaGeo.rotateX(-Math.PI / 2);
    const lavaBasePositions = new Float32Array(lavaGeo.attributes.position.array);
    const lavaColors = new Float32Array(lavaGeo.attributes.position.count * 3);
    lavaGeo.setAttribute("color", new THREE.BufferAttribute(lavaColors, 3));
    const lavaMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      emissive: 0xff3b0d,
      emissiveIntensity: 0.65,
      roughness: 0.32,
      metalness: 0.1,
    });
    const lavaMesh = new THREE.Mesh(lavaGeo, lavaMat);
    lavaMesh.position.set(0, -2.2, -1);
    scene.add(lavaMesh);

    const lavaDepthMat = new THREE.MeshBasicMaterial({ color: 0x991928 });
    const lavaDepthMesh = new THREE.Mesh(new THREE.BoxGeometry(46, 18, 30), lavaDepthMat);
    lavaDepthMesh.position.set(0, -9.2, 0);
    lavaMesh.add(lavaDepthMesh);

    const playerModel = buildCharacterMesh(characterRef.current);
    scene.add(playerModel.root);

    const shadowGeo = new THREE.CircleGeometry(0.48, 20);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x0d0618, transparent: true, opacity: 0.45 });
    const dropShadow = new THREE.Mesh(shadowGeo, shadowMat);
    scene.add(dropShadow);

    const platforms = [makePlatform(0, 0, 0, 8.8, { seed: worldSeed })];
    const obstacles = [];
    const coins = [];
    const powerUps = [];
    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    let genY = 2.0;
    let nextId = 1;
    let powerUpCounter = 0;

    function addObstacleForPlatform(platform, id) {
      if (id < 3 || platform.secret || platform.spikes || platform.bouncing || platform.falling || platform.disappearing) return;
      const roll = seededNoise(id * 29, worldSeed);
      if (roll > diffCfg.hazardChance) return;

      const kindRoll = seededNoise(id * 37, worldSeed);
      let obs = null;

      if (kindRoll < 0.28 && platform.w >= 3.2) {
        // 1. Pushing Block sweeping across the platform
        obs = {
          id: id * 10 + 1,
          type: "pushing_block",
          platformId: platform.id,
          baseX: platform.x,
          x: platform.x,
          prevX: platform.x,
          y: platform.y + 0.5,
          w: 0.96,
          h: 0.92,
          d: 1.25,
          range: Math.max(0.75, platform.w * 0.34),
          speed: difficulty === "hard" ? 2.1 : difficulty === "medium" ? 1.55 : 1.15,
          phase: seededNoise(id * 41, worldSeed) * Math.PI * 2,
          mesh: null,
        };
      } else if (kindRoll < 0.52) {
        // 2. Moving Block hovering between slabs
        obs = {
          id: id * 10 + 2,
          type: "moving_block",
          baseX: platform.x,
          x: platform.x,
          prevX: platform.x,
          y: platform.y + 1.28,
          w: 1.05,
          h: 0.68,
          d: 1.1,
          range: 2.2,
          speed: difficulty === "hard" ? 2.4 : 1.7,
          phase: seededNoise(id * 43, worldSeed) * Math.PI * 2,
          mesh: null,
        };
      } else if (kindRoll < 0.76) {
        // 6. Swinging Hammer suspended above platform
        obs = {
          id: id * 10 + 3,
          type: "hammer",
          pivotX: platform.x,
          pivotY: platform.y + 2.85,
          length: 2.15,
          headX: platform.x,
          headY: platform.y + 0.7,
          y: platform.y + 0.7,
          speed: difficulty === "hard" ? 2.6 : difficulty === "medium" ? 2.0 : 1.45,
          phase: seededNoise(id * 47, worldSeed) * Math.PI * 2,
          armGroup: null,
          mesh: null,
        };
      } else {
        // 7. Fire Geyser erupting on schedule
        obs = {
          id: id * 10 + 4,
          type: "geyser",
          x: platform.x + (seededNoise(id * 53, worldSeed) - 0.5) * (platform.w * 0.35),
          y: platform.y,
          period: difficulty === "hard" ? 2.8 : difficulty === "medium" ? 3.4 : 4.2,
          phase: seededNoise(id * 59, worldSeed) * 3.0,
          active: false,
          warning: false,
          flameMesh: null,
          flameMat: null,
          mesh: null,
        };
      }

      if (obs) {
        obs.mesh = buildObstacleMesh(obs, shared);
        worldGroup.add(obs.mesh);
        obstacles.push(obs);
      }
    }

    function spawnPlatformRow(id, y) {
      const prev = platforms[platforms.length - 1];
      const platform = makeReachablePlatform(prev, id, y, diffCfg, worldSeed);
      platform.mesh = buildPlatformMesh(platform, shared);
      worldGroup.add(platform.mesh);
      platforms.push(platform);

      addObstacleForPlatform(platform, id);

      if (id >= 6 && id % 9 === 0) {
        const sideDir = platform.x > 0 ? -1 : 1;
        const secretX = clamp(platform.x + sideDir * 3.8, -ARENA_HALF_W + 1.8, ARENA_HALF_W - 1.8);
        if (Math.abs(secretX - platform.x) > 2.6) {
          const secretPlat = makePlatform(id * 1000 + 7, secretX, y + 0.3, 2.8, { secret: true, seed: worldSeed });
          secretPlat.mesh = buildPlatformMesh(secretPlat, shared);
          worldGroup.add(secretPlat.mesh);
          platforms.push(secretPlat);
          const secretCoin = { id: secretPlat.id, x: secretX, y: y + 1.15, collected: false, mesh: null };
          secretCoin.mesh = buildCoinMesh(secretCoin, shared);
          worldGroup.add(secretCoin.mesh);
          coins.push(secretCoin);
        }
      }

      if (id >= 3 && id % 5 === 0) {
        const type = POWER_UP_ORDER[powerUpCounter % POWER_UP_ORDER.length];
        powerUpCounter += 1;
        const pu = { id: id * 100 + 1, type, x: platform.x, y: y + 0.92, collected: false, mesh: null, materials: [], geometries: [] };
        pu.mesh = buildPowerUpMesh(pu, shared);
        worldGroup.add(pu.mesh);
        powerUps.push(pu);
      } else if (!platform.spikes && !platform.moving) {
        const coin = { id, x: platform.x, y: y + 0.85, collected: false, mesh: null };
        coin.mesh = buildCoinMesh(coin, shared);
        worldGroup.add(coin.mesh);
        coins.push(coin);
      }
    }

    platforms[0].mesh = buildPlatformMesh(platforms[0], shared);
    worldGroup.add(platforms[0].mesh);

    while (genY < 32) {
      spawnPlatformRow(nextId, genY);
      genY += diffCfg.gapBase + seededNoise(nextId * 7, worldSeed) * diffCfg.gapRange;
      nextId += 1;
    }

    const fxGroup = new THREE.Group();
    scene.add(fxGroup);

    const player = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      grounded: true,
      coyote: 0.1,
      facing: 1,
      yaw: 0.72,
      usedAirJump: false,
    };

    const state = {
      elapsed: 0,
      coins: 0,
      score: 0,
      cameraY: 0,
      lavaY: -2.2,
      highestPlatformId: 0,
      highestPlatformY: 0,
      maxHeight: 0,
      hasShield: false,
      extraLives: 0,
      magnetTimer: 0,
      speedTimer: 0,
      doubleJumpTimer: 0,
      invulnTimer: 0,
      particles: [],
      lavaBubbles: [],
      lavaDrops: [],
      bubbleTimer: 0,
      dropTimer: 0,
      pendingJumps: 0,
      pendingCoins: 0,
      pendingSecrets: 0,
      pendingTime: 0,
      botThinkTimer: 0,
      botControls: { left: false, right: false, jump: false, jumpPressed: false },
    };

    let frame;
    let previous = performance.now();
    let statClock = 0;
    let gameEnded = false;

    function spawnParticle(x, y, z, vx, vy, vz, colorHex, size, life) {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(shared.sphereGeo, mat);
      mesh.position.set(x, y, z);
      mesh.scale.setScalar(size);
      fxGroup.add(mesh);
      state.particles.push({ mesh, mat, vx, vy, vz, size, life, maxLife: life });
    }

    function emitBurst(x, y, colorHex, count = 7) {
      for (let i = 0; i < count; i += 1) {
        spawnParticle(
          x,
          y,
          (Math.random() - 0.5) * 0.4,
          (Math.random() - 0.5) * 4.2,
          1.6 + Math.random() * 3.0,
          (Math.random() - 0.5) * 2.2,
          colorHex,
          0.09 + Math.random() * 0.08,
          0.38 + Math.random() * 0.24,
        );
      }
    }

    function finishRun() {
      gameEnded = true;
      flushMetrics();
      const summary = {
        score: state.score,
        coins: state.coins,
        time: state.elapsed,
        height: Math.floor(state.maxHeight * METRES_PER_UNIT),
      };
      if (mode !== "bot") callbacks.current.sound?.("lose");
      if (callbacks.current.onEliminated) {
        callbacks.current.onEliminated(summary);
      } else {
        callbacks.current.onGameOver?.(summary);
      }
    }

    function tryEmergencySave(cause) {
      if (state.invulnTimer > 0) return true;
      if (state.hasShield) {
        state.hasShield = false;
        state.invulnTimer = 1.4;
        player.vy = JUMP_VY * 1.18;
        player.y = Math.max(player.y, state.lavaY + 1.0);
        if (mode !== "bot") callbacks.current.sound?.("shieldBreak");
        callbacks.current.onBanner?.("LAVA SHIELD SAVED YOU!");
        emitBurst(player.x, player.y + 0.8, 0x38e8ff, 16);
        return true;
      }
      if (state.extraLives > 0) {
        state.extraLives -= 1;
        state.invulnTimer = 1.6;
        player.vy = JUMP_VY * 1.25;
        player.y = Math.max(player.y, state.lavaY + 1.4);
        if (mode !== "bot") callbacks.current.sound?.("shieldBreak");
        callbacks.current.onBanner?.(`EXTRA LIFE SAVED YOU FROM ${cause}!`);
        emitBurst(player.x, player.y + 0.8, 0xfb7185, 18);
        return true;
      }
      return false;
    }

    function setKey(event, down) {
      if (mode !== "local") return;
      const code = event.code;
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "Space", "KeyA", "KeyD", "KeyW"].includes(code)) {
        event.preventDefault();
      }
      if (code === "ArrowLeft" || code === "KeyA") keys.current.left = down;
      if (code === "ArrowRight" || code === "KeyD") keys.current.right = down;
      if (code === "ArrowUp" || code === "KeyW" || code === "Space") {
        if (down && !keys.current.jump) keys.current.jumpPressed = true;
        keys.current.jump = down;
      }
    }

    function flushMetrics() {
      if (mode !== "local") return;
      const heightMetres = Math.floor(state.maxHeight * METRES_PER_UNIT);
      if (state.pendingJumps || state.pendingCoins || state.pendingSecrets || state.pendingTime >= 0.4) {
        callbacks.current.onLiveMetrics?.({
          jumps: state.pendingJumps,
          coins: state.pendingCoins,
          secrets: state.pendingSecrets,
          elapsedStep: state.pendingTime,
          time: state.elapsed,
          height: heightMetres,
        });
        state.pendingJumps = 0;
        state.pendingCoins = 0;
        state.pendingSecrets = 0;
        state.pendingTime = 0;
      }
    }

    function updateLavaEffects(dt) {
      if (Math.random() < dt * 16) {
        spawnParticle(
          (Math.random() - 0.5) * 24,
          state.lavaY + 0.2,
          (Math.random() - 0.5) * 8,
          (Math.random() - 0.5) * 1.1,
          1.4 + Math.random() * 2.8,
          (Math.random() - 0.5) * 1.1,
          0xff9b38,
          0.07 + Math.random() * 0.08,
          0.7 + Math.random() * 0.7,
        );
      }

      for (let i = state.particles.length - 1; i >= 0; i -= 1) {
        const p = state.particles[i];
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.vy -= 5.2 * dt;
        p.life -= dt;
        if (p.life <= 0) {
          fxGroup.remove(p.mesh);
          p.mat.dispose();
          state.particles.splice(i, 1);
        } else {
          const alpha = clamp(p.life / p.maxLife, 0, 1);
          p.mat.opacity = alpha;
          p.mesh.scale.setScalar(p.size * alpha);
        }
      }

      state.bubbleTimer -= dt;
      if (state.bubbleTimer <= 0 && state.lavaBubbles.length < 18) {
        state.bubbleTimer = 0.08 + Math.random() * 0.12;
        const mesh = new THREE.Mesh(shared.sphereGeo, shared.lavaBubbleMat);
        const bx = (Math.random() - 0.5) * 24;
        const bz = -6 + Math.random() * 9.5;
        mesh.position.set(bx, state.lavaY, bz);
        mesh.scale.setScalar(0.05);
        fxGroup.add(mesh);
        state.lavaBubbles.push({
          mesh,
          x: bx,
          z: bz,
          maxRadius: 0.25 + Math.random() * 0.36,
          age: 0,
          duration: 0.55 + Math.random() * 0.5,
          popped: false,
        });
      }

      for (let i = state.lavaBubbles.length - 1; i >= 0; i -= 1) {
        const b = state.lavaBubbles[i];
        b.age += dt;
        const progress = clamp(b.age / b.duration, 0, 1);
        const waveY = state.lavaY + getLavaWave(b.x, b.z, state.elapsed);
        if (progress < 0.78) {
          const swell = Math.sin((progress / 0.78) * (Math.PI / 2));
          const r = b.maxRadius * (0.25 + 0.75 * swell);
          b.mesh.position.set(b.x, waveY + r * 0.25, b.z);
          b.mesh.scale.set(r, r * 0.88, r);
        } else {
          if (!b.popped) {
            b.popped = true;
            const burstCount = 2 + Math.floor(Math.random() * 3);
            for (let k = 0; k < burstCount; k += 1) {
              const dropMesh = new THREE.Mesh(shared.sphereGeo, shared.lavaDropMat);
              const radius = 0.09 + Math.random() * 0.12;
              dropMesh.position.set(b.x, waveY + 0.1, b.z);
              dropMesh.scale.setScalar(radius);
              fxGroup.add(dropMesh);
              state.lavaDrops.push({
                mesh: dropMesh,
                vx: (Math.random() - 0.5) * 3.2,
                vy: 4.5 + Math.random() * 4.4,
                vz: (Math.random() - 0.5) * 2.2,
                radius,
                life: 0.9,
              });
            }
          }
          const popScale = b.maxRadius * (1 + ((progress - 0.78) / 0.22) * 0.5);
          b.mesh.position.set(b.x, waveY, b.z);
          b.mesh.scale.set(popScale, Math.max(0.02, b.maxRadius * (1 - (progress - 0.78) / 0.22)), popScale);
        }
        if (b.age >= b.duration) {
          fxGroup.remove(b.mesh);
          state.lavaBubbles.splice(i, 1);
        }
      }

      state.dropTimer -= dt;
      if (state.dropTimer <= 0) {
        state.dropTimer = 0.14 + Math.random() * 0.22;
        const dx = (Math.random() - 0.5) * 22;
        const dz = -4 + Math.random() * 7;
        const radius = 0.13 + Math.random() * 0.14;
        const dropMesh = new THREE.Mesh(shared.sphereGeo, shared.lavaDropMat);
        dropMesh.position.set(dx, state.lavaY + 0.1, dz);
        dropMesh.scale.setScalar(radius);
        fxGroup.add(dropMesh);
        state.lavaDrops.push({
          mesh: dropMesh,
          vx: (Math.random() - 0.5) * 2.5,
          vy: 5.8 + Math.random() * 5.0,
          vz: (Math.random() - 0.5) * 1.8,
          radius,
          life: 1.05,
        });
      }

      for (let i = state.lavaDrops.length - 1; i >= 0; i -= 1) {
        const d = state.lavaDrops[i];
        d.mesh.position.x += d.vx * dt;
        d.mesh.position.y += d.vy * dt;
        d.mesh.position.z += d.vz * dt;
        d.vy -= 17.5 * dt;
        d.life -= dt;
        const stretch = 1 + Math.min(0.6, Math.abs(d.vy) / 14);
        d.mesh.scale.set(d.radius / Math.sqrt(stretch), d.radius * stretch, d.radius / Math.sqrt(stretch));
        if (d.life <= 0 || (d.vy < 0 && d.mesh.position.y < state.lavaY - 0.2)) {
          fxGroup.remove(d.mesh);
          state.lavaDrops.splice(i, 1);
        }
      }
    }

    function updateObstacles(dt, checkCollisions) {
      obstacles.forEach((obs) => {
        if (obs.type === "pushing_block" || obs.type === "moving_block") {
          obs.prevX = obs.x;
          obs.x = obs.baseX + Math.sin(state.elapsed * obs.speed + obs.phase) * obs.range;
          obs.mesh.position.x = obs.x;

          if (checkCollisions) {
            const dx = player.x - obs.x;
            const dy = player.y + 0.72 - obs.y;
            const overlapX = obs.w / 2 + 0.36 - Math.abs(dx);
            const overlapY = obs.h / 2 + 0.65 - Math.abs(dy);
            if (overlapX > 0 && overlapY > 0) {
              const pushDir = dx >= 0 ? 1 : -1;
              const moveVel = (obs.x - obs.prevX) / Math.max(dt, 0.001);
              player.x = clamp(obs.x + pushDir * (obs.w / 2 + 0.39), -ARENA_HALF_W + 0.5, ARENA_HALF_W - 0.5);
              player.vx = moveVel * 1.15 + pushDir * 3.8;
            }
          }
        } else if (obs.type === "hammer") {
          const angle = Math.sin(state.elapsed * obs.speed + obs.phase) * 1.15;
          obs.armGroup.rotation.z = angle;
          obs.headX = obs.pivotX + Math.sin(angle) * obs.length;
          obs.headY = obs.pivotY - Math.cos(angle) * obs.length;

          if (checkCollisions) {
            const dx = player.x - obs.headX;
            const dy = player.y + 0.85 - obs.headY;
            if (dx * dx + dy * dy < 0.78 * 0.78) {
              if (!tryEmergencySave("SWINGING HAMMER")) {
                finishRun();
              } else {
                player.vx = (dx >= 0 ? 1 : -1) * 7.5;
              }
            }
          }
        } else if (obs.type === "geyser") {
          const cycle = (state.elapsed + obs.phase) % obs.period;
          const warnStart = obs.period - 1.85;
          const eruptStart = obs.period - 1.1;
          obs.warning = cycle >= warnStart && cycle < eruptStart;
          obs.active = cycle >= eruptStart;

          if (obs.active) {
            obs.flameMesh.visible = true;
            const pulse = 0.85 + Math.sin(state.elapsed * 28) * 0.15;
            obs.flameMesh.scale.set(pulse, 1, pulse);
            obs.flameMat.opacity = 0.88;
            if (checkCollisions) {
              if (Math.abs(player.x - obs.x) < 0.45 && player.y >= obs.y - 0.2 && player.y <= obs.y + 2.35) {
                if (!tryEmergencySave("FIRE GEYSER")) {
                  finishRun();
                }
              }
            }
          } else if (obs.warning) {
            obs.flameMesh.visible = true;
            obs.flameMesh.scale.set(0.5, 0.18, 0.5);
            obs.flameMat.opacity = 0.45;
          } else {
            obs.flameMesh.visible = false;
          }
        }
      });
    }

    function update(dt) {
      if (mode === "remote") {
        state.elapsed += dt;
        const remote = remoteStateRef?.current;
        if (remote) {
          player.x += (remote.x - player.x) * Math.min(1, dt * 16);
          player.y += (remote.y - player.y) * Math.min(1, dt * 16);
          player.vx = remote.vx || 0;
          player.vy = remote.vy || 0;
          player.facing = remote.facing || 1;
          player.grounded = remote.grounded ?? true;
          state.lavaY += ((remote.lavaY ?? state.lavaY) - state.lavaY) * Math.min(1, dt * 12);
          state.score = remote.score || 0;
          state.coins = remote.coins || 0;
          state.maxHeight = Math.max(state.maxHeight, remote.maxHeight || 0);
          state.hasShield = Boolean(remote.hasShield);
          state.extraLives = remote.extraLives || 0;
          state.cameraY += (Math.max(0, player.y - 1.6) - state.cameraY) * Math.min(1, dt * 6);
        }
        while (genY < state.cameraY + 26) {
          spawnPlatformRow(nextId, genY);
          genY += diffCfg.gapBase + seededNoise(nextId * 7, worldSeed) * diffCfg.gapRange;
          nextId += 1;
        }
        platforms.forEach((platform) => {
          if (platform.moving) {
            platform.x = platform.baseX + Math.sin(state.elapsed * 1.35 + platform.phase) * PLATFORM_MOVE_RANGE;
            platform.mesh.position.x = platform.x;
          }
        });
        updateObstacles(dt, false);
        updateLavaEffects(dt);
        return;
      }

      state.elapsed += dt;
      state.pendingTime += dt;
      state.magnetTimer = Math.max(0, state.magnetTimer - dt);
      state.speedTimer = Math.max(0, state.speedTimer - dt);
      state.doubleJumpTimer = Math.max(0, state.doubleJumpTimer - dt);
      state.invulnTimer = Math.max(0, state.invulnTimer - dt);

      let input = keys.current;
      if (mode === "bot") {
        state.botThinkTimer -= dt;
        if (state.botThinkTimer <= 0) {
          state.botThinkTimer = diffCfg.botThinkInterval;
          const nextBot = computeBotInput(player, platforms, obstacles, state, diffCfg);
          if (nextBot.jump && !state.botControls.jump) state.botControls.jumpPressed = true;
          state.botControls.left = nextBot.left;
          state.botControls.right = nextBot.right;
          state.botControls.jump = nextBot.jump;
        }
        input = state.botControls;
      }

      const difficultyScale = Math.min(1.9, 1 + state.elapsed / 65);
      const speedMult = (state.speedTimer > 0 ? 1.45 : 1) * (mode === "bot" ? diffCfg.botSpeedMult : 1);
      const direction = Number(input.right) - Number(input.left);
      const acceleration = (player.grounded ? 48 : 28) * speedMult;
      player.vx += direction * acceleration * dt;
      if (!direction) player.vx *= Math.pow(player.grounded ? 0.0004 : 0.08, dt);
      player.vx = clamp(player.vx, -8.6 * speedMult, 8.6 * speedMult);
      if (direction) player.facing = direction;

      if (state.speedTimer > 0 && Math.abs(player.vx) > 2 && Math.random() < dt * 18) {
        spawnParticle(player.x, player.y + 0.35, 0, -player.vx * 0.2, 0.4, 0, 0xa3e635, 0.08, 0.28);
      }

      player.coyote = player.grounded ? 0.1 : Math.max(0, player.coyote - dt);
      if (input.jumpPressed && player.coyote > 0) {
        player.vy = JUMP_VY;
        player.grounded = false;
        player.coyote = 0;
        player.usedAirJump = false;
        state.pendingJumps += 1;
        if (mode !== "bot") callbacks.current.sound?.("jump");
        emitBurst(player.x, player.y + 0.1, 0xffe09a, 7);
      } else if (input.jumpPressed && state.doubleJumpTimer > 0 && !player.grounded && !player.usedAirJump) {
        player.vy = JUMP_VY * 0.96;
        player.usedAirJump = true;
        state.pendingJumps += 1;
        if (mode !== "bot") callbacks.current.sound?.("doubleJump");
        emitBurst(player.x, player.y + 0.1, 0x60a5fa, 10);
      }
      input.jumpPressed = false;
      if (!input.jump && player.vy > 6.2) player.vy -= GRAVITY * 1.45 * dt;

      const oldBottom = player.y;
      player.vy -= GRAVITY * dt;
      player.x += player.vx * dt;
      player.y += player.vy * dt;
      player.x = clamp(player.x, -ARENA_HALF_W + 0.5, ARENA_HALF_W - 0.5);
      player.grounded = false;

      const fallDelay = difficulty === "hard" ? 0.5 : difficulty === "medium" ? 0.72 : 1.0;
      const vanishDelay = difficulty === "hard" ? 0.75 : difficulty === "medium" ? 1.05 : 1.35;

      platforms.forEach((platform) => {
        if (platform.moving) {
          platform.x = platform.baseX + Math.sin(state.elapsed * 1.35 + platform.phase) * PLATFORM_MOVE_RANGE;
          platform.mesh.position.x = platform.x;
        }

        // 3. Falling Platform behavior
        if (platform.falling && platform.triggered) {
          platform.triggerTimer += dt;
          if (platform.triggerTimer < fallDelay) {
            platform.mesh.position.x = platform.x + Math.sin(state.elapsed * 45) * 0.07;
          } else {
            platform.fallVy += 22 * dt;
            platform.y -= platform.fallVy * dt;
            platform.mesh.position.y = platform.y - platform.h / 2;
            if (platform.y < state.lavaY - 4) platform.solid = false;
          }
        }

        // 4. Disappearing Platform behavior
        if (platform.disappearing) {
          if (platform.triggered && platform.solid) {
            platform.triggerTimer += dt;
            const pulse = 0.35 + Math.abs(Math.sin(state.elapsed * 18)) * 0.55;
            platform.materials.forEach((m) => {
              m.opacity = pulse;
            });
            if (platform.triggerTimer >= vanishDelay) {
              platform.solid = false;
              platform.mesh.visible = false;
              platform.respawnTimer = 2.8;
            }
          } else if (!platform.solid) {
            platform.respawnTimer -= dt;
            if (platform.respawnTimer <= 0) {
              platform.solid = true;
              platform.triggered = false;
              platform.triggerTimer = 0;
              platform.mesh.visible = true;
              platform.materials.forEach((m) => {
                m.opacity = 0.88;
              });
            }
          }
        }

        if (!platform.solid) return;

        const halfW = platform.w / 2;
        const hitX = player.x + 0.34 > platform.x - halfW && player.x - 0.34 < platform.x + halfW;
        if (player.vy <= 0 && hitX && oldBottom >= platform.y - 0.24 && player.y <= platform.y) {
          if (platform.spikes && Math.abs(player.x - platform.x) < 0.72) {
            if (!tryEmergencySave("SPIKES")) {
              finishRun();
            }
            return;
          }

          player.y = platform.y;

          // 8. Bouncing Platform launches higher!
          if (platform.bouncing) {
            player.vy = JUMP_VY * 1.5;
            player.grounded = false;
            player.usedAirJump = false;
            if (mode !== "bot") callbacks.current.sound?.("doubleJump");
            emitBurst(player.x, platform.y + 0.2, 0x6ee7b7, 12);
            if (platform.bouncePad) {
              platform.bouncePad.scale.set(1.2, 0.5, 1.2);
              setTimeout(() => {
                if (platform.bouncePad) platform.bouncePad.scale.set(1, 1, 1);
              }, 160);
            }
          } else {
            player.vy = 0;
            player.grounded = true;
            player.usedAirJump = false;
          }

          if ((platform.falling || platform.disappearing) && !platform.triggered) {
            platform.triggered = true;
            platform.triggerTimer = 0;
          }

          if (platform.secret && !platform.discovered) {
            platform.discovered = true;
            platform.materials.forEach((mat) => {
              mat.opacity = 1;
              mat.transparent = false;
              mat.emissiveIntensity = 0.85;
            });
            state.coins += 3;
            state.pendingCoins += 3;
            state.pendingSecrets += 1;
            if (mode !== "bot") callbacks.current.sound?.("secret");
            callbacks.current.onBanner?.("SECRET PLATFORM DISCOVERED! +3 COINS");
            emitBurst(platform.x, platform.y + 0.2, 0xe879f9, 18);
          }

          if (!platform.secret && platform.id > state.highestPlatformId) {
            state.highestPlatformId = platform.id;
            state.highestPlatformY = Math.max(state.highestPlatformY, platform.y);
          }
          if (platform.moving) {
            player.x += Math.cos(state.elapsed * 1.35 + platform.phase) * PLATFORM_MOVE_RANGE * 1.35 * dt;
          }
        }
      });

      if (gameEnded) return;
      updateObstacles(dt, true);
      if (gameEnded) return;

      coins.forEach((coin) => {
        if (coin.collected) return;
        const dx = player.x - coin.x;
        const dy = player.y + 0.85 - coin.y;
        const distSq = dx * dx + dy * dy;
        if (state.magnetTimer > 0 && distSq < 7.8 * 7.8 && distSq > 0.01) {
          const dist = Math.sqrt(distSq);
          const pull = 15 * dt;
          coin.x += (dx / dist) * pull;
          coin.y += (dy / dist) * pull;
          coin.mesh.position.set(coin.x, coin.y, 0);
        }
        if (distSq < 0.95 * 0.95) {
          coin.collected = true;
          coin.mesh.visible = false;
          state.coins += 1;
          state.pendingCoins += 1;
          if (mode !== "bot") callbacks.current.sound?.("coin");
          emitBurst(coin.x, coin.y, 0xffd53b, 12);
        }
      });

      powerUps.forEach((pu) => {
        if (pu.collected) return;
        const dx = player.x - pu.x;
        const dy = player.y + 0.85 - pu.y;
        if (dx * dx + dy * dy < 1.05 * 1.05) {
          pu.collected = true;
          pu.mesh.visible = false;
          const info = POWER_UPS[pu.type];
          if (mode !== "bot") callbacks.current.sound?.("powerup");
          callbacks.current.onBanner?.(`${info.label.toUpperCase()} ACTIVATED!`);
          emitBurst(pu.x, pu.y, new THREE.Color(info.color).getHex(), 14);
          if (pu.type === "shield") state.hasShield = true;
          else if (pu.type === "magnet") state.magnetTimer = info.duration;
          else if (pu.type === "speed") state.speedTimer = info.duration;
          else if (pu.type === "double_jump") state.doubleJumpTimer = info.duration;
          else if (pu.type === "extra_life") state.extraLives = Math.min(3, state.extraLives + 1);
        }
      });

      const targetCamera = Math.max(0, player.y - 1.6);
      state.cameraY += (targetCamera - state.cameraY) * Math.min(1, dt * 4.5);
      state.maxHeight = Math.max(state.maxHeight, player.y);

      const hasMovedToNextSlab = state.highestPlatformId > 0;
      const baseLavaSpeed = hasMovedToNextSlab
        ? (diffCfg.lavaBase + state.elapsed * diffCfg.lavaScale) * difficultyScale
        : diffCfg.lavaBase * 0.45;
      const targetTrailingLavaY = state.highestPlatformY - 3.55;
      const excessGap = hasMovedToNextSlab ? Math.max(0, targetTrailingLavaY - state.lavaY) : 0;
      const catchUpSpeed = Math.min(diffCfg.lavaCatchUpMax, excessGap * 3.4);
      state.lavaY += (baseLavaSpeed + catchUpSpeed) * dt;

      while (genY < state.cameraY + 26) {
        spawnPlatformRow(nextId, genY);
        genY += diffCfg.gapBase + seededNoise(nextId * 7, worldSeed) * diffCfg.gapRange;
        nextId += 1;
      }

      while (platforms.length > 0 && platforms[0].y < state.lavaY - 12) {
        const old = platforms.shift();
        worldGroup.remove(old.mesh);
        old.materials.forEach((m) => m.dispose());
      }

      updateLavaEffects(dt);

      state.score = Math.max(0, Math.floor(state.elapsed * 10 + state.coins * 100 + state.maxHeight * 7.2));
      if (!gameEnded && (player.y <= state.lavaY + 0.18 || player.y < state.cameraY - 12)) {
        if (!tryEmergencySave("LAVA")) {
          finishRun();
        }
      }

      if (mode === "local" && callbacks.current.onStateSync) {
        callbacks.current.onStateSync({
          x: player.x,
          y: player.y,
          vx: player.vx,
          vy: player.vy,
          facing: player.facing,
          grounded: player.grounded,
          lavaY: state.lavaY,
          score: state.score,
          coins: state.coins,
          time: state.elapsed,
          maxHeight: state.maxHeight,
          height: Math.floor(state.maxHeight * METRES_PER_UNIT),
          hasShield: state.hasShield,
          extraLives: state.extraLives,
          magnetTimer: state.magnetTimer,
          speedTimer: state.speedTimer,
          doubleJumpTimer: state.doubleJumpTimer,
        });
      }
    }

    function updateVisuals(nowSeconds) {
      playerModel.root.position.set(player.x, player.y, 0);
      const targetYaw = player.facing * 0.78;
      player.yaw += (targetYaw - player.yaw) * 0.18;
      playerModel.pivot.rotation.y = player.yaw;
      playerModel.shieldBubble.visible = state.hasShield || state.invulnTimer > 0;
      playerModel.shieldBubble.rotation.y = nowSeconds * 1.5;

      const running = Math.abs(player.vx) > 0.7 && player.grounded;
      const stride = running ? Math.sin(nowSeconds * 14) * 0.65 : player.grounded ? 0 : 0.38;
      playerModel.leftLeg.rotation.x = stride;
      playerModel.rightLeg.rotation.x = -stride;
      playerModel.leftArm.rotation.x = -stride * 0.9;
      playerModel.rightArm.rotation.x = stride * 0.9;
      if (playerModel.ponytail) {
        playerModel.ponytail.rotation.x = Math.sin(nowSeconds * 10) * 0.16 + clamp(-player.vy * 0.03, -0.35, 0.45);
      }

      let shadowY = null;
      for (let i = 0; i < platforms.length; i += 1) {
        const p = platforms[i];
        if (p.solid && p.y <= player.y + 0.05 && Math.abs(player.x - p.x) <= p.w / 2) {
          if (shadowY === null || p.y > shadowY) shadowY = p.y;
        }
      }
      if (shadowY !== null && player.y - shadowY < 5) {
        dropShadow.visible = true;
        dropShadow.position.set(player.x, shadowY + 0.06, 0);
        dropShadow.scale.setScalar(clamp(1 - (player.y - shadowY) * 0.12, 0.4, 1));
      } else {
        dropShadow.visible = false;
      }

      coins.forEach((coin) => {
        if (coin.collected) return;
        coin.mesh.rotation.y = nowSeconds * 3.2 + coin.id;
        coin.mesh.position.y = coin.y + Math.sin(nowSeconds * 3.5 + coin.id) * 0.11;
      });

      powerUps.forEach((pu) => {
        if (pu.collected) return;
        pu.mesh.rotation.y = nowSeconds * 2.4 + pu.id;
        pu.mesh.position.y = pu.y + Math.sin(nowSeconds * 3.1 + pu.id) * 0.14;
      });

      lavaMesh.position.y = state.lavaY;
      const posAttr = lavaGeo.attributes.position;
      const colAttr = lavaGeo.attributes.color;
      for (let i = 0; i < posAttr.count; i += 1) {
        const bx = lavaBasePositions[i * 3];
        const bz = lavaBasePositions[i * 3 + 2];
        const wave = getLavaWave(bx, bz, nowSeconds);
        posAttr.setY(i, wave);
        const heat = clamp((wave + 0.45) / 0.9, 0, 1);
        colAttr.setXYZ(i, 0.95 + heat * 0.05, 0.18 + heat * 0.72, 0.05 + heat * 0.36);
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;

      lavaLight.position.set(player.x * 0.35, state.lavaY + 1.8, 3.5);
      dirLight.position.set(8, state.cameraY + 16, 12);
      dirLight.target.position.set(0, state.cameraY, 0);
      cavernGroup.position.y = Math.floor(state.cameraY / 20) * 20;
      chevrons.forEach((ch, idx) => {
        ch.position.y = state.cameraY - 12 + ((idx * 4.5) % 42);
      });

      camera.position.x += (player.x * 0.22 - camera.position.x) * 0.08;
      camera.position.y += (state.cameraY + 4.3 - camera.position.y) * 0.15;
      camera.lookAt(player.x * 0.12, state.cameraY + 1.0, 0);
    }

    function loop(now) {
      const dt = Math.min(0.033, (now - previous) / 1000);
      previous = now;
      if (!pausedRef.current && !freezeRef.current && !gameEnded) {
        update(dt);
        statClock += dt;
        if (statClock > 0.1) {
          statClock = 0;
          flushMetrics();
          callbacks.current.onStats?.({
            score: state.score,
            coins: state.coins,
            time: state.elapsed,
            height: Math.floor(state.maxHeight * METRES_PER_UNIT),
            lavaHeight: Math.max(0, Math.floor((state.lavaY + 2.2) * METRES_PER_UNIT)),
            hasShield: state.hasShield,
            extraLives: state.extraLives,
            magnetTimer: state.magnetTimer,
            speedTimer: state.speedTimer,
            doubleJumpTimer: state.doubleJumpTimer,
          });
        }
      }
      updateVisuals(state.elapsed);
      renderer.render(scene, camera);
      frame = requestAnimationFrame(loop);
    }

    function resize() {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }

    const handleKeyDown = (event) => setKey(event, true);
    const handleKeyUp = (event) => setKey(event, false);

    resize();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    ro?.observe(container);
    window.addEventListener("resize", resize);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      ro?.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      playerModel.dispose();
      platforms.forEach((p) => p.materials.forEach((m) => m.dispose()));
      obstacles.forEach((o) => o.flameMat && o.flameMat.dispose());
      powerUps.forEach((pu) => {
        pu.materials.forEach((m) => m.dispose());
        pu.geometries.forEach((g) => g.dispose());
      });
      Object.values(shared).forEach((item) => item.dispose && item.dispose());
      backWallGeo.dispose();
      backWallMat.dispose();
      pillarGeo.dispose();
      pillarMat.dispose();
      chevronGeo.dispose();
      chevronMat.dispose();
      lavaGeo.dispose();
      lavaMat.dispose();
      lavaDepthMesh.geometry.dispose();
      lavaDepthMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [difficulty, mode, seed]);

  return <div ref={containerRef} className="game-canvas" aria-label="The Floor Is Lava 3D game area" />;
}
