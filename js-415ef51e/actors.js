// 선수: 모션캡처 재생 + 배트/글러브/포구를 위한 실시간 IK
import * as T from 'three';
import { GLTFLoader } from '../lib/GLTFLoader.js';
import { clone } from '../lib/SkeletonUtils.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const clamp = T.MathUtils.clamp, lerp = T.MathUtils.lerp;
/** 원정 구단: 유니폼의 청록 부분과 모자를 그 구단 색으로 */
const CLUB = { en: 'TIDES', c: { value: new T.Color('#1b7f8c') } };
export function setClub(en, c) { if (CLUB.en == en && CLUB.h == c) return; CLUB.en = en; CLUB.h = c; CLUB.c.value.set(c); const M = KIT.mat.away; for (const k of ['cap', 'helmet']) M[k].color.set(c); M.armor.color.set(c).multiplyScalar(.8); for (const k in SUITS) if (k.startsWith('away')) { SUITS[k].userData.t.dispose(); SUITS[k].dispose(); delete SUITS[k]; } }
const CAPS = { home: '#b3202c', away: '#153c4c' };
const KIT = {};

/** 숫자 목록으로 적어 둔 3D 자료 {gltf, data:[[자료형, 숫자들]…]}를 GLTFLoader가 읽는 한 덩어리로 */
const NUM = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
function toGLB({ gltf, data }) {
  const h = new TextEncoder().encode(JSON.stringify(gltf)), l = h.length + 3 & ~3, n = gltf.buffers[0].byteLength, m = n + 3 & ~3, b = new ArrayBuffer(28 + l + m), d = new DataView(b), u = new Uint8Array(b);
  [0x46546C67, 2, b.byteLength, l, 0x4E4F534A].forEach((v, i) => d.setUint32(i * 4, v, true)); u.fill(32, 20, 20 + l); u.set(h, 20); d.setUint32(20 + l, m, true); d.setUint32(24 + l, 0x004E4942, true);
  data.forEach(([t, a], i) => u.set(new Uint8Array(NUM[t].from(a).buffer), 28 + l + (gltf.bufferViews[i].byteOffset || 0))); return b;
}
export async function loadKit(onProgress) {
  const files = ['pitcher.json', 'batter.json', 'fielder.json', 'catcher.json', 'runner.json'], size = [4.30, 3.47, 0.73, 1.34, 0.67].map(x => x * 1048576), got = [0, 0, 0, 0, 0];
  const total = size.reduce((a, b) => a + b), L = new GLTFLoader();
  const one = async (f, i) => {
    const r = await fetch('assets-fa97936c/' + f); if (!r.ok) throw new Error(f + ' ' + r.status);
    const rd = r.body.getReader(), parts = [];
    for (; ;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got[i] += value.length; onProgress(Math.min(.98, got.reduce((a, b) => a + b) / total)); }
    return L.parseAsync(toGLB(JSON.parse(await new Blob(parts).text())), '');
  };
  const fc = loadFaces(), tl = new T.TextureLoader(), tx = (f, srgb = true) => tl.loadAsync('assets-fa97936c/' + f).then(t => { if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; });
  const [g, m, t] = await Promise.all([Promise.all(files.map(one)), Promise.all(['pitcher', 'batter'].map(n => fetch(`assets-fa97936c/${n}.meta.json`).then(r => r.json()))),
  Promise.all(['suit_home.jpg', 'suit_away.jpg', 'skin_home.jpg', 'skin_away.jpg', 'shoes.jpg', 'eye.jpg', 'brow.png'].map(f => tx(f)).concat(tx('suit_n.png', false)))]);
  KIT.glb = { pitcher: g[0], batter: g[1], fielder: g[2], catcher: g[3], runner: g[4] }; KIT.meta = { pitcher: m[0], batter: m[1] };
  const [sh, sa, kh, ka, shoe, eye, brow, n] = t, std = o => new T.MeshStandardMaterial({ roughness: .85, ...o });
  KIT.mat = {};
  for (const team of ['home', 'away']) KIT.mat[team] = {
    suit: std({ map: team == 'home' ? sh : sa, normalMap: n, normalScale: new T.Vector2(.8, .8), side: 2 }), skin: std({ map: team == 'home' ? kh : ka, roughness: .62 }),
    shoes: std({ map: shoe, color: team == 'home' ? '#8a8085' : '#7f8c94', roughness: .6 }), eyes: std({ map: eye, roughness: .2 }), brows: std({ map: brow, alphaTest: .35, color: '#1b1614' }),
    cap: std({ color: CAPS[team], side: 2, roughness: .8 }), helmet: std({ color: CAPS[team], side: 2, roughness: .25, metalness: .1 }), glove: std({ color: '#6b3a1c', side: 2, roughness: .6 }),
    bgloves: std({ color: team == 'home' ? '#2a2327' : '#e6e6e2', roughness: .7 }), armor: std({ color: team == 'home' ? '#7d1a20' : '#12303c', side: 2, roughness: .5 }), mask: std({ color: '#b9bcc0', metalness: .7, roughness: .35 })
  };
  await fc; onProgress(1);
}

/** 카드 초상을 만든 두상·피부·머리카락을 그대로 쓰는 경기 속 얼굴. 단위 dm, 머리 관절 기준 */
const FC = { sk: {}, eye: {}, geo: {}, hair: {}, map: {}, cap: {} }, KBASE = { batter: 1, catcher: 2 };
/** 모자 둥근 부분의 앞쪽 끝단을 조금 내려서 챙과의 틈을 막는다 */
function skirt(g) {
  const P = g.attributes.position, U = g.attributes.uv, N = g.attributes.normal, I = [...g.index.array], w = {}, id = [], E = {}; for (let i = 0; i < P.count; i++) id.push(w[[P.getX(i), P.getY(i), P.getZ(i)].map(v => v.toFixed(4))] ??= i);
  for (let i = 0; i < I.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const k = [id[I[i + a]], id[I[i + b]]].sort((x, y) => x - y).join(); (E[k] ??= []).push([I[i + a], I[i + b]]); }
  const p = [...P.array], u = [...U.array], n = [...N.array], ok = i => P.getZ(i) > .02 && P.getY(i) > .086 && P.getZ(i) < .101, add = i => { const y = P.getY(i), k = .985; p.push(P.getX(i) * k, y - .016, P.getZ(i) * k); u.push(U.getX(i), U.getY(i)); n.push(N.getX(i), N.getY(i), N.getZ(i)); return p.length / 3 - 1; };
  for (const k in E) if (E[k].length == 1) { const [a, b] = E[k][0]; if (!ok(a) || !ok(b)) continue; const c = add(a), d = add(b); I.push(b, a, c, b, c, d); }
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setIndex(I);
}
async function loadFaces() {
  const q = await fetch('assets-fa97936c/faces.json').then(r => { if (!r.ok) throw new Error('faces.json ' + r.status); return r.json(); }), b = new ArrayBuffer(q.split + q.i8.length), o = 0; FC.h = q.head; new Int16Array(b, 0, q.split / 2).set(q.i16); new Int8Array(b, q.split).set(q.i8); const n = FC.h.n * 3;
  const sh = (at, m) => new Int16Array(b.slice(o + at, o + at + m * 2)); FC.mean = sh(FC.h.mean, n); FC.base = FC.h.kinds.map(k => sh(k, n)); FC.i8 = (at, m) => new Int8Array(b, o + at, m);
  FC.caps = FC.h.caps.map(c => { const g = new T.BufferGeometry(), p = sh(c.p, c.n * 3), u = sh(c.uv, c.n * 2); g.setAttribute('position', new T.BufferAttribute(Float32Array.from(p, v => v / 20000), 3)); g.setAttribute('uv', new T.BufferAttribute(Float32Array.from(u, v => v / 8000), 2)); g.setIndex(new T.BufferAttribute(new Uint16Array(b.slice(o + c.t, o + c.t + c.i * 2)), 1)); g.computeVertexNormals(); return g; }); skirt(FC.caps[0]);
}
/** 살갗 그림의 부위별 조각 자리: [원본 x, y, 폭, 높이 (1024 기준), 조각 x, y, 폭, 높이 (320×720)] */
const PATCH = [[640, 143, 384, 738, 0, 0, 320, 615], [765, 870, 200, 154, 204, 674, 60, 46], [360, 808, 440, 216, 0, 620, 200, 100], [0, 0, 790, 330, 204, 620, 116, 50]];
const patchUV = uv => { const a = new Float32Array(uv.count * 2); for (let i = 0; i < uv.count; i++) { const x = uv.getX(i) * 1024, y = (1 - uv.getY(i)) * 1024, k = x > 646 && y > 143 && y < 878 ? 0 : x > 768 && y > 870 ? 1 : y > 806 && x > 355 ? 2 : 3, q = PATCH[k], c = (v, m) => clamp(v, 1.2 / m, 1 - 1.2 / m); a[i * 2] = (q[4] + c((x - q[0]) / q[2], q[6]) * q[6]) / 320; a[i * 2 + 1] = (q[5] + c((y - q[1]) / q[3], q[7]) * q[7]) / 720; } return new T.BufferAttribute(a, 2); };
/** GLB 꼭짓점마다 가장 가까운 기준점 최대 4개와 섞는 비율 */
function headMap(kind, src, eyes, J, nk) {
  const id = kind + eyes; if (FC.map[id]) return FC.map[id]; const p = src.attributes.position, B = FC.base[KBASE[kind] | 0], n = FC.h.n, a = eyes ? n - FC.h.ne : 0, z = eyes ? n : n - FC.h.ne, V_ = [], I = [], W = [], F = [];
  for (let i = 0; i < p.count; i++) {
    const x = (p.getX(i) - J.x) * 10, y = (p.getY(i) - J.y) * 10, zz = (p.getZ(i) - J.z) * 10, f = eyes ? 1 : T.MathUtils.smoothstep(y, -nk * 10 + .15, -nk * 10 + .7); if (f <= 0 || Math.abs(x) > 1.6) continue;
    const bi = [0, 0, 0, 0], bd = [9, 9, 9, 9]; for (let j = a; j < z; j++) { const d = (B[j * 3] / 2000 - x) ** 2 + (B[j * 3 + 1] / 2000 - y) ** 2 + (B[j * 3 + 2] / 2000 - zz) ** 2; if (d < bd[3]) { let k = 3; while (k && bd[k - 1] > d) { bd[k] = bd[k - 1]; bi[k] = bi[k - 1]; k--; } bd[k] = d; bi[k] = j; } }
    const w = bd.map(d => 1 / (d + 1e-6)), s = w[0] + w[1] + w[2] + w[3]; V_.push(i); I.push(...bi); W.push(...w.map(q => q / s)); F.push(f);
  }
  const weld = new Map(), wd = new Uint32Array(p.count); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 1e5)).join(); if (!weld.has(k)) weld.set(k, i); wd[i] = weld.get(k); }
  return FC.map[id] = { V: V_, I, W, F, wd };
}
function headGeo(kind, src, pic, eyes, J, nk) {
  const id = [kind, pic, eyes].join(); if (FC.geo[id]) return FC.geo[id]; const m = headMap(kind, src, eyes, J, nk), C = FC.h.cast[pic], d = FC.i8(C.d, FC.h.n * 3), B = FC.base[KBASE[kind] | 0], g = src.clone(), P = g.attributes.position = src.attributes.position.clone(), N = g.attributes.normal = src.attributes.normal.clone(), A = P.array;
  for (const k in src.attributes) if (k != 'position' && k != 'normal') g.attributes[k] = src.attributes[k]; g.index = src.index;
  for (let q = 0; q < m.V.length; q++) { const i = m.V[q] * 3; for (let c = 0; c < 3; c++) { let s = 0; for (let k = 0; k < 4; k++) { const j = m.I[q * 4 + k] * 3 + c; s += m.W[q * 4 + k] * (FC.mean[j] / 2000 + d[j] * C.s - B[j] / 2000); } A[i + c] += s * .1 * m.F[q]; } }
  const I = src.index.array, S = new Float32Array(P.count * 3); for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], ux = A[b] - A[a], uy = A[b + 1] - A[a + 1], uz = A[b + 2] - A[a + 2], vx = A[c] - A[a], vy = A[c + 1] - A[a + 1], vz = A[c + 2] - A[a + 2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; for (const v of [I[t], I[t + 1], I[t + 2]]) { const w = m.wd[v] * 3; S[w] += n[0]; S[w + 1] += n[1]; S[w + 2] += n[2]; } }
  for (const v of m.V) { const w = m.wd[v] * 3, l = Math.hypot(S[w], S[w + 1], S[w + 2]) || 1; N.setXYZ(v, S[w] / l, S[w + 1] / l, S[w + 2] / l); }
  if (!eyes) g.setAttribute('uv', FC.map['uv' + kind] ??= patchUV(src.attributes.uv)); return FC.geo[id] = g;
}
/** 안경 쓴 선수. 카드와 같은 가는 금속 테를 눈 위치에 맞춰 만든다 */
const SPEC = new Set([6, 16, 38, 81]), specM = new T.MeshStandardMaterial({ color: '#2a2627', roughness: .3, metalness: .5 }), lensM = new T.MeshStandardMaterial({ color: '#dfe9ef', roughness: .05, metalness: 0, transparent: true, opacity: .10, depthWrite: false });
function specs(pic) {
  const C = FC.h.cast[pic], n = FC.h.n, a = n - FC.h.ne, d = FC.i8(C.d, n * 3), at = i => V(...[0, 1, 2].map(c => FC.mean[i * 3 + c] / 2000 + d[i * 3 + c] * C.s)), E = [[], []], o = new T.Group(), R = .235; for (let i = a; i < n; i++) { const p = at(i); E[+(p.x > 0)].push(p); }
  const M = E.map(q => q.reduce((s, p) => s.add(p), V()).divideScalar(q.length)), zf = Math.max(...E.flat().map(p => p.z)) + .13; let side = 0; for (let i = 0; i < a; i++) { const p = at(i); if (Math.abs(p.y - M[0].y) < .14 && p.z > -.05 && p.z < .45) side = Math.max(side, Math.abs(p.x)); }
  const wire = (P, cyc) => { const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(P, cyc, 'centripetal'), cyc ? 36 : 20, .017, 5, cyc), specM); m.castShadow = true; o.add(m); };
  M.forEach((e, i) => { const s = i ? 1 : -1, ex = e.x * 1.06, xo = ex + s * R * 1.06, z = x => zf - .2 * Math.abs(x), p = Array.from({ length: 24 }, (_, k) => k / 24 * Math.PI * 2).map(t => V(ex + Math.cos(t) * R * 1.06, e.y - .03 + Math.sin(t) * R * .86, z(ex + Math.cos(t) * R)));
    wire(p, true); wire([V(xo, e.y + .02, z(xo)), V(s * (Math.abs(xo) + .05), e.y + .04, z(xo) - .10), V(s * (side + .03), e.y + .07, zf * .5), V(s * (side + .02), e.y + .05, .02)], false);
    const l = new T.Mesh(new T.CircleGeometry(R, 24), lensM); l.scale.set(1.04, .84, 1); l.position.set(ex, e.y - .03, z(ex)); l.rotation.y = s * .2; o.add(l); });
  const x1 = Math.abs(M[1].x * 1.06) - R * 1.06; wire([-1, -.5, 0, .5, 1].map(t => V(t * x1, M[0].y + .01 + .045 * (1 - t * t), zf - .2 * x1 + .02)), false); o.scale.setScalar(.1); return o;
}
const TL = new T.TextureLoader(), DOT = c => { const t = new T.DataTexture(new Uint8Array([...c, 255]), 1, 1); t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; };
/** 그림이 오기 전에는 비슷한 색 한 점으로 두고, 오면 바꿔 끼운다 */
const lazyMat = (f, dot, roughness, fl) => { const m = new T.MeshStandardMaterial({ map: DOT(dot), roughness }); TL.load(`assets-fa97936c/face/${f}.webp`, t => { t.colorSpace = T.SRGBColorSpace; t.flipY = fl; t.anisotropy = 4; t.needsUpdate = true; m.map = t; }); return m; };
const skinMat = pic => FC.sk[pic] ??= lazyMat(String(pic).padStart(2, '0'), [176, 132, 106], .6, false);
const eyeMat = k => FC.eye[k] ??= lazyMat('eye_' + k, [210, 205, 200], .18, true);
const HAIR = new T.MeshStandardMaterial({ vertexColors: true, side: 2, roughness: .62 });
/** 카드 머리에서 뽑은 가닥을 납작한 띠로 */
function hairGeo(pic, hard) {
  const id = pic + (hard ? 'h' : ''); if (id in FC.hair) return FC.hair[id]; const C = FC.h.cast[pic]; if (!C.r) return FC.hair[id] = null; const q = FC.i8(C.h, C.r * 15), P = [], K = [], I = [], c0 = new T.Color(C.rc), c1 = new T.Color(C.hc), cen = V(0, .55, .12), t = V(), o = V(), s = V(), p = V(), W = [.8, 1, 1, .95, .42]; // 헬멧은 귀를 덮으니 뒷머리만
  for (let r = 0; r < C.r; r++) { const at = k => V(q[(r * 5 + k) * 3], q[(r * 5 + k) * 3 + 1], q[(r * 5 + k) * 3 + 2]).multiplyScalar(1.9 / 127), sh = .78 + ((r * 7919) % 97) / 97 * .4, a0 = P.length / 3; if (hard && at(2).z > -.35) continue; for (let k = 0; k < 5; k++) { p.copy(at(k)); if (hard) { p.x *= .93; p.z = (p.z - .12) * .93 + .12; } t.copy(at(Math.min(4, k + 1))).sub(at(Math.max(0, k - 1))); o.copy(p).sub(cen); s.crossVectors(t, o).normalize().multiplyScalar(C.w * W[k]); for (const e of [-1, 1]) { P.push((p.x + s.x * e) * .1, (p.y + s.y * e) * .1, (p.z + s.z * e) * .1); const c = c0.clone().lerp(c1, k / 4).multiplyScalar(sh); K.push(c.r * 1.25 + .010, c.g * 1.25 + .009, c.b * 1.25 + .008); } if (k < 4) { const v = a0 + k * 2; I.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); g.setIndex(I);
  const N = []; for (let i = 0; i < P.length; i += 3) { o.set(P[i], P[i + 1], P[i + 2]).addScaledVector(cen, -.1).normalize(); N.push(o.x, o.y, o.z); } g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); return FC.hair[id] = I.length ? g : null;
}
/** 모자 앞 글자까지 그린 재질. 왼손잡이는 몸 전체가 뒤집히므로 글자만 미리 뒤집는다 */
function capMat(team, hard, mir) {
  const away = team == 'away', id = [team, hard, mir, away ? CLUB.en + CLUB.h : ''].join(); if (FC.cap[id]) return FC.cap[id];
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = away ? '#' + CLUB.c.value.getHexString() : CAPS.home; g.fillRect(0, 0, 256, 256); if (mir) { g.translate(256, 0); g.scale(-1, 1); }
  g.font = '150px "BHS","Black Han Sans",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.strokeStyle = 'rgba(12,14,20,.75)'; g.fillStyle = '#f4f1ea'; const l = away ? CLUB.en[0] : 'B'; g.strokeText(l, 128, 132); g.fillText(l, 128, 132);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return FC.cap[id] = new T.MeshStandardMaterial({ map: t, side: 2, roughness: hard ? .22 : .82, metalness: hard ? .08 : 0 });
}
/** 선수별 [키 배율, 몸집 -1~1] */
const BODY = [[1.048,0.16],[1.035,0.42],[1.042,0.4],[1.043,0.11],[1.044,0.2],[1.038,-0.0],[1.016,0.09],[1.041,-0.13],[1.046,0.45],[1.03,0.1],[1.042,0.16],[1.03,-0.01],[0.965,-0.61],[1.069,1],[1.029,0.84],[1.021,0.09],[1.001,-0.55],[1.035,1],[1.034,0.21],[1.018,-0.66],[1.061,0.99],[1.024,0.35],[1.012,-0.09],[1.004,0.86],[1.026,0.65],[0.966,-0.58],[0.989,-0.65],[1.029,0.62],[0.996,-0.71],[1.037,0.84],[1.013,1],[0.974,-0.18],[1.001,-0.22],[1.042,0.75],[0.99,-0.18],[1.026,0.67],[1.028,-0.12],[1.034,0.07],[1.031,0.07],[1.052,0.31],[1.028,0.13],[1.027,-0.01],[1.038,0.02],[1.059,0.15],[1.061,0.09],[1.055,0.09],[1.017,0.06],[1.065,0.16],[0.991,-0.53],[0.997,-0.51],[1.02,0.96],[1.038,1],[1.044,-0.1],[1.005,-0.66],[1.034,0.5],[1.04,1],[1.012,0.75],[0.975,-0.41],[1.014,-0.48],[1.018,0.47],[1.023,1],[0.968,-0.21],[1.033,0.55],[1.014,-0.21],[1.059,1],[1.022,-0.06],[0.991,-0.26],[1.001,-0.56],[1.007,0.92],[0.987,-0.62],[1.041,0.93],[1.024,0.05],[1.024,0.66],[1.049,0.12],[1.035,0.05],[1.06,0.95],[1.0,-0.51],[1.017,0.8],[1.007,-0.41],[1.042,0.07],[1.063,0.19],[1.028,-0.07],[1.024,0.41],[0.981,-0.45],[1.066,1],[1.04,0.5],[1.042,0.3],[1.005,-0.51],[1.032,-0.16],[1.007,0.24],[1.009,-0.62]];
/** 등번호·이름·가슴 글자를 유니폼 위에 투영한다. 선수마다 재질 하나 */
const SUITS = {};
function jersey(team, { num, name, pic }, flip) {
  const bk = BODY[pic]?.[1] || 0, id = [team, num, name, flip, bk].join('|'); if (SUITS[id]) return SUITS[id];
  const c = document.createElement('canvas'); c.width = 512; c.height = 768; const g = c.getContext('2d'), F = '"BHS","Black Han Sans","IBM Plex Sans KR",sans-serif', col = team == 'home' ? ['#c4242b', '#1c1a1e'] : ['#f2f4f0', '#0d2630'];
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.fillStyle = col[0]; g.strokeStyle = col[1];
  const put = (t, y, s, w, max) => { g.font = `${s}px ${F}`; g.lineWidth = w; const k = Math.min(1, max / g.measureText(t).width); g.save(); g.translate(256, y); g.scale(k, 1); if (w) g.strokeText(t, 0, 0); g.fillText(t, 0, 0); g.restore(); };
  put(team == 'home' ? 'BLAZE' : CLUB.en, 74, 112, 5, 400); g.save(); g.translate(-108, 0); put(num, 186, 92, 5, 120); g.restore(); // 앞: 팀명 + 작은 번호
  put(name, 256 + 76, 74, 0, 330); put(num, 256 + 300, 300, 16, 330); // 뒤: 이름 + 큰 번호
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  const m = KIT.mat[team].suit.clone(), aw = team == 'away'; m.userData.t = t; m.onBeforeCompile = s => {
    s.uniforms.uTeam = CLUB.c;
    s.uniforms.uBk = { value: bk }; s.uniforms.uNum = { value: t }; s.uniforms.uFl = { value: flip ? -1 : 1 };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uBk;varying vec3 vRp;varying float vRz;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRp=position;vRz=normal.z;\n{ float w=smoothstep(-.10,.06,position.y)*(1.-smoothstep(.16,.34,position.y))*smoothstep(.0,.8,abs(normal.x)*.6+max(normal.z,0.)); float e=smoothstep(-.60,-.42,position.y)*(1.-smoothstep(.50,.58,position.y))*(1.-smoothstep(.36,.46,abs(position.x))); transformed+=normal*uBk*e*(uBk>0.?mix(.009,.030,w):mix(.006,.012,w)); transformed+=normal*.010*(1.-smoothstep(-.62,-.46,position.y)); }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uNum;uniform float uFl;uniform vec3 uTeam;varying vec3 vRp;varying float vRz;').replace('#include <map_fragment>', `#include <map_fragment>
      ${aw ? 'diffuseColor.rgb=mix(diffuseColor.rgb,uTeam*clamp(dot(diffuseColor.rgb,vec3(.33))/.075,.35,1.5),smoothstep(.10,.38,(max(diffuseColor.g,diffuseColor.b)-diffuseColor.r)/max(.02,max(diffuseColor.g,diffuseColor.b))));' : ''}
      { float X=vRp.x*uFl; vec2 a=vec2(.5+X/.36,.6667+(vRp.y-.28)/.18*.3333), b=vec2(.5-X/.36,(vRp.y-.130)/.36*.6667);
        bool f=vRz>.05&&a.y>.672&&a.y<.995, k=vRz<-.08&&b.y>.005&&b.y<.66; vec2 q=f?a:b; vec4 n=texture2D(uNum,q);
        if((f||k)&&q.x>.01&&q.x<.99) diffuseColor.rgb=mix(diffuseColor.rgb,n.rgb/max(n.a,.01)*.92,n.a); }`);
  }; m.customProgramCacheKey = () => 'jersey' + aw; return SUITS[id] = m;
}
const _q = new T.Quaternion(), _q2 = new T.Quaternion(), _c4 = new T.Quaternion(), _c5 = new T.Quaternion(), _a = V(), _b = V(), _c = V(), _d = V();
const PALM = -1; // 손바닥이 보는 쪽 부호
export class Actor {
  constructor(kind, team) {
    this.kind = kind; this.team = team; const src = KIT.glb[kind];
    this.g = clone(src.scene); this.root = new T.Group(); this.root.add(this.g); this.mir = false; this.who = { num: '', name: '' }; this.b = {}; this.rest = {}; this.kid = {};
    if (kind == 'fielder') { // 가벼운 야수 모델에는 눈이 없어서 같은 체형인 투수의 눈을 단다
      let e, s; KIT.glb.pitcher.scene.traverse(o => { if (o.isSkinnedMesh && o.material.name == 'eyes') e = o; }); this.g.traverse(o => { if (o.isSkinnedMesh) s ??= o; });
      const m = new T.SkinnedMesh(e.geometry, e.material); m.name = 'eyes'; s.parent.add(m); m.position.copy(s.position); m.quaternion.copy(s.quaternion); m.scale.copy(s.scale); m.bind(s.skeleton, s.bindMatrix);
    }
    this.g.traverse(o => {
      if (o.isBone || (!o.isMesh && src.scene.getObjectByName(o.name) && o.position.lengthSq() > 0)) this.b[o.name] = o;
      if (o.isMesh) { const n = o.material.name; o.userData.mat = n; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }
    });
    for (const k in this.b) this.rest[k] = this.b[k].position.clone();
    this.setPlayer(team); this.mix = new T.AnimationMixer(this.g); this.act = {};
    for (const c of src.animations) { const a = this.mix.clipAction(c); a.play(); a.setEffectiveWeight(0); a.paused = true; this.act[c.name] = a; if (c.name == 'run') { const e = this.mix.clipAction(c.clone()); e.play(); e.setEffectiveWeight(0); e.paused = true; this.act.run2 = e; } }
    this.clip = null; this.t = 0;
  }
  /** 선수 교체: 팀 색, 번호, 이름, 피부, 왼손잡이(좌우 반전) */
  setPlayer(team, who = this.who, lefty = false) {
    this.team = team; this.who = who; this.mir = lefty; const K = KIT.mat[team], hard = !['pitcher', 'fielder'].includes(this.kind), F = FC.h.cast[who.pic], J = V(...this.jh ??= this.g.getObjectByProperty('isSkinnedMesh', true).skeleton.boneInverses[this.g.getObjectByProperty('isSkinnedMesh', true).skeleton.bones.indexOf(this.b.Head)].elements.slice(12, 15).map(v => -v));
    this.g.traverse(o => {
      if (!o.isSkinnedMesh) return; const n = o.userData.mat, src = o.userData.src ??= o.geometry; o.material = n == 'suit' ? jersey(team, who, lefty) : n == 'skin' && F ? skinMat(who.pic) : n == 'eyes' && F ? eyeMat(F.e) : K[n == 'cap' && hard ? 'helmet' : n];
      if (n == 'skin' || n == 'eyes') o.geometry = F ? headGeo(this.kind, src, who.pic, n == 'eyes', J, this.rest.Head.length()) : src; if (n == 'brows' || n == 'cap') o.visible = !F;
    });
    if (F) {
      const H = this.hd ??= (() => { const c = new T.Mesh(FC.caps[+hard]), h = new T.Mesh(FC.caps[0], HAIR); for (const m of [c, h]) { m.castShadow = m.receiveShadow = true; m.userData.add = 1; this.b.Head.add(m); } return { c, h }; })(), c = F.c[+hard], g = hairGeo(who.pic, hard);
      H.c.visible = true; H.c.material = capMat(team, hard, lefty); H.c.scale.set(c[0], c[2], c[4]); H.c.position.set(c[1] * .1, c[3] * .1, c[5] * .1); H.h.visible = !!g; if (g) H.h.geometry = g;
      this.sp?.removeFromParent(); this.sp = null; if (SPEC.has(who.pic)) this.b.Head.add(this.sp = specs(who.pic));
    } else if (this.hd) this.sp?.removeFromParent(), this.hd.c.visible = this.hd.h.visible = false; this.exit();
  }
  // 왼손잡이는 오른손 기준으로 계산한 뒤 마지막에 거울상으로 뒤집는다
  enter() { this.root.scale.set(1, 1, 1); this.root.position.set(0, 0, 0); this.root.updateMatrixWorld(true); }
  /** 키 차이는 자세 계산이 끝난 뒤 발밑을 기준으로 늘리고 줄인다. 그래서 배트·글러브 위치 계산은 모두 같다 */
  exit() {
    const R = this.root, k = ['catcher'].includes(this.kind) ? 1 : BODY[this.who?.pic]?.[0] || 1, m = this.mir ? -1 : 1, h = this.b.Hips.getWorldPosition(_d), x = (h.x - R.position.x) / R.scale.x, z = (h.z - R.position.z) / R.scale.z, y = this.g.position.y;
    R.scale.set(m * k, k, k); R.position.set(m * x * (1 - k), y * (1 - k), z * (1 - k)); R.updateMatrixWorld(true);
  }
  get kk() { return ['catcher'].includes(this.kind) ? 1 : BODY[this.who?.pic]?.[0] || 1; }
  /** 월드 좌표 (x,z)에서 yaw 방향으로 달리는 자세. sp: 속도(m/s). 빠를수록 보폭이 커지고, 멈출 때는 준비 자세로 녹아든다 */
  runAt(x, z, yaw, c, y = 0, clk, mitt = null, reach = 0, sp = 5.5) {
    const k = this.mir ? -1 : 1, G = this.g, w = T.MathUtils.smoothstep(sp, .5, 2.8), B = this.b; this.enter(); G.position.set(0, 0, 0); G.rotation.set(0, yaw * k, 0); let q = null, hy = 0;
    if (w < 1) { G.updateMatrixWorld(true); this.ready(0, .5); q = {}; for (const n in B) q[n] = B[n].quaternion.clone(); hy = B.Hips.position.y; }
    { const u = ((c % 1) + 1) % 1; this.pose('run', u * LOOP, 'run2', 1 - T.MathUtils.smoothstep(u, 0, .3), (u + 1) * LOOP); } const amp = .07 * clamp(sp - 3.3, 0, 4.5); if (amp > .01) { const X = V(1, 0, 0).applyQuaternion(G.quaternion), F = V(0, 0, 1).applyQuaternion(G.quaternion); for (const n of ['Left', 'Right']) { const d = this.wp(n + 'Leg').sub(this.wp(n + 'UpLeg')), th = Math.atan2(d.dot(F), -d.y); this.setWQ(n + 'UpLeg', _c4.setFromAxisAngle(X, -th * amp).multiply(this.wq(n + 'UpLeg', _c5))); } }
    if (q) { for (const n in B) B[n].quaternion.slerp(q[n], 1 - w); B.Hips.position.y = lerp(hy, B.Hips.position.y, w); G.updateMatrixWorld(true); }
    const h = this.wp('Hips'); G.position.set(x * k - h.x, y, z - h.z); G.updateMatrixWorld(true); this.fin('run', clk, { mitt, reach });
  }
  /** 던지는 자세. t=.65에서 공이 떠난다 */
  throwAt(x, z, yaw, t, y = 0, clk, how) {
    const k = this.mir ? -1 : 1; this.enter(); this.g.position.set(x * k, y, z); this.g.rotation.set(0, yaw * k, 0); if (how == 'flip') { this.g.updateMatrixWorld(true); this.flip(t); return this.fin('throw', clk); }
    this.pose('throw', clamp(t, 0, 1.2)); this.short(t); if (how == 'side') this.side(t); this.fin('throw', clk);
  }
  /** 옆으로 던지기: 허리를 낮추고 던지는 팔 쪽으로 기울여 팔이 옆에서 나온다. 땅볼을 잡아 바로 뿌릴 때 */
  side(t) {
    const S = T.MathUtils.smoothstep, w = S(t, .3, .5) * (1 - S(t, .82, 1.1)), f = V(0, 0, 1).applyQuaternion(this.g.quaternion), r = V(1, 0, 0).applyQuaternion(this.g.quaternion); if (w <= 0) return;
    for (const [n, a, b] of [['LowerBack', .16, .1], ['Spine', .2, .08], ['Spine1', .16, 0], ['Neck', -.3, -.1]]) this.setWQ(n, new T.Quaternion().setFromAxisAngle(f, a * w).multiply(new T.Quaternion().setFromAxisAngle(r, b * w)).multiply(this.wq(n)));
    this.g.updateMatrixWorld(true);
  }
  /** 밑으로 톡 건네기: 무릎을 낮춘 채 손을 뒤로 살짝 뺐다가 앞으로 밀어 준다. t=.65에 놓는다 */
  flip(t) {
    const S = T.MathUtils.smoothstep, G = this.g, at = (a, b, c) => G.localToWorld(V(a, b, c)), dir = (a, b, c) => V(a, b, c).applyQuaternion(G.quaternion), K = [[.2, [-.02, .82, .4]], [.42, [-.3, .7, .06]], [.65, [-.16, .96, .62]], [.86, [-.12, 1.2, .6]], [1.2, [-.2, .95, .34]]]; this.ready(0, lerp(.12, .55, S(t, .55, .95))); G.updateMatrixWorld(true);
    let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const [a, b] = [K[i], K[i + 1]], u = S(t, a[0], b[0]), p = a[1].map((v, j) => lerp(v, b[1][j], u)); this.ik('Right', at(...p), dir(-1, -.3, -.6)); this.ik('Left', at(.2, lerp(.8, 1.02, S(t, .3, .65)), .42), dir(1, -.5, -.3));
  }
  /** 짧은 송구 팔: 두 손을 가슴에 모았다가 공을 빼고, 팔꿈치를 접은 채 귀 옆으로 올린다. 놓기 직전부터는 원래 던지는 동작 그대로 */
  short(t) {
    const Q = this.wq('Spine1'), G = this.g.quaternion, S = T.MathUtils.smoothstep, key = K => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1]; return a[1].clone().lerp(b[1], S(t, a[0], b[0])); }, o = (x, y, z, q = Q) => V(x, y, z).applyQuaternion(q);
    const wr = 1 - S(t, .47, .6), wl = 1 - S(t, .56, .74); if (wl <= 0) return;
    if (wr > 0) { const h = this.wp('RightArm').add(key([[.12, o(.17, -.24, .27)], [.22, o(.14, -.24, .25)], [.33, o(-.1, -.2, .04)], [.43, o(-.24, .06, -.1)], [.53, o(-.24, .25, -.08)]])); this.ik('Right', this.wp('RightHand').lerp(h, wr), o(-1, lerp(-.9, .1, S(t, .2, .42)), -.45)); }
    const h = this.wp('LeftArm').add(key([[.12, o(-.13, -.24, .32)], [.22, o(-.1, -.22, .33)], [.36, o(.05, -.05, .36, G)], [.5, o(.02, -.2, .3)], [.64, o(-.02, -.26, .2)]])); this.ik('Left', this.wp('LeftHand').lerp(h, wl), o(1, -.8, -.2));
  }
  /** 서 있거나(h=1) 낮춘(h=0) 수비·주자 자세. mitt: 글러브를 뻗을 월드 좌표. 디딘 발은 땅에 붙어 있다 */
  standAt(x, z, yaw, h = 0, mitt = null, reach = 0, y = 0, sway = 0, clk) {
    const k = this.mir ? -1 : 1; this.enter(); this.g.position.set(x * k, y, z); this.g.rotation.set(0, yaw * k, 0); this.g.updateMatrixWorld(true); this.ready(sway, h); this.fin('stand', clk, { mitt, reach, feet: 1 });
  }
  /** 뒷발을 한 점(베이스 가장자리)에 붙인 채 앞발을 내디디며 몸과 글러브를 공 쪽으로 뻗는다
   *  B: 뒷발이 닿는 자리(y는 디딘 면), q: {hb 뒷발→골반, ld 골반→앞발, lat 옆 간격, h 골반 높이, lean 숙임} */
  stretchAt(B, yaw, q, clk, y = 0, mitt = null, reach = 0) {
    const k = this.mir ? -1 : 1, G = this.g; this.enter(); const yw = yaw * k, f = V(Math.sin(yw), 0, Math.cos(yw)), L = V(Math.cos(yw), 0, -Math.sin(yw)), o = V(B.x * k, 0, B.z), H = o.clone().addScaledVector(f, q.hb).addScaledVector(L, q.lat), u = clamp(q.u, 0, 1);
    const dn = mitt ? clamp((y + .75 - mitt.y) * .5, 0, .34) * reach : 0; q = { ...q, h: Math.max(.3, q.h - dn), lean: q.lean + dn * 1.1 }; G.position.set(H.x, y, H.z); G.rotation.set(0, yw, 0); this.reset(); this.b.Hips.position.set(0, q.h, 0); G.updateMatrixWorld(true); // 낮은 공은 골반을 낮추고 더 숙인다
    const R = (n, x, a = 0, z = 0) => this.setWQ(n, G.getWorldQuaternion(new T.Quaternion()).multiply(new T.Quaternion().setFromEuler(new T.Euler(x, a, z, 'YXZ'))));
    R('Hips', q.lean * .3, -.25 * u); R('LowerBack', q.lean * .6, -.1 * u); R('Spine', q.lean * .85); R('Spine1', q.lean, .1 * u); R('Neck', q.lean * .3); R('Head', 0);
    const pre = v => this.pre(v), up = V(0, 1, 0); this.leg('Right', pre(o.clone().setY(B.y + .1 + .035 * u)), f.clone().multiplyScalar(.7).addScaledVector(L, -.75).addScaledVector(up, .1)); R('RightFoot', .22 * u, lerp(-.55, -1.25, u));
    this.leg('Left', pre(H.clone().addScaledVector(f, q.ld).addScaledVector(L, lerp(.17, .05, u)).setY(y + .1)), f.clone().addScaledVector(up, .55).addScaledVector(L, .12)); R('LeftFoot', -.12 * u, .16);
    this.ik('Left', G.localToWorld(V(.3, q.h + .22, .38)), V(1, -.4, -.2).applyQuaternion(G.quaternion)); this.ik('Right', G.localToWorld(V(lerp(-.2, -.36, u), q.h + lerp(.24, .3, u), lerp(.4, .3, u))), V(-1, -.75, -.1).applyQuaternion(G.quaternion)); // 맨손은 몸 앞에. 등 뒤로 넘기지 않는다
    this.fin('bag', clk, { mitt, reach, lean: 1, two: lerp(.9, .1, u) });
  }
  /** 뛰어올라 잡는 자세: 한쪽 무릎을 끌어올리고 글러브를 끝까지 뻗는다. u: 0 떠오름 ~ 1 내려옴 */
  leapAt(x, z, yaw, u, clk, y = 0, mitt = null, reach = 0) {
    const k = this.mir ? -1 : 1, G = this.g; this.enter(); G.position.set(x * k, y, z); G.rotation.set(0, yaw * k, 0); this.reset(); this.b.Hips.position.set(0, .87, 0); G.updateMatrixWorld(true); const b = Math.sin(Math.PI * clamp(u, 0, 1));
    const R = (n, x, a = 0) => this.setWQ(n, G.getWorldQuaternion(new T.Quaternion()).multiply(new T.Quaternion().setFromEuler(new T.Euler(x, a, 0)))); R('Hips', lerp(.16, -.02, b), -.12); R('LowerBack', lerp(.2, -.1, b)); R('Spine', lerp(.2, -.16, b)); R('Spine1', lerp(.18, -.2, b), .12); R('Neck', -.1 * b); R('Head', -.2 * b);
    this.aim('RightUpLeg', 'RightLeg', [-.12, -1, lerp(.35, .95, b)]); this.aim('RightLeg', 'RightFoot', [-.02, -1, lerp(-.35, -.75, b)]); R('RightFoot', .45 * b, -.15); this.aim('LeftUpLeg', 'LeftLeg', [.1, -1, lerp(.1, -.28, b)]); this.aim('LeftLeg', 'LeftFoot', [.03, -1, lerp(-.3, -.62, b)]); R('LeftFoot', .75 * b, .1);
    this.ik('Left', G.localToWorld(V(.26, 1.25, .35)), V(1, -.4, -.2).applyQuaternion(G.quaternion)); this.ik('Right', G.localToWorld(V(-.52, lerp(1.0, 1.32, b), lerp(.2, -.05, b))), V(-.6, -.8, -.4).applyQuaternion(G.quaternion)); this.fin('leap', clk, { mitt, reach });
  }
  /** 키를 맞추기 전 좌표로 (exit에서 골반을 기준으로 늘리고 줄이기 때문) */
  pre(v, H = this.wp('Hips')) { const k = this.kk, y0 = this.g.position.y; return V((v.x - H.x * (1 - k)) / k, (v.y - y0 * (1 - k)) / k, (v.z - H.z * (1 - k)) / k); }
  post(v, H = this.wp('Hips')) { const k = this.kk, y0 = this.g.position.y; return V(v.x * k + H.x * (1 - k), v.y * k + y0 * (1 - k), v.z * k + H.z * (1 - k)); }
  /** 자세를 마무리한다: 직전 자세와 잇기 → 시선 → 발 붙이기 → 글러브 뻗기 → 기억 */
  fin(mode, clk, o = {}) {
    const R = o.mitt && o.reach > .01, st = R && /^(stand|run|leap)$/.test(mode); this.settle(mode, clk, st ? 'pa' : R ? 'pb' : 0); if (this.lk && clk != null && !mode.startsWith('slide') && mode != 'throw') this.gaze(clk); else if (this.sv) this.sv.gz = null;
    if (R) this.snap('pa'); if (st) this.stepTo(o.mitt, o.reach, mode != 'leap'); if (o.feet && clk != null) this.feet(clk); if (R) this.snap('pb'); this.sv && (this.sv.rc = R ? 1 : 0); if (R) this.mittTo(o.mitt, o.reach, o.lean, mode == 'leap' ? 1 : mode == 'slidedive' ? 2 : 0, o.two ?? (mode == 'run' ? .75 : .92), mode == 'stand'); this.store(mode, clk); this.exit();
  }
  /** 글러브를 뻗기 전의 자세를 따로 기억한다. 다음 동작도 글러브를 뻗는다면 여기서 이어야 두 번 굽히지 않는다 */
  snap(k) { const S = this.sv, B = this.b, h = this.wp('Hips'); if (!S) return; const Z = S[k] ??= { q: Object.fromEntries(Object.keys(B).map(n => [n, new T.Quaternion()])) }; for (const n in B) Z.q[n].copy(B[n].quaternion); Z.y = B.Hips.position.y; Z.hx = h.x; Z.hz = h.z; }
  /** 눈은 공을 따라간다. 목이 돌아가는 범위 안에서만 */
  gaze(clk) {
    const S = this.sv, G = this.g, h = this.wp('Head'), dx = this.lk.x * (this.mir ? -1 : 1) - h.x, dz = this.lk.z - h.z, yw = Math.atan2(dx, dz) - G.rotation.y, a = Math.atan2(Math.sin(yw), Math.cos(yw)), t = [Math.abs(a) > 2.5 ? 0 : clamp(a, -1.15, 1.15), clamp(Math.atan2(this.lk.y - h.y, Math.hypot(dx, dz) + .3), -.75, .8)], dt = S.c != null ? clamp(clk - S.c, 0, .1) : 0;
    const z = S.gz ??= t.slice(), e = 1 - Math.exp(-dt * 9); z[0] += (t[0] - z[0]) * e; z[1] += (t[1] - z[1]) * e; const Q = (p, y) => new T.Quaternion().setFromEuler(new T.Euler(-p, G.rotation.y + y, 0, 'YXZ'));
    this.setWQ('Neck', this.wq('Neck').slerp(Q(z[1] * .45, z[0] * .5), .6)); this.setWQ('Head', this.wq('Head').slerp(Q(z[1], z[0]), .88));
  }
  /** 디딘 발은 그 자리에 붙여 두고, 몸이 움직이거나 돌면 한 발씩 옮겨 딛는다 */
  feet(clk) {
    const S = this.sv, G = this.g, H = this.wp('Hips'), y0 = G.position.y, old = this.ft, live = S.c != null && clk >= S.c && clk - S.c < .2, keep = live && old && old.c === S.c, dt = live ? clk - S.c : 0, home = ['Left', 'Right'].map(n => { const p = this.post(this.wp(n + 'Foot'), H), f = V(0, 0, 1).applyQuaternion(this.wq(n + 'Foot')); return { x: p.x, y: p.y, z: p.z, a: Math.atan2(f.x, f.z) }; });
    const F = keep ? old : this.ft = { f: home.map((h, i) => { const q = live && S.fw?.[i]; if (!q || Math.hypot(q.x - h.x, q.z - h.z) > 1.1) return { x: h.x, z: h.z, a: h.a }; const o = { x: q.x, z: q.z, a: q.a }; if (q.y - y0 > .17) o.st = { ...q, y: q.y - h.y, t: clk, d: .17 }; return o; }), vx: 0, vz: 0 };
    if (keep && dt > .001) { const e = 1 - Math.exp(-dt * 20); F.vx += ((H.x - F.hx) / dt - F.vx) * e; F.vz += ((H.z - F.hz) / dt - F.vz) * e; } F.hx = H.x; F.hz = H.z; F.c = clk; const v = Math.min(5, Math.hypot(F.vx, F.vz)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
    const need = F.f.map((f, i) => f.st ? 0 : Math.max(Math.hypot(home[i].x - f.x, home[i].z - f.z) / (.085 + .03 * v), Math.abs(wrap(home[i].a - f.a)) / .42)), i0 = need[0] >= need[1] ? 0 : 1;
    if (need[i0] > 1 && (!F.f[1 - i0].st || need[i0] > 3.2 && (clk - F.f[1 - i0].st.t) / F.f[1 - i0].st.d > .5)) { const f = F.f[i0]; f.st = { x: f.x, z: f.z, a: f.a, y: 0, t: clk, d: clamp(.25 - .025 * v, .13, .25) }; }
    const out = F.f.map((f, i) => { const h = home[i]; if (!f.st) return { x: f.x, y: h.y, z: f.z, a: f.a, p: 0 }; const s = f.st, w = clamp((clk - s.t) / s.d, 0, 1), e = w * w * (3 - 2 * w), l = s.d * (1 - w) + .05, tx = h.x + F.vx * l, tz = h.z + F.vz * l, q = { x: lerp(s.x, tx, e), z: lerp(s.z, tz, e), a: s.a + wrap(h.a - s.a) * e, y: h.y + s.y * (1 - e) + Math.sin(Math.PI * w) * Math.min(.085, .03 + .2 * Math.hypot(tx - s.x, tz - s.z)), p: Math.sin(Math.PI * w) * .35 }; f.x = q.x; f.z = q.z; f.a = q.a; if (w >= 1) f.st = null; return q; });
    const J = ['Left', 'Right'].map(n => this.wp(n + 'UpLeg')), T_ = out.map(q => this.pre(V(q.x, q.y, q.z), H)), over = Math.max(...T_.map((t, i) => t.distanceTo(J[i]) - .784)); F.dn = lerp(F.dn ?? 0, Math.max(0, Math.min(.16, over * 1.25)), 1 - Math.exp(-dt * 16)); if (F.dn > .002) { this.b.Hips.position.y -= F.dn; G.updateMatrixWorld(true); } // 다리가 모자라면 골반을 낮추되 뚝 떨어지지 않게
    ['Left', 'Right'].forEach((n, i) => { this.leg(n, T_[i]); this.setWQ(n + 'Foot', new T.Quaternion().setFromEuler(new T.Euler(out[i].p, out[i].a, 0, 'YXZ'))); });
  }
  /** 팔이 모자라면 허리를 꺾지 않고 몸이 공 쪽으로 옮겨 간다 */
  stepTo(m, w, low = 1) {
    const G = this.g, dn = low ? clamp((G.position.y + .62 - m.y) * .55, 0, .32) * w : 0; if (dn > .005) { const f = ['Left', 'Right'].map(n => [this.wp(n + 'Foot'), this.wq(n + 'Foot')]); this.b.Hips.position.y -= dn; G.updateMatrixWorld(true); ['Left', 'Right'].forEach((n, i) => { this.leg(n, f[i][0]); this.setWQ(n + 'Foot', f[i][1]); }); } // 낮은 공은 무릎을 굽혀 내려간다
    const H = this.wp('Hips'), t = this.pre(V(m.x * (this.mir ? -1 : 1), m.y, m.z), H), s = this.wp('LeftArm'), L = (this.rest.LeftForeArm.length() + this.rest.LeftHand.length()) * .93, dy = Math.max(0, Math.abs(t.y - s.y) - (t.y < s.y ? .42 : 0)), dx = t.x - s.x, dz = t.z - s.z, r = Math.hypot(dx, dz), o = r - Math.sqrt(Math.max(.01, L * L - dy * dy));
    if (o > 0 && r > .01) { const k = Math.min(o, .7) * w / r; G.position.x += dx * k; G.position.z += dz * k; G.updateMatrixWorld(true); }
  }
  /** 글러브 포켓이 월드 좌표 m에 닿게 뻗는다. 팔이 모자라면 허리부터 기울인다. w: 0 원래 자세 ~ 1 완전히 뻗음 */
  mittTo(m, w = 1, lean = 1.4, air = 0, two = 0, front = 0) {
    const G = this.g, b = this.b, H = this.wp('Hips'), kk = this.kk, y0 = G.position.y, t = V((m.x * (this.mir ? -1 : 1) - H.x * (1 - kk)) / kk, (m.y - y0 * (1 - kk)) / kk, (m.z - H.z * (1 - kk)) / kk);
    { const dx = t.x - H.x, dz = t.z - H.z, r = Math.hypot(dx, dz); if (lean > 1 && r > .9) { t.x = H.x + dx / r * .9; t.z = H.z + dz / r * .9; } } // 아직 먼 공에 몸을 꺾지 않는다
    const L = this.rest.LeftForeArm.length() + this.rest.LeftHand.length() + .05; let left = lean * w;
    for (let i = 0; i < 12 && left > .01; i++) { // 허리와 등을 나눠 굽혀 어깨를 공 쪽으로 보낸다
      const s = this.wp('LeftArm'); if (s.distanceTo(t) <= L) break; const n = i % 2 ? 'Spine' : 'LowerBack', o = this.wp(n), a = s.sub(o).normalize(), c = t.clone().sub(o).normalize(), g = Math.min(left, .16, a.angleTo(c)); if (g < .01) break; const ax = a.clone().cross(c); if (ax.lengthSq() < 1e-8) break;
      this.setWQ(n, new T.Quaternion().setFromAxisAngle(ax.normalize(), g).multiply(this.wq(n))); left -= g;
    }
    { const F = V(0, 0, 1).applyQuaternion(G.quaternion), U = V(0, 1, 0).applyQuaternion(this.wq('Spine1')), a = Math.atan2(-U.dot(F), U.y), o = a - (air == 2 ? -.95 : .12); if (o > 0) this.setWQ('LowerBack', new T.Quaternion().setFromAxisAngle(V(1, 0, 0).applyQuaternion(G.quaternion), o).multiply(this.wq('LowerBack'))); } // 허리는 뒤로 7도 넘게 젖혀지지 않는다. 엎드려 몸을 날렸을 때는 가슴이 조금만 들린다
    if (air == 1 && t.y > this.wp('LeftArm').y + .3) for (const [n, m_, p] of [['Spine', .16, 'LeftArm'], ['Spine1', .2, 'LeftArm'], ['LeftShoulder', .5, 'LeftArm']]) if (b[n]) { const o = this.wp(n), a = this.wp(p).sub(o), c = t.clone().sub(o), x = a.clone().cross(c), g = Math.min(m_, a.angleTo(c)) * w; if (x.lengthSq() > 1e-8 && g > .005) this.setWQ(n, new T.Quaternion().setFromAxisAngle(x.normalize(), g).multiply(this.wq(n))); } // 뛰어오르면 옆구리와 어깨까지 쭉 편다
    if (front) { const F = V(0, 0, 1).applyQuaternion(G.quaternion), d = t.clone().sub(this.wp('LeftArm')), n = lerp(.12, -.06, clamp(d.y * 2, 0, 1)) - d.dot(F); if (n > 0) t.addScaledVector(F, n); } // 몸을 돌리는 동안에도 글러브는 어깨 뒤로 넘어가지 않는다
    const s = this.wp('LeftArm'), hd = this.lk ? 0 : clamp((t.y - s.y - .1) * 1.3, 0, .55) * w; if (hd > .01) for (const n of ['Neck', 'Head']) this.setWQ(n, new T.Quaternion().setFromAxisAngle(V(1, 0, 0).applyQuaternion(G.quaternion), -hd * .6).multiply(this.wq(n))); // 뜬공은 고개를 들어 본다
    const dir = t.clone().sub(s), up = dir.y / (dir.length() || 1), M = KIT.meta.pitcher.Left, f = V(0, 0, 1).applyQuaternion(G.quaternion), low = clamp(-up * 1.5, 0, 1), hi = clamp(up * 1.6 + .25, 0, 1);
    // 손끝: 높은 공은 위, 낮은 공은 아래, 나머지는 앞. 포켓은 공이 오는 앞쪽을 본다
    const fin = f.clone().multiplyScalar(air == 1 ? .75 - hi * .5 : .75).add(V(0, hi * 1.25 - low * 1.1, 0)).normalize(), face = f.clone().addScaledVector(V(0, 1, 0), low * .9 - .1); face.addScaledVector(fin, -face.dot(fin)).normalize();
    const B = (x, y) => { const X = x.clone().normalize(), Z = X.clone().cross(y).normalize(); return new T.Matrix4().makeBasis(X, Z.clone().cross(X), Z); }, pn = this.pn_ ??= V(...M.axis).cross(V(...M.up)).multiplyScalar(PALM).normalize();
    const q = new T.Quaternion().setFromRotationMatrix(B(face, fin).multiply(B(pn, V(...M.up)).transpose())), q0 = this.wq('LeftHand'), h0 = this.wp('LeftHand'), wr = t.clone().sub(V(...M.grip).applyQuaternion(q));
    const go = h0.lerp(wr, w); this.ik('Left', go, V(1, -.7, -.1).applyQuaternion(G.quaternion)); this.setWQ('LeftHand', q0.slerp(q, w));
    if (!air && two) { // 맨손은 글러브 바로 옆에서 받쳐 준다. 옆으로 멀리 뻗은 공일수록 한 손으로 잡는다
      const X = V(-1, 0, 0).applyQuaternion(G.quaternion), sr = this.wp('RightArm'), c = t.clone().addScaledVector(X, .17).addScaledVector(f, -.09); c.y -= .07; const d = c.sub(sr), Lr = (this.rest.RightForeArm.length() + this.rest.RightHand.length()) * .88, far = Math.max(0, d.length() / Lr - 1); d.clampLength(0, Lr); const e = w * two * (1 - T.MathUtils.smoothstep(far, .05, .7) * .8);
      this.ik('Right', this.wp('RightHand').lerp(sr.add(d), e), V(-1, -.8, -.05).applyQuaternion(G.quaternion));
    }
    if (air) { const d = go.sub(this.wp('LeftHand')).multiplyScalar(kk).clampLength(0, .4); d.y = Math.max(d.y, -.04); G.position.add(d); G.updateMatrixWorld(true); } // 몸을 날렸을 때는 모자란 만큼 몸이 더 뻗어 간다
  }
  /** 미끄러지는 자세. feet 벤트레그, hook 훅, head 헤드퍼스트, dive 다이빙 캐치. s: 시작한 뒤 흐른 초
   *  tch: 베이스에 닿을 점 {p, d 달려온 방향, n 몸이 빠지는 쪽, lat 옆으로 빠진 거리, w 0 아직 ~ 1 닿음, in 닿은 뒤 몸이 더 밀려든 거리} */
  slideAt(x, z, yaw, kind, s, clk, y = 0, mitt = null, reach = 0, tch = null) {
    const k = this.mir ? -1 : 1, w = T.MathUtils.smoothstep(s, 0, .2), G = this.g; this.enter(); G.position.set(x * k, y, z); G.rotation.set(0, yaw * k, 0); G.updateMatrixWorld(true); this.reset(); const prone = kind == 'head' || kind == 'dive';
    this.b.Hips.position.set(0, lerp(.8, prone ? .105 : .115, w), 0); G.updateMatrixWorld(true); const R = (n, x, y = 0, z = 0) => this.setWQ(n, G.getWorldQuaternion(new T.Quaternion()).multiply(new T.Quaternion().setFromEuler(new T.Euler(x, y, z)))), at = (a, b, c) => G.localToWorld(V(a, b, c)), dir = (a, b, c) => V(a, b, c).applyQuaternion(G.quaternion);
    if (prone) {
      R('Hips', 1.42); R('LowerBack', 1.38); R('Spine', 1.3); R('Spine1', 1.22); R('Neck', .75); R('Head', .35);
      for (const [n, q] of [['Left', 1], ['Right', -1]]) { this.aim(n + 'UpLeg', n + 'Leg', [q * .16, -.02, -1]); this.aim(n + 'Leg', n + 'Foot', [q * .05, q > 0 ? .34 : .12, -1]); R(n + 'Foot', 1.9, q * .2); }
      const d = kind == 'dive'; this.ik('Left', at(.2, d ? .3 : .13, 1.25), dir(1, .2, -.1)); this.ik('Right', at(-.24, d ? .12 : .16, d ? .75 : 1.2), dir(-1, .2, -.1));
    } else {
      const h = kind == 'hook', t = h ? .34 : 0; R('Hips', -.95, t, h ? -.3 : -.1); R('LowerBack', -.9, t); R('Spine', -.78, t); R('Spine1', -.62, t); R('Neck', -.2, t * .4); R('Head', .08, 0);
      this.aim('RightUpLeg', 'RightLeg', [h ? .12 : -.08, .1, 1]); this.aim('RightLeg', 'RightFoot', [h ? .28 : .02, -.1, 1]); R('RightFoot', -.75, 0); // 뻗은 다리
      this.aim('LeftUpLeg', 'LeftLeg', h ? [.75, .02, .66] : [.5, .02, .86]); this.aim('LeftLeg', 'LeftFoot', h ? [-.1, -.04, -1] : [-1, -.06, -.12]); R('LeftFoot', -.3, h ? .8 : -1.2); // 접은 다리
      this.ik('Left', at(.42, .1, -.42), dir(.6, .4, -1)); this.ik('Right', at(-.52, .86, -.18), dir(-1, -.3, -.4));
    }
    if (tch && w > 0) this.touch(tch, prone, w, k, kind);
    this.fin('slide' + kind, clk, { mitt: kind == 'dive' ? mitt : null, reach, lean: .4 });
  }
  /** 뻗은 발바닥이나 손바닥이 베이스의 정해진 점에 정확히 닿게 몸을 옮기고 팔다리를 맞춘다. 닿은 뒤에는 그 점에 붙어 있고 몸만 조금 밀려든다 */
  touch(o, prone, w0, k, kind) {
    const G = this.g, m = v => V(v.x * k, v.y, v.z), p = m(o.p), d = m(o.d), n = m(o.n), w = o.w, H = this.wp('Hips'), kk = this.kk, UP = V(0, 1, 0), Q = (a, b, c = 0) => new T.Quaternion().setFromEuler(new T.Euler(a, b, c, 'YXZ')), yw = Math.atan2(d.x, d.z);
    if (prone) {
      const palm = this.post(this.palm('Left'), H), dx = p.x - palm.x + d.x * (.05 + o.in), dz = p.z - palm.z + d.z * (.05 + o.in); G.position.x += dx * w; G.position.z += dz * w; G.updateMatrixWorld(true);
      const q = Q(.12, yw), gp = V(...(KIT.meta[this.kind]?.Left || KIT.meta.pitcher.Left).grip); for (const [s, z] of [['Left', 0], ['Right', 1]]) { const t = p.clone().addScaledVector(n, z ? (n.dot(V(1, 0, 0).applyQuaternion(G.quaternion)) > 0 ? -.2 : .2) : 0).addScaledVector(d, z ? -.06 : 0).setY(z ? .05 : p.y + .035), h = this.wp(s + 'Hand'), g = gp.clone(); if (z) g.x = -g.x; this.ik(s, h.lerp(this.pre(t).sub(g.setY(0).applyQuaternion(q).multiplyScalar(.6)), w), V(z ? -1 : 1, .5, -.1).applyQuaternion(G.quaternion)); this.setWQ(s + 'Hand', this.wq(s + 'Hand').slerp(q, w)); } return;
    }
    const L = (this.rest.RightLeg.length() + this.rest.RightFoot.length()) * kk * .965 - o.in, at = p.clone().addScaledVector(d, o.flat ? 0 : -.088).setY(p.y + .095), J = this.post(this.wp('RightUpLeg'), H), lat = Math.min(o.lat, L * .8), want = at.clone().addScaledVector(d, -Math.sqrt(Math.max(.04, L * L - lat * lat - (J.y - at.y) ** 2))).addScaledVector(n, lat); // 엉덩이 관절이 있어야 할 자리
    // 옆으로 맞추는 몫은 미끄러지기 시작할 때 이미 끝내 둔다. 베이스 앞에서 몸이나 다리가 옆으로 꺾이지 않고 일자로 들어간다
    const sx = d.z, sz = -d.x, side = (a, b) => (a.x - b.x) * sx + (a.z - b.z) * sz, e = (w0 - w) * side(want, J); G.position.x += (want.x - J.x) * w + sx * e; G.position.z += (want.z - J.z) * w + sz * e; G.updateMatrixWorld(true); const H2 = this.wp('Hips'), f = this.post(this.wp('RightFoot'), H2); f.y = lerp(f.y, .105, w0); { const e2 = (w0 - w) * side(at, f); f.lerp(at, w); f.x += sx * e2; f.z += sz * e2; } // 닿기 전에는 뒤꿈치가 땅을 스치며 간다
    this.leg('Right', this.pre(f, H2), UP.clone().addScaledVector(n, .25)); const dir = this.wp('RightFoot').sub(this.wp('RightUpLeg')); this.setWQ('RightFoot', Q(o.flat ? -.9 : -1.25, lerp(Math.atan2(dir.x, dir.z), yw, w0)));
  }
  /** 엎드렸다가 한쪽 무릎을 짚고 일어나는 자세. u: 0 무릎 꿇음 ~ 1 거의 섬 */
  kneelAt(x, z, yaw, u, clk, y = 0) {
    const k = this.mir ? -1 : 1, G = this.g; this.enter(); G.position.set(x * k, y, z); G.rotation.set(0, yaw * k, 0); G.updateMatrixWorld(true); this.reset(); this.b.Hips.position.set(0, .3, 0); G.updateMatrixWorld(true);
    const R = (n, x, y = 0) => this.setWQ(n, G.getWorldQuaternion(new T.Quaternion()).multiply(new T.Quaternion().setFromEuler(new T.Euler(x, y, 0)))), at = (a, b, c) => G.localToWorld(V(a, b, c)), dir = (a, b, c) => V(a, b, c).applyQuaternion(G.quaternion);
    R('Hips', lerp(.4, .25, u)); R('LowerBack', lerp(.62, .4, u)); R('Spine', lerp(.72, .45, u)); R('Spine1', lerp(.72, .45, u)); R('Neck', .2); R('Head', 0);
    this.aim('LeftUpLeg', 'LeftLeg', [.24, lerp(-.12, -.6, u), 1]); this.aim('LeftLeg', 'LeftFoot', [.02, -1, lerp(-.12, -.4, u)]); R('LeftFoot', 0, .15); // 앞발은 딛고
    this.aim('RightUpLeg', 'RightLeg', [-.16, -1, lerp(-.12, .1, u)]); this.aim('RightLeg', 'RightFoot', [-.02, lerp(-.12, -.85, u), -1]); R('RightFoot', lerp(1.25, .5, u)); // 뒷무릎은 땅에
    this.b.Hips.position.y = 0; G.updateMatrixWorld(true); this.ground(); this.ik('Left', at(.26, lerp(.58, .7, u), .5), dir(1, -.4, -.2)); this.ik('Right', at(-.3, lerp(.2, .62, u), .42), dir(-1, .1, -.4)); this.fin('kneel', clk);
  }
  /** 발이나 무릎이 땅 밑이면 그만큼 골반을 들어 올린다 */
  ground() { let d = 0; for (const [n, h] of [['LeftFoot', .1], ['RightFoot', .1], ['LeftLeg', .07], ['RightLeg', .07]]) d = Math.max(d, this.g.position.y + h - this.wp(n).y); if (d > .001) { this.b.Hips.position.y += d; this.g.updateMatrixWorld(true); } }
  /** 자세 종류가 바뀌면 직전 자세와의 차이만 떼어 두었다가 서서히 지운다. 새 동작은 처음부터 제 속도로 움직이므로 뚝 끊기지 않는다. clk가 없으면 바로 바꾼다 */
  settle(mode, clk, rc = 0) {
    const B = this.b, S = this.sv ??= { q: Object.fromEntries(Object.keys(B).map(k => [k, new T.Quaternion()])), o: Object.fromEntries(Object.keys(B).map(k => [k, new T.Quaternion()])), m: null, c: null, n: 0 }, now = performance.now(), gap = clk == null ? 9 : S.c != null ? clk - S.c : (now - S.n) / 1000; if (clk == null || gap < 0 || gap >= .2 || !S.m) { S.on = 0; return; }
    if (S.m != mode) {
      const h = this.wp('Hips'), Z = rc && S.rc && S[rc] || S; S.on = 1; S.t = 0; S.lo = /^slide|kneel/.test(S.m); S.d = S.lo ? .36 : /^slide/.test(mode) ? .2 : mode == 'throw' || mode == 'leap' || S.m == 'run' && mode == 'bag' ? .22 : .3; S.oy = Z.y - B.Hips.position.y; { const g = Z == S && gap < .1 ? gap : 0; S.ox = Z.hx + (S.vx || 0) * g - h.x; S.oz = Z.hz + (S.vz || 0) * g - h.z; } /* 달리던 빠르기 그대로 이어야 한 프레임 멈칫하지 않는다 */ if (Math.hypot(S.ox, S.oz) > 1.6) S.ox = S.oz = 0;
      const yw = _q2.setFromAxisAngle(_a.set(0, 1, 0), (S.yw ?? this.g.rotation.y) - this.g.rotation.y); for (const k in B) { const o = S.o[k].copy(B[k].quaternion).invert().premultiply(Z.q[k]); if (k == 'Hips') o.premultiply(yw); if (o.w < 0) o.set(-o.x, -o.y, -o.z, -o.w); }
    }
    if (!S.on) return; S.t += gap; const u = clamp(S.t / S.d, 0, 1), w = 1 - u * u * u * (u * (u * 6 - 15) + 10); if (w <= 0) { S.on = 0; return; }
    for (const k in B) B[k].quaternion.premultiply(_q.identity().slerp(S.o[k], w)); B.Hips.position.y += S.oy * w; this.g.position.x += S.ox * w; this.g.position.z += S.oz * w; this.g.updateMatrixWorld(true); if (S.lo && !mode.startsWith('slide')) this.ground();
  }
  /** 골반이 보는 방향(월드) */
  face() { const f = V(0, 0, 1).applyQuaternion(this.b.Hips.getWorldQuaternion(new T.Quaternion())); return Math.atan2(f.x, f.z); }
  /** 화면에 나온 마지막 자세를 기억한다 */
  store(mode, clk) {
    const B = this.b, S = this.sv; if (!S) return; const h = this.wp('Hips'), dt = clk != null && S.c != null ? clk - S.c : 0; if (dt > .001 && dt < .1) { const x = (h.x - S.hx) / dt, z = (h.z - S.hz) / dt, k = Math.min(1, 10 / Math.max(.01, Math.hypot(x, z))); S.vx = x * k; S.vz = z * k; } else if (dt) S.vx = S.vz = 0; S.y = B.Hips.position.y; S.yw = this.g.rotation.y; S.hx = h.x; S.hz = h.z; S.m = mode; S.c = clk ?? null; S.n = performance.now(); for (const k in B) S.q[k].copy(B[k].quaternion);
    S.fw = ['LeftFoot', 'RightFoot'].map(n => { const p = this.post(this.wp(n), h), f = V(0, 0, 1).applyQuaternion(this.wq(n)); return { x: p.x, y: p.y, z: p.z, a: Math.atan2(f.x, f.z) }; });
  }
  pose(clip, t, clip2, w = 0, t2 = 0) {
    for (const k in this.act) { const a = this.act[k]; a.setEffectiveWeight(k == clip ? 1 - w : k == clip2 ? w : 0); a.time = k == clip ? t : k == clip2 ? t2 : 0; }
    // 믹서는 값이 그대로면 뼈를 다시 쓰지 않는다. IK로 고친 자세가 누적되지 않게 원본을 되돌린 뒤 갱신
    if (this.clean) for (const k in this.clean) { this.b[k].quaternion.copy(this.clean[k].q); this.b[k].position.copy(this.clean[k].p); }
    this.mix.update(0); this.clean ??= Object.fromEntries(Object.keys(this.b).map(k => [k, { q: new T.Quaternion(), p: V() }]));
    for (const k in this.clean) { this.clean[k].q.copy(this.b[k].quaternion); this.clean[k].p.copy(this.b[k].position); }
    this.clip = clip; this.t = t; this.g.updateMatrixWorld(true);
  }
  wp(n, o = V()) { return this.b[n].getWorldPosition(o); }
  wq(n, o = new T.Quaternion()) { return this.b[n].getWorldQuaternion(o); }
  setWQ(n, q) { const b = this.b[n]; b.parent.getWorldQuaternion(_q2).invert(); b.quaternion.copy(_q2.multiply(q)); b.updateMatrixWorld(true); }
  /** 뼈가 로컬(선수 기준) dir 방향을 보게 */
  aim(n, child, dir, yaw = 0) {
    _a.copy(this.rest[child]).normalize(); _q.setFromUnitVectors(_a, _b.set(...dir).normalize());
    if (yaw) _q.multiply(new T.Quaternion().setFromAxisAngle(_a, yaw));
    this.setWQ(n, this.g.getWorldQuaternion(new T.Quaternion()).multiply(_q));
  }
  ik(side, target, pole) { this.limb(side + 'Arm', side + 'ForeArm', side + 'Hand', target, pole); }
  leg(side, target, pole) { this.limb(side + 'UpLeg', side + 'Leg', side + 'Foot', target, pole); }
  limb(A, F, H, target, pole) {
    const a = this.wp(A), e = this.wp(F), h = this.wp(H);
    const l1 = this.rest[F].length(), l2 = this.rest[H].length(), to = target.clone().sub(a), d = clamp(to.length(), .08, l1 + l2 - .004); to.normalize();
    const p = (pole ? pole.clone() : e.clone().sub(a)); p.addScaledVector(to, -p.dot(to)); if (p.lengthSq() < 1e-6) p.set(0, -1, 0).addScaledVector(to, to.y); p.normalize();
    const c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), s = Math.sqrt(Math.max(0, 1 - c * c)), ne = a.clone().addScaledVector(to, l1 * c).addScaledVector(p, l1 * s), nh = a.clone().addScaledVector(to, d);
    const r = (n, from, dir) => this.setWQ(n, new T.Quaternion().setFromUnitVectors(from.normalize(), dir.normalize()).multiply(this.wq(n)));
    r(A, e.sub(a), ne.clone().sub(a)); const h2 = this.wp(H), e2 = this.wp(F); r(F, h2.sub(e2), nh.sub(e2));
  }
  /** 주먹이 axis 방향 막대를 쥐게: grip은 막대 위의 점 */
  hold(side, grip, axis, w = 1) {
    const m = KIT.meta[this.kind][side], ax = V(...m.axis), up = V(...m.up), cur = this.wp(side + 'Hand');
    const el = this.wp(side + 'ForeArm'), dir = grip.clone().sub(el); dir.addScaledVector(axis, -dir.dot(axis)).normalize();
    const B = (x, y) => { const z = V().crossVectors(x, y); return new T.Matrix4().makeBasis(x, y, z); };
    const q = new T.Quaternion().setFromRotationMatrix(B(axis.clone(), dir).multiply(B(ax, up).transpose()));
    const wr = grip.clone().sub(V(...m.grip).applyQuaternion(q)); this.ik(side, cur.lerp(wr, w)); this.setWQ(side + 'Hand', this.wq(side + 'Hand').slerp(q, w));
  }
  palm(side) { const m = KIT.meta[this.kind]?.[side] || KIT.meta.pitcher[side]; return V(...m.grip).applyMatrix4(this.b[side + 'Hand'].matrixWorld); }
  reset() { for (const k in this.b) this.b[k].quaternion.identity(); }
  /** 포수 앉은 자세. mitt: 미트를 보낼 월드 좌표 */
  crouch(mitt, sway = 0) {
    this.reset(); this.b.Hips.position.set(0, .47 + sway, -.05); this.g.updateMatrixWorld(true);
    const R = (n, x, y = 0, z = 0) => this.setWQ(n, this.g.getWorldQuaternion(new T.Quaternion()).multiply(new T.Quaternion().setFromEuler(new T.Euler(x, y, z))));
    R('Hips', .15); R('LowerBack', .32); R('Spine', .42); R('Spine1', .46); R('Neck', .2); R('Head', 0);
    for (const [s, k] of [['Left', 1], ['Right', -1]]) { this.aim(s + 'UpLeg', s + 'Leg', [k * .62, .02, .78]); this.aim(s + 'Leg', s + 'Foot', [-k * .02, -.80, -.56]); R(s + 'Foot', 0, k * .5); }
    this.ik('Left', mitt, V(1, -.6, 0).applyQuaternion(this.g.quaternion)); const f = V(0, .15, 1).applyQuaternion(this.g.quaternion);
    const mq = this.g.getWorldQuaternion(new T.Quaternion()).multiply(new T.Quaternion().setFromEuler(new T.Euler(-1.5, .2, -.2))), mw = mitt.clone().sub(V(...KIT.meta.pitcher.Left.grip).applyQuaternion(mq)); this.ik('Left', mw, V(1, -.6, 0).applyQuaternion(this.g.quaternion)); this.setWQ('LeftHand', mq); // 공이 손목이 아니라 미트 안으로 들어오게
    this.ik('Right', this.g.localToWorld(V(-.34, .42, .12)), V(-1, 0, -.4).applyQuaternion(this.g.quaternion));
  }
  /** 수비 준비 자세. h: 0 낮춤 ~ 1 선 자세 */
  ready(sway = 0, h = 0) {
    this.reset(); this.b.Hips.position.set(0, .74 + sway, lerp(-.12, 0, h)); this.g.updateMatrixWorld(true); const b = 1 - h * .86;
    const R = (n, x, y = 0) => this.setWQ(n, this.g.getWorldQuaternion(new T.Quaternion()).multiply(new T.Quaternion().setFromEuler(new T.Euler(x, y, 0))));
    R('Hips', .3 * b); R('LowerBack', .45 * b); R('Spine', .52 * b); R('Spine1', .55 * b); R('Neck', .25 * b); R('Head', .02);
    for (const [s, k] of [['Left', 1], ['Right', -1]]) { this.aim(s + 'UpLeg', s + 'Leg', [k * lerp(.34, .16, h), lerp(-.72, -1, h), lerp(.6, .16, h)]); this.aim(s + 'Leg', s + 'Foot', [k * .05, lerp(-.9, -1, h), lerp(-.42, -.14, h)]); R(s + 'Foot', 0, k * .3); }
    this.b.Hips.position.y += .1 + sway - (Math.min(this.wp('LeftFoot').y, this.wp('RightFoot').y) - this.g.position.y); this.g.updateMatrixWorld(true);
    for (const [s, k] of [['Left', 1], ['Right', -1]]) this.ik(s, this.g.localToWorld(V(k * .24, lerp(.62, .98, h), lerp(.42, .26, h))), V(k, -.3, -.4).applyQuaternion(this.g.quaternion));
  }
}

export function makeBat() {
  const p = [[0, 0], [.024, .002], [.025, .012], [.0145, .03], [.0135, .1], [.0135, .28], [.018, .42], [.027, .56], [.0325, .68], [.0325, .82], [.028, .846], [.012, .852], [0, .852]].map(a => new T.Vector2(...a));
  const g = new T.LatheGeometry(p, 24), c = document.createElement('canvas'); c.width = 64; c.height = 1024; const x = c.getContext('2d');
  x.fillStyle = '#c99a5f'; x.fillRect(0, 0, 64, 1024); for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(${90 + (i % 3) * 20},55,25,.${10 + i % 15})`; x.fillRect((i * 37) % 64, 0, 1, 1024); }
  x.fillStyle = '#1f1b1e'; x.fillRect(0, 640, 64, 384); x.fillStyle = '#b3202c'; x.fillRect(0, 628, 64, 12); x.fillRect(16, 200, 32, 110);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: t, roughness: .38 })); m.castShadow = true; m.frustumCulled = false; return m;
}
export function makeBall() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#f7f4ec'; g.fillRect(0, 0, 512, 256); g.lineWidth = 9; g.strokeStyle = '#c22630'; g.setLineDash([7, 5]);
  for (const s of [1, -1]) { g.beginPath(); for (let i = 0; i <= 512; i += 4) g.lineTo(i, 128 + s * 34 + Math.sin(i / 512 * Math.PI * 4) * 58); g.stroke(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(new T.SphereGeometry(.0375, 24, 16), new T.MeshStandardMaterial({ map: t, roughness: .55, emissive: '#fff', emissiveMap: t, emissiveIntensity: .35 })); m.castShadow = true; return m;
}

// ---- 스윙: 클립 시간(초) 기준
export const SW = { hold: .93, hit: 1.183, end: 2.45 };
/** 표의 점들을 끊김 없이 지나는 곡선(단조 3차). 첫 칸이 시간, 나머지가 값 */
const curve = tr => {
  const n = tr.length, D = tr[0].length - 1, m = tr.map(() => []); for (let c = 1; c <= D; c++) { const d = []; for (let i = 0; i < n - 1; i++) d.push((tr[i + 1][c] - tr[i][c]) / (tr[i + 1][0] - tr[i][0])); for (let i = 0; i < n; i++) { const a = d[i - 1], b = d[i]; m[i][c] = !i || i == n - 1 || a * b <= 0 ? 0 : 2 * a * b / (a + b); } }
  return t => { t = clamp(t, tr[0][0], tr[n - 1][0]); let i = 1; while (i < n - 1 && tr[i][0] < t) i++; const a = tr[i - 1], b = tr[i], h = b[0] - a[0], u = (t - a[0]) / h, v = 1 - u, o = []; for (let c = 1; c <= D; c++) o.push(a[c] * v * v * (1 + 2 * u) + b[c] * u * u * (3 - 2 * u) + h * (m[i - 1][c] * u * v * v - m[i][c] * u * u * v)); return o; };
};
// 배트 방위(뒤 0 → 플레이트 90 → 투수 180)는 맞는 순간 가장 빠르게 돈다. 높이각은 스윙마다 들어오는 길과 빠지는 길이 다르다
const TH = [[0, -38], [.93, -43], [1, -37], [1.05, -19], [1.1, 12], [1.14, 46], [1.183, 90], [1.22, 134], [1.26, 182], [1.3, 226], [1.35, 270], [1.4, 299], [1.5, 326], [1.7, 338]], BATDIR = Object.fromEntries(Object.entries({
  contact: [60, 46, 37, 22, 2, -13, -23, -21, -9, 7, 22, 31, 34, 27], upper: [60, 44, 28, 8, -13, -23, -25, -14, 6, 27, 45, 54, 52, 38], down: [60, 56, 48, 34, 15, -4, -19, -26, -22, -9, 6, 16, 22, 20]
}).map(([k, e]) => [k, curve(TH.map((a, i) => [...a, e[i]]))]));
/** 맞힌 뒤 두 손이 지나는 길: 가슴 기준 [왼쪽, 앞, 위](m). 앞으로 뻗었다가 앞쪽 어깨 위로 감긴다 */
const FOLLOW = curve([[1.183, -.09, .46, -.16], [1.22, .04, .5, -.09], [1.26, .11, .47, 0], [1.3, .155, .42, .06], [1.35, .2, .34, .09], [1.4, .225, .28, .1], [1.5, .235, .235, .1], [1.7, .225, .225, .08]]);
const ss = T.MathUtils.smoothstep;
const BAR = .67;
/** 빠던. 우타 기준이고 좌타는 거울상. k: [초, 왼손 x·y·z, 배트 끝이 향하는 쪽 x·y·z] 몸 기준(왼쪽·위·앞, m), r: 놓는 때, v: 놓을 때 배트의 빠르기, rev: 도는 바퀴 수
 *  how: over 세로로 돈다, flat 눕혀서 팽이처럼, fall 매달려 있다 그대로 떨어진다. h: 오른손이 지나는 길 */
export const FLIPS = {
  high: { r: .92, v: [.5, 6.6, .9], rev: 2.5, how: 'over', k: [[.36, .36, 1.12, .34, .15, .96, .1], [.68, .42, .78, .16, .3, .5, .8], [.92, .36, 1.42, .5, .1, .75, .65], [1.1, .4, 1.86, .3, .1, .9, .3], [1.7, .46, 1.7, .12, .1, .9, .3], [2.3, .34, 1.05, .2, 0, 1, 0]], h: [[.4, -.36, .98, .2], [1.1, -.55, 1.12, .16], [1.7, -.5, 1.3, .14], [2.3, -.3, 1, .2]] },
  flat: { r: .86, v: [3.4, 2.7, .4], rev: 1.8, how: 'flat', k: [[.34, .02, 1.28, .46, -.5, .82, .2], [.62, .1, 1.12, .5, -.9, .35, .3], [.86, .52, 1.14, .4, .55, .2, .8], [1.04, .74, 1.22, .06, .95, .2, -.1], [1.5, .62, 1.08, .04, .95, .2, -.1], [2, .32, 1, .2, 0, 1, 0]], h: [[.4, -.34, 1.02, .22], [2, -.28, .98, .24]] },
  drop: { r: 1.12, v: [0, 0, 0], rev: 0, how: 'fall', k: [[.3, .3, 1.35, .42, .3, .9, .2], [.62, .3, 1.5, .62, .35, .1, .9], [.9, .24, 1.5, .68, .06, -.99, .1], [1.12, .24, 1.5, .68, .02, -1, .04], [1.55, .25, 1.5, .67, 0, -1, 0], [2.1, .32, 1, .22, 0, -1, 0]], h: [[.4, -.34, 1, .22], [2, -.28, .98, .24]] },
  back: { r: .84, v: [.35, 4.1, -1.7], rev: 1.5, how: 'over', k: [[.3, .34, 1.12, .4, .1, .8, .6], [.58, .4, 1.02, .34, .1, .55, .8], [.84, .34, 1.62, .1, .05, .9, -.45], [1, .33, 1.8, -.1, 0, .5, -.9], [1.45, .4, 1.5, .1, 0, .5, -.9], [1.95, .32, 1, .22, 0, 1, 0]], h: [[.4, -.32, .96, .22], [2, -.28, .98, .24]] },
  point: { r: 1.5, v: [1.3, 1.5, -.5], rev: 1.1, how: 'flat', k: [[.34, .3, 1.35, .46, .1, .8, .6], [.62, .22, 1.46, .62, .02, .44, .9], [1.12, .22, 1.48, .63, .02, .46, .89], [1.32, .42, 1.18, .44, .5, .3, .8], [1.5, .58, 1.02, .16, .9, .1, .3], [1.66, .64, 1.04, .02, .9, .1, -.2], [2.2, .32, 1, .2, 0, 1, 0]], h: [[.4, -.34, 1, .22], [2, -.28, .98, .24]] }
};
export class Batter extends Actor {
  constructor(team) { super('batter', team); this.bat = makeBat(); this.root.add(this.bat); this.type = 'contact'; this.aimPt = V(0, .75, .3); this.bunt = 0; this.homes = {}; }
  /** 타격폼 교체. st: 손 위치, 배트 각, 한 손 마무리, 배트 흔들기 */
  setForm(form, st = {}) {
    this.st = { th: 0, el: 0, hands: [0, 0, 0], one: 0, wag: 1, ...st }; this.sc = 's_' + form;
    if (!this.homes[form]) { this.enter(); this.g.position.set(0, 0, 0); this.g.rotation.set(0, 0, 0); this.pose(this.sc, SW.hit); const h = this.palm('Left').add(this.palm('Right')).multiplyScalar(.5); this.homes[form] = V(-(h.x - BAR), 0, .3 - h.z); this.exit(); }
    this.home = this.homes[form]; this.g.position.copy(this.home);
  }
  /** 타석에서의 월드 x 부호 (우타 +1, 좌타 -1) */
  get side() { return this.mir ? -1 : 1; }
  /** rc: 달리기와 이어질 때 쓰는 시계(치고 나서 흐른 초) */
  swing(t, load = 0, clock = 0, rc = null) { this.enter(); this._swing(t, load, clock); this.settle('swing', null); this.store('swing', rc); this.exit(); }
  /** 배트를 놓고 달린다. 손에서 떠난 배트는 돌면서 떨어져 그 자리에 남는다. 땅에 닿는 순간 true */
  drop(t) {
    const R = this.root; if (!this.dropped) { this.dropped = true; const p = R.localToWorld(this.bat.position.clone()), d = V(0, 1, 0).applyQuaternion(this.bat.quaternion); d.x *= this.side; const k = this.side; this.toss = { t, p, q: new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d), e: V((this.home.x + .42) * k, .034, this.home.z - .62), d: V(.62 * k, 0, -.78).normalize() }; this.toss.q2 = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), this.toss.d); }
    const o = this.toss, T_ = .48, x = clamp((t - o.t) / T_, 0, 1), w = _a.copy(o.p).lerp(o.e, x); w.y = o.p.y + (o.e.y - o.p.y + 4.9 * T_ * T_) * x - 4.9 * T_ * T_ * x * x; R.updateMatrixWorld(true); const q = o.q.clone().slerp(o.q2, x * x * (3 - 2 * x)), d = V(0, 1, 0).applyQuaternion(q); d.x *= this.side; // 몸이 달려가도 배트는 월드에 붙어 있다
    this.bat.position.copy(R.worldToLocal(w)); this.bat.quaternion.setFromUnitVectors(V(0, 1, 0), d); if (x < 1 || o.end) return false; o.end = 1; return true;
  }
  /** 홈런 뒤의 빠던. 휘두른 자세(u=0)에서 몸을 세워 타구를 지켜보다 방망이를 놓는다. 놓은 뒤의 방망이는 fly()가 맡는다. 바닥에 닿는 순간 true */
  flip(u, kind, look, clk) {
    const F = FLIPS[kind], k = this.side, G = this.g, S = T.MathUtils.smoothstep; this.enter(); if (!this.fp) { const v = this.sv; this.fp = { k: kind, x: v?.hx ?? this.home.x, z: v?.hz ?? this.home.z }; }
    const f = this.fp, yw = clamp(Math.atan2(look.x * k - f.x, Math.max(6, look.z - f.z)), -.6, .6) * .8; G.position.set(f.x, 0, f.z); G.rotation.set(0, yw, 0); G.updateMatrixWorld(true); this.ready(Math.sin(clk * 1.9) * .003, .97);
    this.settle('flip', clk); this.lk = look; this.gaze(clk); this.lk = null; this.feet(clk); G.updateMatrixWorld(true);
    if (!f.L) { const g = G.worldToLocal(this.fz.g.clone()), d = this.fz.D.clone().applyQuaternion(G.quaternion.clone().invert()), r = G.worldToLocal(this.wp('RightHand')); f.L = curve([[0, ...g.toArray(), ...d.toArray()], ...F.k]); f.R = curve([[0, ...r.toArray()], ...F.h]); }
    const q = f.L(u), D = V(q[3], q[4], q[5]).normalize().applyQuaternion(G.quaternion), g = G.localToWorld(V(q[0], q[1], q[2])), dir = (x, y, z) => V(x, y, z).applyQuaternion(G.quaternion), w = S(u, F.r, F.r + .16);
    this.ik('Right', G.localToWorld(V(...f.R(u))), dir(-1, -.7, -.35)); this.ik('Left', g, dir(.9, -.8, -.3)); if (w < 1) { this._reach1(g, D); this.hold('Left', g.clone().addScaledVector(D, .06), D, 1 - w); if (!f.o) { this.bat.position.copy(g); this.bat.quaternion.setFromUnitVectors(V(0, 1, 0), D); } }
    this.store('flip', clk); this.exit(); const R = this.root;
    if (u < F.r) { const d = D.clone(); d.x *= k; f.w = { p: R.localToWorld(this.bat.position.clone()), d }; return false; } return this.fly(u);
  }
  _reach1(g, D) { const sh = this.wp('LeftArm'), q = g.clone().addScaledVector(D, .06).sub(sh), o = q.length() - (this.rest.LeftForeArm.length() + this.rest.LeftHand.length() + .03); if (o > 0) g.addScaledVector(q.normalize(), -o); }
  /** 손을 떠난 배트: 돌면서 날아가 바닥에 눕고, 한 번 튀었다 멈춘다. u: 빠던을 시작한 뒤 흐른 초 */
  fly(u) {
    const f = this.fp, F = FLIPS[f.k], k = this.side, R = this.root, up = V(0, 1, 0), H = .034; if (!f.w) return false;
    if (!f.o) { const d = f.w.d, c = f.w.p.clone().addScaledVector(d, .42), v = V(F.v[0] * k, F.v[1], F.v[2]), T_ = (v.y + Math.sqrt(v.y * v.y + 19.6 * Math.max(.02, c.y - H))) / 9.8, a0 = Math.atan2(d.y, d.z); f.o = { t: F.r, c, v, d, T: T_, th: a0 + Math.PI * Math.round((F.rev * 2 * Math.PI - a0) / Math.PI), az: Math.atan2(d.x, d.z), el: Math.asin(clamp(d.y, -1, 1)) }; }
    const o = f.o, t = Math.max(0, u - o.t), x = Math.min(1, t / o.T), a = Math.max(0, t - o.T), s = clamp(a / .3, 0, 1), sl = (1 - Math.exp(-a * 5)) * .09, c = V(o.c.x + o.v.x * (Math.min(t, o.T) + sl), a ? H + .1 * 4 * s * (1 - s) * (F.how == 'fall' ? .5 : 1) : o.c.y + o.v.y * t - 4.9 * t * t, o.c.z + o.v.z * (Math.min(t, o.T) + sl));
    let d; if (F.how == 'over') d = o.d.clone().applyAxisAngle(V(1, 0, 0), o.th * x); else { const az = o.az + k * F.rev * 2 * Math.PI * x, el = o.el * (F.how == 'fall' ? 1 - x * x * x : 1 - x); d = V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); }
    if (a) { const h = Math.hypot(d.x, d.z) || 1, z = Math.atan2(d.x, d.z) + k * (1 - Math.exp(-a * 5)) * .35, e = .16 * Math.sin(Math.PI * s); d.set(Math.sin(z) * Math.cos(e), Math.sin(e), Math.cos(z) * Math.cos(e)); }
    R.updateMatrixWorld(true); const p = c.addScaledVector(d, -.42); f.e = p.clone(); this.bat.position.copy(R.worldToLocal(p)); d.x *= k; this.bat.quaternion.setFromUnitVectors(up, d); if (!a || f.hit) return false; f.hit = 1; return true;
  }
  /** 몸 자세와 두 손이 있을 자리. K: 이 공에 맞추려고 무릎·허리·손이 옮겨 간 만큼 */
  _body(t, load, wg, K) {
    const st = this.st, ws = 1 - ss(t, .9, 1.05), W = t < SW.hit ? ss(t, 1, SW.hit) : 1 - ss(t, SW.hit, 1.42), tb = t < 1.44 ? t : 1.44 + .1 * (1 - Math.exp(-(t - 1.44) / .1)), H = this.b.Hips; this.pose(this.sc, tb, 'bunt', this.bunt, .62);
    const dy = -K[0] * W - load * .025, dx = wg[0], rot = (n, x, y, z) => this.setWQ(n, _c4.setFromEuler(new T.Euler(x, y, z)).multiply(this.wq(n, _c5)));
    if (Math.abs(dy) + Math.abs(dx) > 1e-4) { const f = ['Left', 'Right'].map(n => [this.wp(n + 'Foot'), this.wq(n + 'Foot')]); H.position.y += dy; H.position.z += dx; this.g.updateMatrixWorld(true); ['Left', 'Right'].forEach((n, i) => { this.leg(n, f[i][0]); this.setWQ(n + 'Foot', f[i][1]); }); }
    const tl = (this.type == 'upper' ? -.13 : this.type == 'down' ? .1 : 0) * ss(t, .92, 1.16) * (1 - ss(t, 1.3, 1.5)) * (1 - this.bunt) + load * .05; for (const n of ['LowerBack', 'Spine']) rot(n, tl + K[2] * W * .5, wg[1] - load * .04, K[1] * W * .5);
    const l = this.palm('Left'), r = this.palm('Right'), G = l.clone().lerp(r, .4), a = this.wp('LeftArm'), b = this.wp('RightArm'), o = a.clone().add(b).multiplyScalar(.5), x = a.sub(b).setY(0).normalize(), z = V(x.z, 0, -x.x).negate(), fw = ss(t, SW.hit, 1.3); if (z.dot(V(-1, 0, 0).applyQuaternion(this.g.quaternion)) < 0 && t < 1.1) z.negate();
    if (fw > 0) { const f = FOLLOW(t), up = (this.type == 'upper' ? .09 : this.type == 'down' ? -.07 : 0) * ss(t, 1.22, 1.42); G.lerp(o.clone().addScaledVector(x, f[0]).addScaledVector(z, f[1]).add(V(0, f[2] + up, 0)), fw); }
    G.add(V(...st.hands).multiplyScalar(ws * (1 - this.bunt))).add(V(0, wg[2], wg[3])).add(V(K[3], K[4], K[5]).multiplyScalar(W)); return { G, l, r, ws, W };
  }
  /** 두 손이 모두 닿는 곳까지 그립을 몸 쪽으로 당긴다 */
  _reach(g, D, gl, gr) { for (let i = 0; i < 8; i++) for (const [n, d] of [['Left', gl], ['Right', gr]]) { const sh = this.wp(n + 'Arm'), q = g.clone().addScaledVector(D, d).sub(sh), o = q.length() - (this.rest[n + 'ForeArm'].length() + this.rest[n + 'Hand'].length() + .04); if (o > 0) g.addScaledVector(q.normalize(), -o); } return g; }
  /** 맞는 순간의 자세를 미리 풀어 둔다: 낮은 공은 무릎, 먼 공은 허리, 남는 거리는 손이 나눠 맡고, 배트 끝이 정확히 공을 지나게 각을 맞춘다. [무릎, 허리z, 허리x, 손xyz, 방위, 높이각] */
  _solve(aim) {
    const K = [0, 0, 0, 0, 0, 0, 0, 0], [t0, e0] = BATDIR[this.type](SW.hit), R = 180 / Math.PI, wg = [0, 0, 0, 0], ang = d => [Math.atan2(-d.x, -d.z) * R, Math.asin(clamp(d.y, -1, 1)) * R]; let G;
    for (let i = 0; i < 4; i++) {
      G = this._body(SW.hit, 0, wg, K).G; const el = Math.asin(clamp((aim.y - G.y) / BAR, -.66, .3)), g = aim.clone().addScaledVector(batDir(90 + (aim.z - G.z) * 40, el * R), -BAR), e = g.sub(G);
      if (i < 2) { K[0] = clamp(K[0] - e.y * .4, -.03, .11); K[1] = clamp(K[1] - e.x * -.8, -.3, .3); K[2] = clamp(K[2] + e.z * .8, -.2, .2); } else { K[3] += e.x; K[4] += e.y; K[5] += e.z; const l = Math.hypot(K[3], K[4], K[5]); if (l > .26) for (const j of [3, 4, 5]) K[j] *= .26 / l; }
    }
    G = this._body(SW.hit, 0, wg, K).G; let D = aim.clone().sub(G).normalize(); for (let i = 0; i < 4; i++) { const g = this._reach(G.clone().addScaledVector(D, -.12), D, .06, .155); D = aim.clone().sub(g).normalize(); } const [th, el] = ang(D); K[6] = clamp(th - t0, -40, 40); K[7] = clamp(el - e0, -34, 34); return K;
  }
  _swing(t, load, clock) {
    this.dropped = false; this.toss = this.fp = null; this.g.position.copy(this.home); this.g.rotation.y = 0; const st = this.st, aim = this.aimPt.clone(), B = this.b; aim.x *= this.side;
    const id = [this.sc, this.type, aim.x.toFixed(3), aim.y.toFixed(3), aim.z.toFixed(3)].join(); if (id != this.kid_) { const k = this._K || null; this.kid_ = id; this.K1 = this._solve(aim); this.K0 = k && t > 1 && t < SW.hit ? k : this.K1; this.kt = t; }
    const ku = this.K0 == this.K1 || t >= SW.hit ? 1 : ss(t, this.kt, SW.hit), K = this._K = this.K1.map((v, i) => lerp(this.K0[i], v, ku));
    // 타석에서 리듬 타기: 골반 → 가슴 → 손 → 배트 끝 순서로 같은 박자에 조금씩 늦게 따라온다
    const w0 = (1 - ss(t, .9, 1.05)) * (1 - load) * st.wag * (1 - this.bunt), p = clock * 2.7, wg = [Math.sin(p) * .012 * w0, Math.sin(p - .5) * .022 * w0, Math.cos(p - .9) * .01 * w0, Math.sin(p - .9) * .016 * w0], { G, l, r, ws, W } = this._body(t, load, wg, K);
    let [th, el] = BATDIR[this.type](t); th += (st.th - load * 10) * ws + K[6] * W + Math.sin(p - 1.5) * 6 * w0; el += st.el * ws + K[7] * W + Math.cos(p - 1.5) * 5 * w0; let D = batDir(th, el), g = G.addScaledVector(D, -.12), gl = .06, gr = .155;
    if (this.bunt) { const D2 = V(-.93, .22, .3).normalize(), g2 = l.clone().lerp(r, .5); g2.y = clamp(aim.y - .08, g2.y - .4, g2.y + .25); g2.z -= .06; g2.addScaledVector(D2, -.3); D.lerp(D2, this.bunt).normalize(); g.lerp(g2, this.bunt); gr = lerp(gr, .47, this.bunt); }
    this._eye(t, aim);
    // 앞 장면과 시간이 건너뛰면(스윙을 마치고 다시 준비할 때) 앞 자세에서 서서히 이어 간다
    const S = this.fz, jump = S && clock > S.c && clock - S.c < .25 && S.id == this.sc + this.who.id && t < S.t - .28; if (jump) this.mx = { q: S.q, y: S.y, g: S.g, D: S.D, c: S.c, off: S.off }; else if (S && (clock < S.c || clock - S.c >= .25 || S.id != this.sc + this.who.id)) this.mx = null;
    if (this.mx) { const u = clamp((clock - this.mx.c) / .6, 0, 1), w = 1 - u * u * u * (u * (u * 6 - 15) + 10), m = this.mx; m.w = w; if (w <= 0) this.mx = null; else { for (const k in B) B[k].quaternion.slerp(m.q[k], w); B.Hips.position.lerp(m.y, w); this.g.updateMatrixWorld(true); g.lerp(m.g, w); D.lerp(m.D, w).normalize(); } }
    this._reach(g, D, gl, gr); this.bat.position.copy(g); this.bat.quaternion.setFromUnitVectors(V(0, 1, 0), D);
    const off = lerp(st.one * ss(t, 1.3, 1.44), this.mx?.off || 0, this.mx?.w || 0); for (let i = 0; i < 2; i++) { this.hold('Left', g.clone().addScaledVector(D, gl), D); if (off < 1) this.hold('Right', g.clone().addScaledVector(D, gr), D, 1 - off); }
    this.barrel = g.clone().addScaledVector(D, BAR + .12); const F = this.fz ??= { q: Object.fromEntries(Object.keys(B).map(k => [k, new T.Quaternion()])), y: V(), g: V(), D: V() }; if (jump) F.q = Object.fromEntries(Object.keys(B).map(k => [k, new T.Quaternion()])), F.y = V(), F.g = V(), F.D = V();
    for (const k in B) F.q[k].copy(B[k].quaternion); F.y.copy(B.Hips.position); F.g.copy(g); F.D.copy(D); F.off = off; F.c = clock; F.t = t; F.id = this.sc + this.who.id;
  }
  /** 눈: 준비할 때는 투수, 휘두를 때는 맞는 자리, 치고 나서는 타구 쪽 */
  _eye(t, aim) {
    const h = this.wp('Head').add(V(0, .1, 0)), c = V(0, 0, 1).applyQuaternion(this.wq('Spine1')), k = ss(t, .96, 1.15) * (1 - ss(t, 1.3, 1.52)), to = V(0, 1.75, 16.5).sub(h).normalize().lerp(V(aim.x, aim.y, aim.z + .1).sub(h).normalize(), k), cy = Math.atan2(c.x, c.z), d = Math.atan2(to.x, to.z) - cy, y = cy + clamp(Math.atan2(Math.sin(d), Math.cos(d)), -1.5, 1.5), x = -clamp(Math.asin(clamp(to.y, -1, 1)), -.72, .3), w = 1 - this.bunt * .5;
    const Q = (x, y) => new T.Quaternion().setFromEuler(new T.Euler(x, y, 0, 'YXZ')); this.setWQ('Neck', this.wq('Neck').slerp(Q(x * .5 + .08, lerp(cy, y, .55)), .7 * w)); this.setWQ('Head', this.wq('Head').slerp(Q(x, y), .92 * w));
  }
}
/** 방위·높이각 → 배트가 뻗는 방향 */
const batDir = (th, el) => { const a = th * Math.PI / 180, e = el * Math.PI / 180; return V(-Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); };
// ---- 투구: 폼마다 릴리스 시점과 끝이 다르다
/** 주심: 포수 몸에서 글러브와 보호대를 빼고 검은 옷을 입힌다 */
export class Umpire extends Actor {
  constructor() { super('catcher', 'home'); const st = (c, r = .85) => new T.MeshStandardMaterial({ color: c, roughness: r, side: 2 }), suit = KIT.mat.home.suit.clone(), M = { cap: st('#14171a'), helmet: st('#14171a'), shoes: st('#101214', .5) }; suit.map = null; suit.color.set('#20262c'); this.g.traverse(o => { if (!o.isMesh) return; const n = o.userData.mat; if (n == 'glove' || n == 'armor') o.visible = false; else if (n == 'suit') o.material = suit; else if (M[n]) o.material = M[n]; }); this.c = null; }
  /** k: strike 스트라이크, k 삼진, foul 파울, safe 세이프, out 아웃 */
  call(k) { this.c = { k, t: 0 }; }
  pose(x, z, dt, t) {
    const c = this.c; let a = 0, h = .62; if (c) { c.t += dt; const L = { k: 1.5, strike: 1, foul: 1.2, safe: 1.3, out: 1.1 }[c.k]; a = T.MathUtils.smoothstep(c.t, 0, .13) * (1 - T.MathUtils.smoothstep(c.t, L - .25, L)); h = .62 * (1 - a); if (c.t > L) this.c = null; }
    this.standAt(x, z, 0, h, null, 0, 0, Math.sin(t * 1.3) * .006, t); if (a < .01) return; const side = (s, w, pole) => this.ik(s, this.wp(s + 'Hand').lerp(this.g.localToWorld(w), a), pole.applyQuaternion(this.g.quaternion)), p = c.k == 'k' ? Math.sin(Math.min(1, c.t / .3) * Math.PI) * .16 : 0;
    if (c.k == 'strike') side('Right', V(-.62, 1.52, .22), V(-.4, -1, 0)); else if (c.k == 'k' || c.k == 'out') side('Right', V(-.34 - p, 1.72 + p, .34), V(-1, -.2, 0)); else for (const [s, q] of [['Left', 1], ['Right', -1]]) side(s, c.k == 'foul' ? V(.34 * q, 1.95, .12) : V((.68 - .5 * Math.max(0, .16 - c.t) / .16) * q, 1.34, .26), V(q, -.5, -.2)); this.exit();
  }
}
export function setPitcher(a, team, p, rubber, h) {
  a.setPlayer(team, p, !!p.left); const f = KIT.meta.pitcher.forms[p.form]; a.form = { clip: 'p_' + p.form, rel: f.rel, end: f.end }; a.enter(); a.g.position.set(0, 0, 0); a.g.rotation.set(0, 0, 0);
  a.pose(a.form.clip, .05); const q = a.wp('RightToeBase'); a.pose(a.form.clip, f.rel + .125); const l = a.wp('LeftToeBase'), yaw = Math.PI - Math.atan2(l.x - q.x, l.z - q.z);
  q.applyAxisAngle(V(0, 1, 0), yaw); a.form.pos = V(-q.x, h, rubber - .12 - q.z); a.form.yaw = yaw; pitchPose(a, .05);
}
/** 달리는 동작에서 두 걸음(왼발·오른발)이 딱 한 번 도는 길이(초). 동작 끝의 남는 부분은 다음 바퀴 첫머리와 겹쳐 녹여서 이음매가 없다 */
const LOOP = .73;
export function pitchPose(a, t, clk) { a.enter(); a.g.position.copy(a.form.pos); a.g.rotation.set(0, a.form.yaw, 0); a.pose(a.form.clip, clamp(t, 0, a.form.end)); a.settle('pitch', clk ?? null); a.store('pitch', clk); a.exit(); }
