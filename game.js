import * as THREE from 'three';

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9db8c9);
scene.fog = new THREE.Fog(0x9db8c9, 30, 140);

const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 500);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------- lights ----------
scene.add(new THREE.HemisphereLight(0xcfe4ff, 0x4a4438, 0.9));
const sun = new THREE.DirectionalLight(0xfff2dd, 1.4);
sun.position.set(40, 60, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -60; sun.shadow.camera.right = 60;
sun.shadow.camera.top = 60; sun.shadow.camera.bottom = -60;
scene.add(sun);

// ---------- world ----------
const colliders = []; // static AABBs
const MAT = {
  ground: new THREE.MeshLambertMaterial({ color: 0x5c6b52 }),
  concrete: new THREE.MeshLambertMaterial({ color: 0x8f9298 }),
  dark: new THREE.MeshLambertMaterial({ color: 0x3d4148 }),
  crate: new THREE.MeshLambertMaterial({ color: 0x9a6b3f }),
  ice: new THREE.MeshLambertMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.85 }),
};

function addStaticBox(x, y, z, w, h, d, material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  colliders.push(new THREE.Box3(
    new THREE.Vector3(x - w / 2, y, z - d / 2),
    new THREE.Vector3(x + w / 2, y + h, z + d / 2)
  ));
  return mesh;
}

const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), MAT.ground);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// perimeter walls
addStaticBox(0, 0, -52, 110, 6, 2, MAT.concrete);
addStaticBox(0, 0, 52, 110, 6, 2, MAT.concrete);
addStaticBox(-52, 0, 0, 2, 6, 110, MAT.concrete);
addStaticBox(52, 0, 0, 2, 6, 110, MAT.concrete);

// buildings
addStaticBox(-25, 0, -20, 14, 7, 10, MAT.concrete);
addStaticBox(28, 0, -25, 10, 5, 14, MAT.dark);
addStaticBox(-18, 0, 25, 12, 6, 8, MAT.concrete);
addStaticBox(20, 0, 28, 16, 4, 10, MAT.dark);
addStaticBox(0, 0, -35, 22, 8, 8, MAT.concrete);

// cover walls & platforms
addStaticBox(-5, 0, 5, 8, 1.6, 1, MAT.concrete);
addStaticBox(10, 0, -5, 1, 1.6, 8, MAT.concrete);
addStaticBox(-30, 0, 8, 1, 2.2, 10, MAT.concrete);
addStaticBox(38, 0, 5, 6, 3, 6, MAT.ice);
addStaticBox(38, 3, 5, 3, 3, 3, MAT.ice);

// decorative lamp posts
for (const [lx, lz] of [[-12, -8], [14, 12], [-35, -30], [40, -20]]) {
  addStaticBox(lx, 0, lz, 0.4, 5, 0.4, MAT.dark);
  const lamp = new THREE.PointLight(0xffd9a0, 0.6, 18);
  lamp.position.set(lx, 5.2, lz);
  scene.add(lamp);
}

// ---------- audio ----------
const AC = window.AudioContext || window.webkitAudioContext;
let ac = null;
function beep(freq, dur, type = 'square', gain = 0.06, slide = 0) {
  if (!ac) return;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, ac.currentTime);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ac.currentTime + dur);
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  o.connect(g).connect(ac.destination);
  o.start();
  o.stop(ac.currentTime + dur);
}
const sfx = {
  swing: () => beep(220, 0.12, 'sawtooth', 0.05, -120),
  hit: () => beep(140, 0.15, 'square', 0.08, -60),
  shoot: () => beep(680, 0.09, 'sawtooth', 0.09, -500),
  dry: () => beep(180, 0.05, 'square', 0.04),
  reload: () => { beep(320, 0.07); setTimeout(() => beep(240, 0.07), 120); },
  grab: () => beep(520, 0.1, 'sine', 0.07, 200),
  punt: () => beep(300, 0.15, 'sawtooth', 0.08, 300),
  hurt: () => beep(110, 0.25, 'sawtooth', 0.1, -40),
  kill: () => beep(90, 0.3, 'square', 0.07, -30),
};

// ---------- player ----------
const player = {
  pos: new THREE.Vector3(0, 0, 40),
  vel: new THREE.Vector3(),
  yaw: Math.PI, pitch: 0,
  onGround: false,
  health: 100,
  radius: 0.35, height: 1.7, eye: 1.6,
};
const keys = {};
let locked = false;
let gameOver = false;
let win = false;

const overlay = document.getElementById('overlay');
const hintEl = document.getElementById('hint');
const healthEl = document.getElementById('health');
const ammoEl = document.getElementById('ammo');
const weaponEl = document.getElementById('weaponName');
const vignette = document.getElementById('vignette');
const objectiveEl = document.getElementById('objective');

overlay.addEventListener('click', () => {
  if (!ac) ac = new AC();
  renderer.domElement.requestPointerLock();
});
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === renderer.domElement;
  overlay.classList.toggle('hidden', locked);
});
document.addEventListener('mousemove', (e) => {
  if (!locked) return;
  player.yaw -= e.movementX * 0.0022;
  player.pitch -= e.movementY * 0.0022;
  player.pitch = Math.max(-1.5, Math.min(1.5, player.pitch));
});
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Digit1') setWeapon(0);
  if (e.code === 'Digit2') setWeapon(1);
  if (e.code === 'Digit3') setWeapon(2);
  if (e.code === 'KeyR') reload();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });

// ---------- weapons ----------
const weapons = [
  { name: 'ЛОМ', melee: true },
  { name: 'ПИСТОЛЕТ', clip: 12, reserve: 48, cooldown: 0.28 },
  { name: 'ГРАВИПУШКА', cooldown: 0.5 },
];
let currentWeapon = 0;
let weaponCooldown = 0;

// viewmodel: simple crowbar + gun + gravity gun attached to camera
const viewmodel = new THREE.Group();
camera.add(viewmodel);
scene.add(camera);

const crowbarMesh = new THREE.Mesh(
  new THREE.BoxGeometry(0.05, 0.05, 0.5),
  new THREE.MeshLambertMaterial({ color: 0xb03a2e })
);
crowbarMesh.position.set(0.35, -0.3, -0.6);
viewmodel.add(crowbarMesh);

const gunMesh = new THREE.Mesh(
  new THREE.BoxGeometry(0.08, 0.12, 0.35),
  new THREE.MeshLambertMaterial({ color: 0x2b2f36 })
);
gunMesh.position.set(0.3, -0.28, -0.6);
viewmodel.add(gunMesh);

const gravGunBody = new THREE.Mesh(
  new THREE.BoxGeometry(0.14, 0.14, 0.45),
  new THREE.MeshLambertMaterial({ color: 0x4a5560 })
);
gravGunBody.position.set(0.32, -0.28, -0.6);
viewmodel.add(gravGunBody);
const gravClaw = new THREE.Mesh(
  new THREE.TorusGeometry(0.12, 0.025, 8, 16),
  new THREE.MeshBasicMaterial({ color: 0x66ccff })
);
gravClaw.position.set(0.32, -0.28, -0.9);
viewmodel.add(gravClaw);
const gravGlow = new THREE.PointLight(0x66ccff, 0, 4);
gravGlow.position.copy(gravClaw.position);
viewmodel.add(gravGlow);

function setWeapon(i) {
  currentWeapon = i;
  crowbarMesh.visible = i === 0;
  gunMesh.visible = i === 1;
  gravGunBody.visible = i === 2;
  gravClaw.visible = i === 2;
  weaponEl.textContent = weapons[i].name;
  updateAmmoHUD();
  dropHeld();
}
function updateAmmoHUD() {
  const w = weapons[currentWeapon];
  ammoEl.textContent = w.melee ? '—' : (currentWeapon === 1 ? `${w.clip} / ${w.reserve}` : (held ? 'ЗАХВАТ' : '—'));
}

let swingT = 0;
function attack() {
  const w = weapons[currentWeapon];
  if (weaponCooldown > 0) return;
  if (currentWeapon === 0) {
    weaponCooldown = 0.5;
    swingT = 0.3;
    sfx.swing();
    setTimeout(() => meleeHit(), 120);
  } else if (currentWeapon === 1) {
    if (w.clip <= 0) { sfx.dry(); weaponCooldown = 0.3; return; }
    weaponCooldown = w.cooldown;
    w.clip--;
    sfx.shoot();
    gunshot();
    updateAmmoHUD();
  } else {
    // gravity gun primary: punt
    weaponCooldown = w.cooldown;
    if (held) {
      const dir = new THREE.Vector3();
      camera.getWorldDirection(dir);
      held.vel.copy(dir).multiplyScalar(26);
      held.thrown = true;
      held = null;
      gravGlow.intensity = 2;
      sfx.punt();
    } else {
      const e = raycastEnemy(40);
      if (e) {
        const dir = new THREE.Vector3();
        camera.getWorldDirection(dir);
        e.vel.copy(dir).multiplyScalar(14);
        e.damage(4);
        sfx.punt();
        gravGlow.intensity = 2;
      }
    }
    updateAmmoHUD();
  }
}

function reload() {
  const w = weapons[1];
  if (currentWeapon !== 1 || w.clip >= 12 || w.reserve <= 0) return;
  const need = 12 - w.clip;
  const take = Math.min(need, w.reserve);
  w.clip += take;
  w.reserve -= take;
  sfx.reload();
  updateAmmoHUD();
}

function meleeHit() {
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const origin = camera.getWorldPosition(new THREE.Vector3());
  // enemies
  let closest = null, best = 2.4;
  for (const e of enemies) {
    if (e.dead) continue;
    const toE = e.group.position.clone().add(new THREE.Vector3(0, 1, 0)).sub(origin);
    const d = toE.length();
    if (d < best && toE.normalize().dot(dir) > 0.7) { closest = e; best = d; }
  }
  if (closest) {
    closest.damage(35);
    sfx.hit();
    return;
  }
  // crates
  if (heldPossibleCrate(dir, origin, 2.5)) sfx.hit();
}

function gunshot() {
  const origin = camera.getWorldPosition(new THREE.Vector3());
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  tracer(origin, dir, 60, 0xffe0a0);
  // enemies first
  const e = raycastEnemy(60);
  const wallHit = raycastWorld(origin, dir, 60);
  if (e && (!wallHit || e.hitDistance < wallHit.distance)) {
    e.damage(e.headshot ? 45 : 20);
    sfx.hit();
  } else if (wallHit) {
    impact(wallHit.point);
  }
}

function raycastEnemy(maxDist) {
  const origin = camera.getWorldPosition(new THREE.Vector3());
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  let best = null;
  for (const e of enemies) {
    if (e.dead) continue;
    const center = e.group.position.clone().add(new THREE.Vector3(0, 1.1, 0));
    const toC = center.sub(origin);
    const along = toC.dot(dir);
    if (along < 0 || along > maxDist) continue;
    const perp = toC.clone().sub(dir.clone().multiplyScalar(along)).length();
    const isHead = Math.abs(e.group.position.y + 1.75 - origin.clone().add(dir.clone().multiplyScalar(along)).y) < 0.35;
    if (perp < 0.55 && (!best || along < best.hitDistance)) {
      best = e; best.hitDistance = along; best.headshot = isHead;
    }
  }
  return best;
}

function raycastWorld(origin, dir, maxDist) {
  const ray = new THREE.Ray(origin, dir);
  const hits = [];
  for (const box of colliders) {
    const p = ray.intersectBox(box, new THREE.Vector3());
    if (p) hits.push({ point: p, distance: p.distanceTo(origin) });
  }
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const gp = ray.intersectPlane(groundPlane, new THREE.Vector3());
  if (gp) hits.push({ point: gp, distance: gp.distanceTo(origin) });
  hits.sort((a, b) => a.distance - b.distance);
  return hits[0] && hits[0].distance <= maxDist ? hits[0] : null;
}

// tracers & impacts
const effects = [];
function tracer(from, dir, len, color) {
  const geo = new THREE.BufferGeometry().setFromPoints([
    from.clone().add(dir.clone().multiplyScalar(0.5)),
    from.clone().add(dir.clone().multiplyScalar(len)),
  ]);
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.8 }));
  scene.add(line);
  effects.push({ obj: line, life: 0.06 });
}
function impact(point) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.06), new THREE.MeshBasicMaterial({ color: 0xffcc88 }));
  m.position.copy(point);
  scene.add(m);
  effects.push({ obj: m, life: 0.15 });
}

// ---------- physics crates ----------
const crates = [];
function addCrate(x, y, z, size = 0.9) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), MAT.crate.clone());
  mesh.position.set(x, y + size / 2, z);
  mesh.castShadow = true;
  scene.add(mesh);
  const c = { mesh, size, vel: new THREE.Vector3(), half: size / 2, thrown: false };
  crates.push(c);
  return c;
}
addCrate(-6, 0, 10);
addCrate(-7, 1, 10.2);
addCrate(6, 0, -2);
addCrate(15, 0, 8);
addCrate(-2, 0, -15);
addCrate(30, 0, 10);

let held = null;
function heldPossibleCrate(dir, origin, maxDist) {
  let best = null, bd = maxDist;
  for (const c of crates) {
    const d = c.mesh.position.distanceTo(origin);
    if (d < bd) { best = c; bd = d; }
  }
  return best;
}
function tryGrab() {
  if (currentWeapon !== 2 || held) return;
  const origin = camera.getWorldPosition(new THREE.Vector3());
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  let best = null, bd = 6;
  for (const c of crates) {
    const to = c.mesh.position.clone().sub(origin);
    const along = to.dot(dir);
    if (along < 0 || along > bd) continue;
    const perp = to.clone().sub(dir.clone().multiplyScalar(along)).length();
    if (perp < 1.2) { best = c; bd = along; }
  }
  if (best) {
    held = best;
    held.thrown = false;
    sfx.grab();
    gravGlow.intensity = 1.2;
    updateAmmoHUD();
  }
}
function dropHeld() {
  if (held) { held.vel.set(0, 0, 0); held = null; updateAmmoHUD(); }
}
addEventListener('mousedown', (e) => {
  if (!locked) return;
  if (e.button === 0) attack();
  if (e.button === 2) { tryGrab(); weaponCooldown = Math.max(weaponCooldown, 0.2); }
});
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => { if (e.code === 'KeyE') tryGrab(); });

function collideBox(box) {
  // box: THREE.Box3 for a moving object; returns true if intersects any static collider
  for (const c of colliders) if (box.intersectsBox(c)) return true;
  return false;
}

function moveEntity(pos, vel, halfW, height, dt) {
  // returns onGround
  let grounded = false;
  // X
  pos.x += vel.x * dt;
  let box = new THREE.Box3(
    new THREE.Vector3(pos.x - halfW, pos.y, pos.z - halfW),
    new THREE.Vector3(pos.x + halfW, pos.y + height, pos.z + halfW)
  );
  if (collideBox(box)) { pos.x -= vel.x * dt; vel.x = 0; }
  // Z
  pos.z += vel.z * dt;
  box = new THREE.Box3(
    new THREE.Vector3(pos.x - halfW, pos.y, pos.z - halfW),
    new THREE.Vector3(pos.x + halfW, pos.y + height, pos.z + halfW)
  );
  if (collideBox(box)) { pos.z -= vel.z * dt; vel.z = 0; }
  // Y
  pos.y += vel.y * dt;
  box = new THREE.Box3(
    new THREE.Vector3(pos.x - halfW, pos.y, pos.z - halfW),
    new THREE.Vector3(pos.x + halfW, pos.y + height, pos.z + halfW)
  );
  if (collideBox(box)) {
    if (vel.y <= 0) {
      pos.y = Math.ceil(pos.y / 0.01) * 0.01;
      grounded = true;
      // snap on top of collider
      for (const c of colliders) {
        if (pos.x + halfW > c.min.x && pos.x - halfW < c.max.x &&
            pos.z + halfW > c.min.z && pos.z - halfW < c.max.z &&
            c.max.y <= pos.y - vel.y * dt + 0.5 && c.max.y > pos.y) {
          pos.y = c.max.y;
        }
      }
    }
    vel.y = 0;
  }
  if (pos.y <= 0) { pos.y = 0; vel.y = 0; grounded = true; }
  return grounded;
}

// ---------- enemies ----------
const enemies = [];
function makeSoldier(x, z) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.0, 0.45), MAT.dark);
  body.position.y = 1.0;
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.6, 0.4), MAT.concrete);
  legs.position.y = 0.3;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32),
    new THREE.MeshLambertMaterial({ color: 0x1e232b }));
  head.position.y = 1.72;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.05),
    new THREE.MeshBasicMaterial({ color: 0x66e0ff }));
  visor.position.set(0, 1.74, 0.17);
  const gun = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.6),
    new THREE.MeshLambertMaterial({ color: 0x222222 }));
  gun.position.set(0.3, 1.15, 0.3);
  for (const m of [body, legs, head, visor, gun]) { m.castShadow = true; group.add(m); }
  group.position.set(x, 0, z);
  scene.add(group);
  const e = {
    group, head,
    vel: new THREE.Vector3(),
    health: 60, dead: false, deadT: 0,
    shootTimer: 1 + Math.random() * 2,
    state: 'chase',
    onGround: false,
    hitDistance: 0, headshot: false,
    damage(dmg) {
      if (this.dead) return;
      this.health -= dmg;
      visor.material.color.setHex(0xff5555);
      setTimeout(() => visor.material.color.setHex(0x66e0ff), 100);
      if (this.health <= 0) {
        this.dead = true;
        sfx.kill();
        kills++;
        updateObjective();
      }
    },
  };
  enemies.push(e);
  return e;
}
makeSoldier(-20, -25);
makeSoldier(25, -30);
makeSoldier(-5, -40);
makeSoldier(10, 30);
makeSoldier(-35, 15);
makeSoldier(35, -10);
makeSoldier(0, -48);

let kills = 0;
function updateObjective() {
  if (kills >= enemies.length) {
    objectiveEl.textContent = 'ЗОНА ОЧИЩЕНА // РЕЗОНАНС УСТОЙЧИВ';
    win = true;
    setTimeout(() => {
      document.exitPointerLock();
      overlay.querySelector('h2').textContent = 'СЕКТОР ЗАЧИЩЕН // ПРОТОТИП ПРОЙДЕН';
      overlay.querySelector('p').textContent = 'Гордон выбирается к поездам. События продолжаются...';
      overlay.querySelector('p:last-of-type').textContent = 'Кликните, чтобы играть снова';
      overlay.classList.remove('hidden');
      gameOver = true;
    }, 1500);
  } else {
    objectiveEl.textContent = `ЦЕЛЬ: зачистить площадку (осталось ${enemies.length - kills})`;
  }
}

// enemy shooting
function enemyShoot(e) {
  const from = e.group.position.clone().add(new THREE.Vector3(0, 1.4, 0));
  const target = camera.getWorldPosition(new THREE.Vector3());
  const dir = target.clone().sub(from).normalize();
  tracer(from, dir, 40, 0xff8866);
  sfx.shoot();
  const wallHit = raycastWorld(from, dir, 45);
  const distToPlayer = from.distanceTo(target);
  if (!wallHit || wallHit.distance > distToPlayer - 0.5) {
    const accuracy = Math.max(0, 1 - distToPlayer / 50) * 0.75;
    if (Math.random() < accuracy) hurtPlayer(6 + Math.random() * 6);
  }
}
function hurtPlayer(dmg) {
  if (gameOver) return;
  player.health -= dmg;
  sfx.hurt();
  vignette.style.opacity = 0.9;
  setTimeout(() => vignette.style.opacity = 0, 150);
  if (player.health <= 0) {
    player.health = 0;
    gameOver = true;
    document.exitPointerLock();
    overlay.querySelector('h1').textContent = 'СИГНАЛ ПОТЕРЯН';
    overlay.querySelector('h2').textContent = 'ГОРДОН ФРИМЕН ПАЛ';
    overlay.querySelector('p:last-of-type').textContent = 'Кликните, чтобы попробовать снова';
    overlay.classList.remove('hidden');
  }
  healthEl.textContent = Math.ceil(player.health);
}

// ---------- main loop ----------
const clock = new THREE.Clock();
healthEl.textContent = player.health;
updateAmmoHUD();

function updatePlayer(dt) {
  const speed = keys['ShiftLeft'] ? 9 : 5.5;
  const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  const right = new THREE.Vector3(-Math.sin(player.yaw - Math.PI / 2), 0, -Math.cos(player.yaw - Math.PI / 2));
  const move = new THREE.Vector3();
  if (keys['KeyW']) move.add(forward);
  if (keys['KeyS']) move.sub(forward);
  if (keys['KeyD']) move.add(right);
  if (keys['KeyA']) move.sub(right);
  if (move.lengthSq() > 0) move.normalize().multiplyScalar(speed);
  player.vel.x = move.x;
  player.vel.z = move.z;
  player.vel.y -= 22 * dt;
  if (keys['Space'] && player.onGround) { player.vel.y = 8; player.onGround = false; }
  player.onGround = moveEntity(player.pos, player.vel, player.radius, player.height, dt);
  camera.position.set(player.pos.x, player.pos.y + player.eye, player.pos.z);
  camera.rotation.set(0, 0, 0);
  camera.rotateY(player.yaw);
  camera.rotateX(player.pitch);
}

function updateWeapon(dt) {
  weaponCooldown = Math.max(0, weaponCooldown - dt);
  gravGlow.intensity = Math.max(0, gravGlow.intensity - dt * 4);
  if (swingT > 0) {
    swingT -= dt;
    crowbarMesh.rotation.x = -Math.sin((0.3 - swingT) / 0.3 * Math.PI) * 1.4;
  } else {
    crowbarMesh.rotation.x = 0;
  }
  // weapon bob
  const t = performance.now() / 1000;
  const bob = player.vel.lengthSq() > 0.5 ? Math.sin(t * 9) * 0.015 : 0;
  viewmodel.position.y = bob;
  // reload hint
  if (currentWeapon === 1 && weapons[1].clip === 0) {
    hintEl.textContent = 'R — ПЕРЕЗАРЯДКА';
  } else if (currentWeapon === 2 && !held) {
    hintEl.textContent = 'ПКМ — схватить объект';
  } else if (currentWeapon === 2 && held) {
    hintEl.textContent = 'ЛКМ — бросить объект';
  } else {
    hintEl.textContent = '';
  }
}

function updateCrates(dt) {
  for (const c of crates) {
    if (held === c) {
      const target = new THREE.Vector3();
      const dir = new THREE.Vector3();
      camera.getWorldDirection(dir);
      camera.getWorldPosition(target);
      target.add(dir.multiplyScalar(2.2));
      c.mesh.position.lerp(target, 0.35);
      c.vel.set(0, 0, 0);
      continue;
    }
    c.vel.y -= 18 * dt;
    const pos = c.mesh.position;
    // convert to "feet" position for moveEntity
    const feet = new THREE.Vector3(pos.x, pos.y - c.half, pos.z);
    const grounded = moveEntity(feet, c.vel, c.half, c.size, dt);
    pos.set(feet.x, feet.y + c.half, feet.z);
    if (grounded) {
      c.vel.x *= 0.8;
      c.vel.z *= 0.8;
      c.thrown = false;
    }
    // thrown crates hurt enemies
    if (c.thrown && c.vel.length() > 8) {
      for (const e of enemies) {
        if (e.dead) continue;
        if (e.group.position.distanceTo(pos) < 1.4) {
          e.damage(50);
          c.vel.multiplyScalar(-0.3);
          sfx.hit();
        }
      }
    }
  }
}

function updateEnemies(dt) {
  for (const e of enemies) {
    if (e.dead) {
      if (e.deadT < 1) {
        e.deadT += dt;
        e.group.rotation.x = Math.min(Math.PI / 2, e.group.rotation.x + dt * 3);
        e.group.position.y = Math.max(0.2, e.group.position.y - dt * 0.5);
      }
      continue;
    }
    const toPlayer = camera.position.clone().sub(e.group.position);
    const dist = toPlayer.length();
    toPlayer.y = 0;
    toPlayer.normalize();
    // move toward player if far, stop to shoot
    if (dist > 14) {
      e.vel.x = toPlayer.x * 3.5;
      e.vel.z = toPlayer.z * 3.5;
    } else {
      e.vel.x *= 0.9;
      e.vel.z *= 0.9;
      // strafe
      const side = new THREE.Vector3(-toPlayer.z, 0, toPlayer.x);
      e.vel.x += side.x * Math.sin(performance.now() / 900 + e.group.position.x) * 2;
      e.vel.z += side.z * Math.sin(performance.now() / 900 + e.group.position.x) * 2;
    }
    e.vel.y -= 22 * dt;
    e.onGround = moveEntity(e.group.position, e.vel, 0.4, 1.8, dt);
    e.group.rotation.y = Math.atan2(camera.position.x - e.group.position.x, camera.position.z - e.group.position.z);
    e.shootTimer -= dt;
    if (e.shootTimer <= 0 && dist < 45) {
      e.shootTimer = 1.1 + Math.random() * 1.4;
      enemyShoot(e);
    }
  }
}

function updateEffects(dt) {
  for (let i = effects.length - 1; i >= 0; i--) {
    effects[i].life -= dt;
    if (effects[i].obj.material) effects[i].obj.material.opacity = Math.max(0, effects[i].life * 6);
    if (effects[i].life <= 0) {
      scene.remove(effects[i].obj);
      effects.splice(i, 1);
    }
  }
}

function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, clock.getDelta());
  if (locked && !gameOver) {
    updatePlayer(dt);
    updateWeapon(dt);
    updateCrates(dt);
    updateEnemies(dt);
    updateEffects(dt);
  }
  renderer.render(scene, camera);
}
loop();
