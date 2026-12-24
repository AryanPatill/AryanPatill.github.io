/* =====================================================================
   THE STADIUM — grandstands around the track and a city behind them.
   Scenery only. circuit.js calls addStadium() once and tick(seconds) per frame.
   ===================================================================== */
import * as THREE from 'three';

const PI = Math.PI;
const CROWD = [0xff6350, 0x6fd0ff, 0xffcf4a, 0x3fe0a0, 0xa583ff, 0xf3f0ff, 0xff5fb0, 0x3d7bff];
const ROW = 0.42, RISE = 0.3;
const glow = (color, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });

export function addStadium(scene, small) {
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;      // seeded: the same stadium on every visit
  const time = { value: 0 }, o = new THREE.Object3D();
  // move instances in the vertex shader, so thousands of people cost nothing per frame
  const animated = (mat, code) => {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.time = time;
      sh.vertexShader = 'uniform float time;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvec3 seat = instanceMatrix[3].xyz;\n${code}`);
    };
    mat.customProgramCacheKey = () => code;
    return mat;
  };
  const concrete = new THREE.MeshStandardMaterial({ color: 0x1b2456, roughness: .8, flatShading: true, side: THREE.DoubleSide });
  // everyone sways a little, and a wave runs around the stadium
  const people = animated(new THREE.MeshStandardMaterial({ roughness: .7 }),
    'transformed.y += sin(time * 2.6 + seat.x * 7.0 + seat.z * 3.0) * .025 + pow(max(0.0, sin(atan(seat.z, seat.x) - time * .55)), 24.0) * .22;');
  const flash = animated(glow(0xffffff, 3), 'transformed *= step(.9, fract(time * .37 + seat.x * 5.31 + seat.z * 3.17));');
  const person = new THREE.CapsuleGeometry(.055, .1, 2, 6), bulb = new THREE.SphereGeometry(.055, 8, 6);

  /** One curved grandstand on the ellipse rx, rz, between two angles (as parts of PI). */
  function stand(rx, rz, from, to, rows, color, dim = 1) {
    const a0 = from * PI, a1 = to * PI, N = 60, pos = [], idx = [];
    const spot = (a, d) => [(rx + d) * Math.cos(a), (rz + d) * Math.sin(a)];
    const steps = [[0, -.5]];
    for (let r = 0; r < rows; r++) steps.push([r * ROW, r * RISE], [(r + 1) * ROW, r * RISE]);
    const back = rows * ROW, top = rows * RISE + .5;
    steps.push([back, top], [back + .12, top], [back + .12, -.5]);
    const m = steps.length;
    for (let i = 0; i <= N; i++) for (const [d, u] of steps) { const [x, z] = spot(a0 + (a1 - a0) * i / N, d); pos.push(x, u, z); }
    for (let i = 0; i < N; i++) for (let j = 0; j < m - 1; j++) { const k = i * m + j; idx.push(k, k + 1, k + m, k + 1, k + m + 1, k + m); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    scene.add(new THREE.Mesh(g, concrete));

    const perRow = Math.floor((a1 - a0) * (rx + rz) / 2 / (small ? .32 : .2));
    const crowd = new THREE.InstancedMesh(person, people, perRow * rows), flashes = new THREE.InstancedMesh(bulb, flash, small ? 14 : 36);
    let n = 0;
    for (let r = 0; r < rows; r++) for (let i = 0; i < perRow; i++) {
      if (rnd() < .1) continue;                                        // some empty seats
      const [x, z] = spot(a0 + (a1 - a0) * (i + .5 + rnd() * .3) / perRow, (r + .5) * ROW);
      o.position.set(x, r * RISE + .1 + rnd() * .05, z); o.updateMatrix();
      crowd.setMatrixAt(n, o.matrix); crowd.setColorAt(n++, new THREE.Color(CROWD[rnd() * 8 | 0]).multiplyScalar((.55 + rnd() * .5) * dim));
    }
    crowd.count = n;
    for (let i = 0; i < flashes.count; i++) {
      const r = rnd() * rows | 0, [x, z] = spot(a0 + (a1 - a0) * rnd(), (r + .5) * ROW);
      o.position.set(x, r * RISE + .28, z); o.updateMatrix(); flashes.setMatrixAt(i, o.matrix);
    }
    crowd.frustumCulled = flashes.frustumCulled = false;
    scene.add(crowd, flashes);

    for (const [d, u] of [[-.05, .02], [back + .06, top + .05]]) {     // light strips: front rail and top edge
      const pts = Array.from({ length: 40 }, (_, i) => { const [x, z] = spot(a0 + (a1 - a0) * i / 39, d); return new THREE.Vector3(x, u, z); });
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 70, .035, 6), glow(color, 1.6 * dim)));
    }
  }
  stand(11.4, 8, .06, .45, 7, 0xff6350);                               // front right; the gap leaves room for the Pit stop sign
  stand(11.4, 8, .58, .8, 7, 0xa583ff, .8);                            // front left
  stand(11.4, 7.2, -.9, -.62, 4, 0x6fd0ff, .45);                       // behind the name: dim
  stand(11.4, 7.2, -.58, -.3, 4, 0xa583ff, .9);
  stand(12, 7.2, -.26, .02, 4, 0x6fd0ff);

  /* ---------- city ---------- */
  const windows = [['#ffd98a', '#ffb45e'], ['#8fd6ff', '#d6efff'], ['#c3a9ff', '#ff9ad0']].map((colors) => {
    const cv = document.createElement('canvas'); cv.width = 32; cv.height = 64;
    const c = cv.getContext('2d'); c.fillStyle = '#0d1438'; c.fillRect(0, 0, 32, 64);
    for (let y = 2; y < 62; y += 4) for (let x = 2; x < 30; x += 4) if (rnd() < .5) { c.fillStyle = colors[rnd() * 2 | 0]; c.globalAlpha = .4 + rnd() * .6; c.fillRect(x, y, 2, 2); }
    const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map: t });
  });
  const roof = new THREE.MeshBasicMaterial({ color: 0x141b45 }), blocks = [[], [], []], step = small ? 2.4 : 1.9;
  for (let x = -34; x <= 34; x += step) for (let z = -30; z <= 22; z += step) {
    if (Math.hypot(x / 11.4, z / (z > 0 ? 8 : 7.2)) < (z > 0 ? 1.45 : 1.32) || rnd() < .1) continue;
    const h = z < 0 ? 1.4 + rnd() * 4 : .6 + rnd() * 1.6;
    if (Math.hypot(x + 14.5, z - 7) < 3) continue;                     // room for the big wheel
    // darker at the back left, where the name and text stand
    blocks[rnd() * 3 | 0].push([x + rnd() * .4, h, z + rnd() * .4, 1 + rnd() * .6, 1 + rnd() * .6, z > 3 ? .8 : x < -9 ? .3 : x < -3 ? .55 : 1]);
  }
  blocks.forEach((list, i) => {
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), [windows[i], windows[i], roof, roof, windows[i], windows[i]], list.length);
    list.forEach(([x, h, z, w, d, dim], k) => { o.position.set(x, h / 2 - .5, z); o.scale.set(w, h, d); o.updateMatrix(); im.setMatrixAt(k, o.matrix); im.setColorAt(k, new THREE.Color(dim, dim, dim)); });
    im.frustumCulled = false; scene.add(im);
  });

  const wheel = new THREE.Group(), spoke = new THREE.BoxGeometry(2.1, .025, .025), rim = 2.1;
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(rim, .06, 8, 60), glow(0xa583ff, 1.6)));
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * PI * 2, cabin = new THREE.Mesh(new THREE.SphereGeometry(.14, 12, 8), glow(CROWD[i % 4], 1.5)), arm = new THREE.Mesh(spoke, glow(0x6fd0ff, .8));
    cabin.position.set(Math.cos(a) * rim, Math.sin(a) * rim, 0);
    arm.position.set(Math.cos(a) * rim / 2, Math.sin(a) * rim / 2, 0); arm.rotation.z = a;
    wheel.add(cabin, arm);
  }
  wheel.position.set(-14.5, 2, 7); wheel.rotation.y = .5; scene.add(wheel);

  return (t) => { time.value = t; wheel.rotation.z = t * .12; };
}
