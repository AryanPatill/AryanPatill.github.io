/* =====================================================================
   THE CIRCUIT — 3D home screen. Decoration only: every corner is a normal
   link in index.html, so if this file or WebGL fails the links still work.
   ===================================================================== */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { addStadium } from './stadium.js';

const root = document.documentElement;
const motionOK = root.classList.contains('motion-ok');
const canvas = document.getElementById('circuit');
const C = { night: 0x0a0f2a, asphalt: 0x20284d, ice: 0x6fd0ff, violet: 0xa583ff, green: 0x3fe0a0, yellow: 0xffcf4a, coral: 0xff6350, white: 0xf3f0ff };

/* ---------- renderer ---------- */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1;
const scene = new THREE.Scene();
scene.background = new THREE.Color(C.night);
scene.fog = new THREE.Fog(C.night, 30, 62);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.4;
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.38, 0.55, 0.8);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ---------- helpers ---------- */
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const at = ([x, z, y = 0]) => V((x - 390) / 28, y, (z - 190) / 28);          // plan drawing → world
const glow = (color, k = 1.6) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });
const gloss = (color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.15 });
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };
const box = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 3, r);
const cyl = (r, h, r2 = r) => new THREE.CylinderGeometry(r2, r, h, 40);

function frame(curve, t) {
  const p = curve.getPointAt(t), tan = curve.getTangentAt(t);
  return { p, tan, side: tan.clone().cross(UP).normalize() };
}
/** Sweep a closed 2D profile [[across, up], …] along a curve. */
function sweep(curve, profile, segs, mat) {
  const pos = [], idx = [], n = profile.length;
  for (let i = 0; i <= segs; i++) {
    const { p, side } = frame(curve, i / segs);
    for (const [a, u] of profile) pos.push(p.x + side.x * a, p.y + u, p.z + side.z * a);
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < n; j++) {
    const a = i * n + j, b = i * n + (j + 1) % n;
    idx.push(a, b, a + n, b, b + n, a + n);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return new THREE.Mesh(g, mat);
}
const strip = (across, w, h, up) => [[across - w / 2, up], [across - w / 2, up + h], [across + w / 2, up + h], [across + w / 2, up]];

/* ---------- track ---------- */
const HALF = 0.62;
const track = new THREE.CatmullRomCurve3([
  [250, 300], [360, 300], [470, 300], [560, 291, .1], [624, 256, .35], [602, 210, .6], [588, 165, .8], [599, 126, 1], [580, 88, 1.05], [534, 74, .95],
  [488, 82, .75], [450, 110, .55], [400, 136, .45], [352, 122, .6], [308, 96, .8], [262, 106, .75], [240, 160, .5], [212, 208, .3], [174, 246, .15], [192, 286, .02]
].map(at), true, 'centripetal');
const pit = new THREE.CatmullRomCurve3([[210, 311], [232, 324], [275, 334], [365, 337], [455, 334], [484, 326], [508, 315]].map(at), false, 'centripetal');

const asphalt = new THREE.MeshStandardMaterial({ color: C.asphalt, roughness: 0.55, metalness: 0.25, flatShading: true, side: THREE.DoubleSide });
scene.add(sweep(track, strip(0, HALF * 2, 0.16, -0.16), 420, asphalt));
for (const s of [-1, 1]) scene.add(sweep(track, strip(s * (HALF + .035), .05, .1, -.06), 420, glow(C.ice, 1.5)));
scene.add(sweep(pit, strip(0, .62, .1, -.13), 120, asphalt));
for (const s of [-1, 1]) scene.add(sweep(pit, strip(s * .34, .045, .08, -.08), 120, glow(C.coral, 1.7)));

const ground = mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshStandardMaterial({ color: 0x10163a, roughness: 0.6, metalness: 0.2 }), 0, -0.5, 0);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const samples = Array.from({ length: 600 }, (_, i) => track.getPointAt(i / 600));
const nearestT = (v) => samples.reduce((best, p, i) => p.distanceToSquared(v) < samples[best].distanceToSquared(v) ? i : best, 0) / 600;

/* start line and the gantry with its five lights */
{
  const n = 6, sq = HALF * 2 / n, g = new THREE.PlaneGeometry(sq, sq).rotateX(-Math.PI / 2);
  const white = new THREE.MeshBasicMaterial({ color: C.white });
  const c = at([330, 300]);
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) scene.add(mesh(g, white, c.x + (j - .5) * sq, .012, c.z - HALF + (i + .5) * sq));
}
const startLights = [];
const gantry = new THREE.Group();
{
  const dark = new THREE.MeshStandardMaterial({ color: 0x39427a, roughness: .4, metalness: .6 });
  for (const s of [-1, 1]) gantry.add(mesh(box(.09, 1.3, .09, .02), dark, 0, .55, s * .82));
  gantry.add(mesh(box(.14, .3, 1.76, .04), dark, 0, 1.15, 0));
  for (let i = 0; i < 5; i++) {
    const l = mesh(new THREE.SphereGeometry(.085, 20, 14), new THREE.MeshBasicMaterial(), .07, 1.15, (i - 2) * .29);
    startLights.push(l); gantry.add(l);
  }
  gantry.position.copy(at([342, 300]));
  scene.add(gantry);
}
const LIGHT_OFF = new THREE.Color(0x2a1430), LIGHT_ON = new THREE.Color(0xff2a2a).multiplyScalar(2.2);
const setLights = (n) => startLights.forEach((l, i) => l.material.color.copy(i < n ? LIGHT_ON : LIGHT_OFF));

/* ---------- 3D icons ---------- */
const icons = {
  work() {                                                            // database platters
    const g = new THREE.Group();
    [C.violet, 0x8f6bff, 0x7a55f5].forEach((c, i) => {
      g.add(mesh(cyl(.46, .24), gloss(c), 0, .34 - i * .32, 0));
      g.add(mesh(new THREE.SphereGeometry(.035, 12, 8), glow(C.green, 2), .3, .34 - i * .32, .36));
    });
    return g;
  },
  resume() {                                                          // a printed page
    const g = new THREE.Group(), line = gloss(0x7f8cc9);
    g.add(mesh(box(.78, 1.02, .07, .05), gloss(C.white)), mesh(box(.2, .22, .04, .03), gloss(C.ice), -.2, .3, .04));
    g.add(mesh(box(.26, .05, .03, .015), line, .13, .36, .04), mesh(box(.26, .05, .03, .015), line, .13, .25, .04));
    for (let i = 0; i < 4; i++) g.add(mesh(box(i === 3 ? .34 : .58, .05, .03, .015), line, i === 3 ? -.12 : 0, .04 - i * .13, .04));
    return g;
  },
  path() {                                                            // map pin
    const g = new THREE.Group(), m = gloss(C.green);
    g.add(mesh(new THREE.TorusGeometry(.28, .16, 24, 48), m, 0, .2, 0));
    const tip = mesh(new THREE.ConeGeometry(.36, .66, 40), m, 0, -.32, 0); tip.rotation.x = Math.PI; tip.scale.z = .5;
    g.add(tip, mesh(new THREE.SphereGeometry(.1, 20, 14), glow(C.white, 1.3), 0, .2, 0));
    return g;
  },
  experience() {                                                      // briefcase
    const g = new THREE.Group();
    g.add(mesh(box(1, .66, .34, .1), gloss(C.yellow)), mesh(box(1.02, .07, .36, .02), gloss(0x8a5a10), 0, .04, 0), mesh(box(.16, .16, .4, .04), gloss(C.white), 0, .03, 0));
    g.add(mesh(new THREE.TorusGeometry(.17, .045, 14, 28, Math.PI), gloss(0x8a5a10), 0, .33, 0));
    return g;
  },
  next() {                                                            // chequered flag
    const g = new THREE.Group(), cv = document.createElement('canvas'); cv.width = 8; cv.height = 6;
    const c = cv.getContext('2d');
    for (let x = 0; x < 8; x++) for (let y = 0; y < 6; y++) { c.fillStyle = (x + y) % 2 ? '#f3f0ff' : '#12183c'; c.fillRect(x, y, 1, 1); }
    const tex = new THREE.CanvasTexture(cv); tex.magFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
    const flag = mesh(new THREE.PlaneGeometry(1, .7, 24, 1).translate(.5, 0, 0), new THREE.MeshPhysicalMaterial({ map: tex, side: THREE.DoubleSide, roughness: .45, clearcoat: .6 }), -.42, .25, 0);
    const base = flag.geometry.attributes.position.clone();
    g.userData.tick = (t) => {
      const p = flag.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(base.getX(i) * 6 - t * 4) * .1 * base.getX(i));
      p.needsUpdate = true; flag.geometry.computeVertexNormals();
    };
    g.userData.tick(0);
    g.add(flag, mesh(cyl(.035, 1.3), gloss(C.yellow), -.44, 0, 0), mesh(new THREE.SphereGeometry(.07, 16, 12), gloss(C.yellow), -.44, .67, 0));
    return g;
  },
  side() {                                                            // game controller
    const g = new THREE.Group(), m = gloss(C.coral), w = gloss(C.white);
    g.add(mesh(box(.95, .46, .24, .11), m));
    for (const s of [-1, 1]) {
      const grip = mesh(new THREE.CapsuleGeometry(.15, .26, 8, 20), m, s * .42, -.2, 0); grip.rotation.z = s * .35; g.add(grip);
      const stick = mesh(cyl(.085, .1), gloss(0x222a5c), s * .16, -.1, .16); stick.rotation.x = Math.PI / 2; g.add(stick);
    }
    g.add(mesh(box(.22, .07, .06, .02), w, -.3, .07, .13), mesh(box(.07, .22, .06, .02), w, -.3, .07, .13));
    [[0, .07, C.yellow], [0, -.07, C.green], [.07, 0, C.ice], [-.07, 0, C.violet]].forEach(([x, y, c]) => g.add(mesh(new THREE.SphereGeometry(.04, 14, 10), glow(c, 1.4), .3 + x, .07 + y, .13)));
    return g;
  }
};

/* each stop: where on the plan, which way the icon stands off the track, colour */
const stops = Object.entries({
  work: [[602, 210, .6], [1, .1], C.violet], experience: [[580, 88, 1.05], [.85, -.5], C.yellow], path: [[450, 110, .55], [.1, -1], C.green],
  resume: [[308, 96, .8], [-.1, -1], C.ice], next: [[174, 246, .15], [-1, .1], C.white], side: [[365, 337], [0, 1], C.coral]
}).map(([id, [plan, [dx, dz], color]]) => {
  const p = at(plan), out = V(dx, 0, dz).normalize(), pos = p.clone().addScaledVector(out, 1.55);
  const icon = icons[id](), holder = new THREE.Group();
  holder.add(icon); holder.position.set(pos.x, p.y + .75, pos.z); scene.add(holder);
  const pad = mesh(cyl(.6, .08), new THREE.MeshStandardMaterial({ color: 0x232c5e, roughness: .3, metalness: .5 }), pos.x, p.y - .25, pos.z);
  const ring = mesh(new THREE.TorusGeometry(.6, .022, 10, 64), glow(color, 1.7), pos.x, p.y - .2, pos.z); ring.rotation.x = Math.PI / 2;
  const lamp = new THREE.PointLight(color, 3, 6, 1.6); lamp.position.set(pos.x + out.x * .9, p.y + 1.5, pos.z + out.z * .9);
  scene.add(pad, ring, lamp);
  const t = nearestT(p);
  if (id !== 'side') kerbs(t);
  return { id, icon, holder, lamp, out, y: p.y + .85, hot: 0, link: document.querySelector(`.corner[data-stop="${id}"]`), phase: Math.random() * 6 };
});

function kerbs(t0) {
  const n = 26, im = new THREE.InstancedMesh(box(.1, .05, .15, .015), new THREE.MeshStandardMaterial({ roughness: .5 }), n * 2), o = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    const { p, tan, side } = frame(track, (t0 + (i - n / 2) * .0036 + 1) % 1);
    [-1, 1].forEach((s, k) => {
      o.position.copy(p).addScaledVector(side, s * (HALF - .07)); o.position.y += .02;
      o.lookAt(o.position.clone().add(tan)); o.updateMatrix();
      im.setMatrixAt(i * 2 + k, o.matrix); im.setColorAt(i * 2 + k, new THREE.Color(i % 2 ? C.white : 0xff3b3b));
    });
  }
  scene.add(im);
}

/* ---------- floodlights and ambient colour ---------- */
scene.add(new THREE.HemisphereLight(0x7a8cff, 0x1a1040, .45));
const moon = new THREE.DirectionalLight(0xc9d6ff, .9); moon.position.set(-6, 12, 5); scene.add(moon);
const shaft = document.createElement('canvas'); shaft.width = 1; shaft.height = 64;
{
  const c = shaft.getContext('2d'), g = c.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, '#8b9ad0'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 1, 64);
}
const cone = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shaft), transparent: true, opacity: .13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
[[500, 190], [330, 215], [660, 320], [130, 130], [430, 20]].forEach((plan) => {
  const p = at(plan), mast = new THREE.MeshStandardMaterial({ color: 0x39427a, roughness: .5, metalness: .6 });
  scene.add(mesh(cyl(.05, 3.4, .03), mast, p.x, 1.2, p.z));
  const head = mesh(box(.6, .16, .1, .03), glow(0xe6ecff, 2.6), p.x, 2.95, p.z); scene.add(head);
  scene.add(mesh(new THREE.ConeGeometry(1.9, 3.4, 40, 1, true), cone, p.x, 1.25, p.z));
  const l = new THREE.PointLight(0xcfd9ff, 7, 8, 1.6); l.position.set(p.x, 2.7, p.z); scene.add(l);
});
const washes = [[C.violet, 9, -9], [0x2f6bff, -10, -6], [0xff4fa0, -4, 9]].map(([c, x, z], i) => {
  const l = new THREE.PointLight(c, 26, 20, 1.5); l.position.set(x, 3, z); l.userData = { x, z, i }; scene.add(l); return l;
});

const tickStadium = addStadium(scene, innerWidth < 760);

/* ---------- traffic: a full grid of 20 cars, each with a light trail. The coral one leads. ---------- */
const CARS = 20, TRAIL = 12, o = new THREE.Object3D();
const TEAMS = [C.coral, C.ice, C.yellow, C.green, C.violet, 0xff8a2a, 0x3d7bff, 0xff5fb0, 0x16c7c0, 0xd9def5];
const part = (geo, x, y, z, turn) => { const g = geo.index ? geo.toNonIndexed() : geo; if (turn) g.rotateZ(Math.PI / 2); return g.translate(x, y, z); };
const fleet = [
  [[part(box(.17, .1, .74, .04), 0, .1, .04), part(box(.3, .09, .34, .04), 0, .1, -.1), part(box(.06, .13, .26, .02), 0, .19, -.18)], gloss(0xffffff), true],
  [[part(box(.42, .02, .1, .008), 0, .06, .44), part(box(.36, .1, .07, .015), 0, .23, -.38), part(new THREE.SphereGeometry(.05, 14, 10), 0, .18, .04)], gloss(C.white)],
  [[-.2, .2].flatMap(x => [-.27, .28].map(z => part(new THREE.CylinderGeometry(.085, .085, .08, 18), x, .085, z, true))), new THREE.MeshStandardMaterial({ color: 0x0b0e20, roughness: .6 })]
].map(([geos, mat, tinted]) => {
  const im = new THREE.InstancedMesh(mergeGeometries(geos), mat, CARS); im.frustumCulled = false;
  if (tinted) for (let i = 0; i < CARS; i++) im.setColorAt(i, new THREE.Color(TEAMS[(i >> 1) % 10]));
  scene.add(im); return im;
});
const trail = new THREE.InstancedMesh(new THREE.BoxGeometry(.16, .02, .16), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), CARS * TRAIL);
trail.frustumCulled = false; scene.add(trail);
for (let i = 0; i < CARS; i++) for (let k = 0; k < TRAIL; k++) trail.setColorAt(i * TRAIL + k, new THREE.Color(TEAMS[(i >> 1) % 10]).multiplyScalar(1.5 * (1 - k / TRAIL) ** 1.6));
const T_GRID = nearestT(at([322, 300]));
let lead = T_GRID, raced = motionOK ? 0 : 60;                            // seconds since lights out
function place(target, t, across, lift) {
  const { p, tan, side } = frame(track, ((t % 1) + 1) % 1);
  target.position.copy(p).addScaledVector(side, across); target.position.y += lift;
  target.lookAt(target.position.clone().add(tan));
}
function moveTraffic(dt, racing) {
  if (racing) { raced += dt; lead += .055 * dt * Math.min(1, raced / 1.5); }
  const spread = 1 - Math.exp(-raced / 9);                             // from grid spacing to a full lap of cars; gaps never cross, so nobody collides
  for (let i = 0; i < CARS; i++) {
    const t = lead - i * (.0135 + .0345 * spread) + Math.sin(raced * .5 + i * 1.7) * .011 * spread;
    const across = (i % 2 ? -.27 : .27) * (1 - .45 * spread) + Math.sin(raced * .4 + i * 2.3) * .13 * spread;
    place(o, t, across, .01); o.scale.setScalar(1.12); o.updateMatrix();
    fleet.forEach(im => im.setMatrixAt(i, o.matrix));
    for (let k = 0; k < TRAIL; k++) {
      place(o, t - .011 - k * .0028, across, .05); o.scale.set(raced ? 1 - k / TRAIL * .8 : 0, 1, 1); o.updateMatrix(); trail.setMatrixAt(i * TRAIL + k, o.matrix);
    }
  }
  fleet.forEach(im => { im.instanceMatrix.needsUpdate = true; }); trail.instanceMatrix.needsUpdate = true;
}

/* ---------- camera: each view is a pose + the part of the screen the subject should fill ---------- */
let W = 1, H = 1;
const HALF_TAN = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
function pose(view) {
  const narrow = W < 760 || W / H < .9;
  if (view === 'home') {
    // phones look along the track's long side, so it stands upright on the screen
    const dir = narrow ? V(1, 1.25, .04) : V(.05, .92, 1);
    const [halfW, halfH] = narrow ? [7.6, 10.2] : [11.4, 6.9];
    const [x0, y0, x1, y1] = narrow ? [0, H * .33, W, H - 44] : [W * .27, 56, W, H - 52];
    const dist = Math.max(halfW * H / (x1 - x0), halfH * H / (y1 - y0)) / HALF_TAN;
    return { look: V(0, .3, narrow ? 0 : .15), pos: dir.normalize().multiplyScalar(dist), cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  }
  const s = stops.find(x => x.id === view);
  const corner = s ? s.holder.position.clone() : gantry.position.clone();
  const out = s ? s.out.clone() : V(.35, 0, 1);
  const pos = corner.clone().addScaledVector(out, narrow ? 6.5 : 5).add(V(0, narrow ? 7 : 5.2, 0));
  return { look: corner.multiplyScalar(narrow ? .55 : .42), pos, cx: W / 2, cy: H * .5 };
}
const cam = { from: null, to: null, now: null, t: 1, dur: 1.5 };
const ease = (t) => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
function mix(a, b, k) {
  return { look: a.look.clone().lerp(b.look, k), pos: a.pos.clone().lerp(b.pos, k), cx: a.cx + (b.cx - a.cx) * k, cy: a.cy + (b.cy - a.cy) * k };
}
function goTo(view, instant) {
  if (view !== 'home') cam.dur = 1.5;                                   // only the opening shot is slower
  cam.from = cam.now; cam.to = pose(view); cam.t = instant || !motionOK || !cam.now ? 1 : 0;
}
const ptr = { x: 0, y: 0, sx: 0, sy: 0 };
function moveCamera(dt) {
  cam.t = Math.min(1, cam.t + dt / cam.dur);
  if (cam.t > .6) root.classList.remove('opening');
  cam.now = cam.t < 1 ? mix(cam.from, cam.to, ease(Math.max(0, cam.t))) : cam.to;
  ptr.sx += (ptr.x - ptr.sx) * Math.min(1, dt * 3); ptr.sy += (ptr.y - ptr.sy) * Math.min(1, dt * 3);
  const { look, pos, cx, cy } = cam.now, dist = pos.distanceTo(look), reach = dist * .07;
  scene.fog.near = Math.max(16, dist * 1.05); scene.fog.far = scene.fog.near + 34;
  const drift = view === 'home' || !motionOK ? 0 : Math.sin(clock * .12) * .16;      // inner pages: the shot slowly swings
  camera.position.copy(pos).applyAxisAngle(UP, drift).add(V(ptr.sx * reach, -ptr.sy * reach * .6, 0));
  camera.lookAt(look);
  camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
  camera.updateMatrixWorld();
}

/* ---------- labels: real links, pinned to the 3D icons ---------- */
const v = V(0, 0, 0);
function pinLabels() {
  for (const s of stops) {
    v.copy(s.holder.position); v.y = s.y; v.project(camera);
    const half = s.link.firstElementChild.offsetWidth / 2 + 6, x = Math.max(half, Math.min(W - half, (v.x + 1) / 2 * W)), y = Math.min(H - s.link.offsetHeight * .58 - (W < 760 ? 46 : 58), (1 - v.y) / 2 * H);   // keep the label on the screen
    s.link.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-42%)`;
  }
}

/* ---------- loop ---------- */
let ready = false;                                                    // true once every shader is compiled
let view = root.dataset.view || 'home', clock = 0, last = 0, raf = 0, slow = 0, ratio = Math.min(devicePixelRatio, 1.75);
function draw(dt) {
  clock += dt;
  const count = motionOK ? Math.floor((clock - .5) / .32) : 0;         // five lights on, a pause, then out and away
  const racing = !motionOK || clock > 2.9;
  setLights(racing ? 0 : Math.max(0, count));
  moveTraffic(dt, racing);
  moveCamera(dt);
  for (const s of stops) {
    s.hot += ((s.link.matches(':hover,:focus-visible') || view === s.id ? 1 : 0) - s.hot) * (motionOK ? Math.min(1, dt * 8) : 1);
    s.holder.position.y = s.y + (motionOK ? Math.sin(clock * 1.4 + s.phase) * .06 : 0) + s.hot * .16;
    s.holder.scale.setScalar(1.5 + s.hot * .22);
    // face the camera, with a gentle sway
    s.icon.rotation.y = Math.atan2(camera.position.x - s.holder.position.x, camera.position.z - s.holder.position.z) + (motionOK ? Math.sin(clock * .7 + s.phase) * .45 : -.3);
    s.lamp.intensity = 3 + s.hot * 4;
    if (motionOK) s.icon.userData.tick?.(clock);
  }
  tickStadium(clock);
  washes.forEach((l) => { const { x, z, i } = l.userData; l.position.x = x + Math.sin(clock * .23 + i * 2) * 3; l.position.z = z + Math.cos(clock * .19 + i) * 2; });
  if (view === 'home') pinLabels();
  composer.render(dt);
}
function loop(now) {
  const raw = Math.max(0, (now - last) / 1000),   // the first frame can be stamped before wake()
     dt = Math.min(.1, raw); last = now;
  draw(dt);
  // slow device: first drop resolution, then the bloom, then the glass blur
  slow = raw > .034 && raw < .25 ? slow + 1 : Math.max(0, slow - 2);
  if (slow > 90) { if (ratio > 1) { ratio = 1; resize(); } else if (bloom.enabled) bloom.enabled = false; else root.classList.add('no-blur'); slow = 0; }
  raf = requestAnimationFrame(loop);
}
function wake() {
  if (!ready) return;
  if (!motionOK) { draw(0); return; }
  if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); }
}
function resize() {
  if (!ready) return;
  // the canvas box is the large viewport, so a phone's address bar does not make the scene jump
  W = canvas.clientWidth; H = view === 'home' ? innerHeight : canvas.clientHeight;
  renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); canvas.style.height = H + 'px';
  composer.setPixelRatio(ratio); composer.setSize(W, H);
  camera.aspect = W / H; cone.opacity = W < 760 ? .05 : .13;
  goTo(view, true); wake();
}

addEventListener('viewchange', (e) => { view = e.detail; goTo(view); wake(); });
addEventListener('resize', () => { canvas.style.height = ''; resize(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else wake(); });
if (matchMedia('(hover:hover) and (pointer:fine)').matches && motionOK) {
  addEventListener('pointermove', (e) => { ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });
}
if (!motionOK) stops.forEach(s => ['pointerenter', 'pointerleave', 'focus', 'blur'].forEach(ev => s.link.addEventListener(ev, wake)));
canvas.addEventListener('webglcontextlost', () => { cancelAnimationFrame(raf); root.classList.remove('is-3d'); stops.forEach(s => { s.link.style.transform = ''; }); });

// compile the shaders in the background, for the same target the composer draws to, so the first frame does not freeze the page
renderer.setRenderTarget(composer.renderTarget1);
const compiled = renderer.compileAsync(scene, camera);
renderer.setRenderTarget(null);
await compiled;
ready = true;
root.classList.add('is-3d');
resize();
if (motionOK && view === 'home') {                                      // opening shot: from the grid up to the full circuit
  cam.now = { look: gantry.position.clone().add(V(-.6, .5, 0)), pos: gantry.position.clone().add(V(5, 1.9, 2.4)), cx: W / 2, cy: H / 2 }; cam.dur = 2.6; goTo('home');
  cam.t = -.3;                                                         // hold the shot until the cover opens
  root.classList.add('opening');                                       // text and labels fade in once the camera has nearly settled
  setTimeout(() => root.classList.remove('opening'), 6000);      // safety net: never leave the text hidden
}
requestAnimationFrame(() => requestAnimationFrame(reveal));            // index.html: open the cover once a frame is on the screen
