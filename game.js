import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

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
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 700);
scene.add(camera);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.5, 0.7, 0.82);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
});

const world = new THREE.Group();
scene.add(world);

const statics = [];
const enemies = [];
const crates = [];
const pickups = [];
const weaponPickups = [];
const projectiles = [];
const effects = [];
const triggers = [];
const doors = [];
const plates = [];
const planks = [];
let crateBoxes = [];
let plankBoxes = [];

const MAT = {
  ground: new THREE.MeshStandardMaterial({ color: 0x59684f, roughness: 0.95 }),
  concrete: new THREE.MeshStandardMaterial({ color: 0x878b91, roughness: 0.9 }),
  concreteDark: new THREE.MeshStandardMaterial({ color: 0x565a61, roughness: 0.9 }),
  bunkerFloor: new THREE.MeshStandardMaterial({ color: 0x4b4f55, roughness: 0.85 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.55, metalness: 0.6 }),
  hull: new THREE.MeshStandardMaterial({ color: 0x232830, roughness: 0.5, metalness: 0.75 }),
  rust: new THREE.MeshStandardMaterial({ color: 0x7a4b32, roughness: 0.85 }),
  crate: new THREE.MeshStandardMaterial({ color: 0x96693d, roughness: 0.8 }),
  ammoCrate: new THREE.MeshStandardMaterial({ color: 0x4a6b35, roughness: 0.8 }),
  ice: new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.8 }),
  sandbag: new THREE.MeshStandardMaterial({ color: 0x8a7d58, roughness: 1 }),
  danger: new THREE.MeshStandardMaterial({ color: 0xc2571f, roughness: 0.7 }),
  plank: new THREE.MeshStandardMaterial({ color: 0x8a6238, roughness: 0.9 }),
  emissiveCyan: new THREE.MeshStandardMaterial({ color: 0x0a2028, emissive: 0x3fd4ff, emissiveIntensity: 2.4, roughness: 0.4 }),
  emissiveOrange: new THREE.MeshStandardMaterial({ color: 0x2a1200, emissive: 0xff8830, emissiveIntensity: 2.0, roughness: 0.4 }),
  emissiveRed: new THREE.MeshStandardMaterial({ color: 0x200000, emissive: 0xff3020, emissiveIntensity: 2.2, roughness: 0.4 }),
  emissiveGreen: new THREE.MeshStandardMaterial({ color: 0x002000, emissive: 0x40ff70, emissiveIntensity: 2.0, roughness: 0.4 }),
};

// ---- procedural textures ----
function canvasTex(fn, size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  fn(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function speckle(ctx, s, n, alpha) {
  for (let i = 0; i < n; i++) {
    const v = Math.random() < 0.5 ? 0 : 255;
    ctx.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + (Math.random() * alpha).toFixed(3) + ')';
    ctx.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 3, 1 + Math.random() * 3);
  }
}
function noiseTex(base, alpha, n = 2600) {
  return canvasTex((ctx, s) => { ctx.fillStyle = base; ctx.fillRect(0, 0, s, s); speckle(ctx, s, n, alpha); });
}
function tileTex(base, line, n) {
  return canvasTex((ctx, s) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, s, s);
    speckle(ctx, s, 1800, 0.14);
    ctx.strokeStyle = line; ctx.lineWidth = 3;
    for (let i = 0; i <= n; i++) {
      const q = i * s / n;
      ctx.beginPath(); ctx.moveTo(q, 0); ctx.lineTo(q, s); ctx.moveTo(0, q); ctx.lineTo(s, q); ctx.stroke();
    }
  });
}
function panelTex(base) {
  return canvasTex((ctx, s) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, s, s);
    speckle(ctx, s, 1400, 0.12);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 4;
    for (let i = 0; i <= 2; i++) { const q = i * s / 2; ctx.beginPath(); ctx.moveTo(0, q); ctx.lineTo(s, q); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 2;
    for (let i = 0; i <= 2; i++) { const q = i * s / 2 + 3; ctx.beginPath(); ctx.moveTo(0, q); ctx.lineTo(s, q); ctx.stroke(); }
  });
}
MAT.ground.map = noiseTex('#59684f', 0.2, 4200); MAT.ground.map.repeat.set(52, 52);
MAT.concrete.map = noiseTex('#878b91', 0.14); MAT.concrete.map.repeat.set(2, 1.4);
MAT.concreteDark.map = noiseTex('#565a61', 0.15); MAT.concreteDark.map.repeat.set(2, 1.4);
MAT.bunkerFloor.map = tileTex('#4b4f55', 'rgba(0,0,0,0.4)', 4); MAT.bunkerFloor.map.repeat.set(3, 3);
MAT.metal.map = panelTex('#3a4048'); MAT.metal.map.repeat.set(2, 1.2);
MAT.hull.map = panelTex('#232830'); MAT.hull.map.repeat.set(2, 2);
MAT.rust.map = noiseTex('#7a4b32', 0.2, 3200); MAT.rust.map.repeat.set(2, 1.4);
MAT.sandbag.map = noiseTex('#8a7d58', 0.22, 4200); MAT.sandbag.map.repeat.set(3, 1.6);

function addStatic(x, y, z, w, h, d, material, opts = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = opts.noShadow !== true;
  mesh.receiveShadow = true;
  world.add(mesh);
  const st = {
    box: new THREE.Box3(
      new THREE.Vector3(x - w / 2, y, z - d / 2),
      new THREE.Vector3(x + w / 2, y + h, z + d / 2)
    ),
  };
  if (opts.door) { st.door = opts.door; doors.push(opts.door); }
  statics.push(st);
  return mesh;
}
function addDoor(x, z, w, h, d, material) {
  const door = { mesh: null, open: 0, targetOpen: 0, baseY: h / 2, h };
  door.mesh = addStatic(x, 0, z, w, h, d, material, { door });
  return door;
}

function clearWorld() {
  while (world.children.length) {
    const c = world.children.pop();
    if (c.geometry) c.geometry.dispose();
  }
  statics.length = 0; enemies.length = 0; crates.length = 0; pickups.length = 0;
  weaponPickups.length = 0; projectiles.length = 0; effects.length = 0;
  triggers.length = 0; doors.length = 0; plates.length = 0; planks.length = 0;
}

let sky = null;
function buildSky(topColor, bottomColor) {
  if (sky) { scene.remove(sky); sky.geometry.dispose(); sky.material.dispose(); }
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(topColor) }, bottom: { value: new THREE.Color(bottomColor) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = normalize(vP).y * 0.5 + 0.5; gl_FragColor = vec4(mix(bottom, top, pow(h, 0.7)), 1.0); }',
  });
  sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), mat);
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
  shotgun: () => { noiseHit(0.42, 700, 0.25); tone(90, 0.15, 'square', 0.1, -50); },
  rifle: () => { noiseHit(0.26, 2600, 0.12); tone(240, 0.05, 'sawtooth', 0.06, -160); },
  dry: () => tone(200, 0.05, 'square', 0.04),
  reload: () => { tone(340, 0.06, 'square', 0.05); setTimeout(() => tone(260, 0.06, 'square', 0.05), 130); setTimeout(() => tone(420, 0.05, 'square', 0.05), 300); },
  grab: () => tone(480, 0.12, 'sine', 0.07, 260),
  punt: () => { noiseHit(0.2, 700, 0.2); tone(90, 0.25, 'sine', 0.12, 200); },
  hurt: () => tone(110, 0.22, 'sawtooth', 0.09, -40),
  headshot: () => tone(920, 0.09, 'sine', 0.08, 220),
  kill: () => { noiseHit(0.16, 240, 0.3); tone(80, 0.3, 'square', 0.05, -30); },
  pickup: () => { tone(620, 0.08, 'sine', 0.07); setTimeout(() => tone(880, 0.1, 'sine', 0.07), 90); },
  weaponGet: () => { tone(440, 0.1, 'sine', 0.08); setTimeout(() => tone(660, 0.1, 'sine', 0.08), 100); setTimeout(() => tone(880, 0.14, 'sine', 0.08), 200); },
  radio: () => { tone(1200, 0.04, 'square', 0.03); setTimeout(() => tone(1500, 0.04, 'square', 0.03), 60); },
  impact: () => noiseHit(0.05, 3000, 0.05, 'highpass'),
  leap: () => tone(500, 0.15, 'sawtooth', 0.06, -300),
  doorOpen: () => { noiseHit(0.12, 400, 0.7); tone(70, 0.7, 'sawtooth', 0.05, 30); },
  plate: () => tone(700, 0.12, 'sine', 0.07, -200),
  boom: () => { noiseHit(0.4, 300, 0.5); tone(55, 0.5, 'sine', 0.14, -20); },
  striderFire: () => { noiseHit(0.35, 500, 0.3); tone(140, 0.3, 'sawtooth', 0.1, -100); },
  magnum: () => { noiseHit(0.3, 600, 0.35); tone(80, 0.3, 'square', 0.16, -30); },
  crossbow: () => { tone(700, 0.18, 'sawtooth', 0.08, -520); noiseHit(0.08, 2200, 0.1); },
  rpg: () => { noiseHit(0.5, 320, 0.4); tone(120, 0.5, 'sawtooth', 0.12, 260); },
  throw: () => { noiseHit(0.1, 500, 0.12); },
  superWarn: () => { tone(180, 1.3, 'sawtooth', 0.14, 520); },
  superFire: () => { noiseHit(0.6, 260, 0.5); tone(48, 0.8, 'sine', 0.2, -16); },
  bugbait: () => { tone(320, 0.35, 'sine', 0.1, 220); setTimeout(() => tone(480, 0.25, 'sine', 0.08, 160), 120); },
  roar: () => { noiseHit(0.5, 180, 0.45); tone(60, 0.9, 'sawtooth', 0.16, 70); },
  acid: () => { noiseHit(0.16, 800, 0.14); tone(300, 0.12, 'sawtooth', 0.06, -180); },
};

// ================= HUD =================
const $ = (id) => document.getElementById(id);
const healthEl = $('health'), ammoEl = $('ammo'), weaponEl = $('weaponName'),
  objectiveEl = $('objective'), hintEl = $('hint'), vignette = $('vignette'),
  overlay = $('overlay'), fadeEl = $('fade'), dlgBox = $('dialogue'),
  dlgSpeaker = $('dlgSpeaker'), dlgText = $('dlgText'), toastEl = $('toast'),
  topRightEl = $('topRight'), slotsEl = $('slots');

let toastTimer = null;
function toast(text) {
  toastEl.textContent = text;
  toastEl.style.opacity = 1;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.style.opacity = 0; }, 2400);
}
const SPEAKER_COLORS = {
  'G-MAN': '#ffb066',
  'АЛИКС (РАДИО)': '#6fe0ff',
  'МЭГНУССОН (РАДИО)': '#ffd166',
  'ВОРТИГАУНТ': '#8affa0',
};
const dialogueQueue = [];
let dlgTimer = 0;
function say(speaker, text, dur = 4) { dialogueQueue.push({ speaker, text, dur }); }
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
  pos: new THREE.Vector3(0, 0, 50),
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
let shakeT = 0;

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
  const slot = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'].indexOf(e.code);
  if (slot >= 0) setWeapon(slot);
  if (e.code === 'KeyR') reload();
  if (e.code === 'KeyE') {
    if (buggy.group && player.pos.distanceTo(buggy.pos) < 3.5) toggleBuggy();
    else tryGrab();
  }
  if (e.code === 'KeyG' && game.pheropod) commandAntlions();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });

// ================= WEAPONS =================
const weapons = [
  { name: 'ЛОМ', kind: 'melee', dmg: 35, cd: 0.45, reach: 2.5 },
  { name: '9ММ ПИСТОЛЕТ', kind: 'bullet', clip: 12, clipMax: 12, reserve: 24, dmg: 22, headMul: 2.3, cd: 0.24, auto: false, spread: 0.012, kick: 0.011, snd: 'pistol' },
  { name: 'МАГНУМ .357', kind: 'bullet', clip: 6, clipMax: 6, reserve: 12, dmg: 75, headMul: 3.2, cd: 0.55, auto: false, spread: 0.006, kick: 0.032, snd: 'magnum' },
  { name: 'ИМПУЛЬСНЫЙ ПП', kind: 'bullet', clip: 30, clipMax: 30, reserve: 60, dmg: 11, headMul: 2.2, cd: 0.095, auto: true, spread: 0.028, kick: 0.005, snd: 'smg' },
  { name: 'ДРОБОВИК', kind: 'bullet', clip: 6, clipMax: 6, reserve: 16, dmg: 9, headMul: 1.6, cd: 0.8, auto: false, pellets: 8, spread: 0.05, kick: 0.03, snd: 'shotgun' },
  { name: 'AR2 ПУЛЬС. ВИНТОВКА', kind: 'bullet', clip: 30, clipMax: 30, reserve: 45, dmg: 18, headMul: 2, cd: 0.12, auto: true, spread: 0.02, kick: 0.007, snd: 'rifle' },
  { name: 'АРБАЛЕТ', kind: 'bullet', clip: 1, clipMax: 1, reserve: 8, dmg: 110, headMul: 2.2, cd: 1.25, auto: false, spread: 0.001, kick: 0.02, snd: 'crossbow', bolt: true },
  { name: 'ГРАНАТЫ', kind: 'grenade', reserve: 3, dmg: 90, radius: 6, cd: 0.9 },
  { name: 'РПГ', kind: 'rocket', clip: 1, clipMax: 1, reserve: 3, dmg: 300, radius: 8, cd: 1.6 },
  { name: 'ГРАВИПУШКА', kind: 'grav', cd: 0.45 },
];
const GRAV = 9;
const WIDX = { crowbar: 0, pistol: 1, magnum: 2, smg: 3, shotgun: 4, rifle: 5, crossbow: 6, grenade: 7, rpg: 8, gravgun: 9 };
const owned = [true, false, false, false, false, false, false, false, false, false];
let currentWeapon = 0;
let weaponCooldown = 0;
let firing = false;
let swingT = 0;
let vmKick = 0;

const viewmodel = new THREE.Group();
viewmodel.position.set(0.06, -0.3, 0.05);
viewmodel.rotation.y = 0.05;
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
vmBox(vmCrowbar, 0, 0, -0.05, 0.04, 0.04, 0.55, vmOrange);
vmBox(vmCrowbar, 0, 0.06, -0.32, 0.04, 0.14, 0.06, vmOrange);
viewmodel.add(vmCrowbar);
const vmPistol = new THREE.Group();
vmBox(vmPistol, 0, 0, -0.05, 0.05, 0.09, 0.3, vmMetal);
vmBox(vmPistol, 0, -0.09, 0.06, 0.05, 0.14, 0.07, vmDark);
viewmodel.add(vmPistol);
const vmSmg = new THREE.Group();
vmBox(vmSmg, 0, 0, -0.05, 0.06, 0.11, 0.4, vmMetal);
vmBox(vmSmg, 0, -0.13, 0, 0.045, 0.18, 0.06, vmDark);
viewmodel.add(vmSmg);
const vmShotgun = new THREE.Group();
vmBox(vmShotgun, 0, 0, -0.1, 0.06, 0.08, 0.62, vmMetal);
vmBox(vmShotgun, 0, -0.08, -0.28, 0.05, 0.05, 0.3, vmDark);
vmBox(vmShotgun, 0, -0.06, 0.18, 0.06, 0.1, 0.2, vmOrange);
viewmodel.add(vmShotgun);
const vmRifle = new THREE.Group();
vmBox(vmRifle, 0, 0, -0.05, 0.07, 0.12, 0.5, new THREE.MeshStandardMaterial({ color: 0x3d4450, roughness: 0.4, metalness: 0.8 }));
vmBox(vmRifle, 0, 0.02, -0.38, 0.04, 0.04, 0.22, vmDark);
vmBox(vmRifle, 0, -0.14, 0.02, 0.05, 0.16, 0.07, vmDark);
const rifleGlow = vmBox(vmRifle, 0, 0.08, -0.05, 0.05, 0.03, 0.3, MAT.emissiveCyan);
viewmodel.add(vmRifle);
const vmMagnum = new THREE.Group();
vmBox(vmMagnum, 0, 0, -0.05, 0.055, 0.1, 0.26, vmMetal);
vmBox(vmMagnum, 0, 0.01, -0.2, 0.045, 0.05, 0.16, vmDark);
vmBox(vmMagnum, 0, -0.005, 0.0, 0.09, 0.09, 0.09, vmDark);
vmBox(vmMagnum, 0, -0.1, 0.05, 0.05, 0.14, 0.07, vmOrange);
viewmodel.add(vmMagnum);
const vmCrossbow = new THREE.Group();
vmBox(vmCrossbow, 0, 0, 0.05, 0.05, 0.08, 0.5, vmMetal);
vmBox(vmCrossbow, 0, 0, -0.3, 0.5, 0.03, 0.06, vmMetal);
vmBox(vmCrossbow, -0.24, 0, -0.3, 0.1, 0.05, 0.05, vmOrange);
vmBox(vmCrossbow, 0.24, 0, -0.3, 0.1, 0.05, 0.05, vmOrange);
vmBox(vmCrossbow, 0, 0.02, -0.3, 0.03, 0.03, 0.4, MAT.emissiveCyan);
vmBox(vmCrossbow, 0, -0.1, 0.12, 0.05, 0.12, 0.07, vmDark);
viewmodel.add(vmCrossbow);
const vmGrenade = new THREE.Group();
const nadeBall = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), new THREE.MeshStandardMaterial({ color: 0x3d4a2f, roughness: 0.6 }));
nadeBall.position.set(0, -0.02, -0.1);
vmGrenade.add(nadeBall);
vmBox(vmGrenade, 0, 0.05, -0.1, 0.03, 0.05, 0.03, vmMetal);
viewmodel.add(vmGrenade);
const vmRpg = new THREE.Group();
vmBox(vmRpg, 0, 0.02, -0.1, 0.1, 0.1, 0.75, new THREE.MeshStandardMaterial({ color: 0x465238, roughness: 0.6 }));
vmBox(vmRpg, 0, 0.02, -0.5, 0.07, 0.07, 0.1, MAT.emissiveRed);
vmBox(vmRpg, 0, -0.12, 0.1, 0.05, 0.14, 0.09, vmDark);
viewmodel.add(vmRpg);
const vmGrav = new THREE.Group();
vmBox(vmGrav, 0, 0, -0.05, 0.13, 0.13, 0.42, new THREE.MeshStandardMaterial({ color: 0x46505c, roughness: 0.5, metalness: 0.6 }));
const gravCore = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 10, 20), new THREE.MeshBasicMaterial({ color: 0x5fd8ff }));
gravCore.position.set(0, 0, -0.38);
vmGrav.add(gravCore);
viewmodel.add(vmGrav);

const muzzleLight = new THREE.PointLight(0xffc070, 0, 12);
muzzleLight.position.set(0.25, -0.18, -0.9);
camera.add(muzzleLight);
const gravLight = new THREE.PointLight(0x55ccff, 0, 5);
gravLight.position.set(0.25, -0.2, -0.85);
camera.add(gravLight);
const weaponGroups = [vmCrowbar, vmPistol, vmMagnum, vmSmg, vmShotgun, vmRifle, vmCrossbow, vmGrenade, vmRpg, vmGrav];

function setWeapon(i) {
  if (!owned[i]) { toast('ОРУЖИЕ ЕЩЁ НЕ НАЙДЕНО'); return; }
  currentWeapon = i;
  weaponGroups.forEach((g, j) => { g.visible = j === i; });
  weaponEl.textContent = weapons[i].name;
  dropHeld();
  updateAmmoHUD();
  updateSlots();
}
function updateSlots() {
  let s = '';
  for (let i = 0; i < 10; i++) {
    s += '<span style="color:' + (i === currentWeapon ? '#ff7a18' : owned[i] ? '#9fdcff' : '#44525f') + '">[' + ((i + 1) % 10) + ']</span> ';
  }
  slotsEl.innerHTML = s;
}
function updateAmmoHUD() {
  const w = weapons[currentWeapon];
  if (w.kind === 'melee') ammoEl.textContent = '∞';
  else if (w.kind === 'grav') ammoEl.textContent = held ? 'ЗАХВАТ' : 'ГОТОВА';
  else if (w.kind === 'grenade') ammoEl.textContent = w.reserve + ' ШТ';
  else ammoEl.textContent = w.clip + ' / ' + w.reserve;
}
function giveAmmo() {
  if (owned[1]) weapons[1].reserve = Math.min(108, weapons[1].reserve + 12);
  if (owned[2]) weapons[2].reserve = Math.min(24, weapons[2].reserve + 6);
  if (owned[3]) weapons[3].reserve = Math.min(180, weapons[3].reserve + 30);
  if (owned[4]) weapons[4].reserve = Math.min(48, weapons[4].reserve + 8);
  if (owned[5]) weapons[5].reserve = Math.min(120, weapons[5].reserve + 24);
  if (owned[6]) weapons[6].reserve = Math.min(12, weapons[6].reserve + 2);
  if (owned[7]) weapons[7].reserve = Math.min(6, weapons[7].reserve + 1);
  if (owned[8]) weapons[8].reserve = Math.min(6, weapons[8].reserve + 1);
}
function tryFire() {
  if (weaponCooldown > 0) return;
  const w = weapons[currentWeapon];
  if (w.kind === 'melee') {
    weaponCooldown = w.cd;
    swingT = 0.28;
    sfx.swing();
    setTimeout(() => meleeHit(w), 110);
  } else if (w.kind === 'bullet') {
    if (w.clip <= 0) { sfx.dry(); weaponCooldown = 0.25; return; }
    weaponCooldown = w.cd;
    w.clip--;
    sfx[w.snd]();
    muzzleLight.intensity = 3;
    vmKick = w.kick * 8;
    player.pitch += w.kick;
    const pellets = w.pellets || 1;
    for (let i = 0; i < pellets; i++) shootBullet(w, pellets > 1);
    updateAmmoHUD();
  } else if (w.kind === 'grenade') {
    if (w.reserve <= 0) { sfx.dry(); weaponCooldown = 0.4; return; }
    weaponCooldown = w.cd;
    w.reserve--;
    swingT = 0.18;
    sfx.throw();
    const origin = camera.getWorldPosition(new THREE.Vector3());
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    addProjectile(origin.clone().addScaledVector(dir, 0.5), dir.multiplyScalar(16).add(new THREE.Vector3(0, 4, 0)), w.dmg, 'grenade');
    updateAmmoHUD();
  } else if (w.kind === 'rocket') {
    if (w.clip <= 0) { sfx.dry(); weaponCooldown = 0.4; return; }
    weaponCooldown = w.cd;
    w.clip--;
    sfx.rpg();
    muzzleLight.intensity = 3;
    vmKick = 0.16;
    player.pitch += 0.02;
    const origin = camera.getWorldPosition(new THREE.Vector3());
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    addProjectile(origin.clone().addScaledVector(dir, 0.7), dir.multiplyScalar(30), w.dmg, 'rocket');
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

function shootBullet(w, isPellet) {
  const origin = camera.getWorldPosition(new THREE.Vector3());
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const sp = isPellet ? w.spread : w.spread;
  dir.x += (Math.random() - 0.5) * sp * 2;
  dir.y += (Math.random() - 0.5) * sp * 2;
  dir.z += (Math.random() - 0.5) * sp * 2;
  dir.normalize();
  const from = origin.clone().addScaledVector(dir, 0.6);
  if (!isPellet) tracer(from, dir, 60, w.bolt ? 0x7fffcc : 0xffd9a0);
  const hit = hitTest(origin, dir, 60);
  if (hit) {
    const headOk = hit.head && !hit.enemy.noHead;
    hit.enemy.damage(w.dmg * (headOk ? w.headMul : 1), true);
    if (headOk) sfx.headshot();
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
  if (hit) { hit.enemy.damage(w.dmg, true); sfx.hitFlesh(); return; }
  const c = nearestCone(origin, dir, 2.6, 0.5);
  if (c) { c.vel.addScaledVector(dir, 4); sfx.hitFlesh(); }
}
function reload() {
  const w = weapons[currentWeapon];
  if (!w || w.kind !== 'bullet') return;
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
    if (s.door && s.door.open > 0.7) continue;
    const p = ray.intersectBox(s.box, tmp);
    if (p) {
      const d = p.distanceTo(origin);
      if (d <= maxDist && (!best || d < best.distance)) best = { point: p.clone(), distance: d };
    }
  }
  for (const b of plankBoxes) {
    const p = ray.intersectBox(b, tmp);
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
  const geo = new THREE.BufferGeometry().setFromPoints([from.clone(), from.clone().addScaledVector(dir, len)]);
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.85 }));
  scene.add(line);
  effects.push({ obj: line, life: 0.07, fade: 8 });
}
function impact(point, color = 0xffcc88) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.05), new THREE.MeshBasicMaterial({ color, transparent: true }));
  m.position.copy(point);
  scene.add(m);
  effects.push({ obj: m, life: 0.18, fade: 5 });
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.02), new THREE.MeshBasicMaterial({ color, transparent: true }));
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
    if (f.grow) f.obj.scale.addScalar(f.grow * dt);
    if (f.obj.material) f.obj.material.opacity = Math.max(0, Math.min(1, f.life * f.fade));
    if (f.life <= 0) { scene.remove(f.obj); effects.splice(i, 1); }
  }
}

// ================= PHYSICS =================
function collideAny(box, includeCrates) {
  for (const s of statics) {
    if (s.door && s.door.open > 0.7) continue;
    if (box.intersectsBox(s.box)) return true;
  }
  for (const b of plankBoxes) if (box.intersectsBox(b)) return true;
  if (includeCrates) for (const c of crateBoxes) if (box.intersectsBox(c)) return true;
  return false;
}
const STEP = 0.55;
function moveEntity(pos, vel, halfW, height, dt, includeCrates = true) {
  let grounded = false;
  const mk = () => new THREE.Box3(
    new THREE.Vector3(pos.x - halfW, pos.y, pos.z - halfW),
    new THREE.Vector3(pos.x + halfW, pos.y + height, pos.z + halfW)
  );
  pos.x += vel.x * dt;
  if (collideAny(mk(), includeCrates)) {
    if (groundedNow(pos, halfW, height) && !collideAny(boxShift(mk(), STEP), includeCrates)) {
      pos.y += STEP;
    } else { pos.x -= vel.x * dt; vel.x = 0; }
  }
  pos.z += vel.z * dt;
  if (collideAny(mk(), includeCrates)) {
    if (groundedNow(pos, halfW, height) && !collideAny(boxShift(mk(), STEP), includeCrates)) {
      pos.y += STEP;
    } else { pos.z -= vel.z * dt; vel.z = 0; }
  }
  pos.y += vel.y * dt;
  if (collideAny(mk(), includeCrates)) {
    if (vel.y <= 0) {
      let top = 0;
      const consider = (b) => {
        if (pos.x + halfW > b.min.x && pos.x - halfW < b.max.x &&
            pos.z + halfW > b.min.z && pos.z - halfW < b.max.z &&
            b.max.y <= pos.y - vel.y * dt + 0.45 && b.max.y > top) top = b.max.y;
      };
      for (const s of statics) { if (s.door && s.door.open > 0.7) continue; consider(s.box); }
      for (const b of plankBoxes) consider(b);
      if (includeCrates) for (const cb of crateBoxes) consider(cb);
      pos.y = top;
      grounded = true;
    }
    vel.y = 0;
  }
  if (pos.y <= 0) { pos.y = 0; if (vel.y < 0) vel.y = 0; grounded = true; }
  return grounded;
}
function groundedNow(pos, halfW, height) {
  const b = new THREE.Box3(
    new THREE.Vector3(pos.x - halfW, pos.y - 0.12, pos.z - halfW),
    new THREE.Vector3(pos.x + halfW, pos.y + 0.02, pos.z + halfW)
  );
  return collideAny(b, true) || pos.y <= 0.12;
}
function boxShift(box, dy) {
  return new THREE.Box3(
    new THREE.Vector3(box.min.x, box.min.y + dy, box.min.z),
    new THREE.Vector3(box.max.x, box.max.y + dy, box.max.z)
  );
}

// ================= DOORS & PLATES & SEESAWS =================
function updateDoors(dt) {
  for (const d of doors) {
    if (d.open !== d.targetOpen) {
      d.open += Math.sign(d.targetOpen - d.open) * dt * 0.8;
      d.open = Math.max(0, Math.min(1, d.open));
      d.mesh.position.y = d.baseY + d.open * d.h * 0.96;
    }
  }
}
function addPlate(x, z, w, d, needed, door) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), MAT.emissiveOrange);
  mesh.position.set(x, 0.06, z);
  world.add(mesh);
  plates.push({ x, z, w, d, needed, door, mesh, pressed: false });
}
function updatePlates() {
  for (const p of plates) {
    if (p.pressed) continue;
    let count = 0;
    for (const c of crates) {
      if (c === held) continue;
      const m = c.mesh.position;
      if (Math.abs(m.x - p.x) < p.w / 2 && Math.abs(m.z - p.z) < p.d / 2 && m.y < 1.2) count++;
    }
    if (count >= p.needed) {
      p.pressed = true;
      p.door.targetOpen = 1;
      p.mesh.material = MAT.emissiveGreen;
      sfx.plate();
      sfx.doorOpen();
      onPlatePressed();
    }
  }
}
function addSeesaw(px, pz, len, py) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(len, 0.16, 2), MAT.plank);
  mesh.position.set(px, py, pz);
  mesh.castShadow = true;
  world.add(mesh);
  const lipL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 1.9), MAT.plank);
  lipL.position.set(-(len / 2 - 0.15), 0.2, 0);
  mesh.add(lipL);
  const lipR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 1.9), MAT.plank);
  lipR.position.set(len / 2 - 0.15, 0.2, 0);
  mesh.add(lipR);
  addStatic(px, 0, pz, 1.2, py, 1.2, MAT.concreteDark);
  planks.push({ px, pz, py, len, half: len / 2, angle: 0, mesh });
}
function updatePlanks(dt) {
  plankBoxes = [];
  for (const p of planks) {
    let torque = 0;
    const surfAt = (lx) => p.py + lx * Math.sin(p.angle);
    for (const c of crates) {
      if (c === held) continue;
      const lx = c.mesh.position.x - p.px;
      if (Math.abs(lx) < p.half && Math.abs(c.mesh.position.z - p.pz) < 1.3) {
        const feetY = c.mesh.position.y - c.half;
        if (feetY > surfAt(lx) - 0.4 && feetY < surfAt(lx) + 0.5) torque += lx;
      }
    }
    const plx = player.pos.x - p.px;
    if (Math.abs(plx) < p.half && Math.abs(player.pos.z - p.pz) < 1.3) {
      if (player.pos.y > surfAt(plx) - 0.45 && player.pos.y < surfAt(plx) + 0.5) torque += plx * 1.6;
    }
    const target = Math.max(-0.38, Math.min(0.38, -torque * 0.09));
    p.angle += (target - p.angle) * Math.min(1, dt * 2.5);
    p.mesh.position.set(p.px, p.py, p.pz);
    p.mesh.rotation.z = p.angle;
    const segN = 7;
    const segLen = p.len / segN;
    for (let i = 0; i < segN; i++) {
      const lx = -p.half + (i + 0.5) * segLen;
      const wx = p.px + lx * Math.cos(p.angle);
      const wy = p.py + lx * Math.sin(p.angle) + 0.08;
      plankBoxes.push(new THREE.Box3(
        new THREE.Vector3(wx - segLen / 2 * Math.cos(p.angle) - 0.05, wy - 0.18, p.pz - 1),
        new THREE.Vector3(wx + segLen / 2 * Math.cos(p.angle) + 0.05, wy + 0.18, p.pz + 1)
      ));
    }
  }
}

// ================= CRATES =================
function addCrate(x, y, z, size = 0.9, supply = false) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), supply ? MAT.ammoCrate : MAT.crate);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  world.add(mesh);
  mesh.position.set(x, y + size / 2, z);
  crates.push({ mesh, size, half: size / 2, vel: new THREE.Vector3(), thrown: false, supply });
}
let held = null;
function tryGrab() {
  if (currentWeapon !== GRAV || held) return;
  if (!owned[GRAV]) { toast('НУЖНА ГРАВИПУШКА'); return; }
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
    held = best; held.thrown = false;
    sfx.grab(); gravLight.intensity = 1.5; updateAmmoHUD();
  } else {
    gravLight.intensity = 0.8;
  }
}
function dropHeld() { if (held) { held.vel.set(0, 0, 0); held = null; } }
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
      hit.enemy.damage(5, true);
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
  for (let i = crates.length - 1; i >= 0; i--) {
    const c = crates[i];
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
      for (const p of planks) {
        const lx = c.mesh.position.x - p.px;
        if (Math.abs(lx) < p.half && Math.abs(c.mesh.position.z - p.pz) < 1.3) {
          const feetY = c.mesh.position.y - c.half;
          const surf = p.py + lx * Math.sin(p.angle);
          if (feetY > surf - 0.4 && feetY < surf + 0.5 && Math.abs(p.angle) > 0.08) {
            c.vel.x += -Math.sin(p.angle) * 14 * dt;
          }
        }
      }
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
            e.damage(50, true);
            c.vel.multiplyScalar(-0.25);
            c.thrown = false;
            sfx.hitFlesh();
          }
        }
      }
      if (c.supply && grounded && c.mesh.position.distanceTo(camera.position) < 1.6) {
        giveAmmo();
        toast('ЯЩИК С ПАТРОНАМИ');
        sfx.pickup();
        world.remove(c.mesh);
        crates.splice(i, 1);
        continue;
      }
    }
    crateBoxes.push(new THREE.Box3().setFromCenterAndSize(c.mesh.position, new THREE.Vector3(c.size, c.size, c.size)));
  }
}

// ================= PROJECTILES =================
function addProjectile(pos, vel, dmg, kind) {
  let geo, mat;
  if (kind === 'strider') { geo = new THREE.SphereGeometry(0.18); mat = new THREE.MeshBasicMaterial({ color: 0xffa040 }); }
  else if (kind === 'super') { geo = new THREE.SphereGeometry(0.5, 14, 12); mat = new THREE.MeshBasicMaterial({ color: 0xff5510 }); }
  else if (kind === 'grenade') { geo = new THREE.SphereGeometry(0.09, 10, 8); mat = new THREE.MeshStandardMaterial({ color: 0x3d4a2f, roughness: 0.5, emissive: 0x223311, emissiveIntensity: 0.6 }); }
  else if (kind === 'rocket') { geo = new THREE.CylinderGeometry(0.06, 0.06, 0.5, 8); mat = new THREE.MeshBasicMaterial({ color: 0xffb060 }); }
  else if (kind === 'acid') { geo = new THREE.SphereGeometry(0.16, 10, 8); mat = new THREE.MeshBasicMaterial({ color: 0x9fff40 }); }
  else { geo = new THREE.BoxGeometry(0.06, 0.06, 0.4); mat = new THREE.MeshBasicMaterial({ color: 0xaaffcc }); }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(pos);
  if (kind !== 'grenade') mesh.lookAt(pos.clone().add(vel));
  if (kind === 'super' || kind === 'rocket') {
    const light = new THREE.PointLight(kind === 'super' ? 0xff5510 : 0xffa040, 1.6, 14);
    mesh.add(light);
  }
  scene.add(mesh);
  const life = kind === 'grenade' ? 2.2 : kind === 'rocket' ? 4.5 : kind === 'super' ? 5 : kind === 'acid' ? 3.5 : 2.5;
  projectiles.push({ mesh, vel: vel.clone(), dmg, life, kind });
}
function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life -= dt;
    if (p.kind === 'grenade') p.vel.y -= 13 * dt;
    if (p.kind === 'acid') p.vel.y -= 8 * dt;
    const step = p.vel.length() * dt;
    const dir = p.vel.clone().normalize();
    const wall = raycastWorld(p.mesh.position, dir, step + 0.2);
    p.mesh.position.addScaledVector(p.vel, dt);
    let hit = false;
    if (wall && wall.distance < step + 0.1) {
      if (p.kind !== 'grenade') impact(wall.point, 0xaaffcc);
      hit = true;
    }
    if (!hit && p.kind === 'acid' && p.mesh.position.y < 0.18 && p.vel.y < 0) {
      explode(p.mesh.position.clone(), p.dmg, 4.5, false, 0.7);
      scene.remove(p.mesh);
      projectiles.splice(i, 1);
      continue;
    }
    if (!hit && p.kind === 'grenade' && p.mesh.position.y < 0.12 && p.vel.y < 0) {
      p.mesh.position.y = 0.12;
      p.vel.y *= -0.45;
      p.vel.x *= 0.65;
      p.vel.z *= 0.65;
      noiseHit(0.05, 900, 0.08);
    }
    const toPlayer = camera.position.distanceTo(p.mesh.position);
    if (!hit && toPlayer < (p.kind === 'super' ? 1.6 : 0.9) && (p.kind === 'flechette' || p.kind === 'strider')) {
      hurtPlayer(p.dmg);
      if (p.kind === 'strider') { shakeT = 0.4; sfx.boom(); }
      hit = true;
    }
    if (!hit && p.kind === 'strider') {
      for (const e of enemies) {
        if (e.dead || e.faction === 'combine') continue;
        if (e.group.position.distanceTo(p.mesh.position) < 1.6) {
          e.damage(60, false);
          hit = true;
          break;
        }
      }
    }
    if (!hit && p.kind === 'super') {
      for (const e of enemies) {
        if (e.dead || e.faction === 'combine') continue;
        if (e.group.position.distanceTo(p.mesh.position) < 2.2) { hit = true; break; }
      }
    }
    if (hit || p.life <= 0) {
      if (p.kind === 'grenade') explode(p.mesh.position.clone(), p.dmg, 6, true, 0.45);
      else if (p.kind === 'rocket') explode(p.mesh.position.clone(), p.dmg, 8, true, 0.35);
      else if (p.kind === 'super') { explode(p.mesh.position.clone(), p.dmg, 11, false, 1); addCrater(p.mesh.position.clone(), 4.5); }
      else if (p.kind === 'acid') explode(p.mesh.position.clone(), p.dmg, 4.5, false, 0.7);
      scene.remove(p.mesh);
      projectiles.splice(i, 1);
    }
  }
}

// ================= EXPLOSIONS =================
const craters = [];
function addCrater(pos, r) {
  if (pos.y > 2) return;
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshBasicMaterial({ color: 0x14120f, transparent: true, opacity: 0.82 }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(pos.x, 0.04 + (craters.length % 30) * 0.004, pos.z);
  world.add(m);
  craters.push(m);
}
function explode(pos, dmg, radius, byPlayer, selfMul = 0.5) {
  sfx.boom();
  shakeT = Math.min(0.65, shakeT + 0.35);
  const flash = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 12), new THREE.MeshBasicMaterial({ color: 0xffc060, transparent: true, opacity: 1 }));
  flash.position.copy(pos);
  scene.add(flash);
  effects.push({ obj: flash, life: 0.28, fade: 3, grow: 15 });
  const light = new THREE.PointLight(0xffa040, 6, radius * 6);
  light.position.copy(pos);
  scene.add(light);
  effects.push({ obj: light, life: 0.35, fade: 18 });
  for (let i = 0; i < 26; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.06), new THREE.MeshBasicMaterial({ color: i % 3 ? 0xff9040 : 0x333028, transparent: true }));
    s.position.copy(pos);
    scene.add(s);
    effects.push({ obj: s, life: 0.5 + Math.random() * 0.4, fade: 2, vel: new THREE.Vector3((Math.random() - 0.5) * 16, Math.random() * 10, (Math.random() - 0.5) * 16), grav: true });
  }
  for (const e of enemies) {
    if (e.dead) continue;
    const d = e.group.position.distanceTo(pos);
    if (d < radius) e.damage(dmg * (1 - d / radius) + 15, byPlayer);
  }
  const pd = camera.position.distanceTo(pos);
  if (pd < radius && state === 'play') hurtPlayer(dmg * selfMul * (1 - pd / radius));
  for (let i = crates.length - 1; i >= 0; i--) {
    if (crates[i] !== held && crates[i].mesh.position.distanceTo(pos) < radius) {
      world.remove(crates[i].mesh);
      crates.splice(i, 1);
    }
  }
  for (let i = projectiles.length - 1; i >= 0; i--) {
    if (projectiles[i] !== undefined && projectiles[i].mesh.position.distanceTo(pos) < radius * 0.5) {
      scene.remove(projectiles[i].mesh);
      projectiles.splice(i, 1);
    }
  }
  addCrater(pos, radius * 0.5);
}

// ================= ENEMIES =================
const TYPES = {
  soldier:  { faction: 'combine', hp: 85,  speed: 3.8, bodyY: 1.0,  bodyR: 0.55, headY: 1.72, headR: 0.24, color: 0x2b3542, visor: 0x66e0ff, scale: 1, kind: 'shooter', dmg: [5, 9], shootCd: [0.9, 1.7] },
  heavy:    { faction: 'combine', hp: 220, speed: 2.2, bodyY: 1.1,  bodyR: 0.7,  headY: 1.9,  headR: 0.26, color: 0x3d2f22, visor: 0xffaa33, scale: 1.25, kind: 'shooter', burst: 4, dmg: [7, 12], shootCd: [1.3, 2.1] },
  elite:    { faction: 'combine', hp: 160, speed: 4.2, bodyY: 1.0,  bodyR: 0.55, headY: 1.72, headR: 0.24, color: 0x1a2233, visor: 0xff4422, scale: 1.05, kind: 'shooter', burst: 3, dmg: [9, 14], shootCd: [0.7, 1.2] },
  manhack:  { faction: 'combine', hp: 30,  speed: 6.5, bodyY: 0.35, bodyR: 0.35, headY: 0.35, headR: 0.05, color: 0x555c66, visor: 0xff3020, scale: 1, kind: 'manhack', noHead: true },
  hunter:   { faction: 'combine', hp: 320, speed: 5.2, bodyY: 0.9,  bodyR: 0.9,  headY: 0.9,  headR: 0.5,  color: 0x27313d, visor: 0x66ffe0, scale: 1, kind: 'flechette', noHead: true },
  strider:  { faction: 'combine', hp: 1100, speed: 1.3, bodyY: 8.0, bodyR: 1.6,  headY: 8.0,  headR: 1.4,  color: 0x1d232b, visor: 0xff5533, scale: 1, kind: 'cannon', noHead: true },
  crab:     { faction: 'xen', hp: 30,  speed: 4.4, bodyY: 0.3, bodyR: 0.4, headY: 0.3, headR: 0.35, color: 0xb8a06a, visor: 0x663300, scale: 1, kind: 'leaper', dmg: 12 },
  crabFast: { faction: 'xen', hp: 18,  speed: 6.2, bodyY: 0.25, bodyR: 0.35, headY: 0.25, headR: 0.3, color: 0x8a6a4a, visor: 0x552200, scale: 0.8, kind: 'leaper', dmg: 10 },
  crabPoison: { faction: 'xen', hp: 45, speed: 3.6, bodyY: 0.35, bodyR: 0.45, headY: 0.35, headR: 0.4, color: 0x5a6a3a, visor: 0x223300, scale: 1.1, kind: 'leaper', dmg: 30 },
  zombie:   { faction: 'xen', hp: 110, speed: 1.7, bodyY: 1.0,  bodyR: 0.55, headY: 1.62, headR: 0.28, color: 0x4a5d3a, visor: 0x221100, scale: 1, kind: 'melee', dmg: 20 },
  zombieFast: { faction: 'xen', hp: 70, speed: 4.6, bodyY: 1.0, bodyR: 0.5, headY: 1.62, headR: 0.28, color: 0x5d4a3a, visor: 0x221100, scale: 0.95, kind: 'melee', dmg: 16 },
  zombiePoison: { faction: 'xen', hp: 160, speed: 2.0, bodyY: 1.05, bodyR: 0.6, headY: 1.7, headR: 0.3, color: 0x3d4a2a, visor: 0x113300, scale: 1.15, kind: 'melee', dmg: 32 },
  zombine:  { faction: 'xen', hp: 130, speed: 1.9, bodyY: 1.0, bodyR: 0.55, headY: 1.62, headR: 0.28, color: 0x46523a, visor: 0x331100, scale: 1, kind: 'melee', dmg: 18 },
  antlion:  { faction: 'xen', antlion: true, hp: 60, speed: 7.0, bodyY: 0.5, bodyR: 0.55, headY: 0.6, headR: 0.4, color: 0x8a6a3a, visor: 0xffaa22, scale: 1, kind: 'melee', dmg: 14 },
  antWorker: { faction: 'xen', antlion: true, hp: 45, speed: 5.0, bodyY: 0.5, bodyR: 0.5, headY: 0.6, headR: 0.38, color: 0x6a8a5a, visor: 0xaaff44, scale: 0.9, kind: 'antWorker', dmg: 18 },
  guardian: { faction: 'xen', hp: 950, speed: 5.6, bodyY: 1.7, bodyR: 1.3, headY: 2.2, headR: 0.8, color: 0x7a3f1f, visor: 0xff5518, scale: 2.6, kind: 'guardian', dmg: 40 },
  vort:     { faction: 'friendly', hp: 5000, speed: 0, bodyY: 1.0, bodyR: 0.55, headY: 1.72, headR: 0.24, color: 0x5a6a52, visor: 0xff2211, scale: 1, kind: 'npc' },
};
const NAMES = {
  soldier: 'СОЛДАТ АЛЬЯНСА', heavy: 'ТЯЖЁЛЫЙ СТРАЖ', elite: 'СОЛДАТ-ЭЛИТА', manhack: 'МАНХЭК', hunter: 'ОХОТНИК', strider: 'СТРАЙДЕР',
  crab: 'ХЕДКРАБ', crabFast: 'БЫСТРЫЙ ХЕДКРАБ', crabPoison: 'ЯДОВИТЫЙ ХЕДКРАБ',
  zombie: 'ЗОМБИ', zombieFast: 'БЫСТРЫЙ ЗОМБИ', zombiePoison: 'ЯДОВИТЫЙ ЗОМБИ', zombine: 'ЗОМБАЙН',
  antlion: 'МУРАВЬИНЫЙ ЛЕВ', antWorker: 'ЛЕВ-РАБОЧИЙ', guardian: 'ГАРДИАН', vort: 'ВОРТИГОНТ (СОЮЗНИК)',
};
function makeEnemy(type, x, z) {
  const t = TYPES[type];
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: t.color, roughness: 0.6, metalness: 0.3 });
  const parts = [];
  let blade = null, superGlow = null;
  if (t.kind === 'leaper') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), bodyMat);
    dome.scale.y = 0.6;
    dome.position.y = 0.3;
    parts.push(dome);
    for (let i = 0; i < 4; i++) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.06), bodyMat);
      const a = i / 4 * Math.PI * 2;
      leg.position.set(Math.cos(a) * 0.3, 0.12, Math.sin(a) * 0.3);
      leg.rotation.z = Math.cos(a) * 0.5;
      parts.push(leg);
    }
  } else if (type === 'strider') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(1.3, 16, 12), bodyMat);
    body.position.y = 8;
    body.scale.y = 1.3;
    parts.push(body);
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.2, 0.8), MAT.emissiveOrange);
    pod.position.set(0, 9.6, 0.9);
    parts.push(pod);
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 8.2, 0.18), bodyMat);
      leg.position.set(Math.cos(a) * 1.4, 4.0, Math.sin(a) * 1.4);
      leg.rotation.z = Math.cos(a) * 0.14;
      leg.rotation.x = -Math.sin(a) * 0.14;
      parts.push(leg);
    }
    const cannon = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 2.2), vmDark);
    cannon.position.set(0, 7.4, 1.2);
    parts.push(cannon);
    superGlow = new THREE.Mesh(new THREE.SphereGeometry(0.65, 12, 10), new THREE.MeshBasicMaterial({ color: 0xff8830, transparent: true, opacity: 0.9 }));
    superGlow.position.set(0, 7.4, 1.9);
    superGlow.visible = false;
    parts.push(superGlow);
  } else if (type === 'hunter') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.8, 1.9), bodyMat);
    body.position.y = 0.9;
    parts.push(body);
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.35, 0.3), MAT.emissiveCyan);
    face.position.set(0, 1.0, 1.0);
    parts.push(face);
    for (let i = 0; i < 3; i++) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.1, 0.12), bodyMat);
      leg.position.set(i === 1 ? 0 : (i === 0 ? -0.7 : 0.7), 0.55, i === 1 ? -1.0 : 0.4);
      parts.push(leg);
    }
  } else if (type === 'antlion' || type === 'antWorker') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 9), bodyMat);
    body.scale.set(1, 0.7, 1.35);
    body.position.y = 0.45;
    parts.push(body);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 8), bodyMat);
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 0.5, 0.75);
    parts.push(head);
    const eyeMat = new THREE.MeshBasicMaterial({ color: t.visor });
    for (const ex of [-0.12, 0.12]) {
      const ey = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), eyeMat);
      ey.position.set(ex, 0.56, 0.72);
      parts.push(ey);
    }
    for (let i = 0; i < 6; i++) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.5, 0.07), bodyMat);
      const a = (i / 6) * Math.PI * 2;
      leg.position.set(Math.cos(a) * 0.45, 0.28, Math.sin(a) * 0.45 - 0.1);
      leg.rotation.z = Math.cos(a) * 0.7;
      parts.push(leg);
    }
  } else if (type === 'guardian') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(1.1, 16, 12), bodyMat);
    body.scale.set(1.1, 0.85, 1.5);
    body.position.y = 1.7;
    parts.push(body);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.3, 9), bodyMat);
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 2.0, 1.9);
    parts.push(head);
    const eyeMat = new THREE.MeshBasicMaterial({ color: t.visor });
    for (const ex of [-0.28, 0.28]) {
      const ey = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), eyeMat);
      ey.position.set(ex, 2.15, 1.85);
      parts.push(ey);
    }
    for (let i = 0; i < 4; i++) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.6, 0.22), bodyMat);
      const a = (i / 4) * Math.PI * 2 + 0.6;
      leg.position.set(Math.cos(a) * 1.2, 1.2, Math.sin(a) * 1.2);
      leg.rotation.z = Math.cos(a) * 0.55;
      leg.rotation.x = -Math.sin(a) * 0.55;
      parts.push(leg);
    }
    const m1 = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.9, 6), vmDark);
    m1.rotation.x = Math.PI / 2.4;
    m1.position.set(-0.3, 1.6, 2.6);
    parts.push(m1);
    const m2 = m1.clone();
    m2.position.x = 0.3;
    parts.push(m2);
  } else if (type === 'manhack') {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), bodyMat);
    shell.scale.y = 0.7;
    shell.position.y = 0.32;
    parts.push(shell);
    const eyeM = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), MAT.emissiveRed);
    eyeM.position.set(0, 0.32, 0.26);
    parts.push(eyeM);
    blade = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.03, 0.09), vmMetal);
    blade.position.y = 0.55;
    parts.push(blade);
  } else {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.0, 0.45), bodyMat);
    body.position.y = t.bodyY;
    parts.push(body);
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.6, 0.4), new THREE.MeshStandardMaterial({ color: 0x4a4f57, roughness: 0.7 }));
    legs.position.y = 0.3;
    parts.push(legs);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), new THREE.MeshStandardMaterial({ color: 0x181c23, roughness: 0.4, metalness: 0.6 }));
    head.position.y = t.headY;
    parts.push(head);
    const visorMat = new THREE.MeshBasicMaterial({ color: t.visor });
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.09, 0.04), visorMat);
    visor.position.set(0, t.headY + 0.02, 0.17);
    parts.push(visor);
    if (t.faction === 'combine') {
      const gun = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.65), vmDark);
      gun.position.set(0.32, t.bodyY + 0.15, 0.3);
      parts.push(gun);
    } else {
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.7), bodyMat);
      armL.position.set(-0.3, t.bodyY + 0.2, 0.45);
      parts.push(armL);
      const armR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.7), bodyMat);
      armR.position.set(0.3, t.bodyY + 0.2, 0.45);
      parts.push(armR);
    }
    if (type === 'heavy') {
      const shield = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.08), MAT.emissiveOrange);
      shield.position.set(0, t.bodyY, 0.28);
      parts.push(shield);
    }
    if (type === 'elite') {
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.5, 0.2), MAT.emissiveRed);
      pack.position.set(0, t.bodyY + 0.1, -0.3);
      parts.push(pack);
    }
    if (type === 'zombine') {
      const nade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.14), MAT.emissiveGreen);
      nade.position.set(0.3, 0.95, 0.28);
      parts.push(nade);
    }
    if (type === 'vort') {
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.5), MAT.emissiveGreen);
      collar.position.set(0, t.bodyY + 0.55, 0);
      parts.push(collar);
      const e3 = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2211 }));
      e3.position.set(0, t.headY + 0.2, 0.15);
      parts.push(e3);
    }
  }
  for (const m of parts) { m.castShadow = true; group.add(m); }
  group.scale.setScalar(t.scale);
  group.position.set(x, 0, z);
  world.add(group);
  const e = {
    type, group, faction: t.faction, kind: t.kind,
    headY: t.headY, headR: t.headR, bodyY: t.bodyY, bodyR: t.bodyR,
    noHead: !!t.noHead,
    vel: new THREE.Vector3(),
    health: t.hp, maxHp: t.hp, dead: false, deadT: 0,
    shootTimer: 1 + Math.random() * 2,
    attackTimer: 0, leapTimer: 0, aggro: null, aggroT: 0, target: null,
    mgTimer: 3, superTimer: 22, superCharge: -1,
    grenTimer: 5 + Math.random() * 4, grenFuse: 0,
    blade, superGlow,
    onGround: false,
    emergeT: 0, spitTimer: 2, chargeTimer: 5, charging: 0,
    strafeSeed: Math.random() * 10,
    damage(dmg, byPlayer = false) {
      if (this.dead) return;
      this.health -= dmg;
      if (byPlayer && this.faction === 'xen') { this.aggro = null; this.aggroT = 0; }
      if (this.health <= 0) {
        this.dead = true;
        sfx.kill();
        if (byPlayer) game.kills++;
        if (this.type === 'strider') onStriderKilled();
        if (this.type === 'guardian') onGuardianKilled();
        updateTopRight();
        updateObjectiveProgress();
      }
    },
  };
  enemies.push(e);
  return e;
}
function xenPickTarget(e) {
  if (game.pheropod && TYPES[e.type].antlion) {
    let best = null, bd = 70;
    for (const o of enemies) {
      if (o.dead || o.faction !== 'combine') continue;
      const d = e.group.position.distanceTo(o.group.position);
      if (d < bd) { bd = d; best = o; }
    }
    if (e.aggroT > 0 && e.aggro && !e.aggro.dead) { e.aggroT -= 1; return e.aggro; }
    return best;
  }
  let best = null, bd = Infinity;
  const pd = e.group.position.distanceTo(camera.position) * 0.7;
  if (pd < 45) { best = 'player'; bd = pd; }
  for (const o of enemies) {
    if (o.dead || o.faction !== 'combine') continue;
    const d = e.group.position.distanceTo(o.group.position);
    if (d < bd) { bd = d; best = o; }
  }
  if (e.aggroT > 0 && e.aggro && !e.aggro.dead) { e.aggroT -= 1; return e.aggro; }
  return best;
}
function enemyShoot(e, targetPos, isXen) {
  const t = TYPES[e.type];
  const from = e.group.position.clone().add(new THREE.Vector3(0, e.headY - 0.2, 0));
  const shots = t.burst || 1;
  for (let i = 0; i < shots; i++) {
    setTimeout(() => {
      if (e.dead || state !== 'play') return;
      const dir = targetPos.clone().sub(from).normalize();
      tracer(from, dir, 40, 0xff9a70);
      noiseHit(0.12, 1000, 0.1);
      const dist = from.distanceTo(isXen ? targetPos : camera.position);
      const w = raycastWorld(from, dir, dist + 2);
      if (isXen) {
        if (!w || w.distance > dist - 0.5) targetPos.enemy && targetPos.enemy.damage(12, false);
        return;
      }
      if (!w || w.distance > dist - 0.5) {
        const accuracy = Math.max(0.1, 1 - dist / 55) * 0.72;
        if (Math.random() < accuracy) hurtPlayer(t.dmg ? t.dmg[0] + Math.random() * (t.dmg[1] - t.dmg[0]) : 6);
      } else {
        impact(w.point);
      }
    }, i * 130);
  }
}
function combineShootXen(e) {
  let best = null, bd = 14;
  for (const x of enemies) {
    if (x.dead || x.faction !== 'xen') continue;
    const d = e.group.position.distanceTo(x.group.position);
    if (d < bd && hasLOS(e.group.position.clone().add(new THREE.Vector3(0, e.headY, 0)), x.group.position.clone().add(new THREE.Vector3(0, x.bodyY, 0)))) {
      bd = d; best = x;
    }
  }
  if (best && Math.random() < 0.5) {
    const from = e.group.position.clone().add(new THREE.Vector3(0, e.headY, 0));
    const to = best.group.position.clone().add(new THREE.Vector3(0, best.bodyY, 0));
    tracer(from, to.clone().sub(from).normalize(), bd, 0xff9a70);
    noiseHit(0.1, 1000, 0.08);
    best.damage(14, false);
    best.aggro = e;
    best.aggroT = 300;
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
    const t = TYPES[e.type];
    if (e.emergeT > 0) {
      e.emergeT -= dt;
      e.group.scale.setScalar(t.scale * Math.max(0.06, 1 - e.emergeT / 1.6));
      e.vel.x *= 0.3;
      e.vel.z *= 0.3;
      e.vel.y -= 22 * dt;
      moveEntity(e.group.position, e.vel, 1.1, 3.5, dt, false);
      continue;
    }
    const eye = e.group.position.clone().add(new THREE.Vector3(0, e.headY, 0));
    if (t.kind === 'npc') {
      e.vel.x *= 0.8;
      e.vel.z *= 0.8;
      e.group.rotation.y = Math.atan2(camera.position.x - e.group.position.x, camera.position.z - e.group.position.z);
    } else if (t.kind === 'guardian') {
      const dist = camera.position.distanceTo(e.group.position);
      e.group.rotation.y = Math.atan2(camera.position.x - e.group.position.x, camera.position.z - e.group.position.z);
      e.chargeTimer -= dt;
      e.spitTimer -= dt;
      if (e.charging > 0) {
        e.charging -= dt;
        e.vel.x = -Math.sin(e.group.rotation.y) * 15;
        e.vel.z = -Math.cos(e.group.rotation.y) * 15;
        if (dist < 2.8) { hurtPlayer(20); e.charging = 0; shakeT = Math.max(shakeT, 0.3); }
      } else {
        if (dist > 3.2) {
          e.vel.x = -Math.sin(e.group.rotation.y) * t.speed;
          e.vel.z = -Math.cos(e.group.rotation.y) * t.speed;
        } else {
          e.vel.x *= 0.85;
          e.vel.z *= 0.85;
          e.attackTimer -= dt;
          if (e.attackTimer <= 0) { e.attackTimer = 1.2; hurtPlayer(t.dmg); shakeT = Math.max(shakeT, 0.3); sfx.hitFlesh(); }
        }
        if (e.chargeTimer <= 0 && dist > 9 && dist < 34) { e.chargeTimer = 6 + Math.random() * 3; e.charging = 1.0; sfx.roar(); shakeT = Math.max(shakeT, 0.25); }
      }
      if (e.spitTimer <= 0 && dist > 5 && dist < 40) {
        e.spitTimer = 2.6;
        const from = eye.clone();
        const dir = camera.position.clone().sub(from).normalize();
        addProjectile(from.addScaledVector(dir, 1.5), dir.multiplyScalar(20), 28, 'acid');
        sfx.acid();
      }
    } else if (e.faction === 'xen') {
      const target = xenPickTarget(e);
      const tPos = target === 'player' ? camera.position.clone() : target ? target.group.position.clone().add(new THREE.Vector3(0, target.bodyY, 0)) : null;
      if (!tPos) { e.vel.x *= 0.9; e.vel.z *= 0.9; }
      else {
        const toT = tPos.clone().sub(e.group.position);
        const dist = toT.length();
        toT.y = 0;
        if (toT.lengthSq() > 0.001) toT.normalize();
        e.group.rotation.y = Math.atan2(tPos.x - e.group.position.x, tPos.z - e.group.position.z);
        if (t.kind === 'antWorker') {
          e.attackTimer -= dt;
          if (dist < 9) {
            e.vel.x = -toT.x * t.speed;
            e.vel.z = -toT.z * t.speed;
          } else if (dist > 17) {
            e.vel.x = toT.x * t.speed;
            e.vel.z = toT.z * t.speed;
          } else {
            e.vel.x *= 0.85;
            e.vel.z *= 0.85;
          }
          if (e.attackTimer <= 0 && dist < 28) {
            e.attackTimer = 2.6 + Math.random();
            const from = e.group.position.clone().add(new THREE.Vector3(0, 0.6, 0));
            const dir = tPos.clone().sub(from).normalize();
            addProjectile(from.addScaledVector(dir, 0.6), dir.multiplyScalar(17), 20, 'acid');
            sfx.acid();
          }
        } else if (t.kind === 'leaper') {
          e.attackTimer -= dt;
          if (dist < 5 && dist > 1.2 && e.onGround && e.attackTimer <= 0) {
            e.attackTimer = 1.4 + Math.random();
            e.vel.x = toT.x * 7.5;
            e.vel.z = toT.z * 7.5;
            e.vel.y = 5;
            sfx.leap();
          } else if (dist > 1.2) {
            e.vel.x = toT.x * t.speed;
            e.vel.z = toT.z * t.speed;
          }
          if (dist < 1.4 && e.attackTimer > 0.2) {
            e.attackTimer = Math.min(e.attackTimer, 0.4);
            if (target === 'player') hurtPlayer(t.dmg);
            else if (target && target.damage) target.damage(t.dmg, false);
          }
        } else {
          e.attackTimer -= dt;
          if (e.type === 'zombine') {
            e.grenTimer -= dt;
            if (dist < 8 && dist > 2 && e.grenTimer <= 0) { e.grenTimer = 7 + Math.random() * 5; e.grenFuse = 1.3; sfx.reload(); }
            if (e.grenFuse > 0) {
              e.grenFuse -= dt;
              e.vel.x *= 0.6;
              e.vel.z *= 0.6;
              if (e.grenFuse <= 0) { explode(e.group.position.clone().add(new THREE.Vector3(0, 1, 0)), 55, 5.5, false); e.damage(300, false); }
            }
          }
          if (dist > 1.8) {
            e.vel.x = toT.x * t.speed;
            e.vel.z = toT.z * t.speed;
          } else {
            e.vel.x *= 0.8;
            e.vel.z *= 0.8;
            if (e.attackTimer <= 0) {
              e.attackTimer = 1.0;
              if (target === 'player') hurtPlayer(t.dmg);
              else if (target && target.damage) { target.damage(t.dmg, false); sfx.hitFlesh(); }
            }
          }
        }
      }
    } else {
      const dist = e.group.position.distanceTo(camera.position);
      const los = hasLOS(eye, camera.position);
      if (t.kind === 'flechette') {
        e.group.rotation.y = Math.atan2(camera.position.x - e.group.position.x, camera.position.z - e.group.position.z);
        if (dist > 8) {
          e.vel.x = Math.sin(e.group.rotation.y) * t.speed * -1;
          e.vel.z = Math.cos(e.group.rotation.y) * t.speed * -1;
        } else {
          const side = new THREE.Vector3(-Math.cos(e.group.rotation.y), 0, Math.sin(e.group.rotation.y));
          const sw = Math.sin(performance.now() / 600 + e.strafeSeed) * t.speed;
          e.vel.x = side.x * sw;
          e.vel.z = side.z * sw;
        }
        e.shootTimer -= dt;
        if (e.shootTimer <= 0 && los && dist < 35) {
          e.shootTimer = 1.5;
          const from = eye.clone();
          const dir = camera.position.clone().sub(from).normalize();
          addProjectile(from.addScaledVector(dir, 1.5), dir.multiplyScalar(26), 14, 'flechette');
          noiseHit(0.14, 1800, 0.1);
        }
      } else if (t.kind === 'cannon') {
        e.group.rotation.y = Math.atan2(camera.position.x - e.group.position.x, camera.position.z - e.group.position.z);
        if (dist > 14) {
          e.vel.x = -Math.sin(e.group.rotation.y) * t.speed;
          e.vel.z = -Math.cos(e.group.rotation.y) * t.speed;
        } else { e.vel.x *= 0.9; e.vel.z *= 0.9; }
        e.attackTimer -= dt;
        if (dist < 4.5 && e.attackTimer <= 0) { e.attackTimer = 1.5; hurtPlayer(35); e.vel.x = -e.vel.x * 2; e.vel.z = -e.vel.z * 2; shakeT = 0.3; }
        e.mgTimer -= dt;
        if (e.mgTimer <= 0 && los && dist > 5 && dist < 50) {
          e.mgTimer = 2.4;
          for (let i = 0; i < 6; i++) {
            setTimeout(() => {
              if (e.dead || state !== 'play') return;
              const from2 = e.group.position.clone().add(new THREE.Vector3(0, 7.4, 0));
              const dir2 = camera.position.clone().sub(from2).normalize();
              dir2.x += (Math.random() - 0.5) * 0.07;
              dir2.y += (Math.random() - 0.5) * 0.05;
              dir2.z += (Math.random() - 0.5) * 0.07;
              dir2.normalize();
              tracer(from2, dir2, 70, 0x66ffcc);
              noiseHit(0.05, 1500, 0.06);
              const w2 = raycastWorld(from2, dir2, 70);
              const pd2 = from2.distanceTo(camera.position);
              if (!w2 || w2.distance > pd2 - 0.5) { if (Math.random() < 0.4) hurtPlayer(6 + Math.random() * 5); }
              else impact(w2.point, 0x66ffcc);
            }, i * 95);
          }
        }
        e.superTimer -= dt;
        if (e.superCharge >= 0) {
          e.superCharge -= dt;
          if (e.superGlow) {
            e.superGlow.visible = true;
            e.superGlow.scale.setScalar(1 + (1.4 - e.superCharge) * 2.2);
          }
          shakeT = Math.max(shakeT, 0.12);
          if (e.superCharge <= 0) {
            e.superCharge = -1;
            if (e.superGlow) e.superGlow.visible = false;
            const sdir = camera.position.clone().sub(eye).normalize();
            addProjectile(eye.clone().addScaledVector(sdir, 3), sdir.multiplyScalar(42), 250, 'super');
            sfx.superFire();
            shakeT = 0.5;
            e.superTimer = 30;
          }
        } else if (e.superTimer <= 0 && los) {
          e.superCharge = 1.4;
          sfx.superWarn();
          say('АЛИКС (РАДИО)', 'СУПЕР-ОРУДИЕ ЗАРЯЖАЕТСЯ — БЕГИ ИЗ ТОЧКИ ПРИЦЕЛА!', 2.5);
          shakeT = Math.max(shakeT, 0.35);
        }
        e.shootTimer -= dt;
        if (e.shootTimer <= 0 && los && dist < 60) {
          e.shootTimer = 3.5;
          sfx.striderFire();
          const from = eye.clone();
          const dir = camera.position.clone().sub(from).normalize();
          addProjectile(from.addScaledVector(dir, 2), dir.multiplyScalar(36), 45, 'strider');
        }
      } else if (t.kind === 'manhack') {
        e.group.rotation.y = Math.atan2(camera.position.x - e.group.position.x, camera.position.z - e.group.position.z);
        if (e.blade) e.blade.rotation.y += dt * 28;
        if (dist > 1.3) {
          e.vel.x = -Math.sin(e.group.rotation.y) * t.speed;
          e.vel.z = -Math.cos(e.group.rotation.y) * t.speed;
        } else {
          e.vel.x *= 0.7;
          e.vel.z *= 0.7;
        }
        e.attackTimer -= dt;
        if (dist < 1.4 && e.attackTimer <= 0) { e.attackTimer = 0.8; hurtPlayer(9); sfx.hitFlesh(); e.vel.x *= -1; e.vel.z *= -1; }
      } else {
        if (los && dist < 42) {
          e.group.rotation.y = Math.atan2(camera.position.x - e.group.position.x, camera.position.z - e.group.position.z);
          const lowHp = e.health < t.hp * 0.32;
          if (dist > 20 && !lowHp) {
            e.vel.x = -Math.sin(e.group.rotation.y) * t.speed * 0.85;
            e.vel.z = -Math.cos(e.group.rotation.y) * t.speed * 0.85;
          } else if (lowHp && dist < 13) {
            e.vel.x = Math.sin(e.group.rotation.y) * t.speed * 0.9;
            e.vel.z = Math.cos(e.group.rotation.y) * t.speed * 0.9;
          } else {
            e.vel.x *= 0.82;
            e.vel.z *= 0.82;
          }
          const side = new THREE.Vector3(-(-Math.cos(e.group.rotation.y)), 0, -Math.sin(e.group.rotation.y));
          const sw = Math.sin(performance.now() / 850 + e.strafeSeed) * (dist < 16 ? 2.4 : 1.4);
          e.vel.x += side.x * sw;
          e.vel.z += side.z * sw;
          e.shootTimer -= dt;
          if (e.shootTimer <= 0) {
            e.shootTimer = t.shootCd ? t.shootCd[0] + Math.random() * (t.shootCd[1] - t.shootCd[0]) : 1.2;
            enemyShoot(e, camera.position.clone(), false);
          }
          combineShootXen(e);
        } else {
          e.vel.x = -Math.sin(e.group.rotation.y) * t.speed;
          e.vel.z = -Math.cos(e.group.rotation.y) * t.speed;
          e.group.rotation.y = Math.atan2(camera.position.x - e.group.position.x, camera.position.z - e.group.position.z);
        }
      }
    }
    if (e.type === 'manhack') {
      e.vel.y = (1.4 - e.group.position.y) * 2.2;
    } else {
      e.vel.y -= 22 * dt;
    }
    const halfW = Math.max(0.4 * t.scale, e.type === 'hunter' ? 0.8 : 0.4 * t.scale);
    const hgt = t.kind === 'leaper' ? 0.6 : (e.type === 'strider' ? 10 : (e.type === 'manhack' ? 0.6 : 1.9 * t.scale));
    e.onGround = moveEntity(e.group.position, e.vel, halfW, hgt, dt, false);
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
        giveAmmo();
        toast('+ ПАТРОНЫ');
      }
      sfx.pickup();
      updateAmmoHUD();
      world.remove(p.mesh);
      pickups.splice(i, 1);
    }
  }
}
function addWeaponPickup(type, x, z, y = 1.1) {
  const src = weaponGroups[WIDX[type]];
  const mesh = new THREE.Group();
  src.children.forEach((ch) => {
    const m = new THREE.Mesh(ch.geometry, ch.material);
    m.position.copy(ch.position);
    m.scale.setScalar(1.6);
    mesh.add(m);
  });
  const glow = new THREE.PointLight(0x9fdcff, 0.9, 6);
  mesh.add(glow);
  mesh.position.set(x, y, z);
  world.add(mesh);
  weaponPickups.push({ type, mesh, t: 0 });
}
function updateWeaponPickups(dt) {
  for (let i = weaponPickups.length - 1; i >= 0; i--) {
    const p = weaponPickups[i];
    p.t += dt;
    p.mesh.rotation.y += dt * 1.5;
    p.mesh.position.y = (p.baseY === undefined ? (p.baseY = p.mesh.position.y) : p.baseY) + Math.sin(p.t * 2.5) * 0.1;
    if (p.mesh.position.distanceTo(camera.position) < 1.7) {
      const idx = WIDX[p.type];
      const isNew = !owned[idx];
      owned[idx] = true;
      if (isNew) {
        toast('ПОЛУЧЕНО: ' + weapons[idx].name);
        sfx.weaponGet();
        setWeapon(idx);
        if (p.type === 'gravgun') onGravgunFound();
      } else {
        toast('+ ПАТРОНЫ: ' + weapons[idx].name);
        sfx.pickup();
      }
      world.remove(p.mesh);
      weaponPickups.splice(i, 1);
    }
  }
}

// ================= TRIGGERS =================
function addTrigger(x, z, r, fn) { triggers.push({ pos: new THREE.Vector3(x, 0, z), r, fn, done: false }); }
function updateTriggers() {
  for (const t of triggers) {
    if (t.done) continue;
    const d = Math.hypot(player.pos.x - t.pos.x, player.pos.z - t.pos.z);
    if (d < t.r) { t.done = true; t.fn(t); }
  }
}

// ================= LIGHTING =================
let levelSun = null, levelHemi = null;
function setupLighting() {
  scene.fog = new THREE.Fog(0x9aa8b5, 40, 190);
  buildSky(0x5f7d9c, 0xcfd9df);
  levelSun = new THREE.DirectionalLight(0xfff0d8, 1.35);
  levelSun.position.set(60, 80, 30);
  levelSun.castShadow = true;
  levelSun.shadow.mapSize.set(2048, 2048);
  levelSun.shadow.camera.left = -110; levelSun.shadow.camera.right = 110;
  levelSun.shadow.camera.top = 110; levelSun.shadow.camera.bottom = -110;
  scene.add(levelSun);
  levelHemi = new THREE.HemisphereLight(0xcfe4ff, 0x45443a, 0.8);
  scene.add(levelHemi);
}

// ================= BUGGY / PHEROPOD / FORTRESS =================
const buggy = { group: null, pos: new THREE.Vector3(0, 0, -90), vel: new THREE.Vector3(), yaw: 0, speed: 0, driving: false, wheels: [] };
function buildBuggy() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.7, 3.6), MAT.danger);
  body.position.y = 1.0;
  g.add(body);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.55, 1.6), MAT.metal);
  cabin.position.set(0, 1.55, -0.4);
  g.add(cabin);
  const wl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.1), MAT.emissiveCyan);
  wl.position.set(0.7, 1.15, -1.85);
  g.add(wl);
  const wr = wl.clone();
  wr.position.x = -0.7;
  g.add(wr);
  for (const wp of [[1.15, 1.35], [-1.15, 1.35], [1.15, -1.35], [-1.15, -1.35]]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 12), vmDark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wp[0], 0.55, wp[1]);
    g.add(wheel);
    buggy.wheels.push(wheel);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.position.copy(buggy.pos);
  world.add(g);
  buggy.group = g;
}
function updateBuggy(dt) {
  const b = buggy;
  if (!b.group) return;
  if (b.driving) {
    const accel = (keys['KeyW'] ? 13 : 0) - (keys['KeyS'] ? 11 : 0);
    b.speed += accel * dt;
    b.speed *= 1 - 1.1 * dt;
    b.speed = Math.max(-8, Math.min(24, b.speed));
    const turn = (keys['KeyA'] ? 1 : 0) - (keys['KeyD'] ? 1 : 0);
    b.yaw += turn * dt * 1.7 * Math.min(1, Math.abs(b.speed) / 7) * (b.speed < -0.5 ? -1 : 1);
    b.vel.x = -Math.sin(b.yaw) * b.speed;
    b.vel.z = -Math.cos(b.yaw) * b.speed;
  } else {
    b.vel.x *= 1 - 4 * dt;
    b.vel.z *= 1 - 4 * dt;
  }
  b.vel.y -= 22 * dt;
  moveEntity(b.pos, b.vel, 1.5, 1.7, dt, false);
  b.group.position.copy(b.pos);
  b.group.rotation.y = b.yaw;
  for (const w of b.wheels) w.rotation.x += b.speed * dt * 2;
  if (Math.abs(b.speed) > 7) {
    for (const e of enemies) {
      if (e.dead) continue;
      if (e.group.position.distanceTo(b.pos) < 2.4 && Math.abs(e.group.position.y - b.pos.y) < 2.4) {
        e.damage(85, true);
        b.speed *= 0.85;
        shakeT = Math.max(shakeT, 0.15);
      }
    }
  }
  if (state === 'play') {
    if (b.driving) hintEl.textContent = 'W/S — газ · A/D — руль · E — выйти';
    else if (player.pos.distanceTo(b.pos) < 3.5) hintEl.textContent = 'E — сесть в багги';
  }
}
function toggleBuggy() {
  const b = buggy;
  b.driving = !b.driving;
  sfx.doorOpen();
  if (b.driving) {
    dropHeld();
    toast('БАГГИ: W/S — газ, A/D — руль, E — выйти');
  } else {
    player.pos.set(b.pos.x - Math.cos(b.yaw) * 2.6, b.pos.y + 0.3, b.pos.z + Math.sin(b.yaw) * 2.6);
    player.vel.set(0, 0, 0);
  }
}
function commandAntlions() {
  let n = 0;
  for (const e of enemies) {
    if (e.dead || !TYPES[e.type].antlion) continue;
    let best = null, bd = 70;
    for (const o of enemies) {
      if (o.dead || o.faction !== 'combine') continue;
      const d = e.group.position.distanceTo(o.group.position);
      if (d < bd) { bd = d; best = o; }
    }
    if (best) { e.aggro = best; e.aggroT = 900; n++; }
  }
  sfx.bugbait();
  toast(n > 0 ? 'РОЙ НАПРАВЛЕН НА ЦЕЛЬ' : 'ЛЬВОВ РЯДОМ НЕТ');
}
function onGuardianKilled() {
  if (game.guardianKilled) return;
  game.guardianKilled = true;
  shakeT = 0.6;
  sfx.roar();
  game.vortRef = makeEnemy('vort', 14, -172);
  say('ВОРИГАОНТ', 'Фримен... Вожак пал. Его железа — ФЕРОПОД — теперь твоя. Подойди и прими дар вортигонтов.', 5.5);
  say('АЛИКС (РАДИО)', 'Вортигонт на нашей стороне?! Не ожидала... Подойди к нему, Гордон!', 4);
  setObjective('ЦЕЛЬ: подойти к вортигонту и получить феромод');
}
function grantPheropod() {
  if (game.pheropod) return;
  game.pheropod = true;
  sfx.weaponGet();
  toast('ФЕРОПОД ПОЛУЧЕН — G: направить муравьиных львов');
  say('ВОРИГАОНТ', 'Ударь феромодом воздух — и рой пойдёт за тобой. Пусть железо Альянса... пожрёт рой!', 5);
  say('МЭГНУССОН (РАДИО)', 'Укрепрайон Альянса — северо-восток пустоши. Штурмуй, Фримен! Теперь у тебя есть армия!', 5);
  setObjective('ГЛАВА 3: ШТУРМ — уничтожить укрепления Альянса (северо-восток, G — призыв львов)');
}
function checkFortress() {
  if (!game.assaultStarted || game.winShown || state !== 'play') return;
  for (const e of enemies) {
    if (e.dead || e.faction !== 'combine') continue;
    if (e.group.position.distanceTo(new THREE.Vector3(58, 0, -171)) < 34) return;
  }
  game.winShown = true;
  say('АЛИКС (РАДИО)', 'Гарнизон разбит, рельсы свободны! Все к поездам! Ты сделал это, Гордон!', 5);
  say('МЭГНУССОН (РАДИО)', 'Невероятный рейд... Все данные записаны. Увидимся в Белом лесу, Фримен!', 5);
  say('G-MAN', 'Впечатляет, мистер Фримен... рой, машина, укрепрайон. Наш... разговор мы продолжим позже.', 6);
  setTimeout(showWin, 9500);
}

// ================= MAP =================
function buildMap() {
  clearWorld();
  setupLighting();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), MAT.ground);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  world.add(ground);

  addStatic(-48, 0, -80, 84, 6, 2, MAT.concrete);
  addStatic(33, 0, -80, 54, 6, 2, MAT.concrete);
  addStatic(60, 0, -60, 2, 6, 40, MAT.concrete);
  addStatic(75, 0, -40, 30, 6, 2, MAT.concrete);
  addStatic(90, 0, 0, 2, 6, 80, MAT.concrete);
  addStatic(65, 0, 40, 50, 6, 2, MAT.concrete);
  addStatic(40, 0, 60, 2, 6, 40, MAT.concrete);
  addStatic(0, 0, 80, 80, 6, 2, MAT.concrete);
  addStatic(-40, 0, 60, 2, 6, 40, MAT.concrete);
  addStatic(-65, 0, 40, 50, 6, 2, MAT.concrete);
  addStatic(-90, 0, -20, 2, 6, 120, MAT.concrete);

  addStatic(0, 0, 44, 30, 2.2, 1, MAT.sandbag);
  addStatic(14, 0, 36, 1, 1.5, 8, MAT.sandbag);
  addStatic(-14, 0, 34, 1, 1.5, 6, MAT.sandbag);
  addStatic(8, 0, 22, 8, 3, 6, MAT.rust);
  for (const p of [[-6, 40], [18, 26], [-22, 22], [30, 30], [-38, 4], [46, -2]]) {
    addStatic(p[0], 0, p[1], 0.35, 5.5, 0.35, MAT.metal);
    const lamp = new THREE.PointLight(0xffd9a0, 0.7, 18);
    lamp.position.set(p[0], 5.4, p[1]);
    world.add(lamp);
  }

  addStatic(-30, 0, -20, 22, 4, 1, MAT.concrete);
  addStatic(-30, 0, 0, 22, 4, 1, MAT.concrete);
  addStatic(-41, 0, -10, 1, 4, 20, MAT.concrete);
  addStatic(-19, 0, -16.5, 1, 4, 7, MAT.concrete);
  addStatic(-19, 0, -3.5, 1, 4, 7, MAT.concrete);
  addStatic(-23.5, 0, -10, 7, 3, 0.6, MAT.concreteDark);
  addStatic(-37.5, 0, -10, 7, 3, 0.6, MAT.concreteDark);
  const bunkerDoor = addDoor(-30, -10, 6, 3, 0.5, MAT.metal);
  addStatic(-30, 0.02, -10, 19, 0.04, 18, MAT.bunkerFloor, { noShadow: true });
  for (let i = 0; i < 2; i++) {
    const cl = new THREE.PointLight(0xcfe4ff, 0.8, 14);
    cl.position.set(-34 + i * 9, 3.4, -5);
    world.add(cl);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.15, 0.4), MAT.emissiveCyan);
    panel.position.set(-34 + i * 9, 3.8, -0.6);
    world.add(panel);
  }
  addCrate(-25, 0, -4);
  addCrate(-24, 0, -2.6);
  addCrate(-26.5, 0, -2.2);
  addCrate(-35, 0, -3);
  addPlate(-30, -4, 4, 4, 2, bunkerDoor);
  addPickup('health', -39, -18);
  addCrate(-38, 0, -13, 0.9, true);

  addStatic(25, 0, 10, 2, 1, 2, MAT.concreteDark);
  addStatic(20, 0, 4, 10, 4, 8, MAT.metal);
  addStatic(24, 0, 8.5, 3, 2.6, 1, MAT.metal);

  addSeesaw(30, -14, 9, 0.8);
  addStatic(36.5, 0, -14, 4, 2.2, 6, MAT.concrete);
  addStatic(41, 0, -18, 2, 3, 40, MAT.concrete);
  addCrate(24, 0, -11);
  addCrate(25.5, 0, -12.5);
  addCrate(23, 0, -17);
  addWeaponPickup('shotgun', 37, -14, 2.6);
  addPickup('health', 36, -16);

  addStatic(-55, 0, 5, 10, 4, 8, MAT.rust);
  addStatic(-70, 0, -12, 8, 5, 6, MAT.concreteDark);
  addStatic(-60, 0, 24, 12, 3, 4, MAT.rust);
  addStatic(-48, 0, -6, 1, 2.2, 10, MAT.concreteDark);
  addStatic(-75, 0, 15, 1, 2, 14, MAT.concreteDark);
  addCrate(-62, 0, 12, 0.9, true);
  addCrate(-52, 0, -2);
  addCrate(-73, 0, -6);
  addPickup('health', -66, 2);
  addPickup('ammo', -58, -14);

  addStatic(-10, 0, -58, 24, 5, 10, MAT.metal);
  addStatic(-10, 0, -52.5, 8, 2.6, 1, MAT.metal);
  addStatic(-10, 0, -49, 4, 1, 2, MAT.metal);
  addStatic(10, 0, -55, 6, 1.5, 1, MAT.sandbag);
  addStatic(-32, 0, -60, 1, 2, 10, MAT.sandbag);
  addWeaponPickup('rifle', -6, -55, 1.4);
  addCrate(-14, 0, -55, 0.9, true);
  addCrate(4, 0, -60);
  addPickup('health', 12, -58);

  addStatic(45, 0, -70, 12, 1.5, 1, MAT.sandbag);
  addStatic(34, 0, -62, 1, 1.5, 8, MAT.sandbag);
  addCrate(52, 0, -64);
  addCrate(38, 0, -70);
  addPickup('ammo', 46, -62);
  addPickup('health', 56, -70);

  addWeaponPickup('pistol', 5, 45, 1.1);
  addWeaponPickup('smg', -30, -14, 1.2);
  addWeaponPickup('gravgun', 25, 10, 1.5);

  addPickup('health', 18, 0);
  addPickup('ammo', -10, 20);

  makeEnemy('crab', -8, 30);
  makeEnemy('crab', 12, 14);
  makeEnemy('crabFast', 2, 4);
  makeEnemy('soldier', -30, -16);
  makeEnemy('zombie', 29, 15);
  makeEnemy('crab', 33, -8);
  makeEnemy('zombie', -55, 8);
  makeEnemy('zombieFast', -68, -8);
  makeEnemy('zombie', -60, 22);
  makeEnemy('zombieFast', -50, 16);
  makeEnemy('crabPoison', -72, 8);
  makeEnemy('crabPoison', -48, -2);
  makeEnemy('crabFast', -64, -14);
  makeEnemy('zombiePoison', -70, 20);
  makeEnemy('soldier', -18, -55);
  makeEnemy('soldier', -4, -62);
  makeEnemy('heavy', -10, -55);
  makeEnemy('soldier', 14, -58);
  makeEnemy('hunter', 6, -66);
  makeEnemy('soldier', 44, -58);
  makeEnemy('soldier', 52, -70);
  makeEnemy('hunter', 40, -66);
  makeEnemy('strider', 47, -64);
  makeEnemy('zombiePoison', 30, -35);


  // ---- КАНАЛИЗАЦИЯ (запад, x -88..-48, z 24..39.5) ----
  addStatic(-68, 0, 24, 40, 4, 1, MAT.concreteDark);
  addStatic(-48, 0, 26, 1, 4, 4, MAT.concreteDark);
  addStatic(-48, 0, 36.75, 1, 4, 5.5, MAT.concreteDark);
  addStatic(-66, 0, 32, 1, 4, 15, MAT.concreteDark);
  addStatic(-78, 3.2, 31.75, 20, 0.5, 15.5, MAT.concreteDark);
  addStatic(-56, 3.2, 31.75, 16, 0.5, 15.5, MAT.concreteDark);
  for (const sp of [[-82, 34], [-72, 28], [-58, 36], [-52, 27]]) {
    const sl = new THREE.PointLight(0x7fd0a0, 0.9, 16);
    sl.position.set(sp[0], 2.7, sp[1]);
    world.add(sl);
  }
  addStatic(-84, 0, 30, 2, 0.7, 2, MAT.rust);
  addWeaponPickup('magnum', -84, 30, 1.3);
  addCrate(-80, 0, 36, 0.9, true);
  addCrate(-56, 0, 27, 0.9, true);
  addPickup('health', -62, 38);
  addPickup('ammo', -76, 37);
  makeEnemy('zombine', -78, 27);
  makeEnemy('zombine', -52, 36);
  makeEnemy('manhack', -70, 34);
  makeEnemy('manhack', -60, 28);
  makeEnemy('crabFast', -84, 36);

  // ---- ГЕНЕРАТОРНАЯ (восток, x 66..88, z -36..-12) ----
  addStatic(66, 0, -31, 1, 4.5, 10, MAT.metal);
  addStatic(66, 0, -16, 1, 4.5, 8, MAT.metal);
  addStatic(77, 0, -36, 22, 4.5, 1, MAT.metal);
  addStatic(77, 0, -12, 22, 4.5, 1, MAT.metal);
  addStatic(88, 0, -24, 1, 4.5, 24, MAT.metal);
  addStatic(77, 4.5, -24, 22, 0.5, 24, MAT.metal);
  for (const gp of [[72, -30], [84, -30], [78, -16]]) {
    const gl = new THREE.PointLight(0xff5533, 0.8, 15);
    gl.position.set(gp[0], 3.8, gp[1]);
    world.add(gl);
  }
  addStatic(72, 0, -24, 3, 2.4, 1.4, MAT.metal);
  addStatic(80, 0, -24, 3, 2.4, 1.4, MAT.metal);
  addStatic(76, 0, -20.5, 6, 1.6, 1, MAT.rust);
  const genCore = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 3.4, 10), MAT.emissiveCyan);
  genCore.position.set(78, 1.7, -30);
  world.add(genCore);
  addWeaponPickup('rpg', 78, -18, 1.2);
  addCrate(84, 0, -32, 0.9, true);
  addCrate(68, 0, -33, 0.9, true);
  addPickup('health', 86, -14);
  addPickup('ammo', 70, -14);
  makeEnemy('elite', 76, -30);
  makeEnemy('elite', 82, -16);
  makeEnemy('heavy', 72, -20);

  // ---- ДЕПО ПОЕЗДОВ (север, x 4..30, z -78..-62) ----
  addStatic(9, 0, -62, 10, 4, 1, MAT.metal);
  addStatic(25, 0, -62, 10, 4, 1, MAT.metal);
  addStatic(4, 0, -70, 1, 4, 16, MAT.metal);
  addStatic(30, 0, -70, 1, 4, 16, MAT.metal);
  addStatic(17, 4, -70, 26, 0.5, 16, MAT.metal);
  addStatic(17, 0, -68, 24, 0.12, 0.6, MAT.rust, { noShadow: true });
  addStatic(17, 0, -73, 24, 0.12, 0.6, MAT.rust, { noShadow: true });
  for (const dp of [[8, -70], [17, -66], [26, -70]]) {
    const dl = new THREE.PointLight(0xffd9a0, 0.8, 14);
    dl.position.set(dp[0], 3.4, dp[1]);
    world.add(dl);
  }
  addStatic(17, 0, -75, 5, 1.6, 2, MAT.metal);
  addWeaponPickup('grenade', 14, -70, 1.2);
  addCrate(26, 0, -75, 0.9, true);
  addCrate(7, 0, -64, 0.9, true);
  addPickup('health', 28, -64);
  addPickup('ammo', 6, -76);
  makeEnemy('soldier', 10, -74);
  makeEnemy('soldier', 24, -66);
  makeEnemy('zombine', 18, -76);
  makeEnemy('manhack', 27, -72);

  // ---- оружие и враги на открытой местности ----
  addWeaponPickup('crossbow', -80, -60, 1.3);
  addCrate(-78, 0, -62, 0.9, true);
  addPickup('ammo', -83, -57);
  makeEnemy('elite', 34, 8);
  makeEnemy('manhack', -20, 30);
  makeEnemy('zombine', -40, 30);
  makeEnemy('soldier', 55, 10);
  makeEnemy('heavy', 70, 0);
  makeEnemy('crabFast', -30, 50);
  makeEnemy('hunter', 50, -30);


  // ---- ПУСТОШИ СЕВЕРА: песок, багги, скалы, гардиан, крепость ----
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xd6b579, roughness: 1 });
  sandMat.map = canvasTex((ctx, sz) => {
    ctx.fillStyle = '#c9a86e';
    ctx.fillRect(0, 0, sz, sz);
    for (let i = 0; i < 1600; i++) {
      const g2 = 130 + Math.random() * 80 | 0;
      ctx.fillStyle = 'rgba(' + g2 + ',' + ((g2 * 0.82) | 0) + ',70,' + (0.12 + Math.random() * 0.3).toFixed(2) + ')';
      ctx.fillRect(Math.random() * sz, Math.random() * sz, 2, 2);
    }
  }, 256);
  sandMat.map.repeat.set(64, 40);
  const sandPlane = new THREE.Mesh(new THREE.PlaneGeometry(186, 116), sandMat);
  sandPlane.rotation.x = -Math.PI / 2;
  sandPlane.position.set(0, 0.03, -135);
  sandPlane.receiveShadow = true;
  world.add(sandPlane);
  addStatic(0, 0, -190, 182, 6, 2, MAT.concrete);
  addStatic(-90, 0, -135, 2, 6, 112, MAT.concrete);
  addStatic(90, 0, -135, 2, 6, 112, MAT.concrete);
  const roadMat = new THREE.MeshStandardMaterial({ color: 0xa8895c, roughness: 1 });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(10, 66), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.05, -116);
  world.add(road);
  for (const d of [[-60, -105, 16, 2.4], [-30, -120, 22, 3.0], [25, -100, 14, 2.0], [55, -110, 18, 2.6], [-5, -135, 20, 2.8], [70, -95, 12, 1.8], [-75, -140, 15, 2.2], [35, -138, 17, 2.4], [-45, -95, 13, 1.9]]) {
    const dune = new THREE.Mesh(new THREE.SphereGeometry(d[2], 14, 10), sandMat);
    dune.scale.y = d[3] / d[2];
    dune.position.set(d[0], -(d[2] - d[3]), d[1]);
    dune.receiveShadow = true;
    world.add(dune);
  }
  for (const r of [[-20, -95, 3, 2, 2.5], [18, -98, 2.5, 3, 2], [-45, -125, 4, 3, 3], [40, -128, 3, 2.4, 2.6], [-70, -100, 3.5, 2.2, 3], [8, -128, 2, 1.6, 2], [62, -140, 3, 2.8, 2.4], [-35, -140, 2.6, 2, 2.2]]) {
    addStatic(r[0], 0, r[1], r[2], r[3], r[4], MAT.rust);
  }
  addStatic(-58, 0, -124, 12, 3.4, 1, MAT.rust);
  addStatic(-64, 0, -118, 1, 3.4, 13, MAT.rust);
  addStatic(-58, 3.4, -118, 12, 0.5, 13, MAT.rust);
  addCrate(-62, 0, -121, 0.9, true);
  addCrate(-56, 0, -122, 0.9, true);
  addPickup('health', -60, -121);
  addPickup('ammo', -54, -120);
  for (const m of [[-50, -108], [-12, -122], [32, -108], [64, -122], [5, -108]]) {
    const mound = new THREE.Mesh(new THREE.ConeGeometry(4, 2.2, 9), new THREE.MeshStandardMaterial({ color: 0xb08c52, roughness: 1 }));
    mound.position.set(m[0], 1.1, m[1]);
    mound.castShadow = true;
    world.add(mound);
  }
  makeEnemy('antlion', -55, -108);
  makeEnemy('antlion', -50, -110);
  makeEnemy('antWorker', -12, -122);
  makeEnemy('antlion', -14, -120);
  makeEnemy('antlion', 32, -106);
  makeEnemy('antWorker', 36, -110);
  makeEnemy('antlion', 62, -120);
  makeEnemy('antWorker', 60, -124);
  makeEnemy('antlion', 6, -106);
  makeEnemy('antlion', 4, -100);
  makeEnemy('antlion', -6, -112);
  makeEnemy('antlion', 0, -135);
  makeEnemy('antWorker', -30, -135);
  makeEnemy('antlion', -70, -130);
  addPickup('ammo', -20, -105);
  addPickup('health', 30, -115);
  addPickup('ammo', 50, -100);
  buildBuggy();

  addStatic(-40, 0, -150, 100, 4.2, 3, MAT.concreteDark);
  addStatic(58, 0, -150, 64, 4.2, 3, MAT.concreteDark);
  addStatic(12, 0, -148.4, 4, 1.0, 2.2, MAT.rust);
  addStatic(17, 0, -149.0, 4, 2.2, 2.2, MAT.rust);
  addStatic(22, 0, -149.6, 4, 3.4, 2.2, MAT.rust);
  const pit = new THREE.Mesh(new THREE.CircleGeometry(12, 24), new THREE.MeshStandardMaterial({ color: 0x8a6a3e, roughness: 1 }));
  pit.rotation.x = -Math.PI / 2;
  pit.position.set(15, 0.06, -168);
  world.add(pit);
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xd8d2be, roughness: 0.8 });
  for (const b of [[10, -164], [18, -172], [12, -174], [20, -163], [8, -176]]) {
    const bone = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.35, 2.2), boneMat);
    bone.position.set(b[0], 0.2, b[1]);
    bone.rotation.y = Math.random() * 3;
    bone.castShadow = true;
    world.add(bone);
  }
  addPickup('health', 14, -160);
  addPickup('ammo', 20, -160);

  addStatic(30, 0, -171, 1, 5, 26, MAT.metal);
  addStatic(86, 0, -171, 1, 5, 26, MAT.metal);
  addStatic(58, 0, -184, 56, 5, 1, MAT.metal);
  addStatic(37, 0, -158, 14, 5, 1, MAT.metal);
  addStatic(68, 0, -158, 36, 5, 1, MAT.metal);
  addStatic(58, 0, -176, 6, 7, 6, MAT.hull);
  addStatic(44, 0, -166, 1.2, 3, 1.2, MAT.hull);
  addStatic(72, 0, -166, 1.2, 3, 1.2, MAT.hull);
  const fl1 = new THREE.PointLight(0x66e0ff, 1.0, 24);
  fl1.position.set(58, 5, -170);
  world.add(fl1);
  const fl2 = new THREE.PointLight(0xff5533, 0.9, 18);
  fl2.position.set(46, 4, -178);
  world.add(fl2);
  addCrate(40, 0, -182, 0.9, true);
  addCrate(76, 0, -182, 0.9, true);
  addCrate(34, 0, -162);
  addPickup('health', 58, -166);
  addPickup('ammo', 66, -170);
  makeEnemy('soldier', 40, -166);
  makeEnemy('soldier', 52, -162);
  makeEnemy('soldier', 70, -168);
  makeEnemy('heavy', 58, -170);
  makeEnemy('heavy', 44, -176);
  makeEnemy('elite', 66, -176);
  makeEnemy('elite', 52, -180);
  makeEnemy('hunter', 74, -164);

  player.pos.set(0, 0, 55);
  player.vel.set(0, 0, 0);
  player.yaw = Math.PI;
  player.pitch = 0;

  addTrigger(-17, -10, 5, () => {
    say('МЭГНУССОН (РАДИО)', 'Бункер заперт изнутри? Тогда так: гравипушка на складе к востоку. Без неё ты ящик даже не поднимешь!', 4.5);
    say('АЛИКС (РАДИО)', 'Осторожно там, Гордон. Слышала стрельбу у склада... и кто-то... нечеловечески кричит.', 4.2);
    setObjective('ЦЕЛЬ: найти гравипушку (склад, восток от бункера)');
  });
  addTrigger(-60, 8, 8, () => {
    say('АЛИКС (РАДИО)', 'Гордон, эти твари из разлома! Зомби и хедкрабы... Они атакуют и Альянс тоже — используй это!', 4.5);
    setObjective('ЦЕЛЬ: пробиться через руины на север');
  });
  addTrigger(0, -48, 8, () => {
    say('МЭГНУССОН (РАДИО)', 'Впереди укрепрайон Альянса! Винтовка должна быть в казарме. И покороче с ними, Фримен!', 4.2);
    setObjective('ЦЕЛЬ: уничтожить силы Альянса (север)');
  });
  addTrigger(45, -55, 9, () => {
    say('АЛИКС (РАДИО)', 'СТРАЙДЕР! Гордон, аккуратно — его пушка сносит половину здоровья! Прячься за укрытиями!', 4.5);
    setObjective('ЦЕЛЬ: УНИЧТОЖИТЬ СТРАЙДЕРА');
  });
  addTrigger(-46, 31, 7, () => {
    say('АЛИКС (РАДИО)', 'Канализация, Гордон? Фу... но там есть кое-что полезное: магнум .357 в дальнем отсеке. И тише... я слышу жужжание. МАНХЭКИ!', 4.5);
    setObjective('ЦЕЛЬ: найти магнум в канализации');
  });
  addTrigger(63, -23, 7, () => {
    say('МЭГНУССОН (РАДИО)', 'Генераторная питает их купол! Внутри — РПГ, Фримен. И элитная охрана: красные визоры стреляют очередями. Не лезь в лоб!', 4.5);
    setObjective('ЦЕЛЬ: забрать РПГ в генераторной');
  });
  addTrigger(17, -58, 8, () => {
    say('АЛИКС (РАДИО)', 'Депо! Если расчистим пути, уведём людей на север по рельсам. Осторожно: зомби-солдаты швыряют гранаты — разбегайся, когда увидят зелёное свечение!', 4.5);
    setObjective('ЦЕЛЬ: зачистить депо и пробиться к арене');
  });
  addTrigger(0, -86, 8, () => {
    say('АЛИКС (РАДИО)', 'Пустошь... Багги прямо у ворот. Муравьиные львы уже тут — дави их бампером и гони до скал!', 5);
    setObjective('ГЛАВА 2: ПУСТОШИ — сесть в багги (E) и доехать до скал');
  });
  addTrigger(15, -146, 7, () => {
    say('МЭГНУССОН (РАДИО)', 'Дальше машина не пройдёт — завал. Вверх по уступам, Фримен. И тише... там, за хребтом, гнездо.', 5);
    setObjective('ЦЕЛЬ: взобраться по скалам через завал');
  });
  addTrigger(15, -157, 7, () => {
    const g = makeEnemy('guardian', 15, -168);
    g.emergeT = 1.6;
    g.group.scale.setScalar(0.06);
    sfx.roar();
    shakeT = 0.8;
    for (let i = 0; i < 18; i++) {
      const dust = new THREE.Mesh(new THREE.SphereGeometry(0.3 + Math.random() * 0.4, 8, 6), new THREE.MeshBasicMaterial({ color: 0xc9a86e, transparent: true, opacity: 0.8 }));
      dust.position.set(15 + (Math.random() - 0.5) * 5, 0.3, -168 + (Math.random() - 0.5) * 5);
      effects.push({ obj: dust, life: 0.7 + Math.random() * 0.5, fade: 1.5, vel: new THREE.Vector3((Math.random() - 0.5) * 5, 3 + Math.random() * 4, (Math.random() - 0.5) * 5), grav: true });
    }
    say('АЛИКС (РАДИО)', 'ПЕСОК ИДЁТ! ГАРДИАН — вожак львов, он ОГРОМНЫЙ! Беги, целься в голову, обходи его рывки!', 5);
    setObjective('ЦЕЛЬ: УНИЧТОЖИТЬ ГАРДИАНА (вожак муравьиных львов)');
  });
  addTrigger(47, -154, 7, () => {
    game.assaultStarted = true;
    say('МЭГНУССОН (РАДИО)', 'Вот их укрепрайон! Феромод в дело — рой пойдёт с тобой. Уничтожьте ВСЕХ, Фримен!', 5);
    setObjective('ГЛАВА 3: ШТУРМ — уничтожить гарнизон Альянса (G — призыв львов)');
  });
}

// ================= GAME STATE / STORY / HUD =================
const game = { kills: 0, winShown: false };

function setObjective(text) { objectiveEl.textContent = text; }
function updateObjectiveProgress() {}
function updateTopRight() {
  const found = owned.filter(Boolean).length;
  topRightEl.innerHTML = 'УБИТО: ' + game.kills + '<br>ОРУЖИЕ: ' + found + ' / 10';
}
function onPlatePressed() {
  say('АЛИКС (РАДИО)', 'Плита сработала, дверь открыта! Дальше на востоке есть трюк: доска на камне — «качели». Груз решает всё.', 5);
  say('МЭГНУССОН (РАДИО)', 'Гравипушкой накидай ящиков на один конец доски — она наклонится и выдержит твой вес. Прыжком ты туда не запрыгнешь, Фримен!', 5.5);
  setObjective('ЦЕЛЬ: головоломка «качели» (восточная стена) — доска до уступа с дробовиком');
}
function onGravgunFound() {
  toast('ГРАВИПУШКА ПОЛУЧЕНА');
  say('АЛИКС (РАДИО)', 'Гравипушка у тебя! Иди в бункер и поставь два ящика на оранжевую плиту — дверь откроется.', 5);
  setObjective('ЦЕЛЬ: открыть дверь бункера — 2 ящика на плиту');
  updateTopRight();
}
function onStriderKilled() {
  if (game.ch2Started) return;
  game.ch2Started = true;
  say('АЛИКС (РАДИО)', 'Страйдер упал! Но рельсы идут дальше — через пустошь. Выходи из арены, ворота на севере открыты!', 5.5);
  say('МЭГНУССОН (РАДИО)', 'За воротами ждёт БАГГИ! Пустыня кишит муравьиными львами — дави их бампером и гони до скал!', 5.5);
  say('G-MAN', 'Впечатляюще, доктор Фримен... но путь только начинается. Мы ещё поговорим.', 5);
  setObjective('ГЛАВА 2: ПУСТОШИ СЕВЕРА — выйти через северные ворота');
}
function chapter1Intro() {
  say('G-MAN', 'Просыпайтесь, мистер Фримен. Встаньте и... улыбнитесь. Не так уж дурно для человека, который пытался всё исправить.', 6);
  say('АЛИКС (РАДИО)', 'Гордон, ты меня слышишь?! Я видела, как погиб отец... но планы Альянса не изменились. Выбирайся на север, к поездам.', 6);
  say('МЭГНУССОН (РАДИО)', 'Фримен! Альянс зачистит этот сектор. В бункере на западе должно быть снаряжение — и держись подальше от их патрулей!', 5.5);
  say('МЭГНУССОН (РАДИО)', 'И ещё: разведка видела в секторе МОДИФИЦИРОВАННЫЙ страйдер с усиленным орудием. Услышишь нарастающий гул — беги из точки прицела, не оглядываясь!', 5.5);
  setObjective('ЦЕЛЬ: обследовать бункер сопротивления (запад)');
}
function showWin() {
  if (state !== 'play') return;
  state = 'win';
  document.exitPointerLock();
  const t = Math.round((performance.now() - startTime) / 1000);
  const mm = Math.floor(t / 60), ss = t % 60;
  overlay.innerHTML =
    '<h1>ГЛАВЫ 1–3 ЗАВЕРШЕНЫ</h1>' +
    '<h2>РЕЛЬСЫ СВОБОДНЫ — ВСЕ К ПОЕЗДАМ</h2>' +
    '<p>Страйдер пал, пустоши покорёны, Гардиан повержен, а рой с феромодом сожрал укрепрайон Альянса.<br>' +
    'Аликс и вортигонты вывели уцелевших к поездам, а G-Man снова растворился в тени...</p>' +
    '<p>Убито врагов: ' + game.kills + ' &nbsp;·&nbsp; Оружие найдено: ' +
    owned.filter(Boolean).length + ' / 10 &nbsp;·&nbsp; Время: ' + mm + ':' + (ss < 10 ? '0' : '') + ss + '</p>' +
    '<div class="start">— КЛИКНИТЕ, ЧТОБЫ ИГРАТЬ СНОВА —</div>';
  overlay.classList.remove('hidden');
}
let vignetteTimer = null;
let lastHealthShown = -1;
function updateHealthHUD() {
  const hp = Math.max(0, Math.ceil(player.health));
  if (hp === lastHealthShown) return;
  lastHealthShown = hp;
  healthEl.textContent = hp;
  healthEl.style.color = hp < 30 ? '#ff5555' : '#ff7a18';
}
function hurtPlayer(dmg) {
  if (state !== 'play') return;
  player.health -= dmg;
  vignette.style.opacity = 0.85;
  clearTimeout(vignetteTimer);
  vignetteTimer = setTimeout(() => {
    vignette.style.opacity = (state === 'play' && player.health > 0 && player.health < 30) ? 0.3 : 0;
  }, 150);
  updateHealthHUD();
  if (player.health <= 0) {
    player.health = 0;
    state = 'dead';
    dropHeld();
    document.exitPointerLock();
    overlay.innerHTML =
      '<h1 style="color:#ff5555">ВЫ ПОГИБЛИ</h1>' +
      '<h2>Сопротивление потеряло последнюю надежду...</h2>' +
      '<p>Убито врагов: ' + game.kills + '</p>' +
      '<div class="start">— КЛИКНИТЕ, ЧТОБЫ ПОПРОБОВАТЬ СНОВА —</div>';
    overlay.classList.remove('hidden');
  }
}

// ================= PLAYER UPDATE =================
function updatePlayer(dt) {
  if (buggy.driving) {
    player.pos.set(buggy.pos.x, buggy.pos.y + 0.5, buggy.pos.z);
    player.vel.set(0, 0, 0);
    player.onGround = true;
    if (shakeT > 0) {
      shakeT = Math.max(0, shakeT - dt);
      camera.position.set(
        player.pos.x + (Math.random() - 0.5) * shakeT * 0.7,
        player.pos.y + player.eye + (Math.random() - 0.5) * shakeT * 0.7,
        player.pos.z + (Math.random() - 0.5) * shakeT * 0.7
      );
    } else {
      camera.position.set(player.pos.x, player.pos.y + player.eye, player.pos.z);
    }
    camera.rotation.set(player.pitch, player.yaw, 0);
    return;
  }
  const sprint = keys['ShiftLeft'] || keys['ShiftRight'];
  const speed = sprint ? 9.4 : 6.2;
  let fx = 0, fz = 0;
  if (keys['KeyW']) fz -= 1;
  if (keys['KeyS']) fz += 1;
  if (keys['KeyA']) fx -= 1;
  if (keys['KeyD']) fx += 1;
  const len = Math.hypot(fx, fz);
  if (len > 0) { fx /= len; fz /= len; }
  const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
  player.vel.x = (fx * cos + fz * sin) * speed;
  player.vel.z = (fz * cos - fx * sin) * speed;
  player.vel.y -= 22 * dt;
  if (keys['Space'] && player.onGround) player.vel.y = 8;
  player.onGround = moveEntity(player.pos, player.vel, player.radius, player.height, dt);
  if (player.pos.y < -25) { player.pos.set(0, 1, 55); player.vel.set(0, 0, 0); hurtPlayer(15); }
  if (shakeT > 0) {
    shakeT = Math.max(0, shakeT - dt);
    camera.position.set(
      player.pos.x + (Math.random() - 0.5) * shakeT * 0.7,
      player.pos.y + player.eye + (Math.random() - 0.5) * shakeT * 0.7,
      player.pos.z + (Math.random() - 0.5) * shakeT * 0.7
    );
  } else {
    camera.position.set(player.pos.x, player.pos.y + player.eye, player.pos.z);
  }
  camera.rotation.set(player.pitch, player.yaw, 0);
}

// ================= WEAPON UPDATE =================
let bobT = 0;
function updateWeapon(dt) {
  weaponCooldown = Math.max(0, weaponCooldown - dt);
  if (firing && weapons[currentWeapon].auto) tryFire();
  if (swingT > 0) {
    swingT = Math.max(0, swingT - dt);
    viewmodel.rotation.x = -(swingT / 0.28) * 1.4;
  } else {
    viewmodel.rotation.x = 0;
  }
  vmKick = Math.max(0, vmKick - dt * 0.5);
  const moving = (keys['KeyW'] || keys['KeyA'] || keys['KeyS'] || keys['KeyD']) && player.onGround;
  if (moving) bobT += dt * ((keys['ShiftLeft'] || keys['ShiftRight']) ? 11 : 8);
  viewmodel.position.set(
    0.06 + Math.cos(bobT * 0.5) * 0.008,
    -0.3 + Math.sin(bobT) * 0.012,
    0.05 + vmKick
  );
  muzzleLight.intensity = Math.max(0, muzzleLight.intensity - dt * 16);
  gravLight.intensity = Math.max(0, gravLight.intensity - dt * 5);
  if (currentWeapon === GRAV) {
    gravCore.rotation.z += dt * 2.5;
    gravCore.rotation.y += dt * 1.1;
    gravCore.material.color.setHSL(0.55, 0.9, held ? 0.75 : 0.55);
    const o = camera.getWorldPosition(new THREE.Vector3());
    const d = new THREE.Vector3();
    camera.getWorldDirection(d);
    hintEl.textContent = held ? 'ЛКМ — бросить · E / ПКМ — отпустить'
      : (nearestCone(o, d, 5, 1.4) ? 'E / ПКМ — схватить ящик' : '');
  } else {
    hintEl.textContent = '';
  }
}

// ================= MAIN LOOP =================
const clock = new THREE.Clock();
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, clock.getDelta());
  updateDialogue(dt);
  if (locked && state === 'play') {
    updatePlayer(dt);
    updateWeapon(dt);
    updateBuggy(dt);
    updatePlanks(dt);
    updateCrates(dt);
    updateDoors(dt);
    updatePlates();
    updateEnemies(dt);
    updateTriggers();
    if (game.vortRef && !game.pheropod && !game.vortRef.dead && game.vortRef.group.position.distanceTo(player.pos) < 5) grantPheropod();
    checkFortress();
    updatePickups(dt);
    updateWeaponPickups(dt);
    updateProjectiles(dt);
    updateEffects(dt);
    updateHealthHUD();
  }
  composer.render();
}

// ================= INIT =================
camera.rotation.order = 'YXZ';
buildMap();
setWeapon(0);
updateSlots();
updateHealthHUD();
updateAmmoHUD();
updateTopRight();
setObjective('ЦЕЛЬ: выжить и добраться до поездов на севере');
loop();
