/* The coast road: sky, bay, Table Mountain, promenade and the scooter.
   The scooter stays at the origin and the world moves past it. x = forward, y = up, z = towards the land.
   Flat "poster" colours are plain sRGB; only the scooter is lit. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildScooter } from './scooter.js';

const hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* time of day: 0 morning, 1 noon, 2 golden hour, 3 sunset, 4 night */
const DAY = [
  { top: '#58bce4', mid: '#a9e0ee', hor: '#ffe3c4', sea: '#1f9dbd', deep: '#0f7fa8', glint: '#fff3da', mtn: '#4a7fa6', lit: '#6c9dbe', city: '#cfe2e6', road: '#53677a', line: '#ffffff', pave: '#e9d7c3', sand: '#f3dcb4', trunk: '#b9917a', leaf: '#1f7a63', rail: '#ffffff', sun: '#fff6dc', key: '#fff0d8', ki: 1.0, env: .95, night: 0, tint: '#ffffff', saz: -.42, sel: .2 },
  { top: '#1583cf', mid: '#4db4e6', hor: '#c9eef5', sea: '#0c86c4', deep: '#0567a6', glint: '#e9fbff', mtn: '#2f6791', lit: '#4f86ab', city: '#e6f1f3', road: '#4a5c70', line: '#ffffff', pave: '#efe4d3', sand: '#f8e6bd', trunk: '#b58d70', leaf: '#137a57', rail: '#ffffff', sun: '#ffffff', key: '#ffffff', ki: 1.15, env: .95, night: 0, tint: '#ffffff', saz: -.12, sel: .5 },
  { top: '#4aa9d6', mid: '#ffdc9c', hor: '#ffc873', sea: '#2f8fae', deep: '#1f6f98', glint: '#fff0bd', mtn: '#51618f', lit: '#7a7a9c', city: '#e8d3bd', road: '#5d5a6b', line: '#fff3d6', pave: '#f2cf9f', sand: '#fbd891', trunk: '#8a5f55', leaf: '#2f6b57', rail: '#fff6e0', sun: '#fffbe6', key: '#ffdca0', ki: 1.15, env: .9, night: 0, tint: '#ffe8c4', saz: .22, sel: .2 },
  { top: '#e4476f', mid: '#fb7d62', hor: '#ffc56b', sea: '#c94a72', deep: '#8f2f68', glint: '#ffd98a', mtn: '#7a2a5e', lit: '#9c3b66', city: '#5d1f50', road: '#5b3052', line: '#ffe0b0', pave: '#e58a6c', sand: '#f3a06c', trunk: '#54204a', leaf: '#47194a', rail: '#ffe2b8', sun: '#fff0b8', key: '#ffb070', ki: 1.5, env: .85, night: .12, tint: '#ffb79c', saz: .3, sel: .085 },
  { top: '#050f24', mid: '#0d2145', hor: '#27477c', sea: '#0e2a54', deep: '#081a38', glint: '#cfe0ff', mtn: '#0a1a37', lit: '#122850', city: '#0c1d3d', road: '#121d33', line: '#8fa3c4', pave: '#1b2b4a', sand: '#1a2a48', trunk: '#081226', leaf: '#07142b', rail: '#4a628e', sun: '#eef4ff', key: '#8fb2ff', ki: .75, env: .32, night: 1, tint: '#3a4d78', saz: -.3, sel: .24 },
].map(p => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, typeof v === 'string' ? hex(v) : v])));
const COLS = Object.keys(DAY[0]).filter(k => Array.isArray(DAY[0][k])), NUMS = Object.keys(DAY[0]).filter(k => !Array.isArray(DAY[0][k]));

const HASH = `float hash(vec2 p){ p = mod(p, 289.); vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }`;

export function createWorld(canvas, { reduce }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NoToneMapping; renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .1, 1200);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(renderer), .03).texture; pm.dispose();

  const U = { time: { value: 0 }, travel: { value: 0 }, sunDir: { value: new THREE.Vector3(0, .3, -1) }, night: { value: 0 }, tRipple: { value: null }, texel: { value: new THREE.Vector2(1, 1) }, res: { value: new THREE.Vector2(1, 1) }, beam: { value: new THREE.Vector4(.5, 0, 1, 0) } };
  for (const k of COLS) U[k] = { value: new THREE.Vector3() };
  const mat = (frag, extra = {}) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: `varying vec3 vW; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `precision highp float; varying vec3 vW; varying vec2 vUv; uniform float time, travel, night; uniform vec3 sunDir, ${COLS.join(', ')}; uniform sampler2D tRipple; uniform vec2 texel, res; uniform vec4 beam;\n${HASH}\n${frag}`, ...extra });

  /* ---- sky ---- */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), mat(`void main(){
    vec3 d = normalize(vW - cameraPosition); float y = max(d.y, 0.);
    vec3 c = mix(hor, mid, smoothstep(0., .13, y)); c = mix(c, top, smoothstep(.1, .42, y));
    float a = acos(clamp(dot(d, normalize(sunDir)), -1., 1.)), e = fwidth(a), R = mix(.062, .034, night);
    for (int i = 3; i > 0; i--) c = mix(c, mix(c, sun, mix(.17, .06, night)), 1. - smoothstep(-e, e, a - R * (1. + float(i) * .62)));
    c = mix(c, sun, 1. - smoothstep(-e, e, a - R));
    if (night > .3) { vec2 g = vec2(atan(d.z, d.x) * 46., d.y * 60.), f = fract(g) - .5; float h = hash(floor(g) + 40.); float s = step(.9, h) * (1. - smoothstep(.02, .09, length(f + (h - .95) * 6.))); c += s * (night - .3) * (.6 + .4 * sin(time * 2. + h * 90.)) * smoothstep(.05, .2, y) * step(R * 3., a); }
    c += (hash(gl_FragCoord.xy) - .5) * .018; gl_FragColor = vec4(c, 1.); }`, { side: THREE.BackSide, depthWrite: false })); sky.renderOrder = -10; scene.add(sky);

  /* ---- the bay: reacts to the ripple simulation, which runs in screen space ---- */
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1800, 880), mat(`void main(){
    vec2 s = gl_FragCoord.xy / res; vec2 e = texel * 1.5;
    vec2 n = vec2(texture2D(tRipple, s - vec2(e.x, 0.)).r - texture2D(tRipple, s + vec2(e.x, 0.)).r, texture2D(tRipple, s - vec2(0., e.y)).r - texture2D(tRipple, s + vec2(0., e.y)).r);
    vec3 v = vW - cameraPosition; float dist = length(v.xz), an = atan(v.x, -v.z), ld = log(dist);
    vec2 q = vec2(an * 34. + n.x * 9. + travel * .01, ld * 26. + n.y * 14.);
    float w1 = noise(q + vec2(time * .12, time * .5)), w2 = noise(q * vec2(1.9, 2.3) - vec2(time * .2, time * .3));
    float w = w1 * .62 + w2 * .38;
    vec3 c = mix(deep, sea, smoothstep(2.9, 5.2, ld)); c = mix(c, sea, smoothstep(.56, .6, w) * .75);
    c = mix(c, mix(sea, glint, .55), smoothstep(.7, .73, w) * .55);
    float sa = atan(sunDir.x, -sunDir.z), k = abs(an - sa + n.x * .5), col = 1. - smoothstep(.02, .055 + .12 * (1. - smoothstep(3., 5.5, ld)), k);
    c = mix(c, glint, smoothstep(.5, .54, w * (.55 + .55 * col)) * col * .92);
    float cr = n.y * 5. + n.x * 3.; c = mix(c, glint, smoothstep(.10, .2, cr) * .85); c = mix(c, deep, smoothstep(.08, .24, -cr) * .8);
    c = mix(c, hor, smoothstep(5.3, 6.4, ld) * .55);
    gl_FragColor = vec4(c, 1.); }`)); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -1.2, -452); scene.add(sea);

  /* ---- road, promenade, beach ---- */
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 90), mat(`
    float band(float a, float b, float x){ float e = fwidth(x) * .8 + .001; return smoothstep(a - e, a + e, x) - smoothstep(b - e, b + e, x); }
    void main(){ float z = vW.z, x = vW.x + travel, fw = fwidth(x);
    vec3 c = sand;
    c = mix(c, pave, band(-6., -1.72, z)); float slab = band(.0, .03, fract(x / 1.6) ) * (1. - smoothstep(.05, .4, fw)); c = mix(c, pave * .88, slab * band(-6., -1.72, z)); c = mix(c, pave * .88, band(-3.7, -3.66, z));
    c = mix(c, mix(pave, line, .6), band(-1.72, -1.5, z)); c = mix(c, road, band(-1.5, 4.5, z));
    c = mix(c, road * .8, band(-1.5, -1.42, z));
    vec3 ye = mix(vec3(1., .78, .16), road, night * .45); c = mix(c, ye, band(-1.22, -1.11, z)); c = mix(c, ye, band(4.1, 4.21, z));
    float dash = mix(band(.0, .42, fract(x / 5.)), .42, smoothstep(1., 4., fw)); c = mix(c, line, band(1.44, 1.56, z) * dash);
    c = mix(c, mix(pave, line, .6), band(4.5, 4.72, z));
    vec2 p = vW.xz - beam.xy; vec2 dir = vec2(cos(beam.z), -sin(beam.z)); float al = dot(p, dir), ac = abs(dot(p, vec2(-dir.y, dir.x)));
    float pool = smoothstep(.2, 1.4, al) * (1. - smoothstep(3., 13., al)) * (1. - smoothstep(.25, .62, ac / (al * .42 + .35)));
    c += vec3(1., .84, .45) * pool * beam.w * (.25 + c * 1.4);
    float d = length(vW - cameraPosition); c = mix(c, hor, smoothstep(60., 380., d) * .8); gl_FragColor = vec4(c, 1.); }`)); ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, 39); scene.add(ground);
  const beach = new THREE.Mesh(new THREE.PlaneGeometry(900, 12), mat(`void main(){ float ed = -15.2 + sin((vW.x + travel) * .35) * .5 + sin(time * .7 + (vW.x + travel) * .1) * .35; float e = fwidth(vW.z); vec3 c = mix(glint, sand, smoothstep(ed - e, ed + e, vW.z)); c = mix(c, sand * .9, 1. - smoothstep(ed, ed + 1.1, vW.z) * 1.) ; c = mix(c, glint, 1. - smoothstep(ed - e, ed + e, vW.z)); c = mix(c, hor, smoothstep(60., 380., length(vW - cameraPosition)) * .8); if (vW.z < ed - .55) discard; gl_FragColor = vec4(c, 1.); }`)); beach.rotation.x = -Math.PI / 2; beach.position.set(0, -1.1, -12); scene.add(beach);

  /* ---- Table Mountain from across the bay ---- */
  const far = new THREE.Group(); scene.add(far);
  const poly = (pts, m, z) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), o = new THREE.Mesh(new THREE.ShapeGeometry(s), m); o.position.set(0, -1.2, z); far.add(o); return o; };
  const flat = k => mat(`void main(){ gl_FragColor = vec4(mix(${k}, hor, (1. - smoothstep(0., 26., vW.y)) * .34), 1.); }`, { side: THREE.DoubleSide });
  const mM = flat('mtn'), mL = flat('lit');
  poly([[-128, 0], [-104, 5], [-90, 12], [-76, 24], [-67, 35], [-61, 41], [-57, 38], [-51, 30], [-45, 27], [-41, 34], [-38, 42], [-34, 44], [-10, 44.6], [8, 44], [27, 45], [31, 42], [34, 34], [40, 24], [48, 16], [55, 21], [62, 32], [66, 38], [69, 38.5], [73, 33], [79, 22], [90, 16], [106, 14], [120, 9], [138, 0]], mM, -270);
  for (const f of [[[-61, 41], [-57, 38], [-51, 30], [-54, 14], [-62, 8], [-58, 24]], [[-34, 44], [-24, 44.3], [-26, 30], [-34, 14], [-40, 8], [-36, 26]], [[-12, 44.5], [-3, 44.3], [-6, 28], [-14, 12], [-20, 7], [-13, 26]], [[9, 44], [18, 44.5], [15, 29], [8, 12], [2, 7], [8, 26]], [[27, 45], [31, 42], [34, 34], [40, 24], [34, 10], [26, 6], [29, 24]], [[69, 38.5], [73, 33], [79, 22], [90, 16], [84, 6], [72, 5], [71, 22]]]) poly(f, mL, -269);
  const city = new THREE.Mesh(new THREE.PlaneGeometry(250, 9), mat(`void main(){ vec2 p = vec2(vUv.x * 150., vUv.y * 9.); float b = floor(p.x), h = 1. + hash(vec2(b, 3.)) * 1.4 + 5.2 * pow(max(0., 1. - abs(vUv.x - .52) * 3.4), 2.) * hash(vec2(b, 9.)); if (p.y > h) discard;
    vec3 c = mix(city, mtn, hash(vec2(b, 5.)) * .35); vec2 w = vec2(p.x * 3., p.y * 3.); float on = step(.5, hash(floor(w) + 20.)) * step(.25, fract(w.x)) * step(.35, fract(w.y)); c = mix(c, vec3(1., .82, .45), on * night * .95); c = mix(c, c * .82, on * (1. - night) * .16); gl_FragColor = vec4(c, 1.); }`)); city.position.set(4, 3.1, -262); far.add(city);
  /* the tablecloth: cloud that pours over the edge */
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(80, 16), mat(`void main(){ vec2 p = vec2(vUv.x * 9. , vUv.y); float ed = min(sqrt(smoothstep(0., .1, vUv.x)), sqrt(smoothstep(1., .9, vUv.x))); float t = .5 + ed * (.17 + .16 * noise(vec2(p.x * 1.3 - time * .05, 2.))), b = .5 - ed * (.05 + .3 * pow(noise(vec2(p.x * 1.9 - time * .05, 8.)), 1.6)); float e = fwidth(p.y); float a = smoothstep(b - e, b + e, p.y) * (1. - smoothstep(t - e, t + e, p.y)); if (a < .02) discard; gl_FragColor = vec4(mix(hor, glint, .55 - night * .5), a * (.94 - night * .55)); }`, { transparent: true, depthWrite: false })); cloth.position.set(-3, 43, -266); far.add(cloth);

  /* ---- things that go past ---- */
  const T = new THREE.Object3D(), movers = [], tinted = [];
  const basic = () => { const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); return m; };
  const setSRGB = (c, v) => c.setRGB(v.x ?? v[0], v.y ?? v[1], v.z ?? v[2], THREE.SRGBColorSpace);
  const run = (geo, key, list, L, colors) => { const m = basic(), im = new THREE.InstancedMesh(geo, m, list.length); im.frustumCulled = false; if (colors) list.forEach((_, i) => im.setColorAt(i, setSRGB(new THREE.Color(), hex(colors[i % colors.length])))); scene.add(im); movers.push({ im, list, L }); tinted.push([m, key]); };
  const leaf = a => { const n = 9, p = [], ix = []; for (let i = 0; i <= n; i++) { const t = i / n, r = t * 1.55, y = .42 * Math.sin(t * 2.5) - t * t * 1.1, w = .17 * Math.sin(Math.PI * Math.min(1, t * .94 + .05)); for (const s of [-1, 0, 1]) p.push(Math.cos(a) * r - Math.sin(a) * w * s, y - Math.abs(s) * .09, Math.sin(a) * r + Math.cos(a) * w * s); if (i < n) for (const k of [0, 1]) { const o = i * 3 + k; ix.push(o, o + 3, o + 1, o + 1, o + 3, o + 4); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; };
  const crown = mergeGeometries(Array.from({ length: 11 }, (_, i) => leaf(i / 11 * 6.283))); crown.translate(.32, 5.3, 0);
  const trunkCurve = new THREE.CatmullRomCurve3([[0, 0, 0], [.05, 1.6, 0], [.18, 3.6, 0], [.32, 5.3, 0]].map(p => new THREE.Vector3(...p)));
  const trunk = new THREE.TubeGeometry(trunkCurve, 14, .095, 8);
  const PL = 91, palms = Array.from({ length: 7 }, (_, i) => ({ x: i * 13 + (i % 2) * 1.7, y: -1.1, z: -8.2, s: 1.05 + (i * 37 % 10) * .03, r: i * 1.3 }));
  run(trunk, 'trunk', palms, PL); run(crown, 'leaf', palms, PL);
  const strip = g => { for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k); return g.index ? g.toNonIndexed() : g; };
  const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return strip(g); };
  run(mergeGeometries([box(.06, 1, .06, 0, .5, 0)]), 'rail', Array.from({ length: 56 }, (_, i) => ({ x: i * 1.625, y: 0, z: -5.75 })), PL);
  const rails = mergeGeometries([box(900, .06, .05, 0, 1, -5.75), box(900, .035, .035, 0, .68, -5.75), box(900, .035, .035, 0, .38, -5.75)]); const rm = basic(); scene.add(new THREE.Mesh(rails, rm)); tinted.push([rm, 'rail']);
  /* Muizenberg-style beach huts */
  const HUT = ['#e2402c', '#ffc629', '#1f8f5f', '#2464c4', '#f07ba0'], hutX = [0, 1, 2, 3, 4].map(i => i * 2.5), HL = 78;
  const tri = (() => { const s = new THREE.Shape([[-1.02, 0], [1.02, 0], [0, .85]].map(p => new THREE.Vector2(...p))); const g = new THREE.ExtrudeGeometry(s, { depth: 2.1, bevelEnabled: false }); g.translate(0, 2.35, -1.05); return strip(g); })();
  const huts = hutX.map(x => ({ x: x + 30, y: -1.1, z: -10 }));
  run(mergeGeometries([box(1.8, 1.95, 1.8, 0, 1.4, 0), tri]), 'tint', huts, HL, HUT);
  run(mergeGeometries([box(.7, 1.2, .02, 0, 1.1, .915), box(1.95, .08, 1.95, 0, .42, 0), box(1.95, .09, .06, 0, 2.35, 1.03)]), 'rail', huts, HL);

  /* ---- scooter ---- */
  const S = buildScooter(), rig = new THREE.Group(); S.root.position.x = -.03; rig.add(S.root); scene.add(rig); S.paint.color.set('#ffc629');
  const mats = new Set(); S.root.traverse(o => o.material && mats.add(o.material)); const lit = [...mats].map(m => [m, m.envMapIntensity]);
  const glass = [...mats].find(m => m.emissive && m.color.getHexString(THREE.SRGBColorSpace) === 'fff7df');
  const key = new THREE.DirectionalLight('#fff', 1.4), rim = new THREE.DirectionalLight('#fff', .5); scene.add(key, rim);
  const sc = document.createElement('canvas'); sc.width = 256; sc.height = 128; { const x = sc.getContext('2d'); x.scale(1, .5); const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(5,12,28,.75)'); g.addColorStop(.5, 'rgba(5,12,28,.4)'); g.addColorStop(1, 'rgba(5,12,28,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.2, .9), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = .006; scene.add(shadow);
  const cone = new THREE.ConeGeometry(1.75, 7, 48, 1, true); cone.translate(0, -3.5, 0); cone.rotateZ(Math.PI / 2);
  const beamM = new THREE.ShaderMaterial({ uniforms: { k: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: `varying float l; void main(){ l = position.x / 7.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: `uniform float k; varying float l; void main(){ gl_FragColor = vec4(vec3(1., .86, .5) * pow(max(0., 1. - l), 1.7) * k, 1.); }` });
  const beam = new THREE.Mesh(cone, beamM); beam.position.set(.1, .01, 0); beam.rotation.z = -.05; S.bars.add(beam);

  /* ---- ripple simulation ---- */
  const oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); let A, B, SW = 1, SH = 1, W = 1, H = 1;
  const simM = new THREE.ShaderMaterial({ uniforms: { prev: { value: null }, texel: { value: new THREE.Vector2() }, drop: { value: new THREE.Vector3(-9, -9, 0) }, aspect: { value: 1 }, rad: { value: .02 } }, vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: `precision highp float; uniform sampler2D prev; uniform vec2 texel; uniform vec3 drop; uniform float aspect, rad; varying vec2 vUv; void main(){ vec4 s = texture2D(prev, vUv);
      float ax = (texture2D(prev, vUv + vec2(texel.x, 0.)).r + texture2D(prev, vUv - vec2(texel.x, 0.)).r) * .5, ay = (texture2D(prev, vUv + vec2(0., texel.y)).r + texture2D(prev, vUv - vec2(0., texel.y)).r) * .5;
      float vel = (s.g + (ax * .82 + ay * .18 - s.r) * 1.9) * .982, h = (s.r + vel) * .996; vec2 d = vUv - drop.xy; d.x *= aspect; d.y *= 2.1; float l = length(d); if (l < rad) h += drop.z * (.5 + .5 * cos(3.14159 * l / rad));
      gl_FragColor = vec4(clamp(h, -1., 1.), clamp(vel, -1., 1.), 0., 1.); }` });
  const simS = new THREE.Scene(); simS.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), simM));
  const step = (u, v, s, r = .024) => { const q = simM.uniforms; q.prev.value = A.texture; q.texel.value.set(1 / SW, 1 / SH); q.aspect.value = W / H; q.drop.value.set(u, v, s); q.rad.value = r; renderer.setRenderTarget(B); renderer.render(simS, oc); [A, B] = [B, A]; };
  let splash = null;

  function resize() {
    W = innerWidth; H = canvas.clientHeight || innerHeight; const ms = W / H < 1 ? .58 : 1; far.scale.set(ms, ms, 1); renderer.setSize(W, H, false); cam.aspect = W / H; renderer.getDrawingBufferSize(U.res.value);
    const a = W / H; SW = a >= 1 ? 360 : Math.round(360 * a); SH = a >= 1 ? Math.round(360 / a) : 360; A?.dispose(); B?.dispose();
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }; A = new THREE.WebGLRenderTarget(SW, SH, o); B = new THREE.WebGLRenderTarget(SW, SH, o); U.texel.value.set(1 / SW, 1 / SH);
  }
  resize();

  /* ---- per frame ---- */
  const cur = {}, ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.3), hit = new THREE.Vector3(), paintTo = new THREE.Color('#ffc629');
  const hitBox = new THREE.Box3(new THREE.Vector3(-.95, 0, -.4), new THREE.Vector3(.98, 1.25, .4)), up = new THREE.Vector3(0, 1, 0);
  let steer = 0, az = 0, el = 0, flash = 0, pitch = 0, lastV = 0, last = null, drip = 1, travel = 0;
  function frame({ dt, t, pose, v, P, ride }) {
    /* light */
    const i = clamp(Math.floor(pose.tod), 0, 3), k = clamp(pose.tod - i, 0, 1), a = DAY[i], b = DAY[i + 1];
    for (const c of COLS) { const o = U[c].value; o.set(lerp(a[c][0], b[c][0], k), lerp(a[c][1], b[c][1], k), lerp(a[c][2], b[c][2], k)); } for (const n of NUMS) cur[n] = lerp(a[n], b[n], k);
    const night = cur.night; U.night.value = night; U.time.value = t % 1000;
    for (const [m, c] of tinted) setSRGB(m.color, U[c].value);
    for (const [m, e] of lit) m.envMapIntensity = e * cur.env;
    setSRGB(key.color, U.key.value); key.intensity = cur.ki; rim.intensity = .35 + night * .9; setSRGB(rim.color, U.hor.value); rim.position.set(-3, 2.5, -3);
    /* camera */
    const px = reduce ? 0 : (P.x / W - .5), py = reduce ? 0 : (P.y / H - .5); az += (px * -.14 - az) * .05; el += (py * .07 - el) * .05;
    const A0 = pose.az + az, E = Math.max(.02, pose.el + el), fit = W / H < 1 ? pose.mk : Math.max(1, 1.5 / (W / H)), D = pose.dist * fit;
    cam.position.set(pose.tx + Math.sin(A0) * Math.cos(E) * D, Math.max(.25, pose.ty + Math.sin(E) * D), pose.tz + Math.cos(A0) * Math.cos(E) * D); cam.lookAt(pose.tx, pose.ty, pose.tz);
    cam.setViewOffset(W, H, -pose.sx * W, -pose.sy * H, W, H); cam.updateMatrixWorld(); sky.position.copy(cam.position);
    const turn = pose.az * .86; far.rotation.y = turn + .06; far.position.x = -pose.p * 26;
    U.sunDir.value.set(Math.sin(cur.saz), Math.tan(cur.sel), -Math.cos(cur.saz)).applyAxisAngle(up, turn).normalize(); key.position.set(2.2 + Math.sin(A0) * 2, 4 - night, 3);
    /* ride */
    travel += v * dt; travel %= 21840;       // a whole number of every repeating pattern, so the wrap is invisible
    U.travel.value = travel; for (const w of S.wheels) w.rotation.z = -travel / .245 % 6.28318;
    for (const { im, list, L } of movers) { list.forEach((o, j) => { let x = (o.x - travel) % L; if (x < -L / 2) x += L; if (x > L / 2) x -= L; T.position.set(x, o.y, o.z); T.rotation.y = o.r || 0; T.scale.setScalar(o.s || 1); T.updateMatrix(); im.setMatrixAt(j, T.matrix); }); im.instanceMatrix.needsUpdate = true; }
    const acc = clamp((v - lastV) / Math.max(dt, .008), -40, 40); lastV = v; pitch += (acc * .0022 - pitch) * .1;
    ndc.set(P.x / W * 2 - 1, 1 - P.y / H * 2); ray.setFromCamera(ndc, cam);
    let aim = 0; if (!reduce && ray.ray.intersectPlane(plane, hit)) { const dx = hit.x - .42, dz = hit.z; aim = dx > 0 ? clamp(Math.atan2(-dz, dx), -.5, .5) : clamp(-dz * .3, -.5, .5); } else if (!reduce) aim = clamp(-px * .9 + pose.az * .1, -.45, .45);
    steer += (aim - steer) * .08; S.steer(steer); rig.rotation.set(-steer * Math.min(1, Math.abs(v) / 8) * .2, 0, pitch); rig.position.y = ride > .05 && !reduce ? Math.abs(Math.sin(t * 9)) * .004 + Math.sin(travel * 1.3) * .004 : 0;
    S.paint.color.lerp(paintTo, 1 - Math.exp(-dt * 7));
    flash = Math.max(0, flash - dt * 2.4); const head = clamp((night - .2) * 1.25, 0, 1) * .85 + flash; U.beam.value.set(.5, 0, steer, head * .9); beamM.uniforms.k.value = head * .2; if (glass) glass.emissiveIntensity = .35 + head * 1.6;
    /* water */
    if (splash) { step(splash.u, splash.v, .5, .06); splash = null; }
    if (P.moved) { const u = P.x / W, vv = 1 - P.y / H, sp = Math.min(Math.hypot(P.vx, P.vy) / 40, 1), s = .03 + sp * .08; if (last) step((u + last.u) / 2, (vv + last.v) / 2, s); step(u, vv, s); last = { u, v: vv }; } else { step(-9, -9, 0); step(-9, -9, 0); last = null; }
    if ((drip -= dt) < 0) { drip = 1.4 + Math.random() * 2; step(Math.random(), .35 + Math.random() * .3, .08, .016); }
    renderer.setRenderTarget(null); U.tRipple.value = A.texture; renderer.render(scene, cam);
  }
  return { frame, resize, overScooter: () => { const r = ray.ray.clone(); return r.intersectsBox(hitBox); }, setPaint: h => paintTo.set(h), flash: () => { flash = 1; }, splash: (x, y) => { splash = { u: x / W, v: 1 - y / H }; }, renderer };
}
