/* A simplified classic scooter, built from code: no model file to download or license.
   Units are metres. x = forward, y = up, z = the rider's right. */
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/* smooth curve through [t, value] points, without overshoot */
export function curve(pts) {
  const n = pts.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return t => { if (t <= pts[0][0]) return pts[0][1]; if (t >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0; while (t > pts[i + 1][0]) i++; const h = pts[i + 1][0] - pts[i][0], s = (t - pts[i][0]) / h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * pts[i][1] + (s3 - 2 * s2 + s) * h * m[i] + (-2 * s3 + 3 * s2) * pts[i + 1][1] + (s3 - s2) * h * m[i + 1]; };
}
/* grid surface from f(u, v) -> [x, y, z]; closed = v wraps round */
function surf(f, nu, nv, closed = false) {
  const p = [], ix = [], cols = closed ? nv : nv + 1;
  for (let i = 0; i <= nu; i++) for (let j = 0; j < cols; j++) p.push(...f(i / nu, j / nv));
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * cols + j, b = i * cols + (j + 1) % cols, c = a + cols, d = b + cols; ix.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const spow = (v, e) => Math.sign(v) * Math.abs(v) ** e;
/* body lofted along x with rounded ends */
function loft({ x0, x1, top, bot, w, z = () => 0, n = 2.4, cap = 5, nu = 56, nv = 48 }) {
  return surf((u, v) => { const q = (1 - Math.cos(Math.PI * u)) / 2, x = x0 + (x1 - x0) * q, k = Math.max(0, 1 - Math.abs(2 * q - 1) ** cap) ** (1 / 2.2), a = v * Math.PI * 2;
    const t = top(x), b = bot(x), cy = (t + b) / 2, ry = (t - b) / 2 * k; return [x, cy + ry * spow(Math.sin(a), 2 / n), z(x) + w(x) * k * spow(Math.cos(a), 2 / n)]; }, nu, nv, true);
}
const tube = (pts, r, seg = 40, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)), closed), seg, r, 10, closed);

export function buildScooter({ plate = 'RA VESPAS' } = {}) {
  const paint = new THREE.MeshPhysicalMaterial({ color: '#1fa58c', roughness: .34, metalness: 0, clearcoat: 1, clearcoatRoughness: .08, side: THREE.DoubleSide });
  const chrome = new THREE.MeshStandardMaterial({ color: '#e4e8ea', roughness: .14, metalness: 1 });
  const alloy = new THREE.MeshStandardMaterial({ color: '#c9cdd0', roughness: .34, metalness: .75, side: THREE.DoubleSide });
  const rubber = new THREE.MeshStandardMaterial({ color: '#1d1d20', roughness: .82 });
  const white = new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: .6 });
  const leather = new THREE.MeshStandardMaterial({ color: '#8a4a26', roughness: .5 });
  const dark = new THREE.MeshStandardMaterial({ color: '#2b2c30', roughness: .55, metalness: .3 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#fff7df', roughness: .12, clearcoat: 1, emissive: '#ffe9b0', emissiveIntensity: .35 });
  const red = new THREE.MeshPhysicalMaterial({ color: '#c4141c', roughness: .2, clearcoat: 1, emissive: '#7a0008', emissiveIntensity: .4 });
  const amber = new THREE.MeshPhysicalMaterial({ color: '#f08a1c', roughness: .2, clearcoat: 1 });
  const root = new THREE.Group(), front = new THREE.Group(), wheels = [];
  const add = (g, m, to = root) => { const o = new THREE.Mesh(g, m); to.add(o); return o; };
  /* the front turns on the real steering angle, not straight up and down */
  const pivot = new THREE.Group(), axis = V(-.37, .93, 0).normalize(); pivot.position.set(.42, .85, 0); front.position.set(-.42, -.85, 0); pivot.add(front); root.add(pivot);
  const steer = a => pivot.quaternion.setFromAxisAngle(axis, a);

  /* ---- wheels ---- */
  const wheel = (x, to) => { const w = new THREE.Group(); w.position.set(x, .245, 0); to.add(w); wheels.push(w);
    add(new THREE.TorusGeometry(.187, .058, 20, 64), rubber, w);
    for (const s of [1, -1]) { const ring = add(new THREE.RingGeometry(.142, .186, 64), white, w); ring.position.z = s * .0535; if (s < 0) ring.rotation.y = Math.PI;
      const pts = [[0, .058], [.03, .056], [.036, .044], [.075, .036], [.1, .022], [.125, .03], [.142, .05], [.15, .052]].map(p => new THREE.Vector2(...p));
      const hub = add(new THREE.LatheGeometry(pts, 48), alloy, w); hub.rotation.x = s * Math.PI / 2;
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, h = add(new THREE.CylinderGeometry(.013, .013, .006, 14), dark, w); h.position.set(Math.cos(a) * .088, Math.sin(a) * .088, s * .031); h.rotation.x = Math.PI / 2; } }
    return w; };
  wheel(.715, front); wheel(-.625, root);

  /* ---- leg shield and floor: one sheet that curves from the steering neck to the seat ---- */
  const path = new THREE.CatmullRomCurve3([[.375, .915], [.425, .78], [.462, .62], [.476, .46], [.443, .335], [.35, .275], [.2, .262], [.02, .265]].map(p => V(p[0], p[1], 0)), false, 'centripetal');
  const half = curve([[0, .085], [.06, .15], [.16, .215], [.32, .25], [.5, .235], [.62, .205], [.75, .2], [1, .19]]), sweep = curve([[0, .03], [.15, .07], [.4, .085], [.58, .03], [.7, 0], [1, 0]]);
  const sheet = (off, inset = 0) => (u, v) => { const p = path.getPointAt(u), t = path.getTangentAt(u), s = v * 2 - 1, h = half(u) - inset; return [p.x - sweep(u) * s * s + t.y * -off, p.y + t.x * off - (u > .62 ? .012 * s ** 6 : 0), s * h]; };
  add(surf(sheet(.008), 70, 28), paint); add(surf(sheet(-.008), 70, 28), paint);
  const edge = s => Array.from({ length: 40 }, (_, i) => sheet(0)(i / 39 * .985, s > 0 ? 1 : 0));
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...edge(1).reverse(), ...edge(-1)].map(p => V(...p))), 180, .0095, 10), chrome);
  for (const z of [-.13, -.075, .075, .13]) add(tube([[.35, .276, z], [.2, .272, z], [.06, .275, z]], .008), rubber);
  add(loft({ x0: .395, x1: -.02, top: curve([[-.02, .33], [.2, .30], [.43, .33]]), bot: () => .25, w: () => .045, cap: 14 }), paint);              // centre tunnel
  add(loft({ x0: .37, x1: -.12, top: () => .262, bot: () => .205, w: () => .15, cap: 10 }), dark);                                                  // under the floor

  /* ---- steering column cover down the front of the shield ---- */
  const neck = curve([[0, .03], [.2, .042], [.6, .036], [1, .012]]);
  add(surf((u, v) => { const t = u * .5, p = path.getPointAt(t), g = path.getTangentAt(t), a = (v - .5) * Math.PI, w = neck(u) * (1 - .0 * u); return [p.x - g.y * (.004 + Math.cos(a) * .035 * (1 - u * .5)), p.y + g.x * Math.cos(a) * .03, Math.sin(a) * w]; }, 40, 20), paint);
  const badge = add(new THREE.SphereGeometry(.018, 20, 14), chrome); badge.position.set(.462, .79, 0); badge.scale.set(.5, 1.1, 1);
  for (let i = 0; i < 4; i++) add(tube([[.474 + i * .0075, .70 - i * .026, -.024], [.4885 + i * .0072, .70 - i * .026, 0], [.474 + i * .0075, .70 - i * .026, .024]], .0035, 10), chrome);
  for (const s of [1, -1]) { const b = add(new THREE.SphereGeometry(.03, 24, 16), amber); b.position.set(.415, .765, s * .148); b.scale.set(.8, .62, 1); const r = add(new THREE.TorusGeometry(.028, .004, 8, 28), chrome); r.position.copy(b.position); r.rotation.y = Math.PI / 2; r.scale.set(1, .64, 1); }

  /* ---- front mudguard, fork ---- */
  const lip = curve([[0, .5], [.14, .9], [.35, 1], [.7, .98], [.9, .9], [1, .74]]);
  const guard = (u, v) => { const th = (-.01 + u * .80) * Math.PI, a = (v - .5) * 2 * 1.75, k = lip(u), rc = .185 + .035 * Math.sin(Math.min(1, u) * Math.PI); return [.715 + Math.cos(th) * (rc + .115 * Math.cos(a) * (.55 + .45 * k)) + .012, .255 + Math.sin(th) * (rc + .118 * Math.cos(a)), .108 * k * Math.sin(a) / Math.sin(Math.min(1.5708, Math.abs(1.75)))]; };
  add(surf(guard, 60, 30), paint, front);
  add(tube([[.703, .567, 0], [.78, .565, 0], [.86, .528, 0], [.935, .455, 0]], .0085), chrome, front);
  add(tube([[.60, .50, .055], [.612, .42, .078], [.625, .3, .086], [.635, .235, .084]], .02), alloy, front);
  add(tube([[.625, .235, .086], [.67, .225, .09], [.715, .245, .088]], .024), alloy, front);
  const axle = add(new THREE.CylinderGeometry(.034, .034, .02, 24), chrome, front); axle.rotation.x = Math.PI / 2; axle.position.set(.715, .245, .1);

  /* ---- rear body: a slim centre with a rounded cowl on each side ---- */
  add(loft({ x0: .035, x1: -.93, top: curve([[-.93, .50], [-.8, .60], [-.55, .69], [-.2, .715], [-.02, .70]]), bot: curve([[-.93, .43], [-.75, .40], [-.45, .36], [-.2, .28], [0, .26]]), w: curve([[-.93, .06], [-.75, .115], [-.4, .15], [-.1, .155], [.035, .15]]), n: 2.8, cap: 9 }), paint);
  for (const s of [1, -1]) {
    add(loft({ x0: -.075, x1: -.90, top: curve([[-.9, .47], [-.7, .575], [-.45, .635], [-.2, .625], [-.075, .55]]), bot: curve([[-.9, .40], [-.7, .325], [-.45, .275], [-.2, .285], [-.075, .36]]), w: curve([[-.9, .035], [-.7, .088], [-.42, .118], [-.2, .098], [-.075, .06]]), z: curve([[-.9, s * .05], [-.65, s * .1], [-.35, s * .125], [-.075, s * .115]]), n: 2.25, cap: 3.2 }), paint);
    for (let i = 0; i < 5; i++) { const x = -.225 - i * .026; add(tube([[x + .012, .54, s * .204], [x, .50, s * .2225], [x - .010, .46, s * .2275]], .0042, 12), dark); }
    add(tube([[-.13, .40, s * .176], [-.3, .345, s * .214], [-.48, .335, s * .212], [-.66, .365, s * .178], [-.79, .41, s * .125]], .006, 50), chrome);
  }

  /* ---- seat ---- */
  const sTop = curve([[-.74, .775], [-.6, .815], [-.42, .80], [-.32, .775], [-.14, .77], [.03, .772]]), sBot = curve([[-.74, .675], [-.5, .70], [-.2, .715], [.03, .705]]), sW = curve([[-.74, .09], [-.6, .135], [-.35, .145], [-.15, .125], [.03, .085]]);
  add(loft({ x0: .035, x1: -.74, top: sTop, bot: sBot, w: sW, n: 2.7, cap: 7 }), leather);
  const pipe = Array.from({ length: 64 }, (_, i) => { const a = i / 64 * Math.PI * 2, q = (1 - Math.cos(a)) / 2, x = .035 - q * .775, k = Math.max(0, 1 - Math.abs(2 * q - 1) ** 6) ** (1 / 2.2); return [x, sBot(x) + .022, Math.sign(Math.sin(a)) * sW(x) * k * .985]; });
  add(tube(pipe, .0052, 200, true), white);
  add(tube([[-.70, .70, .10], [-.80, .735, .10], [-.86, .745, .06], [-.875, .748, 0], [-.86, .745, -.06], [-.80, .735, -.10], [-.70, .70, -.10]], .0095, 60), chrome);   // grab rail

  /* ---- headset, bars, light, mirrors ---- */
  const bars = new THREE.Group(); bars.position.set(.372, .965, 0); front.add(bars);
  add(surf((u, v) => { const z = (u - .5) * .46, a = v * Math.PI * 2, q = Math.abs(z) / .23, r = .02 + .05 * (1 - q * q) ** 2, back = -.05 * q * q; return [back + Math.cos(a) * r * 1.12, Math.sin(a) * r * .92 + .012 * q, z]; }, 60, 32, true), paint, bars);
  add(surf((u, v) => { const a = v * Math.PI * 2, r = curve([[0, .062], [.5, .074], [1, .072]])(u); return [-.03 + u * .125, .012 + Math.sin(a) * r, Math.cos(a) * r]; }, 20, 40, true), paint, bars);
  const lens = add(new THREE.SphereGeometry(.067, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), glass, bars); lens.rotation.z = -Math.PI / 2; lens.position.set(.094, .012, 0); lens.scale.y = .36;
  const ringL = add(new THREE.TorusGeometry(.0705, .0085, 14, 56), chrome, bars); ringL.rotation.y = Math.PI / 2; ringL.position.set(.095, .012, 0);
  const dial = add(new THREE.CylinderGeometry(.034, .036, .012, 32), chrome, bars); dial.position.set(-.028, .066, 0); dial.rotation.z = .35; const face = add(new THREE.CylinderGeometry(.029, .029, .014, 32), white, bars); face.position.copy(dial.position); face.rotation.copy(dial.rotation);
  add(new THREE.CylinderGeometry(.036, .046, .11, 28), paint, bars).position.set(.004, -.068, 0);
  for (const s of [1, -1]) {
    add(tube([[-.049, .012, s * .225], [-.064, .012, s * .29], [-.078, .012, s * .355]], .0175, 14), rubber, bars);
    const end = add(new THREE.SphereGeometry(.0195, 16, 12), chrome, bars); end.position.set(-.079, .012, s * .357); end.scale.z = .5;
    add(tube([[-.02, .008, s * .20], [.004, .004, s * .25], [-.018, .002, s * .335]], .0052, 24), chrome, bars);
    add(tube([[-.03, .03, s * .17], [-.02, .10, s * .20], [-.03, .185, s * .235]], .0048, 20), chrome, bars);
    const m = new THREE.Group(); m.position.set(-.032, .225, s * .25); m.rotation.y = s * .18; bars.add(m);
    const back = add(new THREE.SphereGeometry(.05, 32, 18), chrome, m); back.scale.x = .34; const mir = add(new THREE.CircleGeometry(.044, 32), new THREE.MeshStandardMaterial({ color: '#b9d2dc', roughness: .05, metalness: 1 }), m); mir.rotation.y = -Math.PI / 2; mir.position.x = -.0172;
  }

  /* ---- tail light, plate, exhaust, engine, stand ---- */
  const tl = add(new THREE.SphereGeometry(.036, 24, 16), red); tl.position.set(-.918, .525, 0); tl.scale.set(.62, .85, 1.15); const tr = add(new THREE.TorusGeometry(.034, .005, 10, 32), chrome); tr.position.set(-.912, .525, 0); tr.rotation.y = Math.PI / 2; tr.scale.set(1.15, .88, 1);
  if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 256); x.strokeStyle = '#1b3f8f'; x.lineWidth = 10; x.strokeRect(12, 12, 488, 232); x.fillStyle = '#1b3f8f'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const [a, ...b] = plate.split(' '); x.font = '700 118px Arial, sans-serif'; x.fillText(a, 256, 82); x.font = '700 92px Arial, sans-serif'; x.fillText(b.join(' '), 256, 184);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const g = new THREE.Group(); g.position.set(-.945, .40, 0); g.rotation.z = -.2; root.add(g);
    const p = add(new THREE.PlaneGeometry(.19, .095), new THREE.MeshStandardMaterial({ map: t, roughness: .5 }), g); p.rotation.y = -Math.PI / 2; p.position.x = -.005; add(new THREE.BoxGeometry(.006, .103, .198), dark, g); add(new THREE.BoxGeometry(.09, .016, .05), dark, g).position.set(.045, .045, 0); }
  add(loft({ x0: -.30, x1: -.70, top: () => .26, bot: () => .15, w: () => .05, z: () => .125, cap: 5 }), alloy);
  add(tube([[-.69, .205, .13], [-.76, .2, .13], [-.80, .185, .13]], .014), chrome);
  add(loft({ x0: -.22, x1: -.68, top: () => .32, bot: () => .19, w: () => .055, z: () => -.105, cap: 5 }), dark);
  add(tube([[-.10, .22, -.10], [-.16, .1, -.15], [-.175, .012, -.18]], .0095), chrome);
  root.traverse(o => { if (o.material) o.material.envMapIntensity = o.material === paint ? .62 : .85; });
  return { root, steer, bars, wheels, paint, leather };
}
