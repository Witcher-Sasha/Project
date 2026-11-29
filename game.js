import * as THREE from 'three';

// ================= CORE =================
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 600);
scene.add(camera);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

const world = new THREE.Group();
scene.add(world);

const statics = [];
const enemies = [];
const crates = [];
const pickups = [];
const effects = [];
const triggers = [];

const MAT = {
  ground1: new THREE.MeshStandardMaterial({ color: 0x59684f, roughness: 0.95 }),
  snow: new THREE.MeshStandardMaterial({ color: 0xdfe9f2, roughness: 0.7 }),
  concrete: new THREE.MeshStandardMaterial({ color: 0x878b91, roughness: 0.9 }),
  concreteDark: new THREE.MeshStandardMaterial({ color: 0x565a61, roughness: 0.9 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.55, metalness: 0.6 }),
  hull: new THREE.MeshStandardMaterial({ color: 0x232830, roughness: 0.5, metalness: 0.75 }),
  rust: new THREE.MeshStandardMaterial({ color: 0x7a4b32, roughness: 0.85 }),
  crate: new THREE.MeshStandardMaterial({ color: 0x96693d, roughness: 0.8 }),
  ice: new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.8 }),
  sandbag: new THREE.MeshStandardMaterial({ color: 0x8a7d58, roughness: 1 }),
  danger: new THREE.MeshStandardMaterial({ color: 0xc2571f, roughness: 0.7 }),
  emissiveCyan: new THREE.MeshStandardMaterial({ color: 0x0a2028, emissive: 0x3fd4ff, emissiveIntensity: 2.4, roughness: 0.4 }),
  emissiveOrange: new THREE.MeshStandardMaterial({ color: 0x2a1200, emissive: 0xff8830, emissiveIntensity: 2.0, roughness: 0.4 }),
  emissiveRed: new THREE.MeshStandardMaterial({ color: 0x200000, emissive: 0xff3020, emissiveIntensity: 2.2, roughness: 0.4 }),
};

function addStatic(x, y, z, w, h, d, material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  world.add(mesh);
  statics.push({
    box: new THREE.Box3(
      new THREE.Vector3(x - w / 2, y, z - d / 2),
      new THREE.Vector3(x + w / 2, y + h, z + d / 2)
    ),
  });
  return mesh;
}

function clearWorld() {
  while (world.children.length) {
    const c = world.children.pop();
    if (c.geometry) c.geometry.dispose();
  }
  statics.length = 0;
  enemies.length = 0;
  crates.length = 0;
  pickups.length = 0;
  triggers.length = 0;
}

let sky = null;
function buildSky(topColor, bottomColor) {
  if (sky) { scene.remove(sky); sky.geometry.dispose(); sky.material.dispose(); }
  const geo = new THREE.SphereGeometry(400, 24, 12);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(topColor) },
      bottom: { value: new THREE.Color(bottomColor) },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = normalize(vP).y * 0.5 + 0.5; gl_FragColor = vec4(mix(bottom, top, pow(h, 0.7)), 1.0); }',
  });
  sky = new THREE.Mesh(geo, mat);
  scene.add(sky);
}

// ================= AUDIO =================
const AC = window.AudioContext || window.webkitAudioContext;
let ac = null, noiseBuf = null;
function initAudio() {
  if (ac) return;
  ac = new AC();
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.6, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
function noiseHit(vol, freq, dur, type = 'lowpass') {
  if (!ac) return;
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  const f = ac.createBiquadFilter();
  f.type = type; f.frequency.value = freq;
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  src.connect(f).connect(g).connect(ac.destination);
  src.start();
  src.stop(ac.currentTime + dur);
}
function tone(freq, dur, type = 'square', vol = 0.06, slide = 0) {
  if (!ac) return;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, ac.currentTime);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ac.currentTime + dur);
  g.gain.setValueAtTime(vol, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  o.connect(g).connect(ac.destination);
  o.start();
  o.stop(ac.currentTime + dur);
}
const sfx = {
  swing: () => noiseHit(0.09, 500, 0.16, 'bandpass'),
  hitFlesh: () => { noiseHit(0.14, 300, 0.12); tone(120, 0.1, 'square', 0.05, -50); },
  pistol: () => { noiseHit(0.3, 1600, 0.14); tone(160, 0.06, 'square', 0.08, -80); },
  smg: () => { noiseHit(0.18, 2200, 0.09); tone(200, 0.04, 'square', 0.05, -100); },
  dry: () => tone(200, 0.05, 'square', 0.04),
  reload: () => { tone(340, 0.06, 'square', 0.05); setTimeout(() => tone(260, 0.06, 'square', 0.05), 130); setTimeout(() => tone(420, 0.05, 'square', 0.05), 300); },
  grab: () => tone(480, 0.12, 'sine', 0.07, 260),
  punt: () => { noiseHit(0.2, 700, 0.2); tone(90, 0.25, 'sine', 0.12, 200); },
  hurt: () => tone(110, 0.22, 'sawtooth', 0.09, -40),
  headshot: () => tone(920, 0.09, 'sine', 0.08, 220),
  kill: () => { noiseHit(0.16, 240, 0.3); tone(80, 0.3, 'square', 0.05, -30); },
  pickup: () => { tone(620, 0.08, 'sine', 0.07); setTimeout(() => tone(880, 0.1, 'sine', 0.07), 90); },
  radio: () => { tone(1200, 0.04, 'square', 0.03); setTimeout(() => tone(1500, 0.04, 'square', 0.03), 60); },
  impact: () => noiseHit(0.05, 3000, 0.05, 'highpass'),
};

// ================= HUD =================
const $ = (id) => document.getElementById(id);
const healthEl = $('health'), ammoEl = $('ammo'), weaponEl = $('weaponName'),
  objectiveEl = $('objective'), hintEl = $('hint'), vignette = $('vignette'),
  overlay = $('overlay'), fadeEl = $('fade'), dlgBox = $('dialogue'),
  dlgSpeaker = $('dlgSpeaker'), dlgText = $('dlgText'), toastEl = $('toast'),
  topRightEl = $('topRight');

let toastTimer = null;
function toast(text) {
  toastEl.textContent = text;
  toastEl.style.opacity = 1;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.style.opacity = 0; }, 2200);
}

const SPEAKER_COLORS = {
  'G-MAN': '#ffb066',
  'АЛИКС (РАДИО)': '#6fe0ff',
  'МЭГНУССОН (РАДИО)': '#ffd166',
  'ВОРТИГАУНТ': '#8affa0',
};
const dialogueQueue = [];
let dlgTimer = 0;
function say(speaker, text, dur = 4) {
  dialogueQueue.push({ speaker, text, dur });
}
function updateDialogue(dt) {
  if (dlgTimer > 0) {
    dlgTimer -= dt;
    if (dlgTimer <= 0) dlgBox.style.display = 'none';
    return;
  }
  if (dialogueQueue.length) {
    const d = dialogueQueue.shift();
    dlgSpeaker.textContent = d.speaker;
    dlgSpeaker.style.color = SPEAKER_COLORS[d.speaker] || '#9fdcff';
    dlgText.textContent = '«' + d.text + '»';
    dlgBox.style.display = 'block';
    dlgTimer = d.dur;
    sfx.radio();
  }
}

// ================= PLAYER =================
const player = {
  pos: new THREE.Vector3(0, 0, 40),
  vel: new THREE.Vector3(),
  yaw: Math.PI, pitch: 0,
  onGround: false,
  health: 100,
  radius: 0.35, height: 1.7, eye: 1.62,
};
const keys = {};
let locked = false;
let state = 'intro';
let startTime = 0;

overlay.addEventListener('click', () => {
  initAudio();
  if (state === 'dead' || state === 'win') { location.reload(); return; }
  renderer.domElement.requestPointerLock();
});
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === renderer.domElement;
  overlay.classList.toggle('hidden', locked);
  if (locked && state === 'intro') {
    state = 'play';
    startTime = performance.now();
    chapter1Intro();
  }
});
document.addEventListener('mousemove', (e) => {
  if (!locked) return;
  player.yaw -= e.movementX * 0.0021;
  player.pitch -= e.movementY * 0.0021;
  player.pitch = Math.max(-1.5, Math.min(1.5, player.pitch));
});
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (state !== 'play') return;
  if (e.code === 'Digit1') setWeapon(0);
  if (e.code === 'Digit2') setWeapon(1);
  if (e.code === 'Digit3') setWeapon(2);
  if (e.code === 'Digit4') setWeapon(3);
  if (e.code === 'KeyR') reload();
  if (e.code === 'KeyE') tryGrab();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });

// ================= WEAPONS =================
const weapons = [
  { name: 'ЛОМ', melee: true, dmg: 35, cd: 0.45, reach: 2.5 },
  { name: 'ПИСТОЛЕТ', clip: 12, clipMax: 12, reserve: 36, dmg: 22, headMul: 2.3, cd: 0.24, auto: false, spread: 0.012, kick: 0.011 },
  { name: 'ИМПУЛЬСНЫЙ ПП', clip: 30, clipMax: 30, reserve: 90, dmg: 11, headMul: 2.2, cd: 0.095, auto: true, spread: 0.028, kick: 0.005 },
  { name: 'ГРАВИПУШКА', cd: 0.45 },
];
let currentWeapon = 0;
let weaponCooldown = 0;
let firing = false;
let swingT = 0;
let vmKick = 0;

const viewmodel = new THREE.Group();
camera.add(viewmodel);
const vmMetal = new THREE.MeshStandardMaterial({ color: 0x2c313a, roughness: 0.45, metalness: 0.7 });
const vmDark = new THREE.MeshStandardMaterial({ color: 0x14181d, roughness: 0.5, metalness: 0.5 });
const vmOrange = new THREE.MeshStandardMaterial({ color: 0xb03a2e, roughness: 0.6 });

function vmBox(parent, x, y, z, w, h, d, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
const vmCrowbar = new THREE.Group();
vmBox(vmCrowbar, 0, 0, -0.05, 0.045, 0.045, 0.55, vmOrange);
vmBox(vmCrowbar, 0, 0.06, -0.32, 0.045, 0.14, 0.06, vmOrange);
vmBox(vmCrowbar, 0, 0.12, -0.26, 0.045, 0.05, 0.16, vmOrange);
viewmodel.add(vmCrowbar);

const vmPistol = new THREE.Group();
vmBox(vmPistol, 0, 0, -0.05, 0.05, 0.09, 0.3, vmMetal);
vmBox(vmPistol, 0, -0.09, 0.06, 0.05, 0.14, 0.07, vmDark);
vmBox(vmPistol, 0, 0.01, -0.23, 0.03, 0.03, 0.12, vmDark);
viewmodel.add(vmPistol);

const vmSmg = new THREE.Group();
vmBox(vmSmg, 0, 0, -0.05, 0.06, 0.11, 0.4, vmMetal);
vmBox(vmSmg, 0, -0.13, 0, 0.045, 0.18, 0.06, vmDark);
vmBox(vmSmg, 0, 0.01, -0.3, 0.035, 0.035, 0.2, vmDark);
vmBox(vmSmg, 0, 0.09, 0.12, 0.04, 0.06, 0.1, vmDark);
viewmodel.add(vmSmg);

const vmGrav = new THREE.Group();
vmBox(vmGrav, 0, 0, -0.05, 0.13, 0.13, 0.42, new THREE.MeshStandardMaterial({ color: 0x46505c, roughness: 0.5, metalness: 0.6 }));
vmBox(vmGrav, 0, 0, -0.3, 0.09, 0.09, 0.12, vmMetal);
const gravCore = new THREE.Mesh(
  new THREE.TorusGeometry(0.11, 0.022, 10, 20),
  new THREE.MeshBasicMaterial({ color: 0x5fd8ff })
);
gravCore.position.set(0, 0, -0.38);
vmGrav.add(gravCore);
viewmodel.add(vmGrav);

const muzzleLight = new THREE.PointLight(0xffc070, 0, 12);
muzzleLight.position.set(0.28, -0.2, -0.9);
camera.add(muzzleLight);
const gravLight = new THREE.PointLight(0x55ccff, 0, 5);
gravLight.position.set(0.28, -0.22, -0.85);
camera.add(gravLight);

const weaponGroups = [vmCrowbar, vmPistol, vmSmg, vmGrav];

function setWeapon(i) {
  currentWeapon = i;
  weaponGroups.forEach((g, j) => { g.visible = j === i; });
  weaponEl.textContent = weapons[i].name;
  dropHeld();
  updateAmmoHUD();
}
function updateAmmoHUD() {
  const w = weapons[currentWeapon];
  if (w.melee) ammoEl.textContent = '∞';
  else if (currentWeapon === 3) ammoEl.textContent = held ? 'ЗАХВАТ' : 'ГОТОВА';
  else ammoEl.textContent = w.clip + ' / ' + w.reserve;
}

function tryFire() {
  if (weaponCooldown > 0) return;
  const w = weapons[currentWeapon];
  if (currentWeapon === 0) {
    weaponCooldown = w.cd;
    swingT = 0.28;
    sfx.swing();
    setTimeout(() => meleeHit(w), 110);
  } else if (currentWeapon <= 2) {
    if (w.clip <= 0) { sfx.dry(); weaponCooldown = 0.25; return; }
    weaponCooldown = w.cd;
    w.clip--;
    if (currentWeapon === 1) sfx.pistol(); else sfx.smg();
    muzzleLight.intensity = 3;
    vmKick = currentWeapon === 1 ? 0.09 : 0.05;
    player.pitch += w.kick;
    shootBullet(w);
    updateAmmoHUD();
  } else {
    weaponCooldown = w.cd;
    gravPunt();
  }
}
addEventListener('mousedown', (e) => {
  if (!locked || state !== 'play') return;
  if (e.button === 0) { firing = true; tryFire(); }
  if (e.button === 2) tryGrab();
});
addEventListener('mouseup', (e) => { if (e.button === 0) firing = false; });
addEventListener('contextmenu', (e) => e.preventDefault());

function shootBullet(w) {
  const origin = camera.getWorldPosition(new THREE.Vector3());
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  dir.x += (Math.random() - 0.5) * w.spread;
  dir.y += (Math.random() - 0.5) * w.spread;
  dir.z += (Math.random() - 0.5) * w.spread;
  dir.normalize();
  const from = origin.clone().addScaledVector(dir, 0.6);
  tracer(from, dir, 60, 0xffd9a0);
  const hit = hitTest(origin, dir, 60);
  if (hit) {
    hit.enemy.damage(w.dmg * (hit.head ? w.headMul : 1));
    if (hit.head) sfx.headshot();
  } else {
    const wall = raycastWorld(origin, dir, 60);
    if (wall) impact(wall.point);
  }
}

function meleeHit(w) {
  const origin = camera.getWorldPosition(new THREE.Vector3());
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const hit = hitTest(origin, dir, w.reach, 0.6);
  if (hit) {
    hit.enemy.damage(w.dmg);
    sfx.hitFlesh();
    return;
  }
  const c = nearestCone(origin, dir, 2.6, 0.5);
  if (c) { c.vel.addScaledVector(dir, 4); sfx.hitFlesh(); }
}

function reload() {
  const w = weapons[currentWeapon];
  if (!w || w.melee || currentWeapon === 3) return;
  if (w.clip >= w.clipMax || w.reserve <= 0) return;
  const take = Math.min(w.clipMax - w.clip, w.reserve);
  w.clip += take;
  w.reserve -= take;
  sfx.reload();
  updateAmmoHUD();
}

// ================= HIT HELPERS =================
function raySphere(origin, dir, center, r) {
  const oc = center.clone().sub(origin);
  const t = oc.dot(dir);
  if (t < 0) return -1;
  const d2 = oc.lengthSq() - t * t;
  return d2 <= r * r ? t : -1;
}
function raycastWorld(origin, dir, maxDist) {
  const ray = new THREE.Ray(origin, dir);
  let best = null;
  const tmp = new THREE.Vector3();
  for (const s of statics) {
    const p = ray.intersectBox(s.box, tmp);
    if (p) {
      const d = p.distanceTo(origin);
      if (d <= maxDist && (!best || d < best.distance)) best = { point: p.clone(), distance: d };
    }
  }
  const gp = ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), tmp);
  if (gp) {
    const d = gp.distanceTo(origin);
    if (d <= maxDist && (!best || d < best.distance)) best = { point: gp.clone(), distance: d };
  }
  return best;
}
function hasLOS(from, to) {
  const dir = to.clone().sub(from);
  const dist = dir.length();
  if (dist < 0.001) return true;
  dir.divideScalar(dist);
  const w = raycastWorld(from, dir, dist);
  return !w || w.distance > dist - 0.5;
}
function hitTest(origin, dir, maxDist, extraPerp = 0.5) {
  const wall = raycastWorld(origin, dir, maxDist);
  const wallDist = wall ? wall.distance : Infinity;
  let bestE = null, bestT = Infinity, isHead = false;
  for (const e of enemies) {
    if (e.dead) continue;
    const headC = e.group.position.clone(); headC.y += e.headY;
    const bodyC = e.group.position.clone(); bodyC.y += e.bodyY;
    const tH = raySphere(origin, dir, headC, e.headR);
    const tB = raySphere(origin, dir, bodyC, e.bodyR + extraPerp);
    let t = -1, head = false;
    if (tH > 0 && (tB < 0 || tH <= tB + 0.15)) { t = tH; head = true; }
    else if (tB > 0) t = tB;
    if (t > 0 && t < bestT && t < wallDist) { bestT = t; bestE = e; isHead = head; }
  }
  return bestE ? { enemy: bestE, distance: bestT, head: isHead } : null;
}

function tracer(from, dir, len, color) {
  const geo = new THREE.BufferGeometry().setFromPoints([
    from.clone(),
    from.clone().addScaledVector(dir, len),
  ]);
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.85 }));
  scene.add(line);
  effects.push({ obj: line, life: 0.07, fade: 8 });
}
function impact(point) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(0.05),
    new THREE.MeshBasicMaterial({ color: 0xffcc88, transparent: true })
  );
  m.position.copy(point);
  scene.add(m);
  effects.push({ obj: m, life: 0.18, fade: 5 });
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(
      new THREE.SphereGeometry(0.02),
      new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true })
    );
    s.position.copy(point);
    scene.add(s);
    effects.push({ obj: s, life: 0.3, fade: 3, vel: new THREE.Vector3((Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4), grav: true });
  }
  sfx.impact();
}
function updateEffects(dt) {
  for (let i = effects.length - 1; i >= 0; i--) {
    const f = effects[i];
    f.life -= dt;
    if (f.vel) {
      if (f.grav) f.vel.y -= 9 * dt;
      f.obj.position.addScaledVector(f.vel, dt);
    }
    if (f.obj.material) f.obj.material.opacity = Math.max(0, Math.min(1, f.life * f.fade));
    if (f.life <= 0) { scene.remove(f.obj); effects.splice(i, 1); }
  }
}

// ================= PHYSICS =================
let crateBoxes = [];
function collideAny(box, includeCrates) {
  for (const s of statics) if (box.intersectsBox(s.box)) return true;
  if (includeCrates) for (const c of crateBoxes) if (box.intersectsBox(c)) return true;
  return false;
}
function moveEntity(pos, vel, halfW, height, dt, includeCrates = true) {
  let grounded = false;
  const mk = () => new THREE.Box3(
    new THREE.Vector3(pos.x - halfW, pos.y, pos.z - halfW),
    new THREE.Vector3(pos.x + halfW, pos.y + height, pos.z + halfW)
  );
  pos.x += vel.x * dt;
  if (collideAny(mk(), includeCrates)) { pos.x -= vel.x * dt; vel.x = 0; }
  pos.z += vel.z * dt;
  if (collideAny(mk(), includeCrates)) { pos.z -= vel.z * dt; vel.z = 0; }
  pos.y += vel.y * dt;
  if (collideAny(mk(), includeCrates)) {
    if (vel.y <= 0) {
      let top = 0;
      for (const s of statics) {
        if (pos.x + halfW > s.box.min.x && pos.x - halfW < s.box.max.x &&
            pos.z + halfW > s.box.min.z && pos.z - halfW < s.box.max.z &&
            s.box.max.y <= pos.y - vel.y * dt + 0.4 && s.box.max.y > top) top = s.box.max.y;
      }
      if (includeCrates) {
        for (const cb of crateBoxes) {
          if (pos.x + halfW > cb.min.x && pos.x - halfW < cb.max.x &&
              pos.z + halfW > cb.min.z && pos.z - halfW < cb.max.z &&
              cb.max.y <= pos.y - vel.y * dt + 0.4 && cb.max.y > top) top = cb.max.y;
        }
      }
      pos.y = top;
      grounded = true;
    }
    vel.y = 0;
  }
  if (pos.y <= 0) { pos.y = 0; if (vel.y < 0) vel.y = 0; grounded = true; }
  return grounded;
}

// ================= CRATES =================
function addCrate(x, y, z, size = 0.9) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), MAT.crate);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  world.add(mesh);
  mesh.position.set(x, y + size / 2, z);
  crates.push({ mesh, size, half: size / 2, vel: new THREE.Vector3(), thrown: false });
}
let held = null;
function tryGrab() {
  if (currentWeapon !== 3 || held) return;
  const origin = camera.getWorldPosition(new THREE.Vector3());
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  let best = null, bd = 7;
  for (const c of crates) {
    const to = c.mesh.position.clone().sub(origin);
    const along = to.dot(dir);
    if (along < 0 || along > bd) continue;
    const perp = to.addScaledVector(dir, -along).length();
    if (perp < 1.3) { best = c; bd = along; }
  }
  if (best) {
    held = best;
    held.thrown = false;
    sfx.grab();
    gravLight.intensity = 1.5;
    updateAmmoHUD();
  } else {
    gravLight.intensity = 0.8;
  }
}
function dropHeld() {
  if (held) { held.vel.set(0, 0, 0); held = null; }
}
function gravPunt() {
  if (held) {
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    held.vel.copy(dir).multiplyScalar(27);
    held.thrown = true;
    held = null;
    gravLight.intensity = 2.5;
    sfx.punt();
  } else {
    const origin = camera.getWorldPosition(new THREE.Vector3());
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const hit = hitTest(origin, dir, 40, 0.9);
    if (hit) {
      hit.enemy.vel.x += dir.x * 13;
      hit.enemy.vel.z += dir.z * 13;
      hit.enemy.damage(5);
      gravLight.intensity = 2.5;
      sfx.punt();
    }
  }
  updateAmmoHUD();
}
function nearestCone(origin, dir, maxDist, maxPerp) {
  let best = null, bt = maxDist;
  for (const c of crates) {
    const to = c.mesh.position.clone().sub(origin);
    const along = to.dot(dir);
    if (along < 0 || along > bt) continue;
    if (to.addScaledVector(dir, -along).length() < maxPerp) { best = c; bt = along; }
  }
  return best;
}
function updateCrates(dt) {
  crateBoxes = [];
  for (const c of crates) {
    if (held === c) {
      const target = new THREE.Vector3();
      const dir = new THREE.Vector3();
      camera.getWorldDirection(dir);
      camera.getWorldPosition(target);
      target.addScaledVector(dir, 2.2);
      c.mesh.position.lerp(target, 0.4);
      c.vel.set(0, 0, 0);
    } else {
      c.vel.y -= 18 * dt;
      const feet = new THREE.Vector3(c.mesh.position.x, c.mesh.position.y - c.half, c.mesh.position.z);
      const grounded = moveEntity(feet, c.vel, c.half, c.size, dt, false);
      c.mesh.position.set(feet.x, feet.y + c.half, feet.z);
      if (grounded) {
        c.vel.x *= 0.82;
        c.vel.z *= 0.82;
        c.thrown = false;
      }
      if (c.thrown && c.vel.length() > 8) {
        for (const e of enemies) {
          if (e.dead) continue;
          if (e.group.position.distanceTo(c.mesh.position) < 1.5) {
            e.damage(50);
            c.vel.multiplyScalar(-0.25);
            c.thrown = false;
            sfx.hitFlesh();
          }
        }
      }
    }
    crateBoxes.push(new THREE.Box3().setFromCenterAndSize(c.mesh.position, new THREE.Vector3(c.size, c.size, c.size)));
  }
}

// ================= ENEMIES =================
const TYPES = {
  soldier: { hp: 60, speed: 3.4, bodyY: 1.0, bodyR: 0.55, headY: 1.72, headR: 0.24, shootCd: [1.0, 2.0], dmg: [4, 9], color: 0x2b3542, visor: 0x66e0ff, scale: 1 },
  heavy: { hp: 170, speed: 2.1, bodyY: 1.1, bodyR: 0.7, headY: 1.9, headR: 0.26, shootCd: [1.6, 2.6], dmg: [6, 10], color: 0x3d2f22, visor: 0xffaa33, scale: 1.25 },
};
function makeEnemy(type, x, z) {
  const t = TYPES[type];
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: t.color, roughness: 0.6, metalness: 0.3 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.0, 0.45), bodyMat);
  body.position.y = t.bodyY;
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.6, 0.4), new THREE.MeshStandardMaterial({ color: 0x4a4f57, roughness: 0.7 }));
  legs.position.y = 0.3;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), new THREE.MeshStandardMaterial({ color: 0x181c23, roughness: 0.4, metalness: 0.6 }));
  head.position.y = t.headY;
  const visorMat = new THREE.MeshBasicMaterial({ color: t.visor });
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.09, 0.04), visorMat);
  visor.position.set(0, t.headY + 0.02, 0.17);
  const gun = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.65), vmDark);
  gun.position.set(0.32, t.bodyY + 0.15, 0.3);
  for (const m of [body, legs, head, visor, gun]) { m.castShadow = true; group.add(m); }
  if (type === 'heavy') {
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.08), MAT.emissiveOrange);
    shield.position.set(0, t.bodyY, 0.28);
    group.add(shield);
  }
  group.scale.setScalar(t.scale);
  group.position.set(x, 0, z);
  world.add(group);
  const e = {
    type, group,
    headY: t.headY, headR: t.headR, bodyY: t.bodyY, bodyR: t.bodyR,
    vel: new THREE.Vector3(),
    health: t.hp, maxHp: t.hp, dead: false, deadT: 0,
    shootTimer: 1 + Math.random() * 2,
    onGround: false,
    strafeSeed: Math.random() * 10,
    damage(dmg) {
      if (this.dead) return;
      this.health -= dmg;
      visorMat.color.setHex(0xff4444);
      setTimeout(() => { visorMat.color.setHex(t.visor); }, 90);
      if (this.health <= 0) {
        this.dead = true;
        sfx.kill();
        game.kills++;
        updateTopRight();
        onEnemyKilled();
      }
    },
  };
  enemies.push(e);
  return e;
}
function enemyShoot(e) {
  const t = TYPES[e.type];
  const from = e.group.position.clone().add(new THREE.Vector3(0, e.headY - 0.2, 0));
  const shots = e.type === 'heavy' ? 3 : 1;
  for (let i = 0; i < shots; i++) {
    setTimeout(() => {
      if (e.dead || state !== 'play') return;
      const target = camera.position.clone();
      const dir = target.sub(from).normalize();
      tracer(from, dir, 40, 0xff9a70);
      noiseHit(0.12, 1000, 0.1);
      const dist = from.distanceTo(camera.position);
      const w = raycastWorld(from, dir, dist + 2);
      if (!w || w.distance > dist - 0.5) {
        const accuracy = Math.max(0.1, 1 - dist / 55) * 0.72;
        if (Math.random() < accuracy) hurtPlayer(t.dmg[0] + Math.random() * (t.dmg[1] - t.dmg[0]));
      } else {
        impact(w.point);
      }
    }, i * 130);
  }
}
function updateEnemies(dt) {
  for (const e of enemies) {
    if (e.dead) {
      if (e.deadT < 1.2) {
        e.deadT += dt;
        e.group.rotation.x = Math.min(Math.PI / 2, e.group.rotation.x + dt * 3.2);
        e.group.position.y = Math.max(-0.1, e.group.position.y - dt * 0.6);
        if (e.deadT >= 1.2) e.group.visible = false;
      }
      continue;
    }
    const toPlayer = camera.position.clone().sub(e.group.position);
    const dist = toPlayer.length();
    toPlayer.y = 0;
    toPlayer.normalize();
    const eye = e.group.position.clone().add(new THREE.Vector3(0, e.headY, 0));
    const los = hasLOS(eye, camera.position);
    if (los && dist < 42) {
      e.group.rotation.y = Math.atan2(camera.position.x - e.group.position.x, camera.position.z - e.group.position.z);
      if (dist > 16 || e.type === 'soldier') {
        e.vel.x = toPlayer.x * TYPES[e.type].speed * 0.8;
        e.vel.z = toPlayer.z * TYPES[e.type].speed * 0.8;
      } else {
        e.vel.x *= 0.9;
        e.vel.z *= 0.9;
      }
      const side = new THREE.Vector3(-toPlayer.z, 0, toPlayer.x);
      const sw = Math.sin(performance.now() / 850 + e.strafeSeed) * 1.6;
      e.vel.x += side.x * sw;
      e.vel.z += side.z * sw;
      e.shootTimer -= dt;
      if (e.shootTimer <= 0) {
        e.shootTimer = TYPES[e.type].shootCd[0] + Math.random() * (TYPES[e.type].shootCd[1] - TYPES[e.type].shootCd[0]);
        enemyShoot(e);
      }
    } else {
      e.vel.x = toPlayer.x * TYPES[e.type].speed;
      e.vel.z = toPlayer.z * TYPES[e.type].speed;
    }
    e.vel.y -= 22 * dt;
    moveEntity(e.group.position, e.vel, 0.4 * TYPES[e.type].scale, 1.9 * TYPES[e.type].scale, dt, false);
  }
}

// ================= PICKUPS =================
function addPickup(kind, x, z) {
  const mat = kind === 'health' ? MAT.emissiveRed : MAT.emissiveOrange;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), mat);
  mesh.position.set(x, 0.7, z);
  mesh.castShadow = true;
  world.add(mesh);
  pickups.push({ kind, mesh, t: Math.random() * 6 });
}
function updatePickups(dt) {
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    p.t += dt;
    p.mesh.rotation.y += dt * 2;
    p.mesh.position.y = 0.7 + Math.sin(p.t * 3) * 0.12;
    if (p.mesh.position.distanceTo(camera.position) < 1.4) {
      if (p.kind === 'health') {
        if (player.health >= 100) continue;
        player.health = Math.min(100, player.health + 35);
        toast('+35 ЗДОРОВЬЕ');
      } else {
        weapons[1].reserve = Math.min(120, weapons[1].reserve + 12);
        weapons[2].reserve = Math.min(180, weapons[2].reserve + 45);
        toast('+ ПАТРОНЫ');
      }
      sfx.pickup();
      updateAmmoHUD();
      world.remove(p.mesh);
      pickups.splice(i, 1);
    }
  }
}

// ================= TRIGGERS =================
function addTrigger(x, z, r, fn) {
  triggers.push({ pos: new THREE.Vector3(x, 0, z), r, fn, done: false });
}
function updateTriggers() {
  for (const t of triggers) {
    if (t.done) continue;
    const d = Math.hypot(player.pos.x - t.pos.x, player.pos.z - t.pos.z);
    if (d < t.r) { t.done = true; t.fn(t); }
  }
}

// ================= LIGHTING =================
let levelSun = null;
let levelHemi = null;
function setupLighting(level) {
  if (levelSun) scene.remove(levelSun);
  if (levelHemi) scene.remove(levelHemi);
  if (level === 1) {
    scene.fog = new THREE.Fog(0x9db8c9, 35, 160);
    buildSky(0x6f93b8, 0xd8e4ec);
    levelSun = new THREE.DirectionalLight(0xfff0d8, 1.5);
    levelSun.position.set(45, 65, 25);
    levelHemi = new THREE.HemisphereLight(0xcfe4ff, 0x4a4438, 0.85);
  } else {
    scene.fog = new THREE.Fog(0x0b1420, 12, 80);
    buildSky(0x030810, 0x0e2233);
    levelSun = new THREE.DirectionalLight(0x88aaff, 0.35);
    levelSun.position.set(-30, 50, -20);
    levelHemi = new THREE.HemisphereLight(0x2a4a66, 0x0c141c, 0.5);
  }
  levelSun.castShadow = true;
  levelSun.shadow.mapSize.set(2048, 2048);
  levelSun.shadow.camera.left = -70; levelSun.shadow.camera.right = 70;
  levelSun.shadow.camera.top = 70; levelSun.shadow.camera.bottom = -70;
  scene.add(levelSun);
  scene.add(levelHemi);
}

// ================= LEVEL 1: WHITE FOREST =================
function buildLevel1() {
  clearWorld();
  setupLighting(1);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), MAT.ground1);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  world.add(ground);

  addStatic(0, 0, -52, 110, 6, 2, MAT.concrete);
  addStatic(0, 0, 52, 110, 6, 2, MAT.concrete);
  addStatic(-52, 0, 0, 2, 6, 110, MAT.concrete);
  addStatic(52, 0, 0, 2, 6, 110, MAT.concrete);

  addStatic(-26, 0, -20, 14, 7, 10, MAT.concrete);
  addStatic(-19.5, 0, -14.5, 3, 2.4, 1, MAT.concreteDark);
  addStatic(28, 0, -26, 10, 5, 14, MAT.metal);
  addStatic(-18, 0, 26, 12, 6, 8, MAT.concrete);
  addStatic(20, 0, 29, 16, 4, 10, MAT.rust);
  addStatic(0, 0, -36, 24, 8, 8, MAT.concreteDark);
  addStatic(38, 0, -8, 6, 4, 6, MAT.rust);
  addStatic(-40, 0, 12, 8, 3, 6, MAT.metal);

  addStatic(-6, 0, 4, 9, 1.5, 1, MAT.sandbag);
  addStatic(11, 0, -4, 1, 1.5, 9, MAT.sandbag);
  addStatic(-30, 0, 4, 1, 2.2, 10, MAT.concreteDark);
  addStatic(4, 0, 14, 6, 1.2, 1, MAT.sandbag);
  addStatic(33, 0, 12, 1, 1.8, 7, MAT.danger);

  addStatic(-44, 0, -30, 1.2, 8, 40, MAT.danger);
  for (const p of [[-12, -6], [16, 12], [-36, -28], [40, -22], [8, 34]]) {
    addStatic(p[0], 0, p[1], 0.35, 5.5, 0.35, MAT.metal);
    const lamp = new THREE.PointLight(0xffd9a0, 0.7, 20);
    lamp.position.set(p[0], 5.4, p[1]);
    world.add(lamp);
  }

  addCrate(-6, 0, 10);
  addCrate(-7.2, 0, 10.4);
  addCrate(-6.5, 0.9, 10.2);
  addCrate(7, 0, -2);
  addCrate(16, 0, 9);
  addCrate(-2, 0, -16);
  addCrate(31, 0, 4);

  addPickup('health', -24, -12);
  addPickup('ammo', 26, -18);
  addPickup('health', 34, 16);
  addPickup('ammo', -36, 20);

  makeEnemy('soldier', -20, -30);
  makeEnemy('soldier', 25, -34);
  makeEnemy('soldier', -6, -44);
  makeEnemy('soldier', 12, 30);
  makeEnemy('soldier', -36, 16);
  makeEnemy('soldier', 36, -14);
  makeEnemy('heavy', 0, -47);

  player.pos.set(0, 0, 42);
  player.vel.set(0, 0, 0);
  player.yaw = Math.PI;
  player.pitch = 0;
}

let trainBuilt = false;
function buildTrain() {
  if (trainBuilt) return;
  trainBuilt = true;
  addStatic(0, 0, -46, 4, 1, 6, MAT.metal);
  addStatic(0, 1, -49, 3.6, 2.6, 2.2, MAT.rust);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.3, 0.6), MAT.emissiveRed);
  lamp.position.set(0, 2.6, -47.5);
  world.add(lamp);
  const pl = new THREE.PointLight(0xff4020, 1.2, 14);
  pl.position.set(0, 3, -47.5);
  world.add(pl);
  addTrigger(0, -43, 5, () => goLevel2());
}

// ================= LEVEL 2: BOREALIS =================
let snow = null;
function buildSnow() {
  const N = 1600;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 130;
    pos[i * 3 + 1] = Math.random() * 35;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 130;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  snow = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xcfe4ff, size: 0.14, transparent: true, opacity: 0.85 }));
  scene.add(snow);
}
function removeSnow() {
  if (snow) { scene.remove(snow); snow.geometry.dispose(); snow.material.dispose(); snow = null; }
}
function buildLevel2() {
  clearWorld();
  trainBuilt = false;
  removeSnow();
  buildSnow();
  setupLighting(2);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), MAT.snow);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  world.add(ground);

  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    addStatic(Math.cos(a) * 30, 0, Math.sin(a) * 30 - 10, 6 + (i % 3) * 2, 4 + (i % 2) * 2, 5 + (i % 3), MAT.ice);
  }
  addStatic(0, 0, -20, 30, 1.2, 6, MAT.ice);
  addStatic(-10, 1.2, -26, 4, 1.2, 8, MAT.ice);
  addStatic(10, 1.2, -26, 4, 1.2, 8, MAT.ice);

  addStatic(0, 0, -60, 110, 6, 2, MAT.concreteDark);
  addStatic(0, 0, 58, 110, 6, 2, MAT.concreteDark);
  addStatic(-50, 0, 0, 2, 6, 120, MAT.concreteDark);
  addStatic(50, 0, 0, 2, 6, 120, MAT.concreteDark);

  addStatic(-23, 0, -44, 3, 12, 22, MAT.hull);
  addStatic(23, 0, -44, 3, 12, 22, MAT.hull);
  addStatic(0, 0, -54, 49, 12, 3, MAT.hull);
  addStatic(0, 12, -44, 49, 2, 22, MAT.hull);
  addStatic(-14, 0, -32.5, 3, 8, 3, MAT.hull);
  addStatic(14, 0, -32.5, 3, 8, 3, MAT.hull);
  addStatic(0, 8, -32.5, 31, 4, 3, MAT.hull);
  for (let i = 0; i < 5; i++) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(40, 0.25, 0.25), MAT.emissiveCyan);
    strip.position.set(0, 3 + i * 1.6, -33.4);
    world.add(strip);
  }
  addStatic(0, 0, -38, 10, 0.4, 4, MAT.metal);
  const core = new THREE.Mesh(new THREE.SphereGeometry(2.2, 24, 18), MAT.emissiveCyan);
  core.position.set(0, 5, -44);
  world.add(core);
  const coreLight = new THREE.PointLight(0x44ccff, 2.2, 40);
  coreLight.position.set(0, 5, -44);
  world.add(coreLight);
  addStatic(-6, 0, -42, 3, 3, 3, MAT.metal);
  addStatic(6, 0, -42, 3, 3, 3, MAT.metal);

  addStatic(-22, 0, 8, 1.4, 3, 12, MAT.hull);
  addStatic(22, 0, 2, 12, 3, 1.4, MAT.hull);
  addCrate(-14, 0, -8);
  addCrate(15, 0, -14);
  addCrate(0, 0, 6);
  addCrate(-20, 0, -20);
  addCrate(24, 0, -28);

  addPickup('health', -30, 4);
  addPickup('health', 30, -10);
  addPickup('ammo', 0, 18);
  addPickup('health', -26, -34);
  addPickup('ammo', 26, -38);

  makeEnemy('soldier', -20, -20);
  makeEnemy('soldier', 20, -24);
  makeEnemy('soldier', -8, -38);
  makeEnemy('soldier', 8, -38);
  makeEnemy('soldier', -34, -16);
  makeEnemy('soldier', 34, -20);
  makeEnemy('heavy', 0, -30);
  makeEnemy('heavy', -30, -36);

  player.pos.set(0, 0, 36);
  player.vel.set(0, 0, 0);
  player.yaw = Math.PI;
  player.pitch = 0;
  addTrigger(0, -42, 5, (t) => {
    if (enemies.some(e => !e.dead)) {
      toast('ЯДРО ЗАБЛОКИРОВАНО — УНИЧТОЖЬТЕ СИЛЫ АЛЬЯНСА');
      t.done = false;
      return;
    }
    finale();
  });
}

// ================= GAME FLOW =================
const game = { level: 1, kills: 0, phase: 'l1' };
function setObjective(text) { objectiveEl.textContent = text; }
function updateTopRight() {
  topRightEl.innerHTML = 'УБИТО: ' + game.kills + '<br>ГЛАВА: ' + (game.level === 1 ? '1 — ПЕПЕЛ СЕВЕРА' : '2 — БОРЕАЛИС');
}
function chapter1Intro() {
  say('G-MAN', 'Проснитесь... и услышьте меня, мистер Фримен.', 3.8);
  say('G-MAN', 'Мои работодатели не в восторге от вчерашней импровизации. Но у меня к вам предложение.', 4.5);
  say('АЛИКС (РАДИО)', 'Гордон?! Слава Богу! Адвизоры ударили по базе — они везде! Держись, я пробиваюсь к тебе!', 4.5);
  say('МЭГНУССОН (РАДИО)', 'Фримен! Данные Илая — координаты Бореалиса — у меня. Сначала зачистите площадку!', 4.2);
  setObjective('ЦЕЛЬ: зачистить площадку от солдат Альянса');
  updateTopRight();
}
function onEnemyKilled() {
  if (game.phase === 'l1' && game.kills === 3) {
    say('АЛИКС (РАДИО)', 'Вижу тебя сверху! Хорошо работаешь... Отец бы гордился. Уходим через поезд на юге, понял?', 4.5);
  }
  const alive = enemies.filter(x => !x.dead).length;
  if (game.phase === 'l1' && alive === 0) {
    say('МЭГНУССОН (РАДИО)', 'Чисто! Поезд готов — южная платформа, мигающий красный фонарь. Бегом, Фримен!', 4.2);
    setObjective('ЦЕЛЬ: добраться до поезда (юг, красный фонарь)');
    buildTrain();
  }
  if (game.phase === 'l2' && alive === 0) {
    say('МЭГНУССОН (РАДИО)', 'Ядро в твоём секторе разблокировано! Выстрел по разлому — единственный шанс остановить их!', 4.4);
    say('ВОРТИГАУНТ', 'Фримен... ядро ждёт. Прикоснись к свету, и корабль заговорит.', 4);
    setObjective('ЦЕЛЬ: активировать ядро «Бореалиса» (нос корабля)');
  }
}
function goLevel2() {
  if (state !== 'play') return;
  state = 'fade';
  document.exitPointerLock();
  fadeEl.style.opacity = 1;
  say('АЛИКС (РАДИО)', 'Гордон, ты въезжаешь в зону разлома... связь... теряю...', 4);
  setTimeout(() => {
    game.level = 2;
    game.phase = 'l2';
    buildLevel2();
    fadeEl.style.opacity = 0;
    state = 'play';
    updateTopRight();
    say('ВОРТИГАУНТ', 'Фримен. Корабль «Бореалис» дышит между мгновениями. Осторожно: стражи уже внутри.', 4.5);
    setObjective('ЦЕЛЬ: уничтожить силы Альянса на борту');
    renderer.domElement.requestPointerLock();
  }, 2600);
}
function finale() {
  if (state !== 'play') return;
  state = 'finale';
  say('G-MAN', 'Впечатляюще, мистер Фримен. Как всегда — в самый подходящий момент.', 4.2);
  say('АЛИКС (РАДИО)', 'Гордон?! Я вижу небо — оно открывается! Ты сделал это... ТЫ СДЕЛАЛ ЭТО!', 4.5);
  say('G-MAN', 'Не прощайся, мисс Вэнс. Наша сделка ещё не завершена.', 4.2);
  setTimeout(showWin, 13000);
}
function showWin() {
  state = 'win';
  document.exitPointerLock();
  const t = Math.round((performance.now() - startTime) / 1000);
  overlay.querySelector('h1').textContent = 'РАЗЛОМ ЗАКРЫТ';
  overlay.querySelector('h2').textContent = 'ГЛАВА 2: БОРЕАЛИС — ЗАВЕРШЕНА';
  overlay.querySelector('p').innerHTML =
    'Выстрел «Бореалиса» запечатал разлом. Небо над Землёй снова чистое.<br>' +
    'Но G-Man всё ещё где-то там. И Аликс тоже.<br><br>' +
    '<b style="color:#ffb066">Врагов уничтожено:</b> ' + game.kills +
    ' · <b style="color:#ffb066">Время:</b> ' + Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
  overlay.querySelector('.start').textContent = '— КЛИКНИТЕ, ЧТОБЫ ИГРАТЬ СНОВА —';
  overlay.classList.remove('hidden');
}
function hurtPlayer(dmg) {
  if (state !== 'play' && state !== 'finale') return;
  player.health -= dmg;
  sfx.hurt();
  vignette.style.opacity = 0.9;
  setTimeout(() => { vignette.style.opacity = 0; }, 160);
  if (player.health <= 0) {
    player.health = 0;
    state = 'dead';
    document.exitPointerLock();
    overlay.querySelector('h1').textContent = 'СИГНАЛ HEV ПОТЕРЯН';
    overlay.querySelector('h2').textContent = 'ГОРДОН ФРИМЕН ПАЛ';
    overlay.querySelector('p').innerHTML =
      'Сектор снова в тишине. Но сопротивление не заканчивается.<br><br>' +
      '<b style="color:#ffb066">Врагов уничтожено:</b> ' + game.kills;
    overlay.querySelector('.start').textContent = '— КЛИКНИТЕ, ЧТОБЫ ПОПРОБОВАТЬ СНОВА —';
    overlay.classList.remove('hidden');
  }
  updateHealthHUD();
}
function updateHealthHUD() {
  healthEl.textContent = Math.ceil(player.health);
  healthEl.style.color = player.health > 60 ? '#ff7a18' : player.health > 25 ? '#ffd166' : '#ff4444';
}

// ================= PLAYER UPDATE =================
function updatePlayer(dt) {
  const speed = keys['ShiftLeft'] || keys['ShiftRight'] ? 9 : 5.5;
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
  player.onGround = moveEntity(player.pos, player.vel, player.radius, player.height, dt, true);
  camera.position.set(player.pos.x, player.pos.y + player.eye, player.pos.z);
  camera.rotation.set(0, 0, 0);
  camera.rotateY(player.yaw);
  camera.rotateX(player.pitch);
}
function updateWeapon(dt) {
  weaponCooldown = Math.max(0, weaponCooldown - dt);
  muzzleLight.intensity = Math.max(0, muzzleLight.intensity - dt * 30);
  gravLight.intensity = Math.max(0, gravLight.intensity - dt * 5);
  if (firing && weapons[currentWeapon].auto && state === 'play') tryFire();
  if (swingT > 0) {
    swingT -= dt;
    vmCrowbar.rotation.x = -Math.sin((0.28 - swingT) / 0.28 * Math.PI) * 1.5;
    vmCrowbar.rotation.z = Math.sin((0.28 - swingT) / 0.28 * Math.PI) * 0.4;
  } else {
    vmCrowbar.rotation.set(0, 0, 0);
  }
  vmKick = Math.max(0, vmKick - dt * 0.6);
  const t = performance.now() / 1000;
  const moving = player.vel.x * player.vel.x + player.vel.z * player.vel.z > 0.5;
  const bob = moving ? Math.sin(t * 9) * 0.016 : Math.sin(t * 2) * 0.004;
  viewmodel.position.set(0, bob, vmKick);
  gravCore.rotation.z += dt * 2;
  gravCore.material.color.setHex(held ? 0xffa040 : 0x5fd8ff);
  if (currentWeapon === 1 && weapons[1].clip === 0) hintEl.textContent = weapons[1].reserve > 0 ? 'R — ПЕРЕЗАРЯДКА' : 'НЕТ ПАТРОНОВ — ИЩИ ЯЩИКИ';
  else if (currentWeapon === 2 && weapons[2].clip === 0) hintEl.textContent = weapons[2].reserve > 0 ? 'R — ПЕРЕЗАРЯДКА' : '';
  else if (currentWeapon === 3) hintEl.textContent = held ? 'ЛКМ — бросить объект' : 'ПКМ / E — схватить объект';
  else hintEl.textContent = '';
}

// ================= SNOW =================
function updateSnow(dt) {
  if (!snow) return;
  const pos = snow.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let y = pos.getY(i) - dt * (2.2 + (i % 5) * 0.4);
    if (y < 0) {
      y = 35;
      pos.setX(i, camera.position.x + (Math.random() - 0.5) * 130);
      pos.setZ(i, camera.position.z + (Math.random() - 0.5) * 130);
    }
    pos.setY(i, y);
  }
  pos.needsUpdate = true;
}

// ================= MAIN LOOP =================
const clock = new THREE.Clock();
buildLevel1();
setWeapon(0);
updateHealthHUD();
updateAmmoHUD();
setObjective('ЦЕЛЬ: кликните по экрану, чтобы начать');

function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, clock.getDelta());
  updateDialogue(dt);
  if (locked && (state === 'play' || state === 'finale')) {
    updatePlayer(dt);
    updateWeapon(dt);
    updateCrates(dt);
    if (state === 'play') {
      updateEnemies(dt);
      updateTriggers();
    }
    updatePickups(dt);
    updateEffects(dt);
    updateSnow(dt);
    updateHealthHUD();
  }
  renderer.render(scene, camera);
}
loop();
