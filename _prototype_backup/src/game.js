import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.165.0/build/three.module.js';

const mount = document.querySelector('#scene');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
mount.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x89938c);
scene.fog = new THREE.Fog(0x89938c, 28, 83);
const camera = new THREE.PerspectiveCamera(76, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0, 1.7, 17);
const clock = new THREE.Clock();

const hemi = new THREE.HemisphereLight(0xdce5d2, 0x33372f, 2.0);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffdfb1, 3.2);
sun.position.set(-12, 22, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -38;
sun.shadow.camera.right = 38;
sun.shadow.camera.top = 38;
sun.shadow.camera.bottom = -38;
scene.add(sun);

const materials = {
  floor: new THREE.MeshStandardMaterial({ color: 0x62685d, roughness: 0.92 }),
  wall: new THREE.MeshStandardMaterial({ color: 0x70766d, roughness: 0.88 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x343b37, roughness: 0.82 }),
  sand: new THREE.MeshStandardMaterial({ color: 0x99917d, roughness: 0.9 }),
  orange: new THREE.MeshStandardMaterial({ color: 0xc37942, roughness: 0.75 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x4a5550, metalness: 0.55, roughness: 0.48 }),
  accent: new THREE.MeshStandardMaterial({ color: 0xe7a256, emissive: 0x5a2c09, roughness: 0.42 }),
  green: new THREE.MeshStandardMaterial({ color: 0x657961, roughness: 0.9 }),
};

function box(x, y, z, sx, sy, sz, material, options = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = options.castShadow !== false;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

// A compact, original foundry layout with open sightlines and waist-high cover.
box(0, -0.22, 0, 66, 0.4, 66, materials.floor, { castShadow: false });
box(0, 3.2, -33, 66, 7, 1, materials.wall);
box(0, 3.2, 33, 66, 7, 1, materials.wall);
box(-33, 3.2, 0, 1, 7, 66, materials.wall);
box(33, 3.2, 0, 1, 7, 66, materials.wall);

// Industrial structures frame a three-lane approach to the relay.
box(-21, 2.3, -18, 12, 4.6, 9, materials.dark);
box(21, 2.3, -18, 12, 4.6, 9, materials.orange);
box(-22, 2.3, 17, 12, 4.6, 10, materials.orange);
box(22, 2.3, 17, 12, 4.6, 10, materials.dark);
box(-12, 1.3, -7, 5, 2.6, 5, materials.sand);
box(13, 1.3, -6, 5, 2.6, 5, materials.green);
box(-14, 1.3, 9, 6, 2.6, 4, materials.green);
box(13, 1.3, 10, 6, 2.6, 5, materials.sand);
box(-3.5, 1.15, 1, 3.4, 2.3, 2.2, materials.dark);
box(4, 1.15, -12, 3.8, 2.3, 2.2, materials.orange);
box(4, 1.1, 15, 3.2, 2.2, 2.4, materials.dark);

// Low rails, conduits, warning stripes, and vents make the arena readable.
for (let i = 0; i < 6; i++) {
  box(-28 + i * 2.3, 0.52, -10, 1.7, 1.05, 0.55, i % 2 ? materials.orange : materials.dark);
  box(28 - i * 2.3, 0.52, 10, 1.7, 1.05, 0.55, i % 2 ? materials.dark : materials.orange);
}
for (let i = 0; i < 5; i++) {
  box(-6 + i * 3, 0.015, 0, 1.4, 0.025, 0.12, materials.accent, { castShadow: false });
}
for (const x of [-27, 27]) {
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 11, 12), materials.metal);
  pipe.rotation.z = Math.PI / 2;
  pipe.position.set(x, 5.3, -3);
  pipe.castShadow = true;
  scene.add(pipe);
  for (let i = 0; i < 3; i++) box(x, 5.3, -7 + i * 4, 0.45, 0.8, 0.65, materials.orange);
}

const site = new THREE.Group();
site.position.set(0, 0, -23);
scene.add(site);
const siteDisc = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 0.06, 48), new THREE.MeshStandardMaterial({
  color: 0x624a32, emissive: 0x211006, roughness: 0.8,
}));
siteDisc.position.y = 0.03;
site.add(siteDisc);
const siteRing = new THREE.Mesh(new THREE.TorusGeometry(4.45, 0.07, 8, 64), materials.accent);
siteRing.rotation.x = Math.PI / 2;
siteRing.position.y = 0.12;
site.add(siteRing);
box(0, 0.8, -23, 1.05, 1.5, 0.9, materials.dark);
box(0, 1.62, -23, 0.58, 0.16, 0.48, materials.accent);

const gun = new THREE.Group();
const gunBody = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.19, 0.62), materials.dark);
gunBody.position.set(0.29, -0.29, -0.64);
gun.add(gunBody);
const gunBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.42, 8), materials.metal);
gunBarrel.rotation.x = Math.PI / 2;
gunBarrel.position.set(0.29, -0.25, -1.08);
gun.add(gunBarrel);
const gunSight = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.1), materials.accent);
gunSight.position.set(0.29, -0.17, -0.72);
gun.add(gunSight);
camera.add(gun);
scene.add(camera);

const keys = new Set();
const raycaster = new THREE.Raycaster();
const center = new THREE.Vector2(0, 0);
const blockers = [];
scene.traverse((object) => {
  if (object.isMesh && object !== siteDisc && object !== siteRing && !gun.children.includes(object)) blockers.push(object);
});

const bots = [];
const botMaterial = new THREE.MeshStandardMaterial({ color: 0xa4553e, roughness: 0.7 });
const botDark = new THREE.MeshStandardMaterial({ color: 0x343c3a, roughness: 0.8 });
const botGlow = new THREE.MeshStandardMaterial({ color: 0xe5a65f, emissive: 0x7d2c0f, roughness: 0.5 });

function createBot(index) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.78, 4, 8), botMaterial);
  body.position.y = 0.82;
  body.castShadow = true;
  group.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 10), botDark);
  head.position.y = 1.53;
  head.castShadow = true;
  group.add(head);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.09), botGlow);
  visor.position.set(0, 1.55, 0.22);
  group.add(visor);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.55, 0.22), botDark);
  pack.position.set(0, 0.9, -0.38);
  group.add(pack);
  group.position.set([-10, 9, -2, 15][index], 0, [-14, -18, -28, -10][index]);
  scene.add(group);
  bots.push({
    group, health: 100, alive: true, cooldown: 1 + index * 0.7,
    phase: index * 2.1, speed: 1.0 + index * 0.12,
    home: group.position.clone(),
  });
}

const ui = {
  start: document.querySelector('#start-button'),
  resume: document.querySelector('#resume-button'),
  next: document.querySelector('#next-button'),
  startPanel: document.querySelector('#center-message'),
  pausePanel: document.querySelector('#pause-message'),
  resultPanel: document.querySelector('#result-message'),
  resultTitle: document.querySelector('#result-title'),
  resultCopy: document.querySelector('#result-copy'),
  round: document.querySelector('#round-label'),
  phase: document.querySelector('#phase-label'),
  objective: document.querySelector('#objective-text'),
  health: document.querySelector('#health-value'),
  healthBar: document.querySelector('#health-bar'),
  armor: document.querySelector('#armor-value'),
  ammo: document.querySelector('#ammo-value'),
  reserve: document.querySelector('#reserve-value'),
  teamScore: document.querySelector('#team-score'),
  enemyScore: document.querySelector('#enemy-score'),
  interact: document.querySelector('#interaction-hint'),
  crosshair: document.querySelector('.crosshair'),
  feed: document.querySelector('#kill-feed'),
};

const state = {
  active: false, started: false, ended: false, round: 1, teamScore: 0, enemyScore: 0,
  health: 100, armor: 50, ammo: 24, reserve: 96, phase: 'insertion',
  phaseTimer: 90, planted: false, plantProgress: 0, relayTimer: 24, reloadTimer: 0,
  fireCooldown: 0, recoil: 0, damageFlash: 0,
};

const player = { velocity: new THREE.Vector3(), bob: 0, yaw: 0, pitch: 0 };
const clamp = THREE.MathUtils.clamp;

function addFeed(text) {
  const item = document.createElement('div');
  item.className = 'feed-entry';
  item.innerHTML = text;
  ui.feed.prepend(item);
  window.setTimeout(() => item.remove(), 3500);
}

function updateHud() {
  ui.health.textContent = Math.ceil(state.health);
  ui.healthBar.style.width = `${clamp(state.health, 0, 100)}%`;
  ui.armor.textContent = Math.ceil(state.armor);
  ui.ammo.textContent = state.ammo;
  ui.reserve.textContent = state.reserve;
  ui.round.textContent = `ROUND ${String(state.round).padStart(2, '0')}`;
  ui.teamScore.textContent = state.teamScore;
  ui.enemyScore.textContent = state.enemyScore;
  if (state.phase === 'insertion') {
    ui.phase.textContent = `DEPLOYMENT // ${Math.ceil(state.phaseTimer)}s`;
    ui.objective.textContent = 'Secure the relay site';
  } else if (state.phase === 'planting') {
    ui.phase.textContent = 'ARMING RELAY';
    ui.objective.textContent = 'Hold position to arm relay';
  } else if (state.phase === 'defend') {
    ui.phase.textContent = `TRANSMITTING // ${Math.ceil(state.relayTimer)}s`;
    ui.objective.textContent = 'Protect the relay transmission';
  } else if (state.phase === 'eliminate') {
    ui.phase.textContent = `HOSTILES // ${bots.filter((bot) => bot.alive).length}`;
    ui.objective.textContent = 'Eliminate remaining hostiles';
  } else if (state.phase === 'lost') {
    ui.phase.textContent = 'SIGNAL LOST';
    ui.objective.textContent = 'You were neutralized';
  }
}

function endRound(won, message) {
  if (state.ended) return;
  state.ended = true;
  state.active = false;
  if (document.pointerLockElement) document.exitPointerLock();
  if (won) state.teamScore++;
  else state.enemyScore++;
  updateHud();
  ui.resultTitle.textContent = won ? 'SITE SECURED' : 'LINE BREACHED';
  ui.resultCopy.textContent = message;
  ui.next.innerHTML = `${state.round >= 5 ? 'RUN IT BACK' : 'NEXT ROUND'} <span>↗</span>`;
  ui.resultPanel.classList.remove('hidden');
}

function resetRound() {
  state.health = 100;
  state.armor = 50;
  state.ammo = 24;
  state.reserve = 96;
  state.phase = 'insertion';
  state.phaseTimer = 90;
  state.planted = false;
  state.plantProgress = 0;
  state.relayTimer = 24;
  state.ended = false;
  state.reloadTimer = 0;
  state.active = false;
  state.started = false;
  camera.position.set(0, 1.7, 17);
  player.velocity.set(0, 0, 0);
  player.yaw = 0;
  player.pitch = 0;
  bots.forEach((bot, index) => {
    bot.alive = true;
    bot.health = 100;
    bot.cooldown = 1.4 + index * 0.6;
    bot.group.visible = true;
    bot.group.position.copy(bot.home);
  });
  ui.resultPanel.classList.add('hidden');
  ui.startPanel.classList.remove('hidden');
  ui.startPanel.querySelector('.message-kicker').textContent = `TACTICAL SIMULATION // ${String(state.round).padStart(2, '0')}`;
  ui.startPanel.querySelector('h1').innerHTML = 'THE LINE<br /><span>IS YOURS.</span>';
  ui.startPanel.querySelector('p').textContent = 'Push into the foundry. Secure the relay. Hold the site.';
  ui.start.innerHTML = 'DEPLOY <span>↗</span>';
  ui.pausePanel.classList.add('hidden');
  ui.feed.innerHTML = '';
  updateHud();
}

function startGame() {
  ui.startPanel.classList.add('hidden');
  ui.pausePanel.classList.add('hidden');
  state.active = true;
  state.started = true;
  renderer.domElement.requestPointerLock();
}

function shoot() {
  if (!state.active || state.reloadTimer > 0 || state.fireCooldown > 0 || state.ammo <= 0) {
    if (state.active && state.ammo <= 0) reload();
    return;
  }
  state.ammo--;
  state.fireCooldown = 0.16;
  state.recoil = Math.min(state.recoil + 0.035, 0.11);
  gun.position.z = 0.12;
  ui.crosshair.style.transform = 'translate(-50%, -50%) scale(1.35)';
  window.setTimeout(() => {
    ui.crosshair.style.transform = 'translate(-50%, -50%) scale(1)';
  }, 80);

  raycaster.setFromCamera(center, camera);
  const targets = bots.filter((bot) => bot.alive).flatMap((bot) => bot.group.children);
  const hits = raycaster.intersectObjects([...targets, ...blockers], false);
  if (hits.length && targets.includes(hits[0].object)) {
    const target = bots.find((bot) => bot.alive && bot.group.children.includes(hits[0].object));
    if (target) {
      target.health -= 50;
      if (target.health <= 0) {
        target.alive = false;
        target.group.visible = false;
        addFeed('<b>YOU</b> &nbsp;—&nbsp; HOSTILE DOWN');
        if (bots.every((bot) => !bot.alive) && state.phase !== 'defend') endRound(true, 'All hostile units have been cleared from the foundry.');
      }
    }
  }
  updateHud();
}

function reload() {
  if (!state.active || state.reloadTimer > 0 || state.ammo === 24 || state.reserve <= 0) return;
  state.reloadTimer = 1.35;
  ui.phase.textContent = 'RELOADING';
}

function damagePlayer(amount) {
  if (!state.active) return;
  const absorbed = Math.min(state.armor, amount * 0.55);
  state.armor -= absorbed;
  state.health -= amount - absorbed;
  state.damageFlash = 0.2;
  if (state.health <= 0) {
    state.health = 0;
    updateHud();
    endRound(false, 'Your team was forced to withdraw from the foundry.');
  } else updateHud();
}

function hasLineOfSight(bot) {
  const origin = bot.group.position.clone().add(new THREE.Vector3(0, 1.4, 0));
  const target = camera.position.clone();
  const direction = target.clone().sub(origin).normalize();
  raycaster.set(origin, direction);
  raycaster.far = origin.distanceTo(target) - 0.5;
  const hit = raycaster.intersectObjects(blockers, false)[0];
  return !hit;
}

function updateBots(dt) {
  const playerPos = camera.position;
  for (const bot of bots) {
    if (!bot.alive) continue;
    bot.phase += dt * bot.speed;
    const toPlayer = playerPos.clone().sub(bot.group.position);
    const distance = toPlayer.length();
    if (distance > 8 && distance < 31) {
      const step = Math.min(dt * bot.speed * 0.5, distance - 7);
      bot.group.position.add(toPlayer.normalize().multiplyScalar(step));
    } else if (distance >= 31) {
      bot.group.position.x = bot.home.x + Math.sin(bot.phase * 0.45) * 2.4;
      bot.group.position.z = bot.home.z + Math.cos(bot.phase * 0.45) * 2.2;
    }
    bot.group.rotation.y = Math.atan2(playerPos.x - bot.group.position.x, playerPos.z - bot.group.position.z);
    bot.cooldown -= dt;
    if (distance < 27 && bot.cooldown <= 0 && hasLineOfSight(bot)) {
      bot.cooldown = 1.35 + Math.random() * 1.2;
      if (Math.random() < 0.42) damagePlayer(8 + Math.random() * 5);
    }
  }
}

function updateGame(dt) {
  if (!state.active) return;
  state.fireCooldown = Math.max(0, state.fireCooldown - dt);
  state.recoil = Math.max(0, state.recoil - dt * 0.18);
  state.damageFlash = Math.max(0, state.damageFlash - dt);
  state.phaseTimer -= dt;
  if (state.phase === 'insertion') {
    const atSite = camera.position.distanceTo(new THREE.Vector3(0, camera.position.y, -23)) < 5.6;
    ui.interact.classList.toggle('hidden', !atSite || state.planted);
    if (atSite && keys.has('KeyE') && !state.planted) {
      state.phase = 'planting';
      state.plantProgress = 0;
    } else if (state.phaseTimer <= 0) {
      state.phase = 'eliminate';
      ui.interact.classList.add('hidden');
    }
  }
  if (state.phase === 'planting') {
    if (keys.has('KeyE') && camera.position.distanceTo(new THREE.Vector3(0, camera.position.y, -23)) < 6.2) {
      state.plantProgress += dt;
      ui.objective.textContent = `Arming relay // ${Math.min(100, Math.floor(state.plantProgress / 3 * 100))}%`;
      if (state.plantProgress >= 3) {
        state.planted = true;
        state.phase = 'defend';
        state.relayTimer = 24;
        addFeed('RELAY <b>ARMED</b> &nbsp;—&nbsp; TRANSMISSION STARTED');
      }
    } else {
      state.phase = 'insertion';
      state.plantProgress = 0;
    }
  }
  if (state.phase === 'defend') {
    state.relayTimer -= dt;
    if (state.relayTimer <= 0) endRound(true, 'The relay transmission completed. The sector is yours.');
    else if (bots.every((bot) => !bot.alive)) endRound(true, 'The relay is transmitting and no hostiles remain.');
  }
  if (state.phase === 'eliminate' && bots.every((bot) => !bot.alive)) endRound(true, 'All hostile units have been cleared from the foundry.');
  if (state.phaseTimer <= 0 && state.phase === 'insertion') endRound(false, 'The relay site was not secured before the operation window closed.');

  const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
  const input = new THREE.Vector3();
  if (keys.has('KeyW')) input.add(forward);
  if (keys.has('KeyS')) input.sub(forward);
  if (keys.has('KeyD')) input.add(right);
  if (keys.has('KeyA')) input.sub(right);
  if (input.lengthSq() > 0) input.normalize();
  const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
  const speed = sprint ? 7.3 : 5.2;
  player.velocity.x = THREE.MathUtils.damp(player.velocity.x, input.x * speed, 13, dt);
  player.velocity.z = THREE.MathUtils.damp(player.velocity.z, input.z * speed, 13, dt);
  const oldX = camera.position.x;
  camera.position.x = clamp(camera.position.x + player.velocity.x * dt, -30, 30);
  if (collides(camera.position)) camera.position.x = oldX;
  const oldZ = camera.position.z;
  camera.position.z = clamp(camera.position.z + player.velocity.z * dt, -30, 30);
  if (collides(camera.position)) camera.position.z = oldZ;

  const moving = input.lengthSq() > 0.01;
  player.bob += dt * (sprint ? 12 : 8) * (moving ? 1 : 0.18);
  camera.position.y = 1.7 + (moving ? Math.sin(player.bob) * 0.035 : 0);
  gun.position.y = Math.sin(player.bob) * (moving ? 0.014 : 0.004);
  gun.position.z = state.recoil;
  if (state.reloadTimer > 0) {
    state.reloadTimer -= dt;
    if (state.reloadTimer <= 0) {
      const amount = Math.min(24 - state.ammo, state.reserve);
      state.ammo += amount;
      state.reserve -= amount;
      updateHud();
    }
  }
  updateBots(dt);
  updateHud();
}

function collides(position) {
  const point = new THREE.Vector3(position.x, 0.9, position.z);
  const nearby = blockers.filter((mesh) => {
    if (mesh.geometry.type !== 'BoxGeometry') return false;
    mesh.geometry.computeBoundingBox();
    const bounds = mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
    return point.x > bounds.min.x - 0.45 && point.x < bounds.max.x + 0.45 &&
      point.z > bounds.min.z - 0.45 && point.z < bounds.max.z + 0.45 &&
      bounds.max.y > 0.2 && bounds.min.y < 1.65;
  });
  return nearby.length > 0;
}

document.addEventListener('keydown', (event) => {
  keys.add(event.code);
  if (event.code === 'KeyR') reload();
  if (event.code === 'Escape' && state.active) {
    state.active = false;
    ui.pausePanel.classList.remove('hidden');
  }
});
document.addEventListener('keyup', (event) => keys.delete(event.code));
document.addEventListener('mousemove', (event) => {
  if (!state.active || document.pointerLockElement !== renderer.domElement) return;
  player.yaw -= event.movementX * 0.0022;
  player.pitch = clamp(player.pitch - event.movementY * 0.0022, -1.35, 1.35);
  camera.rotation.order = 'YXZ';
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;
});
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement !== renderer.domElement && state.active) {
    state.active = false;
    ui.pausePanel.classList.remove('hidden');
  }
});
renderer.domElement.addEventListener('mousedown', (event) => {
  if (event.button === 0 && state.active) shoot();
  else if (event.button === 0 && state.started && !state.ended) startGame();
});
ui.start.addEventListener('click', startGame);
ui.resume.addEventListener('click', startGame);
ui.next.addEventListener('click', () => {
  state.round = state.round >= 5 ? 1 : state.round + 1;
  if (state.round === 1) { state.teamScore = 0; state.enemyScore = 0; }
  resetRound();
});

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  updateGame(dt);
  siteRing.material.emissiveIntensity = 0.45 + Math.sin(clock.elapsedTime * 2.2) * 0.25;
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

for (let index = 0; index < 4; index++) createBot(index);
updateHud();
animate();
