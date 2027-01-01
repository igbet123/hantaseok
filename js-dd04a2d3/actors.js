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
    const r = await fetch('assets-1d63c106/' + f); if (!r.ok) throw new Error(f + ' ' + r.status);
    const rd = r.body.getReader(), parts = [];
    for (; ;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got[i] += value.length; onProgress(Math.min(.98, got.reduce((a, b) => a + b) / total)); }
    return L.parseAsync(toGLB(JSON.parse(await new Blob(parts).text())), '');
  };
  const fc = loadFaces(), tl = new T.TextureLoader(), tx = (f, srgb = true) => tl.loadAsync('assets-1d63c106/' + f).then(t => { if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; });
  const [g, m, t] = await Promise.all([Promise.all(files.map(one)), Promise.all(['pitcher', 'batter'].map(n => fetch(`assets-1d63c106/${n}.meta.json`).then(r => r.json()))),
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
  const q = await fetch('assets-1d63c106/faces.json').then(r => { if (!r.ok) throw new Error('faces.json ' + r.status); return r.json(); }), b = new ArrayBuffer(q.split + q.i8.length), o = 0; FC.h = q.head; new Int16Array(b, 0, q.split / 2).set(q.i16); new Int8Array(b, q.split).set(q.i8); const n = FC.h.n * 3;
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
  const id = [kind, pic, eyes].join(); if (FC.geo[id]) return FC.geo[id]; const m = headMap(kind, src, eyes, J, nk), C = FC.h.cast[pic], d = C.D || FC.i8(C.d, FC.h.n * 3), B = FC.base[KBASE[kind] | 0], g = src.clone(), P = g.attributes.position = src.attributes.position.clone(), N = g.attributes.normal = src.attributes.normal.clone(), A = P.array;
  for (const k in src.attributes) if (k != 'position' && k != 'normal') g.attributes[k] = src.attributes[k]; g.index = src.index;
  for (let q = 0; q < m.V.length; q++) { const i = m.V[q] * 3; for (let c = 0; c < 3; c++) { let s = 0; for (let k = 0; k < 4; k++) { const j = m.I[q * 4 + k] * 3 + c; s += m.W[q * 4 + k] * (FC.mean[j] / 2000 + d[j] * C.s - B[j] / 2000); } A[i + c] += s * .1 * m.F[q]; } }
  const I = src.index.array, S = new Float32Array(P.count * 3); for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], ux = A[b] - A[a], uy = A[b + 1] - A[a + 1], uz = A[b + 2] - A[a + 2], vx = A[c] - A[a], vy = A[c + 1] - A[a + 1], vz = A[c + 2] - A[a + 2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; for (const v of [I[t], I[t + 1], I[t + 2]]) { const w = m.wd[v] * 3; S[w] += n[0]; S[w + 1] += n[1]; S[w + 2] += n[2]; } }
  for (const v of m.V) { const w = m.wd[v] * 3, l = Math.hypot(S[w], S[w + 1], S[w + 2]) || 1; N.setXYZ(v, S[w] / l, S[w + 1] / l, S[w + 2] / l); }
  if (!eyes) g.setAttribute('uv', FC.map['uv' + kind] ??= patchUV(src.attributes.uv)); return FC.geo[id] = g;
}
/** 안경 쓴 선수. 카드와 같은 가는 금속 테를 눈 위치에 맞춰 만든다 */
const SPEC = new Set([6, 16, 38, 81]), specM = new T.MeshStandardMaterial({ color: '#2a2627', roughness: .3, metalness: .5 }), lensM = new T.MeshStandardMaterial({ color: '#dfe9ef', roughness: .05, metalness: 0, transparent: true, opacity: .10, depthWrite: false });
function specs(pic) {
  const C = FC.h.cast[pic], n = FC.h.n, a = n - FC.h.ne, d = C.D || FC.i8(C.d, n * 3), at = i => V(...[0, 1, 2].map(c => FC.mean[i * 3 + c] / 2000 + d[i * 3 + c] * C.s)), E = [[], []], o = new T.Group(), R = .235; for (let i = a; i < n; i++) { const p = at(i); E[+(p.x > 0)].push(p); }
  const M = E.map(q => q.reduce((s, p) => s.add(p), V()).divideScalar(q.length)), zf = Math.max(...E.flat().map(p => p.z)) + .13; let side = 0; for (let i = 0; i < a; i++) { const p = at(i); if (Math.abs(p.y - M[0].y) < .14 && p.z > -.05 && p.z < .45) side = Math.max(side, Math.abs(p.x)); }
  const wire = (P, cyc) => { const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(P, cyc, 'centripetal'), cyc ? 36 : 20, .017, 5, cyc), specM); m.castShadow = true; o.add(m); };
  M.forEach((e, i) => { const s = i ? 1 : -1, ex = e.x * 1.06, xo = ex + s * R * 1.06, z = x => zf - .2 * Math.abs(x), p = Array.from({ length: 24 }, (_, k) => k / 24 * Math.PI * 2).map(t => V(ex + Math.cos(t) * R * 1.06, e.y - .03 + Math.sin(t) * R * .86, z(ex + Math.cos(t) * R)));
    wire(p, true); wire([V(xo, e.y + .02, z(xo)), V(s * (Math.abs(xo) + .05), e.y + .04, z(xo) - .10), V(s * (side + .03), e.y + .07, zf * .5), V(s * (side + .02), e.y + .05, .02)], false);
    const l = new T.Mesh(new T.CircleGeometry(R, 24), lensM); l.scale.set(1.04, .84, 1); l.position.set(ex, e.y - .03, z(ex)); l.rotation.y = s * .2; o.add(l); });
  const x1 = Math.abs(M[1].x * 1.06) - R * 1.06; wire([-1, -.5, 0, .5, 1].map(t => V(t * x1, M[0].y + .01 + .045 * (1 - t * t), zf - .2 * x1 + .02)), false); o.scale.setScalar(.1); return o;
}
const TL = new T.TextureLoader(), DOT = c => { const t = new T.DataTexture(new Uint8Array([...c, 255]), 1, 1); t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; };
/** 그림이 오기 전에는 비슷한 색 한 점으로 두고, 오면 바꿔 끼운다 */
const lazyMat = (f, dot, roughness, fl) => { const m = new T.MeshStandardMaterial({ map: DOT(dot), roughness }); TL.load(`assets-1d63c106/face/${f}.webp`, t => { t.colorSpace = T.SRGBColorSpace; t.flipY = fl; t.anisotropy = 4; t.needsUpdate = true; m.map = t; }); return m; };
const skinMat = pic => FC.sk[pic] ??= FC.h.cast[pic]?.tx != null ? skinMat(FC.h.cast[pic].tx) : lazyMat(String(pic).padStart(2, '0'), [176, 132, 106], .6, false);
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
  /** 야수 모델의 왼손은 글러브 속이라 없다: 오른손을 뒤집어 왼 손목에 단다 */
  lhand(o) {
    if (!this.lh) {
      const sk = o.skeleton, J = n => { const e = sk.boneInverses[sk.bones.findIndex(b => b.name == n)].elements; return V(-e[12], -e[13], -e[14]); }, R = J('RightHand'), P = o.geometry.attributes.position, U = o.geometry.attributes.uv, N = o.geometry.attributes.normal, I = o.geometry.index.array, p = [], u = [], n = [], x = R.x + .05;
      for (let i = 0; i < I.length; i += 3) if (P.getX(I[i]) < x && P.getX(I[i + 1]) < x && P.getX(I[i + 2]) < x) for (const k of [0, 2, 1]) { const v = I[i + k]; p.push(-(P.getX(v) - R.x), P.getY(v) - R.y, P.getZ(v) - R.z); u.push(U.getX(v), U.getY(v)); n.push(-N.getX(v), N.getY(v), N.getZ(v)); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); this.lh = new T.Mesh(g); this.lh.castShadow = true; this.b.LeftHand.add(this.lh);
    }
    this.lh.material = o.material;
  }
  /** 글러브를 벗은 모습(코치, 더그아웃) */
  bare(on) { this.g.traverse(o => { if (!o.isMesh) return; const n = o.userData.mat; if (n == 'skin' && on) this.lhand(o); if (n == 'glove') o.visible = !on; }); if (this.lh) this.lh.visible = !!on; }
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
    const k = this.mir ? -1 : 1, G = this.g, w = T.MathUtils.smoothstep(sp, .5, 2.8), B = this.b; this.squ = 0; this.enter(); G.position.set(0, 0, 0); G.rotation.set(0, yaw * k, 0); let q = null, hy = 0;
    if (w < 1) { G.updateMatrixWorld(true); this.ready(0, .5); q = {}; for (const n in B) q[n] = B[n].quaternion.clone(); hy = B.Hips.position.y; }
    { const u = ((c % 1) + 1) % 1; this.pose('run', u * LOOP, 'run2', 1 - T.MathUtils.smoothstep(u, 0, .3), (u + 1) * LOOP); } const amp = .09 * clamp(sp - 3.3, 0, 4.5) * (1 + this.way.b * .22); if (amp > .01) { const X = V(1, 0, 0).applyQuaternion(G.quaternion), F = V(0, 0, 1).applyQuaternion(G.quaternion); for (const n of ['Left', 'Right']) { const d = this.wp(n + 'Leg').sub(this.wp(n + 'UpLeg')), th = Math.atan2(d.dot(F), -d.y); this.setWQ(n + 'UpLeg', _c4.setFromAxisAngle(X, -th * amp).multiply(this.wq(n + 'UpLeg', _c5))); } }
    if (q) { for (const n in B) B[n].quaternion.slerp(q[n], 1 - w); B.Hips.position.y = lerp(hy, B.Hips.position.y, w); G.updateMatrixWorld(true); }
    this.gait(sp, yaw * k, clk, w); this.open(clk); const h = this.wp('Hips'); G.position.set(x * k - h.x, y, z - h.z); G.updateMatrixWorld(true); this.fin('run', clk, { mitt, reach });
  }
  /** 달리기에 힘을 싣는다: 튀어 나갈 때는 앞으로 숙이고, 멈출 때는 뒤로 버티고, 돌 때는 안쪽으로 기운다. 빠를수록 팔을 크게 젓는다. 숙이는 정도와 팔 크기는 사람마다 다르다 */
  gait(sp, yaw, clk, w) {
    const M = this.rs, dt = M && clk != null && clk > M.c ? clk - M.c : 0, W = this.way, G = this.g; let q = M; if (!M || clk == null || clk < M.c || dt > .12) q = this.rs = { c: clk ?? 0, sp, yaw, a: M && clk != null ? 0 : 0, r: 0 }; else if (dt > .001) { const d = Math.atan2(Math.sin(yaw - M.yaw), Math.cos(yaw - M.yaw)); q.a += (clamp((sp - M.sp) / dt, -14, 14) - q.a) * (1 - Math.exp(-dt * 7)); q.r += (clamp(d / dt, -5, 5) - q.r) * (1 - Math.exp(-dt * 8)); q.c = clk; q.sp = sp; q.yaw = yaw; }
    const X = V(1, 0, 0).applyQuaternion(G.quaternion), F = V(0, 0, 1).applyQuaternion(G.quaternion), v = T.MathUtils.smoothstep(sp, 3, 7), ln = (clamp(q.a * .035, -.2, .26) + v * .05 * (1 + W.c)) * w, rl = clamp(sp * q.r / 9.8 * .8, -.26, .26) * w, rot = (n, x, a) => this.setWQ(n, _c4.setFromAxisAngle(x, a).multiply(this.wq(n, _c5)));
    if (Math.abs(ln) + Math.abs(rl) > .002) { rot('Hips', X, ln * .7); rot('Hips', F, -rl); rot('Spine', X, ln * .5); rot('Neck', X, -ln * .8); rot('Neck', F, rl * .7); }
    const g = v * (.62 + W.a * .3) * w; for (const n of ['Left', 'Right']) { const d = this.wp(n + 'ForeArm').sub(this.wp(n + 'Arm')), th = Math.atan2(d.dot(F), -d.y); rot(n + 'Arm', X, -((th + .36) * g + .2 * v * w)); }
  }
  /** 뛰면서 가슴을 공 쪽으로 살짝 연다 */
  open(clk) {
    const S = this.sv, l = this.lk; let q = 0; if (!S || clk == null) return; if (l) { const h = this.wp('Hips'), a0 = Math.atan2(l.x * (this.mir ? -1 : 1) - h.x, l.z - h.z) - this.g.rotation.y, a = Math.atan2(Math.sin(a0), Math.cos(a0)), s = Math.abs(a) > 2.2 && S.sg ? S.sg : Math.sign(a); q = s * Math.min(.32 + .4 * (this.cw || 0), Math.abs(a) * .35); } // 몸은 뛰는 쪽을 보고 고개로 공을 쫓는다. 가슴까지 틀면 다리와 몸이 따로 논다. 등 뒤 공을 받는 순간(cw)에만 더 연다
   
    const dt = S.c != null ? clamp(clk - S.c, 0, .1) : 0; S.tw = S.m == 'run' ? lerp(S.tw ?? 0, q, 1 - Math.exp(-dt * 7)) : 0; if (Math.abs(S.tw) < .01) return; for (const [n, k] of [['LowerBack', .3], ['Spine', .35], ['Spine1', .35]]) this.setWQ(n, _c4.setFromAxisAngle(V(0, 1, 0), S.tw * k).multiply(this.wq(n, _c5)));
  }
  /** 던지는 자세. t=.65에서 공이 떠난다 */
  throwAt(x, z, yaw, t, y = 0, clk, how, pw = 1) {
    const k = this.mir ? -1 : 1; this.enter(); this.g.position.set(x * k, y, z); this.g.rotation.set(0, yaw * k, 0); if (how == 'flip') { this.g.updateMatrixWorld(true); this.flip(t); return this.fin('throw', clk); }
    const s = t - .65, q = .65 + lerp(s, WARP(s) + .02 * Math.exp(-s * s * 60), clamp(pw * 1.3, 0, 1)); this.pose('throw', clamp(q, 0, 1.2)); this.short(q); if (how == 'side') this.side(q); this.whip(s, pw); this.fin('throw', clk);
  }
  /** 사람마다 다른 버릇: 선수 얼굴 번호로 정해 늘 같다. -1 ~ 1 세 개 */
  get way() { const n = this.who?.pic ?? 0; if (this.wy?.n !== n) { const h = q => { const v = Math.sin(((typeof n == 'number' ? n : 7) + 1) * q) * 43758.5; return (v - Math.floor(v)) * 2 - 1; }; this.wy = { n, a: h(12.9), b: h(78.2), c: h(37.7) }; } return this.wy; }
  /** 서 있어도 숨을 쉬고 무게중심을 옮긴다. 발은 땅에 붙어 있다. w: 0 없음 ~ 1 */
  alive(T_, w) {
    if (w <= .01) return; const W = this.way, p = T_ * (1.05 + W.a * .2) + W.b * 9, br = Math.sin(T_ * (1.75 + W.c * .25) + W.a * 5), sh = Math.sin(p) * .7 + Math.sin(p * .43 + 1) * .5, G = this.g, X = V(1, 0, 0).applyQuaternion(G.quaternion), Z = V(0, 0, 1).applyQuaternion(G.quaternion), f = ['Left', 'Right'].map(n => [this.wp(n + 'Foot'), this.wq(n + 'Foot')]), rot = (n, x, a) => this.setWQ(n, _c4.setFromAxisAngle(x, a).multiply(this.wq(n, _c5)));
    G.position.addScaledVector(X, sh * .026 * w); this.b.Hips.position.y -= Math.abs(sh) * .006 * w; G.updateMatrixWorld(true); ['Left', 'Right'].forEach((n, i) => { this.leg(n, f[i][0]); this.setWQ(n + 'Foot', f[i][1]); });
    rot('LowerBack', Z, sh * .035 * w); rot('Spine1', X, -br * .022 * w); rot('Neck', X, br * .016 * w); for (const n of ['LeftShoulder', 'RightShoulder']) if (this.b[n]) rot(n, Z, (n[0] == 'L' ? 1 : -1) * br * .02 * w);
  }
  /** 감정: 팔과 몸통만 덧입힌다. em = {k, u 흐른 초, p 가리킬 곳}
   *  pump 주먹 불끈 · one 손가락으로 아웃 수 · glove 글러브 치기 · clap 손뼉 · point 동료 가리키기 · slump 고개 떨구기 */
  emote({ k, u, p }) {
    const E = EMO[k], S = T.MathUtils.smoothstep; if (!E || u <= 0 || u >= E.d) return; const w = S(u, 0, .22) * (1 - S(u, E.d - .35, E.d)), c = V(0, 0, 1).applyQuaternion(this.wq('Spine1')), yw = Math.atan2(c.x, c.z), Q = _c.set(0, 1, 0) && new T.Quaternion().setFromAxisAngle(_c, yw), dir = (x, y, z) => V(x, y, z).applyQuaternion(Q), X = dir(1, 0, 0), rot = (n, x, a) => this.setWQ(n, new T.Quaternion().setFromAxisAngle(x, a).multiply(this.wq(n)));
    const q = E.c(u), dn = (q[8] || 0) * w; if (dn) { const f = ['Left', 'Right'].map(n => [this.wp(n + 'Foot'), this.wq(n + 'Foot')]); this.b.Hips.position.y -= dn; this.g.updateMatrixWorld(true); ['Left', 'Right'].forEach((n, i) => { this.leg(n, f[i][0]); this.setWQ(n + 'Foot', f[i][1]); }); } rot('Spine', X, q[6] * w * .5); rot('Spine1', X, q[6] * w * .5); rot('Neck', X, q[7] * w * .45); rot('Head', X, q[7] * w * .55); if (q[9]) { const U = V(0, 1, 0), a = q[9] * w; rot('LowerBack', U, a * .3); rot('Spine', U, a * .35); rot('Spine1', U, a * .35); rot('Neck', U, -a * .45); rot('Head', U, -a * .45); }
    for (const [n, i, s] of [['Right', 0, -1], ['Left', 3, 1]]) { if (E.one == 1 && s > 0) continue; const o = this.wp(n + 'Arm'); let t = o.clone().add(dir(q[i], q[i + 1], q[i + 2])); if (k == 'point' && p && s < 0) { const d = V(p.x * (this.mir ? -1 : 1), p.y ?? 1.5, p.z).sub(o).normalize(); t = o.clone().addScaledVector(d, .52).lerp(o.clone().add(dir(q[0], q[1], q[2])), S(u, 1.0, 1.35)); } this.ik(n, this.wp(n + 'Hand').lerp(t, w), dir(s, ...E.el)); }
    if (!E.m) return 0; let i = 1; while (i < E.m.length - 1 && E.m[i][0] < u) i++; const [a, b] = [E.m[i - 1], E.m[i]]; return lerp(a[1], b[1], S(u, a[0], b[0]));
  }
  /** 입 벌리기 0~1. 턱을 귀밑을 축으로 내리고, 벌어진 틈은 어두운 입속으로 덮는다. 얼굴 모양은 선수끼리 같이 쓰므로 다물면 원래대로 돌려놓는다 */
  jaw(v) {
    let m; if (!v && !this.jv) return; this.g.traverse(o => { if (o.isSkinnedMesh && o.userData.mat == 'skin') m = o; }); if (!m || !this.jh) return; const put = (g, v) => {
      const P = g.attributes.position, d = g.userData, J = this.jh; if (!d.jw) { d.jw = []; let s = [9, 0, 0]; for (let i = 0; i < P.count; i++) { const x = (P.getX(i) - J[0]) * 10, y = (P.getY(i) - J[1]) * 10, z = (P.getZ(i) - J[2]) * 10; if (y < -.2 && y > -1.3 && z > .05 && Math.abs(x) < .95) { const w = ss(-y, .27, .34) * ss(z, .1, .62) * (1 - ss(Math.abs(x), .55, .95)); if (w > .001) d.jw.push([i, w, P.getY(i), P.getZ(i)]); } if (Math.abs(x) < .03 && y < -.2 && y > -.36 && z > .9) { const q = z + (Math.abs(y + .285) < .02 ? -.2 : 0); if (q < s[0]) s = [q, y, z]; } } d.seam = [-.285, 1.03]; }
      for (const [i, w, y, z] of d.jw) { const a = v * .3 * w, Y = y - J[1], Z = z - J[2] - .02, c = Math.cos(a), n = Math.sin(a); P.setY(i, J[1] + Y * c - Z * n); P.setZ(i, J[2] + .02 + Z * c + Y * n * .5); } P.needsUpdate = true; };
    if (this.jg && this.jg != m.geometry) put(this.jg, 0); this.jg = m.geometry; this.jv = v; put(m.geometry, v);
    if (!this.mo) { const n = 20, p = [0, 0, 0], c = [.012, .003, .003], I = [], C = (r, g, b) => c.push(r, g, b); for (const [k, q] of [[.8, [.018, .004, .004]], [1, [.075, .022, .018]]]) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, x = Math.cos(a) * k, y = Math.sin(a) * k; p.push(x, y, -.32 * x * x); C(...q); } for (let i = 0; i < n; i++) { const j = (i + 1) % n; I.push(0, 1 + i, 1 + j, 1 + i, 1 + n + i, 1 + n + j, 1 + i, 1 + n + j, 1 + j); }
      const t = p.length / 3; for (const [x, y] of [[-.62, .62], [.62, .62], [-.62, .36], [.62, .36], [0, .74], [0, .44]]) { p.push(x, y, .04 - .32 * x * x); C(.52, .49, .44); } I.push(t, t + 2, t + 5, t, t + 5, t + 4, t + 4, t + 5, t + 3, t + 4, t + 3, t + 1); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(I); g.computeVertexNormals(); this.mo = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: 2 })); this.b.Head.add(this.mo); }
    const M = this.mo; M.visible = v > .04; M.scale.set(.0225 - .003 * v, .0150 * v + .0005, .012); M.position.set(0, -.0282 - .0135 * v, .1040 - .002 * v); M.rotation.x = .2 * v;
  }
  /** 투구 하체: 엉덩이가 먼저 앞으로 나가며 낮아지고 앞발이 더 멀리 딛는다. 뒷발은 발판을 밀다가 끌려 나온다 */
  drive(s, D) {
    const S = T.MathUtils.smoothstep, w = S(s, -.52, -.14) * (1 - S(s, .85, 1.9)); if (w <= 0) return; const G = this.g, F = V(0, 0, 1).applyQuaternion(G.quaternion), dn = .075 * S(s, -.52, -.14) * (1 - S(s, .1, .55)), f = ['Left', 'Right'].map(n => [this.wp(n + 'Foot'), this.wq(n + 'Foot')]), kr = S(s, -.13, .16);
    f[0][0].addScaledVector(F, D * w).y -= .016 * w; f[1][0].addScaledVector(F, D * w * kr).y -= .016 * w * kr; G.position.addScaledVector(F, D * w); this.b.Hips.position.y -= dn; G.updateMatrixWorld(true); ['Left', 'Right'].forEach((n, i) => { this.leg(n, f[i][0]); this.setWQ(n + 'Foot', f[i][1]); });
  }
  /** 몸통의 꼬임과 팔의 채찍질을 더한다. s: 놓는 순간까지 남은 초(음수면 놓기 전), k: 힘 */
  whip(s, k = 1) {
    if (s <= -.36 || s >= .42 || k <= 0) return; const [L, R] = WHIP(s), h = this.wp('Hips'), ax = this.wp('Neck').sub(h).normalize(), tw = L * .5 * k, rot = (n, x, a) => this.setWQ(n, new T.Quaternion().setFromAxisAngle(x, a).multiply(this.wq(n)));
    const hd = this.wq('Head'), nk = this.wq('Neck'); for (const [n, p] of [['LowerBack', .25], ['Spine', .35], ['Spine1', .4]]) rot(n, ax, tw * p); this.setWQ('Neck', this.wq('Neck').slerp(nk, .7)); this.setWQ('Head', this.wq('Head').slerp(hd, .9)); // 눈은 목표에 둔 채 몸만 꼬인다
    const e = this.wp('RightForeArm'), u = e.clone().sub(this.wp('RightArm')).normalize(), f = this.wp('RightHand').sub(e), F = V(0, 0, 1).applyQuaternion(this.g.quaternion); f.addScaledVector(u, -f.dot(u)); if (f.lengthSq() < 1e-4) return; rot('RightArm', u, R * .85 * k * (u.clone().cross(f).dot(F) < 0 ? 1 : -1));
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
    const k = this.mir ? -1 : 1; this.enter(); this.g.position.set(x * k, y, z); this.g.rotation.set(0, yaw * k, 0); this.g.updateMatrixWorld(true); this.ready(sway, h); if (clk != null) this.alive(clk, 1 - reach); this.fin('stand', clk, { mitt, reach, feet: 1 });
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
    if (clk != null) this.alive(clk, lerp(1.7, .5, u) * (1 - .6 * reach)); // 송구를 기다리는 동안 굳어 있지 않게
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
    const R = o.mitt && o.reach > .01, st = R && /^(stand|run|leap)$/.test(mode); this.settle(mode, clk, st ? 'pa' : R ? 'pb' : 0); if (this.lk && clk != null && !mode.startsWith('slide') && mode != 'throw') this.gaze(clk, mode); else { if (this.sv) this.sv.gz = null; if (mode == 'throw') this.crane(this.wq('Head')); }
    if (R) this.snap('pa'); if (st) this.stepTo(o.mitt, o.reach, mode == 'leap' ? 0 : mode == 'run' ? .65 : 1); if (o.feet && clk != null) this.feet(clk); if (R) this.snap('pb'); this.sv && (this.sv.rc = R ? 1 : 0); if (this.em && /^(stand|bag)$/.test(mode)) this.emote(this.em); const hq = R && this.lk && /^(stand|bag|run)$/.test(mode) ? this.wq('Head') : null; if (R) this.mittTo(o.mitt, o.reach, o.lean, mode == 'leap' ? 1 : mode == 'slidedive' ? 2 : 0, o.two ?? (mode == 'run' ? .75 : .92), mode == 'stand'); if (hq) this.crane(hq, 1.3, 1, .72, lerp(.56, 1, o.reach)); /* 허리를 굽혀도 눈은 공에 남는다 */ this.wrist(mode, clk); this.store(mode, clk); this.exit();
  }
  /** 팔뚝과 손목은 한순간에 뒤집히지 않는다: 원래 방향과 갈 방향이 거의 반대면 어느 쪽으로 돌지가 프레임마다 바뀌던 것을 잇는다. 손의 자리는 그대로다 */
  wrist(mode, clk) {
    const S = this.sv; if (!S) return; const dt = clk != null && S.c != null ? clk - S.c : 0, G = this.g.quaternion, iG = G.clone().invert(), on = S.wr && S.wc === S.c && dt > 0 && dt < .1 && mode != 'throw', W = S.wr ??= {}, m = dt * 17; S.wc = clk ?? null;
    for (const n of ['LeftArm', 'RightArm', 'Spine1', 'Head']) { const q = iG.clone().multiply(this.wq(n)), P = W[n], lim = dt * (n == 'Spine1' ? 9 : n == 'Head' ? 13 : 15); if (on && P && mode != 'leap') { const a = P.angleTo(q); if (a > lim) { q.copy(P.clone().slerp(q, lim / a)); this.setWQ(n, G.clone().multiply(q)); } } W[n] = q; } // 팔과 가슴도 한 프레임에 휙 돌아가지 않는다
    for (const n of ['Left', 'Right']) {
      const f = iG.clone().multiply(this.wq(n + 'ForeArm')), h = iG.clone().multiply(this.wq(n + 'Hand')), P = W[n]; let set = 0;
      if (on && P) {
        const ax = _a.copy(this.rest[n + 'Hand']).normalize(), d0 = _b.copy(ax).applyQuaternion(P.f), d1 = _c.copy(ax).applyQuaternion(f); if (d0.angleTo(d1) > dt * 22) { const d2 = turn(d0, d1, dt * 22); f.premultiply(_q.setFromUnitVectors(d1, d2)); d1.copy(d2); this.setWQ(n + 'ForeArm', G.clone().multiply(f)); set = 1; } /* 팔꿈치가 반대쪽으로 넘어갈 때도 몇 프레임에 걸쳐 */ const p = _q.setFromUnitVectors(d0, d1).multiply(P.f), r = _q2.copy(p).invert().premultiply(f); let a = 2 * Math.atan2(r.x * d1.x + r.y * d1.y + r.z * d1.z, r.w); a = Math.atan2(Math.sin(a), Math.cos(a));
        if (Math.abs(a) > m) { f.setFromAxisAngle(d1, Math.sign(a) * m).multiply(p); this.setWQ(n + 'ForeArm', G.clone().multiply(f)); set = 1; } const b = P.h.angleTo(h); if (b > m) { h.copy(P.h.clone().slerp(h, m / b)); set = 1; } if (set) this.setWQ(n + 'Hand', G.clone().multiply(h));
      }
      W[n] = { f, h };
    }
  }
  /** 글러브를 뻗기 전의 자세를 따로 기억한다. 다음 동작도 글러브를 뻗는다면 여기서 이어야 두 번 굽히지 않는다 */
  snap(k) { const S = this.sv, B = this.b, h = this.wp('Hips'); if (!S) return; const Z = S[k] ??= { q: Object.fromEntries(Object.keys(B).map(n => [n, new T.Quaternion()])) }; for (const n in B) Z.q[n].copy(B[n].quaternion); Z.y = B.Hips.position.y; Z.hx = h.x; Z.hz = h.z; }
  /** 고개는 사람 목이 움직이는 만큼만: 가슴 기준으로 좌우 yw, 앞뒤와 옆으로 기우는 각을 부드럽게 묶고 목과 머리가 반씩 나눠 맡는다. h: 머리가 보고 싶은 방향 */
  crane(h, yw = 1.25, w = 1, kn = .72, bk = .56) {
    const C = this.wq('Spine1'), r = C.clone().invert().multiply(h); if (r.w < 0) r.set(-r.x, -r.y, -r.z, -r.w); const a = 2 * Math.atan2(r.y, r.w), tw = _q.setFromAxisAngle(_a.set(0, 1, 0), a), s = r.clone().multiply(tw.clone().invert()); if (s.w < 0) s.set(-s.x, -s.y, -s.z, -s.w);
    const n = Math.hypot(s.x, s.y, s.z), g = 2 * Math.atan2(n, s.w), x = n > 1e-6 ? s.x / n * g : 0, z = n > 1e-6 ? s.z / n * g : 0, e = Math.hypot(x / (x > 0 ? .72 : bk), z / .4), k = e > .55 ? soft(e, .55, 1) / e : 1, m = Math.hypot(x, z) * k, q = new T.Quaternion(); if (m > 1e-5) q.setFromAxisAngle(_a.set(x, 0, z).normalize(), m); q.multiply(_q.setFromAxisAngle(_a.set(0, 1, 0), soft(Math.atan2(Math.sin(a), Math.cos(a)), yw * kn, yw)));
    const N = new T.Quaternion().slerp(q, .5).premultiply(C), H = q.premultiply(C); if (w < 1) { N.copy(this.wq('Neck').slerp(N, w)); H.copy(this.wq('Head').slerp(H, w)); } this.setWQ('Neck', N); this.setWQ('Head', H);
  }
  /** 눈은 공을 따라간다. 목이 돌아가는 범위 안에서만 */
  gaze(clk, mode) {
    const S = this.sv, G = this.g, h = this.wp('Head'), dx = this.lk.x * (this.mir ? -1 : 1) - h.x, dz = this.lk.z - h.z, yw = Math.atan2(dx, dz) - G.rotation.y, a = Math.atan2(Math.sin(yw), Math.cos(yw)), sg = Math.abs(a) > 2.2 && S.sg ? S.sg : Math.sign(a), t = [Math.abs(a) > 2.5 ? mode == 'run' ? sg * (1.15 + Math.abs(S.tw || 0) * .5) : 0 : sg * Math.min(Math.abs(a), 1.15 + Math.abs(S.tw || 0) * .5), clamp(Math.atan2(this.lk.y - h.y, Math.hypot(dx, dz) + .3), -.75, .8)], dt = S.c != null ? clamp(clk - S.c, 0, .1) : 0;
    const z = S.gz ??= (() => { const f = V(0, 0, 1).applyQuaternion(this.wq('Head')), y = Math.atan2(f.x, f.z) - G.rotation.y; return S.c != null && dt > 0 ? [clamp(Math.atan2(Math.sin(y), Math.cos(y)), S.on ? -3 : -1.3, S.on ? 3 : 1.3), Math.asin(clamp(f.y, -.9, .9))] : t.slice(); })(), e = 1 - Math.exp(-dt * 9); S.sg = sg; z[0] += (t[0] - z[0]) * e; z[1] += (t[1] - z[1]) * e; const Q = (p, y) => new T.Quaternion().setFromEuler(new T.Euler(-p, G.rotation.y + y, 0, 'YXZ'));
    this.crane(this.wq('Head').slerp(Q(z[1], z[0]), .88), 1.3);
  }
  /** 디딘 발은 그 자리에 붙여 두고, 몸이 움직이거나 돌면 한 발씩 옮겨 딛는다 */
  feet(clk) {
    const S = this.sv, G = this.g, H = this.wp('Hips'), y0 = G.position.y, old = this.ft, live = S.c != null && clk >= S.c && clk - S.c < .2, keep = live && old && old.c === S.c, dt = live ? clk - S.c : 0, home = ['Left', 'Right'].map(n => { const p = this.post(this.wp(n + 'Foot'), H), f = V(0, 0, 1).applyQuaternion(this.wq(n + 'Foot')); return { x: p.x, y: p.y, z: p.z, a: Math.atan2(f.x, f.z) }; });
    const F = keep ? old : this.ft = { f: home.map((h, i) => { const q = live && S.fw?.[i]; if (!q || Math.hypot(q.x - h.x, q.z - h.z) > 1.1) return { x: h.x, z: h.z, a: h.a }; const o = { x: q.x, z: q.z, a: q.a }; if (q.y - y0 > .17) o.st = { ...q, y: q.y - h.y, t: clk, d: .17 }; return o; }), vx: 0, vz: 0 };
    if (keep && dt > .001) { const e = 1 - Math.exp(-dt * 20); F.vx += ((H.x - F.hx) / dt - F.vx) * e; F.vz += ((H.z - F.hz) / dt - F.vz) * e; } F.hx = H.x; F.hz = H.z; F.c = clk; const v = Math.min(5, Math.hypot(F.vx, F.vz)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
    const need = F.f.map((f, i) => f.st ? 0 : Math.max(Math.hypot(home[i].x - f.x, home[i].z - f.z) / (.085 + .07 * v), Math.abs(wrap(home[i].a - f.a)) / .42)), i0 = need[0] >= need[1] ? 0 : 1;
    if (need[i0] > 1 && (!F.f[1 - i0].st || need[i0] > 3.2 && (clk - F.f[1 - i0].st.t) / F.f[1 - i0].st.d > .5)) { const f = F.f[i0]; f.st = { x: f.x, z: f.z, a: f.a, y: 0, t: clk, d: clamp(.25 - .025 * v, .13, .25) + (1 - T.MathUtils.smoothstep(v, 1, 3)) * .3 * clamp(Math.hypot(home[i0].x - f.x, home[i0].z - f.z) - .22, 0, .45) }; } // 제자리에서 멀리 옮기는 발은 그만큼 천천히
    const out = F.f.map((f, i) => { const h = home[i]; if (!f.st) return { x: f.x, y: h.y, z: f.z, a: f.a, p: 0 }; const s = f.st, w = clamp((clk - s.t) / s.d, 0, 1), e = w * w * (3 - 2 * w), l = s.d * (1 - w) + .04 + .045 * Math.min(2.4, v), tx = h.x + F.vx * l, tz = h.z + F.vz * l, q = { x: lerp(s.x, tx, e), z: lerp(s.z, tz, e), a: s.a + wrap(h.a - s.a) * e, y: h.y + s.y * (1 - e) + Math.sin(Math.PI * w) * Math.min(.085, .03 + .2 * Math.hypot(tx - s.x, tz - s.z)), p: Math.sin(Math.PI * w) * .35 }; f.x = q.x; f.z = q.z; f.a = q.a; if (w >= 1) f.st = null; return q; });
    const kn = this.knees(); // 무릎이 굽는 쪽은 선 자세에서 정한다. 발이 몸 밑을 지날 때 뒤집히지 않게
    const J = ['Left', 'Right'].map(n => this.wp(n + 'UpLeg')), T_ = out.map(q => this.pre(V(q.x, q.y, q.z), H)), over = Math.max(...T_.map((t, i) => t.distanceTo(J[i]) - .784)); F.dn = lerp(F.dn ?? 0, Math.max(0, Math.min(.16, over * 1.25)), 1 - Math.exp(-dt * 16)); if (F.dn > .002) { this.b.Hips.position.y -= F.dn; G.updateMatrixWorld(true); } // 다리가 모자라면 골반을 낮추되 뚝 떨어지지 않게
    ['Left', 'Right'].forEach((n, i) => { this.leg(n, T_[i], kn[i]); this.setWQ(n + 'Foot', new T.Quaternion().setFromEuler(new T.Euler(out[i].p, out[i].a, 0, 'YXZ'))); });
  }
  /** 지금 두 무릎이 굽어 있는 쪽. 거의 펴져 있으면 골반 앞쪽 */
  knees() { const F = V(0, 0, 1).applyQuaternion(this.wq('Hips')); return ['Left', 'Right'].map(n => { const a = this.wp(n + 'UpLeg'), k = this.wp(n + 'Leg').sub(a), t = this.wp(n + 'Foot').sub(a).normalize(), o = k.addScaledVector(t, -k.dot(t)), l = o.length(); return l < .12 ? o.addScaledVector(F, (.12 - l) * 1.2) : o; }); }
  /** 팔이 모자라면 허리를 꺾지 않고 몸이 공 쪽으로 옮겨 간다 */
  stepTo(m, w, low = 1) {
    if (this.sv?.on && this.sv.ns) w *= ss(this.sv.t, 0, this.sv.d); // 베이스에 발을 붙이고 있던 자세에서 넘어올 때 몸이 한 번에 끌려가지 않게
    const G = this.g, dn = low ? clamp((G.position.y + .62 - m.y) * .55, 0, .32) * w * low * (1 - .92 * (this.squ || 0)) : 0; if (dn > .005) { const kn = this.knees(), f = ['Left', 'Right'].map(n => [this.wp(n + 'Foot'), this.wq(n + 'Foot')]); this.b.Hips.position.y -= dn; G.updateMatrixWorld(true); ['Left', 'Right'].forEach((n, i) => { this.leg(n, f[i][0], kn[i]); this.setWQ(n + 'Foot', f[i][1]); }); } // 낮은 공은 무릎을 굽혀 내려간다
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
      if (S.m == 'pitch' || S.m == 'back') S.gz = null;
      const h = this.wp('Hips'), Z = rc && S.rc && S[rc] || S; S.ns = !/^(stand|run|leap)$/.test(S.m); S.on = 1; S.t = 0; S.lo = /^slide|kneel/.test(S.m); S.d = S.lo ? .36 : /^slide/.test(mode) ? .2 : mode == 'throw' || mode == 'leap' || S.m == 'run' && mode == 'bag' ? .22 : mode == 'flip' ? .5 : .3; S.oy = Z.y - B.Hips.position.y; { const g = Z == S && gap < .1 ? gap : 0; S.ox = Z.hx + (S.vx || 0) * g - h.x; S.oz = Z.hz + (S.vz || 0) * g - h.z; } /* 달리던 빠르기 그대로 이어야 한 프레임 멈칫하지 않는다 */ if (Math.hypot(S.ox, S.oz) > 1.6) S.ox = S.oz = 0;
      const yw = _q2.setFromAxisAngle(_a.set(0, 1, 0), (S.yw ?? this.g.rotation.y) - this.g.rotation.y); for (const k in B) { const o = S.o[k].copy(B[k].quaternion).invert().premultiply(Z.q[k]); if (k == 'Hips') o.premultiply(yw); if (o.w < 0) o.set(-o.x, -o.y, -o.z, -o.w); const n = Math.hypot(o.x, o.y, o.z), a = S.av?.[k], c = (S.w ??= {})[k] = [0, 0, 0, 1, 0, 0, S.d]; if (n > 1e-5) { c[0] = o.x / n; c[1] = o.y / n; c[2] = o.z / n; carry(c, 2 * Math.atan2(n, o.w), a ? clamp(a[0] * c[0] + a[1] * c[1] + a[2] * c[2], -14, 3) : 0, S.d); } }
      carry(S.wy = [0, 0, 0, 1, 0, 0, S.d], Math.abs(S.oy), clamp((S.vy || 0) * Math.sign(S.oy), -1.6, .4), S.d);
    }
    if (!S.on) return; S.t += gap; const u = clamp(S.t / S.d, 0, 1), w = 1 - u * u * u * (u * (u * 6 - 15) + 10); if (w <= 0) { S.on = 0; return; }
    for (const k in B) { const c = S.w[k], a = left(c, S.t); if (a) B[k].quaternion.premultiply(_q.setFromAxisAngle(_a.set(c[0], c[1], c[2]), a)); } B.Hips.position.y += Math.sign(S.oy) * left(S.wy, S.t); this.g.position.x += S.ox * w; this.g.position.z += S.oz * w; this.g.updateMatrixWorld(true); if (S.lo && !mode.startsWith('slide')) this.ground();
  }
  /** 골반이 보는 방향(월드) */
  face() { const f = V(0, 0, 1).applyQuaternion(this.b.Hips.getWorldQuaternion(new T.Quaternion())); return Math.atan2(f.x, f.z); }
  /** 화면에 나온 마지막 자세를 기억한다 */
  store(mode, clk) {
    const B = this.b, S = this.sv; if (!S) return; const h = this.wp('Hips'), dt = clk != null && S.c != null ? clk - S.c : 0; if (dt > .001 && dt < .1) { const x = (h.x - S.hx) / dt, z = (h.z - S.hz) / dt, k = Math.min(1, 10 / Math.max(.01, Math.hypot(x, z))); S.vx = x * k; S.vz = z * k; } else if (dt) S.vx = S.vz = 0; { const now = performance.now(), d = clk != null && S.c != null ? dt : (now - S.n) / 1000, ok = d > .001 && d < .1; S.vy = ok ? (B.Hips.position.y - S.y) / d : 0; const A = S.av ??= Object.fromEntries(Object.keys(B).map(k => [k, [0, 0, 0]])); for (const k in B) { const a = A[k]; if (!ok) { a[0] = a[1] = a[2] = 0; continue; } const q = _q.copy(S.q[k]).invert().premultiply(B[k].quaternion), g = q.w < 0 ? -1 : 1, n = Math.hypot(q.x, q.y, q.z), v = n > 1e-6 ? g * 2 * Math.atan2(n, q.w * g) / n / d : 0; a[0] = q.x * v; a[1] = q.y * v; a[2] = q.z * v; } } /* 뼈마다 돌던 빠르기: 다음 동작이 이어받는다 */ S.y = B.Hips.position.y; S.yw = this.g.rotation.y; S.hx = h.x; S.hz = h.z; S.m = mode; S.c = clk ?? null; S.n = performance.now(); for (const k in B) S.q[k].copy(B[k].quaternion);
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
  leg(side, target, pole) {
    if (!pole) { // 무릎이 거의 펴져 있으면 어느 쪽으로 굽힐지가 프레임마다 바뀐다: 골반 앞쪽으로 굽힌다
      const a = this.wp(side + 'UpLeg'), k = this.wp(side + 'Leg').sub(a), t = target.clone().sub(a).normalize(), o = k.clone().addScaledVector(t, -k.dot(t)), l = o.length(); if (l < .12) pole = o.addScaledVector(V(0, 0, 1).applyQuaternion(this.wq('Hips')), (.12 - l) * 1.2);
    }
    this.limb(side + 'UpLeg', side + 'Leg', side + 'Foot', target, pole);
  }
  limb(A, F, H, target, pole) {
    const a = this.wp(A), e = this.wp(F), h = this.wp(H);
    const l1 = this.rest[F].length(), l2 = this.rest[H].length(), to = target.clone().sub(a), d = clamp(to.length(), .08, l1 + l2 - .004); to.normalize();
    const p = (pole ? pole.clone() : e.clone().sub(a)); p.addScaledVector(to, -p.dot(to)); if (p.lengthSq() < 1e-6) p.set(0, -1, 0).addScaledVector(to, to.y); p.normalize();
    const c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), s = Math.sqrt(Math.max(0, 1 - c * c)), ne = a.clone().addScaledVector(to, l1 * c).addScaledVector(p, l1 * s), nh = a.clone().addScaledVector(to, d);
    const r = (n, from, dir) => this.setWQ(n, new T.Quaternion().setFromUnitVectors(from.normalize(), dir.normalize()).multiply(this.wq(n)));
    r(A, e.sub(a), ne.clone().sub(a)); const h2 = this.wp(H), e2 = this.wp(F); r(F, h2.sub(e2), nh.sub(e2));
  }
  /** 주먹이 axis 방향 막대를 쥐게: grip은 막대 위의 점 */
  hold(side, grip, axis, w = 1, pole = null) {
    const m = KIT.meta[this.kind][side], ax = V(...m.axis), up = V(...m.up), cur = this.wp(side + 'Hand');
    const el = this.wp(side + 'ForeArm'), dir = grip.clone().sub(el); dir.addScaledVector(axis, -dir.dot(axis)).normalize();
    const B = (x, y) => { const z = V().crossVectors(x, y); return new T.Matrix4().makeBasis(x, y, z); };
    const q = new T.Quaternion().setFromRotationMatrix(B(axis.clone(), dir).multiply(B(ax, up).transpose()));
    const wr = grip.clone().sub(V(...m.grip).applyQuaternion(q)); this.ik(side, cur.lerp(wr, w), pole); this.setWQ(side + 'Hand', this.wq(side + 'Hand').slerp(q, w));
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
  /** 서 있는 자세. h: 1 편히 섬 ~ 0 낮은 준비 자세 ~ -.55 땅볼 자세(발을 넓게, 엉덩이는 무릎 높이, 등을 앞으로 눕히고 두 손을 몸 앞 땅 가까이) */
  ready(sway = 0, h = 0) {
    const g = clamp(-h / .55, 0, 1); h = Math.max(0, h); this.squ = g; this.reset(); this.b.Hips.position.set(0, .74 + sway, lerp(-.12, 0, h) - .1 * g); this.g.updateMatrixWorld(true); const b = 1 - h * .86;
    const R = (n, x, y = 0) => this.setWQ(n, this.g.getWorldQuaternion(new T.Quaternion()).multiply(new T.Quaternion().setFromEuler(new T.Euler(x, y, 0))));
    R('Hips', lerp(.3 * b, .72, g)); R('LowerBack', lerp(.45 * b, .98, g)); R('Spine', lerp(.52 * b, 1.16, g)); R('Spine1', lerp(.55 * b, 1.26, g)); R('Neck', lerp(.25 * b, .95, g)); R('Head', lerp(.02, .8, g));
    for (const [s, k] of [['Left', 1], ['Right', -1]]) { this.aim(s + 'UpLeg', s + 'Leg', [k * lerp(lerp(.34, .16, h), .66, g), lerp(lerp(-.72, -1, h), -.42, g), lerp(.6, .16, h)]); this.aim(s + 'Leg', s + 'Foot', [k * lerp(.05, .3, g), lerp(-.9, -1, h), lerp(-.42, -.14, h)]); R(s + 'Foot', 0, k * lerp(.3, .5, g)); }
    this.b.Hips.position.y += .1 + sway - (Math.min(this.wp('LeftFoot').y, this.wp('RightFoot').y) - this.g.position.y); this.g.updateMatrixWorld(true);
    for (const [s, k] of [['Left', 1], ['Right', -1]]) this.ik(s, this.g.localToWorld(V(k * lerp(.24, .13, g), lerp(lerp(.62, .98, h), .3, g), lerp(lerp(.42, .26, h), .5, g))), V(k, -.3, -.4).applyQuaternion(this.g.quaternion));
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
const curve = (tr, e = 0) => {
  const n = tr.length, D = tr[0].length - 1, m = tr.map(() => []); for (let c = 1; c <= D; c++) { const d = []; for (let i = 0; i < n - 1; i++) d.push((tr[i + 1][c] - tr[i][c]) / (tr[i + 1][0] - tr[i][0])); for (let i = 0; i < n; i++) { const a = d[i - 1], b = d[i]; m[i][c] = !i || i == n - 1 ? e : a * b <= 0 ? 0 : 2 * a * b / (a + b); } }
  return t => { t = clamp(t, tr[0][0], tr[n - 1][0]); let i = 1; while (i < n - 1 && tr[i][0] < t) i++; const a = tr[i - 1], b = tr[i], h = b[0] - a[0], u = (t - a[0]) / h, v = 1 - u, o = []; for (let c = 1; c <= D; c++) o.push(a[c] * v * v * (1 + 2 * u) + b[c] * u * u * (3 - 2 * u) + h * (m[i - 1][c] * u * v * v - m[i][c] * u * u * v)); return o; };
};
const ss = T.MathUtils.smoothstep;
/** 감정 동작의 손 자리. [초, 오른손 x·y·z, 왼손 x·y·z, 허리 숙임, 고개]. 손은 어깨 기준(왼쪽·위·앞, m), d: 길이(초) */
const EMO = {
  pump: { d: 1.75, el: [-.75, -.55], c: curve([[0, -.05, -.1, .34, .02, -.28, .28, -.04, -.1, 0], [.26, .02, .27, .34, .02, -.14, .32, -.16, -.3, -.01], [.38, -.13, -.3, .17, .05, -.36, .18, .3, .2, .1], [.66, -.12, -.25, .2, .04, -.33, .2, .22, .02, .07], [.88, .01, .2, .36, .02, -.18, .3, -.06, -.2, 0], [1, -.13, -.3, .17, .05, -.36, .18, .28, .14, .09], [1.3, -.12, -.27, .19, .05, -.35, .18, .18, 0, .05], [1.75, -.08, -.36, .15, .06, -.38, .16, .04, 0, 0]]) },
  // 포효: 두 주먹을 가슴에 모았다가 팔을 벌리며 터뜨린다. m 입 벌리기 [초, 0~1]
  roar: { d: 2.5, el: [-.5, -.5], m: [[.5, 0], [.62, 1], [1.5, 1], [1.72, .25], [1.9, .7], [2.2, 0]], c: curve([[0, -.05, -.2, .32, .02, -.28, .3, .02, .02, 0, 0], [.3, .08, -.04, .3, -.06, -.06, .3, .34, .3, .07, 0], [.48, .09, -.06, .27, -.07, -.08, .27, .42, .36, .1, 0], [.64, -.4, -.14, .22, .4, -.12, .2, -.04, -.26, .09, 0], [.95, -.36, -.22, .24, .37, -.2, .22, -.14, -.36, .07, .05], [1.35, -.37, -.2, .25, .38, -.18, .23, -.1, -.3, .08, -.05], [1.62, -.16, -.16, .3, .14, -.26, .28, .16, .08, .04, 0], [1.8, -.1, -.34, .24, .1, -.34, .24, .26, .05, .06, 0], [2.5, -.1, -.4, .14, .08, -.4, .16, .04, 0, 0, 0]]) },
  // 내려찍기: 주먹을 머리 위로 들었다가 허리째 내리꽂고, 고개를 들며 외친다
  slam: { d: 2.4, el: [-.8, -.2], m: [[.3, 0], [.46, .9], [.7, .5], [.95, 1], [1.5, .9], [1.8, 0]], c: curve([[0, -.08, -.1, .3, .04, -.3, .28, 0, -.05, 0, 0], [.28, -.12, .44, .06, .08, -.2, .3, -.2, -.24, 0, -.3], [.46, .1, -.36, .32, .12, -.34, .18, .52, .18, .15, .34], [.68, .07, -.34, .3, .11, -.33, .19, .44, -.1, .13, .28], [.96, -.15, -.24, .28, .1, -.3, .22, .14, -.34, .07, .05], [1.16, -.15, -.33, .26, .1, -.33, .22, .22, -.3, .1, .05], [1.34, -.15, -.23, .28, .1, -.3, .22, .12, -.34, .06, .03], [1.75, -.13, -.36, .2, .09, -.36, .2, .08, -.05, .02, 0], [2.4, -.12, -.43, .12, .08, -.4, .16, .02, 0, 0, 0]]) },
  // 어퍼컷: 몸을 비틀었다가 풀면서 아래에서 위로
  upper: { d: 2.2, el: [-.6, -.5], m: [[.36, 0], [.52, 1], [1.15, .8], [1.5, 0]], c: curve([[0, -.06, -.2, .32, .04, -.28, .28, .02, 0, 0, 0], [.3, -.2, -.38, .02, -.02, -.1, .34, .24, .1, .12, -.62], [.52, .04, .14, .38, .14, -.3, .14, -.08, -.22, .02, .5], [.74, .02, .2, .32, .14, -.32, .12, -.14, -.3, 0, .46], [.98, -.02, .1, .32, .12, -.32, .16, -.04, -.18, .03, .34], [1.18, -.02, .16, .32, .12, -.32, .16, -.1, -.24, .01, .34], [1.6, -.1, -.28, .24, .08, -.36, .18, .03, -.04, .01, .06], [2.2, -.11, -.42, .13, .08, -.4, .16, 0, 0, 0, 0]]) },
  // 하늘 가리키기: 가슴을 한 번 두드리고 위를 가리킨다
  sky: { d: 2.5, el: [-.7, -.4], m: [[.9, 0], [1.05, .35], [1.5, .3], [1.8, 0]], c: curve([[0, -.05, -.2, .3, .02, -.3, .28, .03, .05, 0, 0], [.26, .1, -.06, .27, .04, -.3, .26, .05, .16, .01, 0], [.38, .12, -.14, .17, .04, -.3, .26, .08, .2, .02, .06], [.52, .09, -.06, .26, .04, -.3, .26, .04, .1, .01, 0], [.64, .12, -.14, .17, .04, -.3, .26, .06, .12, .02, .06], [.98, -.04, .48, .16, .08, -.34, .22, -.12, -.5, 0, 0], [1.5, -.05, .49, .13, .08, -.34, .22, -.12, -.54, 0, .02], [1.95, -.1, .0, .3, .08, -.36, .2, 0, -.1, 0, 0], [2.5, -.11, -.42, .13, .08, -.4, .16, 0, 0, 0, 0]]) },
  // 글러브에 주먹을 꽂고 이를 악문다
  smack: { d: 2.1, el: [-.8, -.4], m: [[.58, 0], [.7, .8], [1.2, .6], [1.5, 0]], c: curve([[0, -.02, -.18, .28, -.02, -.2, .3, .02, .04, 0, 0], [.22, -.2, -.02, .1, -.1, -.14, .34, -.05, 0, 0, -.3], [.34, .05, -.17, .32, -.08, -.17, .31, .16, .14, .05, .16], [.52, -.18, -.02, .12, -.1, -.14, .34, 0, 0, .02, -.24], [.64, .05, -.17, .32, -.08, -.17, .31, .22, .05, .08, .18], [.92, .04, -.19, .31, -.08, -.19, .3, .2, -.2, .07, .1], [1.25, .04, -.2, .31, -.08, -.2, .3, .12, -.16, .04, .05], [1.55, -.06, -.32, .24, .02, -.33, .24, .03, 0, 0, 0], [2.1, -.11, -.42, .13, .08, -.4, .16, 0, 0, 0, 0]]) },
  one: { d: 1.5, el: [-.5, -.1], one: 1, c: curve([[0, -.12, .1, .3, 0, 0, 0, 0, 0], [.26, -.13, .46, .14, 0, 0, 0, -.05, -.08], [.5, -.17, .47, .1, 0, 0, 0, -.05, -.05], [.74, -.09, .47, .13, 0, 0, 0, -.05, -.08], [1.0, -.15, .47, .11, 0, 0, 0, -.04, -.04], [1.5, -.14, .1, .26, 0, 0, 0, 0, 0]]) },
  glove: { d: 1.4, el: [-.7, -.3], c: curve([[0, .02, -.2, .26, -.12, -.2, .3, .03, .04], [.24, -.06, -.12, .16, -.14, -.2, .33, 0, .02], [.36, .09, -.18, .34, -.12, -.2, .31, .05, .06], [.52, -.06, -.12, .16, -.14, -.2, .33, 0, .02], [.64, .09, -.18, .34, -.12, -.2, .31, .05, .06], [.9, .07, -.22, .33, -.12, -.24, .31, .04, .05], [1.4, .03, -.32, .28, -.08, -.32, .28, .02, .02]]) },
  clap: { d: 1.7, el: [-.7, -.2], c: curve([[0, -.06, -.16, .3, .06, -.16, .3, 0, -.04], [.22, -.1, -.08, .28, .1, -.08, .28, -.03, -.06], [.32, .13, -.1, .34, -.13, -.1, .34, 0, -.04], [.46, -.08, -.08, .29, .08, -.08, .29, -.03, -.06], [.56, .13, -.1, .34, -.13, -.1, .34, 0, -.04], [.7, -.08, -.08, .29, .08, -.08, .29, -.03, -.06], [.8, .13, -.1, .34, -.13, -.1, .34, 0, -.04], [.94, -.08, -.08, .29, .08, -.08, .29, -.03, -.06], [1.04, .13, -.1, .34, -.13, -.1, .34, 0, -.04], [1.7, -.04, -.34, .2, .04, -.34, .2, 0, 0]]) },
  point: { d: 1.6, el: [-.6, -.3], one: 1, c: curve([[0, -.1, 0, .4, 0, 0, 0, 0, 0], [.9, -.1, 0, .5, 0, 0, 0, -.04, -.04], [1.6, -.12, -.34, .22, 0, 0, 0, 0, 0]]) },
  slump: { d: 2.6, el: [-.2, -.6], c: curve([[0, -.12, -.42, .12, .1, -.44, .14, 0, 0], [.4, -.1, -.47, .02, .1, -.5, .1, -.06, -.16], [.95, -.09, -.48, .0, .1, -.52, .08, .2, .5], [1.8, -.09, -.48, .0, .1, -.52, .08, .18, .55], [2.6, -.12, -.44, .1, .1, -.46, .12, .04, .1]]) }
};
const BAR = .67;
/** 빠던. 우타 기준이고 좌타는 거울상. k: [초, 왼손 x·y·z, 배트 끝이 향하는 쪽 x·y·z] 몸 기준(왼쪽·위·앞, m), r: 놓는 때, v: 놓을 때 배트의 빠르기, rev: 도는 바퀴 수
 *  how: over 세로로 돈다, flat 눕혀서 팽이처럼, fall 매달려 있다 그대로 떨어진다. h: 오른손이 지나는 길 */
export const FLIPS = {
  high: { r: .92, v: [.5, 6.6, .9], rev: 2.5, how: 'over', k: [[.36, .36, 1.12, .34, .15, .96, .1], [.68, .42, .78, .16, .3, .5, .8], [.92, .36, 1.42, .5, .1, .75, .65], [1.1, .4, 1.86, .3, .1, .9, .3], [1.7, .46, 1.7, .12, .1, .9, .3], [2.3, .34, 1.05, .2, 0, 1, 0]], h: [[.4, -.36, .98, .2], [1.1, -.55, 1.12, .16], [1.7, -.5, 1.3, .14], [2.3, -.3, 1, .2]] },
  flat: { r: .86, v: [3.4, 2.7, .4], rev: 1.8, how: 'flat', k: [[.34, .02, 1.28, .46, -.5, .82, .2], [.62, .1, 1.12, .5, -.9, .35, .3], [.86, .52, 1.14, .4, .55, .2, .8], [1.04, .74, 1.22, .06, .95, .2, -.1], [1.5, .62, 1.08, .04, .95, .2, -.1], [2, .32, 1, .2, 0, 1, 0]], h: [[.4, -.34, 1.02, .22], [2, -.28, .98, .24]] },
  drop: { r: 1.12, v: [0, 0, 0], rev: 0, how: 'fall', k: [[.3, .3, 1.35, .42, .3, .9, .2], [.62, .3, 1.5, .62, .35, .1, .9], [.9, .24, 1.5, .68, .06, -.99, .1], [1.12, .24, 1.5, .68, .02, -1, .04], [1.55, .25, 1.5, .67, 0, -1, 0], [2.1, .32, 1, .22, 0, -1, 0]], h: [[.4, -.34, 1, .22], [2, -.28, .98, .24]] },
  back: { r: .84, v: [.35, 4.1, -1.7], rev: 1.5, how: 'over', k: [[.3, .34, 1.12, .4, .1, .8, .6], [.58, .4, 1.02, .34, .1, .55, .8], [.84, .34, 1.62, .1, .05, .9, -.45], [1, .33, 1.8, -.1, 0, .5, -.9], [1.45, .4, 1.5, .1, 0, .5, -.9], [1.95, .32, 1, .22, 0, 1, 0]], h: [[.4, -.32, .96, .22], [2, -.28, .98, .24]] },
  gaze: { r: 1.35, v: [-.42, 4.7, .38], rev: -1.25, how: 'over', hand: 'Right', k: [[.34, .1, 1.34, .42, .2, .95, .1], [.46, -.1, 1.2, .48, -.18, .8, .55], [.58, -.23, 1.04, .42, -.29, .41, .86], [.7, -.29, .95, .3, -.26, -.1, .96], [.82, -.31, .88, .18, -.22, -.6, .77], [.96, -.32, .83, .04, -.24, -.93, .22], [1.08, -.32, .83, .03, -.2, -.96, .16], [1.2, -.3, .93, .22, -.12, -.8, .56], [1.29, -.32, 1.16, .36, -.12, -.3, .94], [1.36, -.33, 1.38, .36, -.1, .3, .95], [1.5, -.31, 1.68, .27, 0, 1, .2], [1.62, -.28, 1.8, .18, 0, 1, 0], [1.92, -.28, 1.8, .18, 0, 1, 0], [2.15, -.31, 1.45, .27, 0, 1, 0], [2.45, -.28, 1.02, .22, 0, 1, 0]], h: [[.34, .12, 1.28, .4], [.58, .24, 1.06, .34], [.76, .33, .92, .15], [.96, .35, .86, 0], [1.9, .32, .85, .03], [2.45, .27, .97, .2]] },
  point: { r: 1.5, v: [1.3, 1.5, -.5], rev: 1.1, how: 'flat', k: [[.34, .3, 1.35, .46, .1, .8, .6], [.62, .22, 1.46, .62, .02, .44, .9], [1.12, .22, 1.48, .63, .02, .46, .89], [1.32, .42, 1.18, .44, .5, .3, .8], [1.5, .58, 1.02, .16, .9, .1, .3], [1.66, .64, 1.04, .02, .9, .1, -.2], [2.2, .32, 1, .2, 0, 1, 0]], h: [[.4, -.34, 1, .22], [2, -.28, .98, .24]] }
};
/** 삼진을 당한 뒤. 방망이를 짚고 고개를 떨구거나, 하늘을 올려다본다. r이 끝나지 않아 배트를 놓지 않는다 */
export const SAD = {
  down: { r: 99, sad: .55, k: [[.42, .3, 1.0, .4, .5, -.3, .75], [.82, .36, .86, .26, .3, -.93, .2], [1.3, .36, .85, .24, .28, -.95, .1], [6, .36, .85, .24, .28, -.95, .1]], h: [[.5, -.32, 1.02, .24], [.95, -.25, .97, -.02], [6, -.25, .97, -.02]] },
  sky: { r: 99, sad: -.34, k: [[.42, .3, 1.12, .4, .5, .3, .75], [.85, .3, 1.22, .24, .16, .72, -.66], [1.3, .3, 1.23, .22, .12, .68, -.72], [6, .3, 1.23, .22, .12, .68, -.72]], h: [[.5, -.32, 1.02, .24], [.95, -.3, .9, .12], [6, -.3, .9, .12]] }
};
/** 타격폼 12개. 하체와 마무리가 폼마다 다르다(맞는 순간의 자세와 시각은 모두 같다).
 *  w 앞발을 투수 쪽으로 더 뻗은 만큼, o 열고 선 만큼(+오픈, -클로즈), c 낮게 앉은 만큼, k 다리를 들었을 때 발 자리 [열린 쪽·위·투수 쪽], tw 들면서 골반을 감는 각(도)
 *  s 다리: kick 높이 들기, step 가볍게 딛기, tap 뒤로 한 번 찍고 내딛기, toe 발끝을 붙인 채 무릎만 / r 기다리는 리듬: bat 배트 돌리기, rock 체중 옮기기, pump 배트 끝 까딱, still 조용히, heel 앞발 뒤꿈치 까딱, v 리듬 빠르기
 *  f 마무리: one 한 손 놓고 크게, high 어깨 너머로 넘기기, wrap 두 손으로 감기, low 허리 높이로 감기 */
const STY = {
  ha: { w: .05, o: .02, c: .01, k: [0, .13, -.04], tw: 5, s: 'step', r: 'bat', v: 1, f: 'wrap' }, mu: { w: -.1, o: .05, c: -.015, k: [-.1, .44, -.2], tw: 13, s: 'kick', r: 'pump', v: .9, f: 'one' },
  seo: { w: .24, o: .03, c: .06, k: [-.04, .06, -.05], tw: 7, s: 'toe', r: 'still', v: .8, f: 'low' }, cha: { w: .1, o: .2, c: .02, k: [-.1, .17, -.05], tw: 8, s: 'step', r: 'rock', v: 1.1, f: 'wrap' },
  roy: { w: -.16, o: -.02, c: -.03, k: [-.16, .34, -.3], tw: 16, s: 'kick', r: 'still', v: .75, f: 'high' }, min: { w: .12, o: -.1, c: .04, k: [.03, .07, -.03], tw: 6, s: 'step', r: 'heel', v: 1.25, f: 'low' },
  kwak: { w: -.08, o: .1, c: -.02, k: [-.05, .22, -.14], tw: 11, s: 'tap', r: 'pump', v: 1.15, f: 'one' }, leon: { w: .06, o: .28, c: .05, k: [-.2, .24, -.12], tw: 11, s: 'kick', r: 'bat', v: .95, f: 'high' },
  woo: { w: .02, o: .04, c: .02, k: [-.07, .29, -.14], tw: 10, s: 'kick', r: 'rock', v: 1, f: 'low' }, teo: { w: .19, o: 0, c: .035, k: [-.02, .05, -.03], tw: 9, s: 'toe', r: 'still', v: .7, f: 'high' },
  soo: { w: .12, o: .1, c: .085, k: [-.03, .11, -.04], tw: 6, s: 'step', r: 'heel', v: 1.3, f: 'wrap' }, gam: { w: .03, o: .14, c: .03, k: [-.06, .15, -.12], tw: 8, s: 'tap', r: 'bat', v: 1.3, f: 'wrap' }
};
/** 선수마다 달라지는 네 가지. 4×5×3×4 = 240가지 조합에서 선수 번호로 하나를 고른다(장타형은 다리를 크게 들고 크게, 교타형은 짧고 빠르게 뽑힐 확률이 높다)
 *  ANG 배트 세우는 각: wrap 머리 위로 넘겨 투수 쪽으로, up 꼿꼿이, back 뒤로 비스듬히, flat 어깨에 눕혀. [방위, 높이각, 손 위·뒤]
 *  KICK 다리(gp 딛고 난 두 발 사이, m): high 무릎을 높이, knee 반만, tap 찍고 내딛기, step 낮게 딛기, toe 발끝만
 *  SPD 배트 빠르기: quick 늦게 나와 확, norm 보통, big 일찍부터 길고 크게. p 맞기 전 가속, h 골반이 앞서 도는 정도, a 치고 난 뒤 빠르기
 *  EXT 뻗는 자세: one 한 손 놓고 크게, high 두 손 어깨 너머로, long 앞으로 쭉, low 허리로 감기 */
const ANG = { wrap: [56, 60, .07, -.03], up: [14, 30, .05, 0], back: [0, -4, .01, 0], flat: [6, -27, -.045, .02] },
  KICK = { high: { s: 'kick', k: [-.12, .43, -.22], tw: 14, gp: .98 }, knee: { s: 'kick', k: [-.07, .25, -.16], tw: 11, gp: .95 }, tap: { s: 'tap', k: [-.06, .17, -.13], tw: 10, gp: .91 }, step: { s: 'step', k: [-.03, .11, -.05], tw: 7, gp: .9 }, toe: { s: 'toe', k: [-.02, .05, -.04], tw: 10, gp: .93 } },
  SPD = { quick: { p: 1.42, h: .85, a: 1.14 }, norm: { p: 1.15, h: 1, a: 1.04 }, big: { p: 1, h: 1.3, a: .97 } },
  PICK = { ang: [['wrap', .34, .34], ['up', .26, .26], ['back', .24, .24], ['flat', .16, .16]], kick: [['high', .36, .1], ['knee', .24, .2], ['tap', .14, .2], ['step', .12, .3], ['toe', .14, .2]], spd: [['big', .46, .12], ['norm', .34, .4], ['quick', .2, .48]], ext: [['one', .46, .22], ['high', .32, .2], ['long', .14, .32], ['low', .08, .26]] },
  /** 치는 방법에 따라 끝나는 모양: 어퍼는 위로, 다운은 앞이나 아래로 */
  TFIN = { contact: {}, upper: { long: 'high', low: 'one' }, down: { one: 'long', high: 'low' } };
const styleOf = w => { let x = 2166136261; for (const c of String(w?.id ?? w?.name ?? 'x')) x = Math.imul(x ^ c.charCodeAt(0), 16777619); const rnd = n => { let y = Math.imul(x ^ n * 0x9E3779B1, 0x85EBCA6B); y = Math.imul(y ^ y >>> 13, 0xC2B2AE35); return ((y ^ y >>> 16) >>> 0) / 4294967296; }, pw = clamp(.5 + ((w?.pow ?? 2) - (w?.con ?? 2)) * .45, 0, 1), o = {}; Object.keys(PICK).forEach((k, i) => { let u = rnd(i + 1); const L = PICK[k]; o[k] = L[L.length - 1][0]; for (const [n, a, b] of L) { const q = a * pw + b * (1 - pw); if (u < q) { o[k] = n; break; } u -= q; } }); o.r = [rnd(9), rnd(10)]; return o; };
/** 스윙 한 번을 숫자로 적은 표. 몸은 이 숫자에서 한 번에 푼다(뼈마다 따로 덧칠하지 않아서 몸이 꼬이지 않는다). 각은 도, 길이는 m
 *  pw 골반·cw 가슴이 보는 쪽(플레이트 -90 → 투수 0), ca·cb 가슴이 플레이트 쪽·투수 쪽으로 기운 각, hx·hy·hz 가슴 기준 두 손 자리(앞어깨 쪽·위·앞)
 *  Bw·Bp 뒷발이 도는 각과 뒤꿈치 들림, f 골반이 뒷발(0)과 앞발(1) 사이 어디에 있나, py 골반 높이, th·el 배트 방위(뒤 0 → 플레이트 90 → 투수 180)와 높이각, of 뒷손 놓음, dr 뒷발 끌림 */
const SC = ['pw', 'cw', 'ca', 'cb', 'hx', 'hy', 'hz', 'Bw', 'Bp', 'f', 'py', 'th', 'el', 'of', 'dr'];
const HITP = [ // 골반이 먼저 열리고, 가슴이 따라 돌고, 팔은 맨 나중에 펴졌다가 다시 접힌다
  [.93, -88, -112, -27, -11, -.36, .02, .21, -100, 4, .4, .75, -50, 0, 0, 0], [1, -70, -103, -27, -13, -.37, .02, .23, -93, 12, .43, .75, -39, 0, 0, 0], [1.05, -49, -84, -27, -15, -.36, -.02, .26, -82, 22, .46, .755, -20, 0, 0, .01], [1.1, -28, -54, -30, -16, -.32, -.07, .33, -64, 34, .5, .765, 7, 0, 0, .02],
  [1.14, -14, -32, -34, -18, -.25, -.14, .43, -50, 42, .53, .775, 42, 0, 0, .035], [1.183, -5, -14, -35, -19, -.13, -.22, .53, -42, 46, .55, .79, 90, 0, 0, .05], [1.22, 1, 0, -33, -18, .0, -.22, .57, -36, 49, .56, .8, 134, 0, 0, .06], [1.26, 6, 14, -29, -16, .1, -.17, .55, -30, 51, .57, .805, 180, 0, 0, .075]
], HITE = { contact: [50, 40, 19, -2, -13, -20, -9, 7], upper: [46, 31, 6, -15, -25, -27, -5, 18], down: [56, 48, 33, 14, -3, -17, -13, -2] };
/** 치고 난 뒤 [시각, 손 셋, 배트 방위·높이각, 가슴, 골반, 뒷손 놓음] */
const FN = {
  one: [[1.3, .17, -.13, .47, 222, 18, 27, 9, 0], [1.36, .25, -.06, .38, 270, 29, 42, 15, 0], [1.44, .33, .05, .27, 314, 28, 56, 22, .5], [1.56, .41, .15, .14, 358, 4, 69, 30, 1], [1.7, .43, .14, .05, 390, -26, 77, 36, 1], [1.84, .41, .05, .04, 396, -46, 73, 36, 1]],
  high: [[1.3, .17, -.13, .47, 222, 18, 27, 9, 0], [1.36, .23, -.05, .37, 271, 31, 41, 14, 0], [1.44, .25, .07, .27, 316, 31, 53, 20, 0], [1.56, .22, .17, .18, 360, 6, 64, 27, 0], [1.7, .18, .19, .14, 394, -26, 71, 33, 0], [1.84, .18, .17, .14, 401, -37, 69, 33, 0]],
  long: [[1.3, .13, -.14, .52, 212, 15, 22, 8, 0], [1.36, .17, -.07, .46, 252, 24, 34, 11, 0], [1.44, .21, .02, .36, 296, 28, 46, 17, 0], [1.56, .23, .1, .25, 336, 20, 57, 23, 0], [1.7, .22, .13, .2, 362, 5, 64, 28, 0], [1.84, .2, .1, .2, 368, -8, 62, 28, 0]],
  low: [[1.3, .17, -.16, .46, 222, 12, 25, 9, 0], [1.36, .22, -.12, .38, 270, 18, 37, 12, 0], [1.44, .25, -.06, .29, 311, 16, 47, 17, 0], [1.56, .25, .01, .21, 340, 8, 55, 22, 0], [1.7, .23, .03, .19, 354, -3, 60, 26, 0], [1.84, .22, .0, .2, 357, -12, 57, 26, 0]]
}, FNB = [[-25, -14, -26, 53, .58, .81, .09], [-19, -12, -21, 56, .59, .815, .11], [-12, -10, -17, 58, .6, .82, .13], [-6, -8, -13, 60, .61, .825, .14], [-3, -6, -11, 60, .61, .825, .15], [-2, -5, -10, 52, .62, .83, .16]],
  REST = [[2.05, 12, 30, -3, -3, .15, -.1, .3, -20, 30, .68, .84, 282, 14, 0, .3], [2.25, -12, -8, -4, -2, .06, -.23, .3, -36, 6, .7, .85, 214, 30, 0, .4], [2.45, -26, -28, -5, -2, .01, -.25, .3, -40, 2, .7, .85, 172, 40, 0, .41]];
/** 두 손 어깨 너머(high)는 끝까지: 등 뒤로 다 감겼다가 되튀어 배트를 높이 든 채 멈춘다. 칸은 SC와 같다 */
const HIGH = [
  [1.3, 9, 27, -27, -17, .17, -.12, .46, -25, 53, .58, .81, 222, 20, 0, .09], [1.36, 14, 41, -25, -16, .24, -.05, .36, -19, 56, .59, .815, 272, 34, 0, .1], [1.44, 19, 55, -24, -15, .27, .03, .26, -12, 57, .58, .81, 326, 27, 0, .1],
  [1.5, 22, 63, -23, -16, .27, .08, .2, -7, 56, .57, .805, 374, 0, 0, .1], [1.56, 25, 69, -22, -17, .27, .11, .17, -3, 53, .56, .8, 422, -29, 0, .1], [1.63, 27, 72, -20, -19, .26, .13, .18, 0, 50, .56, .8, 452, -35, 0, .1],
  [1.7, 27, 72, -18, -18, .24, .12, .22, 2, 50, .57, .805, 441, -24, 0, .1], [1.77, 26, 71, -16, -16, .2, .1, .29, 5, 51, .59, .815, 394, 8, 0, .11], [1.84, 24, 69, -14, -14, .16, .08, .35, 9, 53, .61, .825, 342, 35, 0, .13],
  [1.95, 22, 63, -11, -12, .13, .06, .38, 15, 56, .63, .84, 309, 47, 0, .16], [2.05, 20, 57, -9, -10, .11, .05, .38, 19, 58, .65, .845, 301, 50, 0, .18], [2.25, 17, 49, -6, -8, .1, .04, .37, 21, 57, .67, .85, 299, 55, 0, .21], [2.45, 15, 44, -4, -7, .1, .04, .36, 21, 55, .68, .85, 298, 57, 0, .22]
];
const SWG = Object.fromEntries(['contact', 'upper', 'down'].flatMap(ty => Object.keys(FN).map(ex => {
  const u = ty == 'upper' ? 1 : 0, d = ty == 'down' ? 1 : 0, R = HITP.map((r, i) => { const q = [...r], w = [0, 0, .4, .8, 1, 1, 1, 1][i]; q[13] = HITE[ty][i]; q[4] += (-6 * u + 7 * d) * w; q[3] += (2 * u - 3 * d) * w; q[6] += (-.05 * u + .045 * d) * [0, .4, 1, 1, .6, 0, 0, 0][i]; return q; });
  FN[ex].forEach((r, i) => { const b = FNB[i], w = [.8, .6, .4, .2, .1, 0][i], z = [.3, .7, 1, 1, .8, .5][i]; R.push([r[0], r[7], r[6] - 7 * d * z, b[0], b[1] + (-6 * u + 7 * d) * w, r[1], r[2] + (.05 * u - .09 * d) * z, r[3], b[2], b[3], b[4], b[5], r[4], r[5] + (13 * u - 13 * d) * z, r[8], b[6]]); });
  if (ex == 'high') { R.length = HITP.length; for (const r of HIGH) { const q = [...r], z = ss(r[0], 1.24, 1.4) * (1 - ss(r[0], 1.44, 1.6)), w = 1 - ss(r[0], 1.26, 1.7); q[2] -= 7 * d * z; q[4] += (-6 * u + 7 * d) * w; q[6] += (.05 * u - .09 * d) * z; q[13] += 13 * (u - d) * z; R.push(q); } }
  const f = curve(ex == 'high' ? R : [...R, ...REST]); return [ty + ex, t => { const v = f(t), o = {}; SC.forEach((k, i) => o[k] = v[i]); return o; }];
})));
/** 타석에 들어서서 하는 준비: 배트 끝으로 플레이트를 톡톡 치고 → 투수 쪽을 겨누고 → 세운다. 뒷발은 제자리, 길이는 m, 각은 도
 *  [초, 골반 방위·기울기 둘, 가슴 방위·기울기 둘, 골반 x·y·z, 두 손 x·y·z(가슴 기준), 배트가 뻗는 쪽, 앞팔꿈치, 뒷팔꿈치, 앞발 x·y·z·방위·뒤꿈치] */
const RITE = curve([[.6, -87, -5, -1, -83, -11, 1, .287, .858, .135, -.006, -.301, .401, -.74, -.66, .14, .7, -.68, -.21, -.72, -.65, -.24, .126, .063, .322, -84, 15], [.75, -88, -7, 0, -85, -13, 1, .283, .853, .181, -.026, -.287, .418, -.77, -.63, .11, .68, -.71, -.18, -.73, -.64, -.24, .091, .012, .383, -88, 2], [.88, -86, -11, 1, -82, -21, 3, .278, .816, .187, -.03, -.245, .443, -.77, -.63, .11, .65, -.74, -.16, -.71, -.67, -.2, .086, .003, .392, -88, 0], [.97, -79, -27, 6, -65, -42, 23, .274, .733, .187, -.081, -.133, .479, -.72, -.68, .13, .55, -.83, -.03, -.69, -.7, -.15, .086, .003, .392, -88, 0], [1.05, -76, -32, 9, -58, -49, 36, .273, .709, .187, -.074, -.088, .499, -.67, -.73, .16, .52, -.86, .01, -.69, -.72, -.08, .086, .003, .392, -88, 0], [1.2, -76, -32, 9, -58, -49, 36, .273, .708, .187, -.066, -.045, .48, -.66, -.73, .16, .47, -.88, .08, -.68, -.73, 0, .086, .003, .392, -88, 0], [1.35, -76, -32, 9, -58, -48, 35, .273, .708, .187, -.067, -.092, .502, -.66, -.73, .16, .53, -.85, .01, -.71, -.7, -.07, .086, .003, .392, -88, 0], [1.5, -76, -29, 8, -58, -44, 31, .274, .723, .189, -.109, -.093, .429, -.76, -.52, .37, .54, -.84, .02, -.74, -.66, -.15, .086, .003, .392, -88, 0], [1.62, -78, -23, 5, -61, -33, 20, .277, .777, .195, -.102, -.083, .362, -.73, -.22, .65, .54, -.84, .03, -.74, -.65, -.14, .086, .003, .392, -88, 0], [1.75, -80, -14, 2, -64, -19, 9, .281, .84, .203, -.028, -.11, .397, -.5, .04, .87, .61, -.79, -.07, -.73, -.68, -.07, .086, .003, .392, -88, 0], [1.88, -83, -7, 1, -68, -8, 3, .282, .851, .205, .056, -.109, .425, -.3, .22, .93, .62, -.76, -.17, -.69, -.72, .11, .086, .003, .392, -88, 0], [2, -85, -6, 1, -72, -5, 2, .279, .851, .202, .098, -.083, .418, -.16, .34, .93, .6, -.77, -.2, -.62, -.74, .26, .086, .003, .392, -88, 0], [2.1, -86, -6, 0, -75, -5, 1, .275, .853, .195, .113, -.065, .399, -.13, .44, .89, .59, -.78, -.2, -.59, -.74, .3, .086, .003, .392, -88, 0], [2.25, -87, -6, 0, -80, -5, 1, .266, .855, .182, .046, 0, .383, -.12, .64, .76, .57, -.82, 0, -.66, -.68, .33, .086, .003, .392, -88, 0], [2.4, -89, -6, 0, -86, -5, 0, .245, .852, .158, -.142, .112, .388, -.11, .91, .41, .5, -.77, .4, -.77, -.63, .1, .086, .003, .392, -88, 0], [2.55, -91, -6, 0, -92, -8, 0, .195, .834, .111, -.167, .169, .356, -.04, .99, .12, .58, -.58, .57, -.72, -.67, .15, .086, .003, .392, -88, 0], [2.7, -93, -6, -1, -98, -10, -1, .144, .816, .064, -.143, .198, .306, .1, .99, -.1, .61, -.38, .7, -.68, -.67, .3, .086, .003, .392, -88, 0], [2.85, -95, -6, -1, -104, -13, -3, .119, .807, .042, -.12, .209, .25, .17, .95, -.28, .59, -.26, .76, -.65, -.66, .38, .086, .003, .392, -88, 0], [3.05, -98, -6, -2, -108, -16, -4, .119, .817, .049, -.113, .206, .242, .2, .91, -.35, .65, -.26, .71, -.65, -.66, .37, .086, .003, .392, -88, 0]]), RITE_K = ['pw', 'pa', 'pb', 'cw', 'ca', 'cb', 'px', 'py', 'pz', 'hx', 'hy', 'hz', 'Dx', 'Dy', 'Dz', 'Lx', 'Ly', 'Lz', 'Rx', 'Ry', 'Rz', 'Fx', 'Fy', 'Fz', 'Fw', 'Fp'], RITE_END = 2.95;
/** 선수마다 다른 준비. d 플레이트 치는 깊이, h 겨눈 채 머무는 초, s 시작 */
const RITES = [[.38, { d: 1, h: .28, s: .6 }], [.58, { d: 1, h: 0, s: .6 }], [.84, { d: 0, h: .75, s: 1.3 }], [1, { d: 0, h: .05, s: 1.4 }]];
/** 팔꿈치가 향하는 쪽(가슴 기준): 앞팔 셋, 뒷팔 셋. 뒷팔꿈치는 옆구리로 떨어져 배 앞을 지나고, 앞팔꿈치는 길게 뻗었다가 다 치면 아래로 접힌다. 팔뚝이 사람 팔이 도는 만큼만 비틀리게 골라 둔 길 */
const ELB = (() => {
  const A = [[.93, .23, -.49, .84, -.34, -.91, -.24], [1, .27, -.34, .9, -.14, -.98, -.14], [1.05, .33, -.34, .88, .01, -.97, -.25], [1.1, .48, -.34, .81, .3, -.94, -.14], [1.14, .68, -.33, .65, .27, -.92, -.27], [1.183, .86, -.16, .49, .19, -.91, -.38], [1.22, .88, -.33, .33, .13, -.93, -.36], [1.24, .78, -.61, -.16, .11, -.94, -.31]], E = {
    one: [[1.26, .65, -.7, -.29, .09, -.95, -.29], [1.28, .49, -.79, -.36, -.08, -.98, -.2], [1.3, .31, -.86, -.41, -.24, -.97, -.09], [1.33, .11, -.91, -.4, -.43, -.87, .25], [1.36, -.07, -.94, -.33, -.62, -.34, .71], [1.4, -.07, -.97, -.25, -.66, 0, .75], [1.44, -.04, -.98, -.19, -.68, .17, .71], [1.5, .07, -1, -.03, -.79, .28, .54], [1.56, .2, -.98, .05, -.94, .15, .31], [1.63, .23, -.97, .09, -.98, 0, .2], [1.7, .26, -.96, .13, -.99, -.16, .07], [1.84, .08, -1, -.01, -.97, 0, .25], [1.95, .27, -.84, -.46, -.57, -.7, .43], [2.05, .41, -.72, -.56, -.36, -.93, .1], [2.15, .65, -.58, -.49, -.33, -.93, -.18], [2.25, .79, -.51, -.34, -.49, -.84, -.2], [2.45, .88, -.45, -.17, -.63, -.75, -.21]],
    high: [[1.26, .65, -.7, -.3, .09, -.95, -.29], [1.28, .48, -.78, -.39, -.1, -.97, -.22], [1.3, .3, -.85, -.44, -.11, -.98, -.18], [1.33, .1, -.9, -.43, -.52, -.76, .38], [1.36, .1, -.91, -.41, -.58, -.34, .74], [1.4, .13, -.94, -.32, -.4, -.48, .78], [1.44, .18, -.96, -.23, -.27, -.47, .84], [1.5, .23, -.97, -.03, -.14, -.16, .98], [1.56, .21, -.97, .12, -.15, .17, .97], [1.63, .2, -.95, .25, -.15, .05, .99], [1.7, .25, -.95, .2, -.16, -.3, .94], [1.77, .42, -.9, .08, -.25, -.75, .6], [1.84, .6, -.79, .03, -.45, -.87, .2], [1.95, .7, -.71, .03, -.62, -.78, .1], [2.05, .72, -.69, .06, -.68, -.72, .12], [2.25, .73, -.67, .1, -.7, -.7, .14], [2.45, .73, -.67, .1, -.7, -.7, .14]],
    long: [[1.26, .65, -.7, -.29, .09, -.95, -.29], [1.28, .5, -.79, -.34, -.08, -.98, -.21], [1.3, .34, -.86, -.37, -.08, -.98, -.18], [1.33, .16, -.92, -.36, -.46, -.87, .19], [1.36, -.02, -.95, -.32, -.69, -.34, .63], [1.4, -.01, -.97, -.25, -.57, -.17, .8], [1.44, .01, -.98, -.18, -.42, -.33, .84], [1.5, .2, -.98, -.09, -.28, -.16, .95], [1.56, .19, -.98, .01, -.18, 0, .98], [1.63, .34, -.93, .12, -.17, 0, .99], [1.7, .34, -.92, .18, -.2, 0, .98], [1.84, .36, -.93, .09, -.28, 0, .96], [1.95, .47, -.84, -.28, -.45, -.49, .75], [2.05, .39, -.72, -.58, -.35, -.93, .11], [2.15, .64, -.58, -.51, -.33, -.93, -.18], [2.25, .79, -.51, -.34, -.49, -.84, -.2], [2.45, .88, -.45, -.17, -.63, -.75, -.21]],
    low: [[1.26, .65, -.7, -.3, .09, -.95, -.29], [1.28, .48, -.77, -.41, -.11, -.97, -.24], [1.3, .3, -.83, -.47, -.13, -.97, -.22], [1.33, .11, -.87, -.48, -.56, -.76, .33], [1.36, .1, -.87, -.48, -.6, -.17, .78], [1.4, .11, -.88, -.47, -.5, -.17, .85], [1.44, .14, -.88, -.45, -.47, 0, .88], [1.5, .21, -.9, -.38, -.44, 0, .9], [1.56, .26, -.91, -.32, -.44, 0, .9], [1.63, .28, -.92, -.25, -.46, 0, .89], [1.7, .3, -.93, -.2, -.48, 0, .88], [1.84, .26, -.93, -.25, -.53, 0, .85], [1.95, .31, -.84, -.45, -.48, -.32, .81], [2.05, .4, -.72, -.56, -.47, -.86, .22], [2.15, .64, -.58, -.5, -.67, -.72, .15], [2.25, .79, -.51, -.34, -.73, -.69, 0], [2.45, .88, -.45, -.17, -.74, -.66, -.11]]
  }; return Object.fromEntries(Object.keys(E).map(k => [k, curve([...A, ...E[k]])]));
})();
const DG = 180 / Math.PI, qY = a => new T.Quaternion().setFromAxisAngle(V(0, 1, 0), a / DG), qX = a => new T.Quaternion().setFromAxisAngle(V(1, 0, 0), a / DG);
/** 방위 yaw로 돌고 x·z 쪽으로 lx·lz만큼 기운 방향(도), 그 반대 */
const leanQ = (yaw, lx, lz) => new T.Quaternion().setFromUnitVectors(V(0, 1, 0), V(Math.tan(lx / DG), 1, Math.tan(lz / DG)).normalize()).multiply(qY(yaw));
const unlean = q => { const u = V(0, 1, 0).applyQuaternion(q), f = V(0, 0, 1).applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), u).invert().multiply(q)); return [Math.atan2(f.x, f.z) * DG, Math.atan2(u.x, u.y) * DG, Math.atan2(u.z, u.y) * DG]; };
/** 앞꿈치 자리에서 발목 자리 */
const heel = (x, y, z, w, p) => V(0, .039, -.131).applyQuaternion(qX(p)).applyQuaternion(qY(w)).add(V(x, y + BALL, z));
const BALL = .055;
const NEU = { Left: 0, Right: 0 };
const TM0 = { u: 0, d: 0 }, NOWG = [0, 0, 0, 0], CHC = [0, .224, .046], OFF = [-.2, -.33, .27], BACK = 1.05;
/** 배트 끝이 지나간 자리에 잠깐 남는 초승달 궤적. 스윙 시계로 그려서 화면이 멈추면 궤적도 같이 멈춘다 */
class Slash {
  constructor(root) {
    const N = this.N = 44, C = 5, ix = []; for (let i = 0; i < N - 1; i++) for (let c = 0; c < C - 1; c++) { const p = i * C + c; ix.push(p, p + 1, p + C, p + 1, p + C + 1, p + C); }
    const g = this.g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.p = new Float32Array(N * C * 3), 3)); g.setAttribute('color', new T.BufferAttribute(this.c = new Float32Array(N * C * 4).fill(1), 4)); g.setIndex(ix);
    this.m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, side: T.DoubleSide, depthWrite: false, fog: false })); this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 3; this.s = []; root.add(this.m);
  }
  draw(t, g, D, bu) {
    const S = this.s, a = 1.0, b = 1.36; if (!S.length || t < S[S.length - 1].t) S.length = 0; if (t > .9 && t < b + .1 && !(S.length && t - S[S.length - 1].t < 1e-4)) S.push({ t, g: g.clone(), D: D.clone() });
    const h = Math.min(t, b), k = Math.max(a, S[0]?.t ?? 9, a + (t - b + .06) * 1.5), f = 1 - Math.max(0, (t - b) / .26); this.m.visible = S.length > 1 && bu < .05 && h > k + .01 && f > 0; if (!this.m.visible) return;
    const q = new T.Quaternion(), N = this.N, W = [1, .72, .34, .1, 0], L = [0, .07, .22, .62, .5]; let j = 1;
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1), x = k + (h - k) * u; while (j < S.length - 1 && S[j].t < x) j++; const A = S[j - 1], B = S[j], y = clamp((x - A.t) / (B.t - A.t || 1), 0, 1); q.setFromUnitVectors(A.D, B.D); const d = A.D.clone().applyQuaternion(new T.Quaternion().slerp(q, y)), p = A.g.clone().lerp(B.g, y), w = .46 * Math.sin(Math.PI * Math.min(1, .06 + u * .72)) ** .8 * Math.min(1, u * 5), al = f * u ** .6;
      for (let c = 0; c < 5; c++) { const r = .845 - W[c] * w, n = i * 5 + c; this.p[n * 3] = p.x + d.x * r; this.p[n * 3 + 1] = p.y + d.y * r; this.p[n * 3 + 2] = p.z + d.z * r; this.c[n * 4 + 3] = al * L[c]; }
    }
    this.g.attributes.position.needsUpdate = this.g.attributes.color.needsUpdate = true;
  }
}
export class Batter extends Actor {
  constructor(team) { super('batter', team); this.bat = makeBat(); this.root.add(this.bat); this.slash = new Slash(this.root); this.type = 'contact'; this.aimPt = V(0, .75, .3); this.bunt = 0; this.homes = {}; this.fts = {}; this.lf = 0; this.pl = 0; this.lo = 0; this.eye = null; }
  /** 타격폼 교체. st: 손 위치, 배트 각, 한 손 마무리, 배트 흔들기 */
  setForm(form, st = {}) {
    this.st = { th: 0, el: 0, hands: [0, 0, 0], one: 0, wag: 1, ...st }; this.sc = 's_' + form;
    const h = n => { const x = Math.sin((this.who?.num || 7) * n + (this.who?.name?.length || 3)) * 43758.5; return (x - Math.floor(x)) * 2 - 1; }, y = STY[form] || STY.ha, z = this.zz = styleOf(this.who), k = KICK[z.kick]; this.sty = { ...y, ...k, f: z.ext, g: ANG[z.ang], sp: SPD[z.spd], w: y.w + h(1.3) * .035, o: y.o + h(2.1) * .035, c: y.c + h(3.7) * .012, k: [k.k[0], k.k[1] * (1 + h(4.9) * .14), k.k[2]], v: y.v * (1 + h(5.3) * .1) }; this.tm = null;
    this.stn = this.fts[form] ??= this._grab(this.sc, .13); this.bnt ??= this._grab('bunt', .62);
    if (!this.homes[form]) { const ty = this.type; this.type = 'contact'; this.enter(); this.g.position.set(0, 0, 0); this.g.rotation.set(0, 0, 0); this.home = this.g.position; const h = this._rig(this._par(SW.hit, 0, NOWG, [0, 0, 0, 0, 0, 0, 0, 0])); this.type = ty; this.homes[form] = V(BAR - h.x, 0, .3 - h.z); this.exit(); }
    this.home = this.homes[form]; this.g.position.copy(this.home);
  }
  /** 모션캡처 한 장면에서 몸을 숫자로 읽는다. 뒷발 앞꿈치가 원점 */
  _grab(clip, t) {
    this.enter(); this.g.position.set(0, 0, 0); this.g.rotation.set(0, 0, 0); this.pose(clip, t); const cq = this.wq('Spine1'), iq = cq.clone().invert(), c = this.wp('Spine1').add(V(...CHC).applyQuaternion(cq)), g = this.palm('Left').lerp(this.palm('Right'), clip == 'bunt' ? .5 : .4).sub(c).applyQuaternion(iq), h = this.wp('Hips'), ft = n => { const q = this.wq(n + 'Foot'), f = V(0, 0, 1).applyQuaternion(q), w = Math.atan2(f.x, f.z) * DG, a = this.wp(n + 'Foot'); return { x: a.x + Math.sin(w / DG) * .131, z: a.z + Math.cos(w / DG) * .131, w }; }, L = ft('Left'), R = ft('Right'), [pw, pa, pb] = unlean(this.wq('Hips')), [cw, ca, cb] = unlean(cq), e = n => { const s = this.wp(n + 'Arm'), l = this.wp(n + 'Hand').sub(s).normalize(), d = this.wp(n + 'ForeArm').sub(s); return d.addScaledVector(l, -d.dot(l)).normalize().applyQuaternion(iq); }, l = e('Left'), r = e('Right'); this.exit();
    return { px: h.x - R.x, py: h.y, pz: h.z - R.z, pw, pa, pb, cw, ca, cb, hx: g.x, hy: g.y, hz: g.z, th: 0, el: 0, Lx: l.x, Ly: l.y, Lz: l.z, Rx: r.x, Ry: r.y, Rz: r.z, Fx: L.x - R.x, Fy: 0, Fz: L.z - R.z, Fw: L.w, Fp: 0, Bx: 0, By: 0, Bz: 0, Bw: R.w, Bp: 0, of: 0 };
  }
  /** 타석에서의 월드 x 부호 (우타 +1, 좌타 -1) */
  get side() { return this.mir ? -1 : 1; }
  /** rc: 달리기와 이어질 때 쓰는 시계(치고 나서 흐른 초) */
  swing(t, load = 0, clock = 0, rc = null) { this.enter(); this._swing(t, load, clock); this.settle('swing', null); this.store('swing', rc); if (this.sv) this.sv.gz = null; this.exit(); }
  /** 배트를 놓고 달린다. 손에서 떠난 배트는 돌면서 떨어져 그 자리에 남는다. 땅에 닿는 순간 true */
  drop(t) {
    const R = this.root; if (!this.dropped) { this.dropped = true; const p = R.localToWorld(this.bat.position.clone()), d = V(0, 1, 0).applyQuaternion(this.bat.quaternion); d.x *= this.side; const k = this.side; this.toss = { t, p, q: new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d), e: V((this.home.x + .42) * k, .034, this.home.z - .62), d: V(.62 * k, 0, -.78).normalize() }; this.toss.q2 = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), this.toss.d); }
    const o = this.toss, T_ = .48, x = clamp((t - o.t) / T_, 0, 1), w = _a.copy(o.p).lerp(o.e, x); w.y = o.p.y + (o.e.y - o.p.y + 4.9 * T_ * T_) * x - 4.9 * T_ * T_ * x * x; R.updateMatrixWorld(true); const q = o.q.clone().slerp(o.q2, x * x * (3 - 2 * x)), d = V(0, 1, 0).applyQuaternion(q); d.x *= this.side; // 몸이 달려가도 배트는 월드에 붙어 있다
    this.bat.position.copy(R.worldToLocal(w)); this.bat.quaternion.setFromUnitVectors(V(0, 1, 0), d); if (x < 1 || o.end) return false; o.end = 1; return true;
  }
  /** 홈런 뒤의 빠던. 휘두른 자세(u=0)에서 몸을 세워 타구를 지켜보다 방망이를 놓는다. 놓은 뒤의 방망이는 fly()가 맡는다. 바닥에 닿는 순간 true */
  flip(u, kind, look, clk) {
    const F = FLIPS[kind] || SAD[kind], k = this.side, G = this.g, S = T.MathUtils.smoothstep; this.enter(); if (!this.fp) { const v = this.sv; this.fp = { k: kind, x: v?.hx ?? this.home.x, z: v?.hz ?? this.home.z }; }
    const f = this.fp, HN = F.hand || 'Left', HO = HN == 'Left' ? 'Right' : 'Left', hs = HN == 'Left' ? 1 : -1, hg = hs > 0 ? 0 : .155, yw = clamp(Math.atan2(look.x * k - f.x, Math.max(6, look.z - f.z)), -.6, .6) * .8; G.position.set(f.x, 0, f.z); G.rotation.set(0, yw, 0); G.updateMatrixWorld(true); this.ready(Math.sin(clk * 1.9) * .003, .97);
    this.settle('flip', clk); this.lk = look; this.gaze(clk, 'flip'); this.lk = null; this.feet(clk); if (F.sad) { const X = V(1, 0, 0).applyQuaternion(G.quaternion), q = F.sad * S(u, .12, .85), sh = F.sad > 0 ? Math.sin(Math.max(0, u - .9) * 6.5) * .16 * S(u, .9, 1.1) * (1 - S(u, 1.7, 2.1)) : 0, rot = (n, x, a) => this.setWQ(n, new T.Quaternion().setFromAxisAngle(x, a).multiply(this.wq(n))); rot('LowerBack', X, q * .22); rot('Spine1', X, q * .34); rot('Neck', X, q * .4); rot('Head', X, q * .5); if (sh) rot('Head', V(0, 1, 0), sh); } G.updateMatrixWorld(true);
    if (!f.L) { const g = G.worldToLocal(this.fz.g.clone()), d = this.fz.D.clone().applyQuaternion(G.quaternion.clone().invert()), r = G.worldToLocal(this.wp(HO + 'Hand')); g.addScaledVector(d, hg); if (hs < 0 && this.fz.off > .05) f.hs = G.worldToLocal(this.wp(HN + 'Hand')); f.L = curve([[0, ...g.toArray(), ...d.toArray()], ...F.k]); f.R = curve([[0, ...r.toArray()], ...F.h]); }
    const q = f.L(u), du = Math.min(.05, Math.max(0, u - (f.u ?? 0))), D = V(q[3], q[4], q[5]).normalize().applyQuaternion(G.quaternion); if (u < F.r) { D.copy(turn(f.D || this.fz.D, D, 13 * du)); f.D = D.clone(); } /* 배트가 반대쪽으로 순간에 넘어가지 않고 돌아서 간다 */ const g = G.localToWorld(V(q[0], q[1], q[2])), dir = (x, y, z) => V(x * hs, y, z).applyQuaternion(G.quaternion), w = S(u, F.r, F.r + .16);
    { const v = g.clone().sub(this.wp(HN + 'Arm')), L = lerp(f.r0 ??= Math.min(.3, v.length()), .3, S(u, 0, .22)) ** 2 - v.lengthSq(), o = dir(.86, .42, .28).normalize(), b = v.dot(o); if (L > 0) g.addScaledVector(o, Math.sqrt(b * b + L) - Math.abs(b)); } // 손이 어깨를 뚫고 지나가면 팔이 확 돈다: 어깨 바깥으로 돌아서 내린다
    const E0 = this.elb, ds = Math.min(.05, Math.max(0, u - (f.u ?? 0))), pl = (n, d, to) => { // 팔꿈치는 어깨와 손을 잇는 축 둘레로만, 정해진 빠르기 안에서 돈다
      if (!E0) return d; const x = to.clone().sub(this.wp(n + 'Arm')).normalize(), P = f.po ??= {}, a = P[n] || E0[n].clone(); a.addScaledVector(x, -a.dot(x)); if (a.lengthSq() < 1e-4) a.copy(d); a.addScaledVector(x, -a.dot(x)).normalize(); const b = d.addScaledVector(x, -d.dot(x)).normalize(); return P[n] = a.applyAxisAngle(x, clamp(Math.atan2(x.dot(V().crossVectors(a, b)), a.dot(b)), -7 * ds, 7 * ds)).clone(); }, hr = G.localToWorld(V(...f.R(u))); f.u = u; this.ik(HO, hr, pl(HO, dir(-1, -.7, -.35), hr));
    this.tame(HO, ds);
    const pL = pl(HN, dir(.9, -.8, -.3), g); const hx = f.hs ? S(u, 0, .34) : 1; /* 한 손으로 끝낸 타자는 뒷손이 배트로 돌아와 넘겨받는다 */ this.ik(HN, hx < 1 ? G.localToWorld(f.hs.clone()).lerp(g, hx) : g, pL.clone()); if (w < 1) { if (hs > 0) this._reach1(g, D); this.hold(HN, g.clone().addScaledVector(D, hs > 0 ? .06 : 0), D, (1 - w) * hx, pL.clone()); if (!f.o) { this.bat.position.copy(g).addScaledVector(D, -hg); this.bat.quaternion.setFromUnitVectors(V(0, 1, 0), D); } } this.tame(HN, ds);
    this.store('flip', clk); this.exit(); const R = this.root;
    if (u < F.r) { const d = D.clone(); d.x *= k; f.w = { p: R.localToWorld(this.bat.position.clone()), d }; return false; } return this.fly(u);
  }
  /** 팔뚝이 제 축으로 도는 것(비틀림)만 정해진 빠르기 안에 묶는다. 뼈가 뻗은 쪽과 손의 자리·방향은 그대로다. dt가 null이면 이어진 장면이 아니다 */
  tame(side, dt, rate = 10) {
    const N = [side + 'Arm', side + 'ForeArm', side + 'Hand'], Q = N.map(n => this.wq(n)), P = N.map(n => this.wp(n)), T0 = this.tws ??= {}, L = T0[side], o = T0[side] = [0, 1].map(i => { const d = P[i + 1].clone().sub(P[i]).normalize(), q = Q[i], l = dt == null || !L ? null : L[i]; if (l) { const t = new T.Quaternion().setFromUnitVectors(l.d, d).multiply(l.q), a = t.angleTo(q), m = rate * dt; if (a > m) q.copy(t.slerp(q, m / a)); } return { d, q: q.clone() }; });
    this.setWQ(N[0], Q[0]); this.setWQ(N[1], Q[1]); this.setWQ(N[2], Q[2]);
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
  /** 이 순간의 몸을 숫자로. 준비(폼) → 웅크리며 다리 들기(lf) → 딛기(pl) → 스윙 표. K: 이 공에 맞추려고 옮긴 만큼 */
  _par(t, load, wg, K) {
    const A = this.stn, Y = this.sty, M = this.tm || TM0, u = this.lf, p = Math.max(this.pl, ss(t, .92, 1.02)), up = u * (1 - p), lo = Math.max(this.lo, ss(t, .93, 1.05)), W = t < SW.hit ? ss(t, 1, SW.hit) : 1 - ss(t, SW.hit, 1.42), kk = 1 + .22 * M.u - .4 * M.d, h = Y.sp.h, sn = Math.sin, P = { ...A };
    // 준비 → 웅크림(골반과 가슴을 뒤로 감고 무릎을 굽히며 체중을 뒷발에) → 딛기(골반만 먼저 열리고 손은 뒤에 남는다)
    P.py = Math.min(P.py, .815) - Y.c * .8 - .015 - (.05 + .03 * load) * u - .02 * load - .04 * M.u + .015 * M.d; P.pw += -(Y.tw * 1.3 + 5) * up + (5 * p + 12 * h * lo); P.cw += -(Y.tw + 8) * up - 5 * p - 4 * load; P.ca -= 7 * up + 4 * load + 2 * p; P.cb += wg[1] * DG * 2 + 2.5 * up; P.pa -= 5 * up + 3 * load;
    P.hx += -.02 * up - .06 * p + Y.g[3]; P.hy += wg[2] + .02 * up + Y.g[2] - .05 * M.u + .055 * M.d - .01 * p + this.st.hands[1]; P.hz += wg[3] - .02 * up - .03 * p;
    const gp = Y.gp - .06, ox = A.Fx + Y.o, S = [ox > .06 ? .06 + .14 * Math.tanh((ox - .06) / .14) : ox, A.Fz + Y.w], lx = lerp(S[0], -.13, .75), D = [.03 + Y.o * .12, gp], q = p * p * (3 - 2 * p); let fx = S[0], fy = 0, fz = S[1], fp = 0; // 앞발: 준비 → 들기 → 딛기
    if (Y.s == 'tap') { const a = ss(u, 0, .5), b = ss(u, .5, 1); fx = lerp(S[0], lx - .1, a); fz += (Y.k[2] - .06) * a + .06 * b; fy += Y.k[1] * kk * (.6 * sn(Math.PI * a) * (a < 1 ? 1 : 0) + b); fp = 22 * sn(Math.PI * a) + 20 * b; }
    else { const m = Math.min(.31, Y.k[1] * kk * .8); fx = lerp(S[0], lx - .8 * m, u); fy += m * u; fz += Y.k[2] * u * kk; fp = (Y.s == 'kick' ? 20 : Y.s == 'toe' ? 34 : 14) * u; }
    if (Y.r == 'heel') { const h = Math.max(0, sn(this.hp || 0)) * (1 - u) * (1 - p); fp += 16 * h; }
    const e = lerp(A.pz / Math.max(.2, A.Fz), .47, .8) * S[1], pz = e - (.05 + .04 * Math.min(1, Y.k[1] * 4)) * u; fz = lerp(fz, Math.min(fz, pz + .2), Y.s == 'toe' ? u * .6 : u); /* 든 발은 무릎 밑으로 당겨 온다 */ P.Fx = lerp(fx, D[0], q); P.Fz = lerp(fz, D[1], q); P.Fy = lerp(fy, 0, Math.max(q, ss(p, .5, 1))) + .03 * sn(Math.PI * p) * (Y.s == 'toe' ? .8 : .3); P.Fp = fp * (1 - ss(p, .35, .95)); P.Fw = lerp(A.Fw + clamp(S[0] * 130, 0, 24) - 4 * up, -64, q);
    P.pz = lerp(pz, .4 * gp, p) + wg[0]; P.py = lerp(P.py, Math.min(P.py, .755 - load * .015), p); P.px = lerp(A.px, .13, p); P.Bp = 6 * p; P.th = -38 - 5 * ss(t, 0, .93); P.el = 58; // 배트 각의 폼 차이는 _swing에서 더한다
    if (t > .93) {
      const T1 = this.tab(t), T0 = this.tab(.93), w = 1 - ss(t, .93, 1.08), el = ELB[TFIN[this.type]?.[this.sty.f] || this.sty.f], E = el(t), E0 = el(.93), g = T1.Fz = gp, k = (n, v, v0) => P[n] = v + (P[n] - v0) * w;
      for (const n of ['pw', 'cw', 'ca', 'cb', 'hx', 'hy', 'hz', 'Bw', 'Bp', 'py']) k(n, T1[n], T0[n]); ['Lx', 'Ly', 'Lz', 'Rx', 'Ry', 'Rz'].forEach((n, i) => k(n, E[i], E0[i])); k('pz', T1.f * g, T0.f * g); k('px', lerp(.13, .1, ss(t, .95, 1.2)), .13); k('pa', T1.ca * .35, T0.ca * .35); k('pb', T1.cb * .35, T0.cb * .35); P.Fw = lerp(P.Fw, -46, ss(t, 1.02, 1.24)); if (T1.of) { P.Rx = lerp(P.Rx, -.75, T1.of); P.Ry = lerp(P.Ry, -.4, T1.of); P.Rz = lerp(P.Rz, -.5, T1.of); } P.Bz = T1.dr; P.Bx = T1.dr * -.12; P.By = .06 * Math.sin(Math.PI * ss(t, 1.86, 2.24)); P.of = T1.of; P.cw -= 4 * (h - 1) * ss(t, .95, 1.02) * (1 - ss(t, 1.06, 1.16));
    }
    P.py -= K[0] * W; P.ca += K[1] * W; P.pa += K[1] * W * .3; P.cb += K[2] * W; P.kx = K[3] * W; P.ky = K[4] * W; P.kz = K[5] * W; return P;
  }
  tab(t) { return SWG[this.type + (TFIN[this.type]?.[this.sty.f] || this.sty.f)](t); }
  /** 숫자대로 골반·다리·등·쇄골을 세우고 두 손이 있을 자리를 돌려준다 */
  _rig(P) {
    const G = this.g, H = this.b.Hips, o = G.position; this.reset(); G.updateMatrixWorld(true); const L = heel(P.Fx, P.Fy, P.Fz, P.Fw, P.Fp).add(o), R = heel(P.Bx, P.By, P.Bz, P.Bw, P.Bp).add(o), hq = leanQ(P.pw, P.pa, P.pb), cq = leanQ(P.cw, P.ca, P.cb), lg = (this.rest.LeftLeg.length() + this.rest.LeftFoot.length()) * .992; let y = P.py;
    for (const [n, f] of [['LeftUpLeg', L], ['RightUpLeg', R]]) { const j = this.rest[n].clone().applyQuaternion(hq), dx = P.px + o.x + j.x - f.x, dz = P.pz + o.z + j.z - f.z; y = Math.min(y, f.y + Math.sqrt(Math.max(.05, lg * lg - dx * dx - dz * dz)) - j.y); } // 다리가 닿는 높이까지만 선다: 발은 절대 뜨지 않는다
    H.position.set(P.px, y, P.pz); H.quaternion.copy(hq); G.updateMatrixWorld(true);
    for (const [n, a, b] of [['LowerBack', .3, .5], ['Spine', .65, .85], ['Spine1', 1, 1]]) this.setWQ(n, b == 1 ? cq : leanQ(lerp(P.pw, P.cw, a), lerp(P.pa, P.ca, b), lerp(P.pb, P.cb, b)));
    const f = V(0, 0, 1).applyQuaternion(hq).setY(0).normalize(), kn = (n, t, w, pit, out) => { const pl = V(Math.sin(w / DG), .12, Math.cos(w / DG)).lerp(f, out).normalize(); this._two(n + 'UpLeg', n + 'Leg', n + 'Foot', t, pl, V(1, 0, 0)); this.setWQ(n + 'Foot', qY(w).multiply(qX(pit))); this.setWQ(n + 'ToeBase', qY(w).multiply(qX(pit * (t.y - o.y > .3 ? .8 : 0)))); };
    kn('Left', L, P.Fw, P.Fp, .35); kn('Right', R, P.Bw, P.Bp, .3);
    const c = this.wp('Spine1').add(V(...CHC).applyQuaternion(cq)), hd = V(P.hx, P.hy, P.hz), g = hd.clone().applyQuaternion(cq).add(c).add(V(P.kx || 0, P.ky || 0, P.kz || 0)); hd.copy(g).sub(c).applyQuaternion(cq.clone().invert());
    for (const [n, k] of [['Left', 1], ['Right', -1]]) { const d = k < 0 && P.of ? hd.clone().lerp(V(...OFF), P.of) : hd, x = d.x - k * .176, pr = clamp(d.z / .55, 0, 1) * .26 + clamp(-k * x / .5, -.25, 1) * .4, el = clamp(d.y / .4, -.4, 1) * .28; this.setWQ(n + 'Shoulder', cq.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(0, -k * pr, k * el)))); } // 팔을 뻗으면 어깨도 따라 나간다
    this.cq = cq; this.cc = c; return g;
  }
  /** 두 마디(허벅지·정강이, 위팔·아래팔)를 목표까지. 굽히는 면을 pole이 정하고 뼈의 비틀림도 그 면에 맞춘다. hr: 기본 자세에서 관절이 도는 축 */
  _two(A, F, H, target, pole, hr) {
    const ra = this.rest[F], rb = this.rest[H], l1 = ra.length(), l2 = rb.length(), a = this.wp(A), t = target.clone().sub(a), d = clamp(t.length(), Math.abs(l1 - l2) + .03, l1 + l2 - .002); t.normalize(); const p = pole.clone().addScaledVector(t, -pole.dot(t)).normalize(), c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), s = Math.sqrt(Math.max(0, 1 - c * c)), up = t.clone().multiplyScalar(c).addScaledVector(p, s), e = a.clone().addScaledVector(up, l1), lo = a.clone().addScaledVector(t, d).sub(e).normalize(), h = V().crossVectors(p, t).normalize();
    const m = (x, y) => { const X = x.clone().normalize(), Y = y.clone().addScaledVector(X, -y.dot(X)).normalize(); return new T.Matrix4().makeBasis(X, Y, V().crossVectors(X, Y)); }; this.setWQ(A, new T.Quaternion().setFromRotationMatrix(m(up, h).multiply(m(ra, hr).transpose()))); this.setWQ(F, new T.Quaternion().setFromRotationMatrix(m(lo, h).multiply(m(rb, hr).transpose()))); return e;
  }
  /** 한쪽 팔: 주먹이 배트(D 방향)의 grip을 쥐게. 손목이 도는 만큼은 아래팔이 반을 나눠 맡는다. w<1이면 놓은 손 자리 fr로 풀려 간다 */
  _arm(n, grip, D, pole, w = 1, fr = null) {
    const A = n + 'Arm', F = n + 'ForeArm', H = n + 'Hand', m = KIT.meta[this.kind][n], ax = V(...m.axis), up = V(...m.up), mg = V(...m.grip), hr = V().crossVectors(this.rest[F], this.rest[H]).normalize(), B = (x, y) => new T.Matrix4().makeBasis(x, y, V().crossVectors(x, y)), a = this.wp(A); let e = a.clone().addScaledVector(pole, .15).lerp(grip, .3), q, wr;
    for (let i = 0; i < 5; i++) { const d = grip.clone().sub(e); d.addScaledVector(D, -d.dot(D)).normalize(); { const o = (this.kn ??= {})[n], m = this.dk; if (o && m && w >= 1) { const c = o.clone(); c.addScaledVector(D, -c.dot(D)).normalize(); const a = Math.atan2(D.dot(V().crossVectors(c, d)), c.dot(d)); if (Math.abs(a) > m) d.copy(c.applyAxisAngle(D, Math.sign(a) * m)); } if (i == 4) this.kn[n] = d.clone(); } /* 배트가 팔뚝과 나란해지는 순간 주먹이 홱 돌지 않는다 */ q = new T.Quaternion().setFromRotationMatrix(B(D.clone(), d).multiply(B(ax, up).transpose())); wr = grip.clone().sub(mg.clone().applyQuaternion(q)); if (w < 1) wr.lerp(fr, 1 - w); e = this._two(A, F, H, wr, pole, hr); }
    const f0 = this.wq(F); if (w < 1) q.slerp(f0, 1 - w); const x = this.rest[H].clone().normalize(), r = f0.clone().invert().multiply(q); let tw = 2 * Math.atan2(r.x * x.x + r.y * x.y + r.z * x.z, r.w); { const m = NEU[n]; tw = m + Math.atan2(Math.sin(tw - m), Math.cos(tw - m)); } if (window.TW) window.TW[n] = tw * DG; this.setWQ(F, f0.multiply(new T.Quaternion().setFromAxisAngle(x, tw * .55))); this.setWQ(H, q);
  }
  /** 두 손이 모두 닿는 곳까지 그립을 몸 쪽으로 당긴다 */
  _reach(g, D, gl, gr, one = 0) { for (let i = 0; i < 8; i++) for (const [n, d, w] of [['Left', gl, 1], ['Right', gr, 1 - one]]) { const sh = this.wp(n + 'Arm'), q = g.clone().addScaledVector(D, d).sub(sh), o = q.length() - (this.rest[n + 'ForeArm'].length() + this.rest[n + 'Hand'].length() + .04); if (o > 0 && w) g.addScaledVector(q.normalize(), -o * w); } return g; }
  /** 맞는 순간의 자세를 미리 풀어 둔다: 낮은 공은 무릎, 먼 공은 허리, 남는 거리는 손이 나눠 맡고, 배트 끝이 정확히 공을 지나게 각을 맞춘다. [무릎, 허리 x·z 기울기(도), 손 xyz, 방위, 높이각] */
  _solve(aim) {
    const K = [0, 0, 0, 0, 0, 0, 0, 0], { th: t0, el: e0 } = this.tab(SW.hit), ang = d => [Math.atan2(-d.x, -d.z) * DG, Math.asin(clamp(d.y, -1, 1)) * DG]; let G;
    for (let i = 0; i < 4; i++) {
      G = this._rig(this._par(SW.hit, 0, NOWG, K)); const el = Math.asin(clamp((aim.y - G.y) / BAR, -.66, .3)), e = aim.clone().addScaledVector(batDir(90 + (aim.z - G.z) * 40, el * DG), -BAR).sub(G);
      if (i < 2) { K[0] = clamp(K[0] - e.y * .4, -.05, .13); K[1] = clamp(K[1] + e.x * 80, -13, 13); K[2] = clamp(K[2] + e.z * 70, -9, 9); } else { K[3] += e.x; K[4] += e.y; K[5] += e.z; const l = Math.hypot(K[3], K[4], K[5]); if (l > .26) for (const j of [3, 4, 5]) K[j] *= .26 / l; }
    }
    G = this._rig(this._par(SW.hit, 0, NOWG, K)); let D = aim.clone().sub(G).normalize(); for (let i = 0; i < 4; i++) { const g = this._reach(G.clone().addScaledVector(D, -.12), D, .06, .155); D = aim.clone().sub(g).normalize(); } const [th, el] = ang(D); K[6] = clamp(th - t0, -40, 40); K[7] = clamp(el - e0, -46, 46); return K;
  }
  /** 배트가 헬멧을 뚫지 않게: 머리 가까이 지나가면 뒤통수 쪽으로 비켜 간다 */
  _clear(g, D) {
    const h = this.wp('Head').add(V(0, .09, .02).applyQuaternion(this.wq('Head'))), l = clamp(h.clone().sub(g).dot(D), .1, .84), v = g.clone().addScaledVector(D, l).sub(h), d = v.length(), R = .185; if (d >= R) return;
    v.addScaledVector(V(.5, .3, -1), Math.max(0, .1 - d) * 1.5).normalize(); D.copy(h.addScaledVector(v, d + (R - d) * .9)).sub(g).normalize();
  }
  _swing(t, load, clock) {
    { const p = this.sty.sp; t = t > SW.hold && t < SW.hit ? SW.hold + (SW.hit - SW.hold) * ((t - SW.hold) / (SW.hit - SW.hold)) ** p.p : t > SW.hit ? Math.min(SW.end, SW.hit + (t - SW.hit) * p.a) : t; } // 배트 빠르기는 선수마다 달라도 맞는 순간은 같다
    { const u = this.type == 'upper' ? 1 : 0, d = this.type == 'down' ? 1 : 0, m = this.tm, x = m && m.id == this.who.id && clock >= m.c && clock - m.c < .25 ? 1 - Math.exp(-(clock - m.c) * 9) : 1; this.tm = { u: lerp(m?.u ?? u, u, x), d: lerp(m?.d ?? d, d, x), c: clock, id: this.who.id }; }
    this.dropped = false; this.toss = this.fp = null; this.g.position.copy(this.home); this.g.rotation.y = 0; const st = this.st, aim = this.aimPt.clone(), B = this.b, bu = this.bunt; aim.x *= this.side;
    const id = [this.sc, this.who.id, this.type, aim.x.toFixed(3), aim.y.toFixed(3), aim.z.toFixed(3)].join(); if (id != this.kid_) { const k = this._K || null; this.kid_ = id; this.K1 = this._solve(aim); this.K0 = k && t > 1 && t < SW.hit ? k : this.K1; this.kt = t; }
    const ku = this.K0 == this.K1 || t >= SW.hit ? 1 : ss(t, this.kt, SW.hit), K = this._K = this.K1.map((v, i) => lerp(this.K0[i], v, ku));
    // 타석에서 리듬 타기: 골반 → 가슴 → 손 → 배트 끝 순서로 같은 박자에 조금씩 늦게 따라온다
    const Y = this.sty, M = this.tm, ws = 1 - ss(t, .9, 1.05), W = t < SW.hit ? ss(t, 1, SW.hit) : 1 - ss(t, SW.hit, 1.42), w0 = (1 - ss(t, .9, 1.05)) * (1 - load) * (.35 + .65 * st.wag) * (1 - bu) * (1 - .7 * this.lf), p = clock * 3 * Y.v + this.way.b * 3, am = 1.35 + .5 * Math.sin(clock * .7 + this.way.a * 3), [rb, rh, rt] = { bat: [1, 1, 1.1], rock: [2.1, .8, .5], pump: [.7, .7, .45], still: [.6, .35, .25], heel: [1.3, .9, .7] }[Y.r], wg = [Math.sin(p) * .013 * w0 * am * rb, Math.sin(p - .5) * .024 * w0 * am * rb, Math.cos(p - .9) * .012 * w0 * am * rh, Math.sin(p - .9) * .018 * w0 * am * rh]; this.hp = p * 1.5;
    const pu = Y.r == 'pump' ? Math.sin(p * 2.2) * 9 * w0 * Math.max(0, Math.sin(clock * .9 + this.way.a * 5) + .35) : 0, P = this._par(t, load, wg, K), TB = t > .93 ? this.tab(t) : { th: P.th, el: lerp(60, HITE[this.type][0], ss(t, .5, .93)) };
    P.th = TB.th + (st.th * .5 - load * 10 + Y.g[0] + 8 * this.lf + 11 * this.lo) * ws + K[6] * W + Math.sin(p - 1.5) * 7.5 * w0 * am * rt; P.el = TB.el + pu + (st.el * .5 + Y.g[1] * (Y.g[1] < 0 ? .8 - .45 * this.lf : 1) - 9 * M.u + 8 * M.d) * ws + K[7] * W + Math.cos(p - 1.5) * 6 * w0 * am * rt;
    if (bu > 0) { const N = this.bnt; for (const k in N) if (k != 'th' && k != 'el') P[k] = lerp(P[k], N[k], bu); }
    // 앞 장면과 시간이 건너뛰면(스윙을 마치고 다시 준비할 때) 자세를 숫자로 이어 간다: 배트를 앞으로 들어 올리고, 뒷발·앞발 순서로 한 발씩 다시 딛는다
    const S = this.fz, same = S && S.id == this.sc + this.who.id, jump = same && clock > S.c && clock - S.c < .25 && t < S.t - .28 && this.rt == null; if (jump) { this.mx = { P: { ...S.P }, c: S.c }; while (this.mx.P.th - P.th > 250) this.mx.P.th -= 360; } else if (S && (clock < S.c || clock - S.c >= .25 || !same)) this.mx = null;
    this.rv = 0; if (this.rt != null) { const q = this.rk, e = same && clock > S.c && clock - S.c < .1 ? clock - S.c : 0; if (bu > .02 || this.lf > .01 || t > .6 || this.rush > 1) { if (same) { this.mx = { P: { ...S.P }, c: S.c }; this.mx.P.th -= 360 * Math.round((this.mx.P.th - P.th) / 360); } this.rt = null; } else { if (this.rush && this.rt < .86 && q.d) { q.d = Math.max(0, q.d - e * 7); if (!q.d) this.rt = 1.3; } /* 투수가 벌써 던지면 치는 건 건너뛴다 */ const b = this.rt, n = (this.rt - 2.03) / .11; this.rt += e / (1 / (q.v * (this.rush ? 1.7 : 1)) + (this.rush ? 0 : q.h) * Math.exp(-n * n) * 5.13); for (const x of [1.05, 1.34]) if (q.d > .5 && b < x && this.rt >= x) this.tap = 1; if (this.rt >= RITE_END) this.rt = null; else this._rite(P, this.rt); } }
    if (this.mx) {
      const u = (clock - this.mx.c) / BACK, Q = this.mx.P, sm = x => { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); }; if (u >= 1) this.mx = null; else {
        const w = sm(u), wb = sm(u / .5), wf = sm((u - .4) / .55), dt = Math.abs(P.th - Q.th); for (const k in P) if (Q[k] != null) P[k] = lerp(Q[k], P[k], k[0] == 'B' ? wb : k[0] == 'F' ? wf : k == 'of' ? sm(u / .45) : /^[LR]/.test(k) ? sm(u / .8) : w); P.el += 34 * Math.sin(Math.PI * w) * Math.min(1, dt / 150); P.hz += .05 * Math.sin(Math.PI * w);
        const lift = (a, b, x) => .055 * Math.sin(Math.PI * x) * Math.min(1, (Math.hypot(this.mx.P[a + 'x'] - P[a + 'x'], this.mx.P[a + 'z'] - P[a + 'z']) + .15 * x) / .12); P.By += lift('B', 0, wb); P.Fy += lift('F', 0, wf); P.py -= .012 * (Math.sin(Math.PI * wb) + Math.sin(Math.PI * wf)); P.pz += .03 * Math.sin(Math.PI * wb) - .05 * Math.sin(Math.PI * wf);
      }
    }
    const l0 = bu > 0 ? 1 : 0, G = this._rig(P); let D = batDir(P.th, P.el), g = G.clone().addScaledVector(D, -.12), gl = .06, gr = .155;
    if (l0) { const D2 = V(-.93, .22, .3).normalize(), g2 = G.clone(); g2.y = clamp(aim.y - .08, g2.y - .4, g2.y + .25); g2.z -= .06; g2.addScaledVector(D2, -.3); D.lerp(D2, bu).normalize(); g.lerp(g2, bu); gr = lerp(gr, .47, bu); }
    this._eye(t, aim, clock); const cq = this.cq, off = P.of; this._reach(g, D, gl, gr, off); if (!l0) { this._clear(g, D); this._reach(g, D, gl, gr, off); } this.bat.position.copy(g); this.bat.quaternion.setFromUnitVectors(V(0, 1, 0), D);
    const po = (a, b, c) => V(a, b, c).normalize().applyQuaternion(cq), dt = same && clock > S.c && clock - S.c < .1 ? clock - S.c : null; this.dk = dt ? dt * 20 : 0; this._arm('Left', g.clone().addScaledVector(D, gl), D, po(P.Lx, P.Ly, P.Lz)); this._arm('Right', g.clone().addScaledVector(D, gr), D, po(P.Rx, P.Ry, P.Rz), 1 - off, off ? V(...OFF).applyQuaternion(cq).add(this.cc) : null);
    this.dk = 0; this.tame('Left', dt, 26); this.tame('Right', dt, 26); const eb = n => this.wp(n + 'ForeArm').sub(this.wp(n + 'Arm')).normalize(); this.elb = { Left: eb('Left'), Right: eb('Right'), c: clock, id: this.who.id };
    this.slash.draw(t, g, D, bu); this.barrel = g.clone().addScaledVector(D, BAR + .12); this.fz = { P, g: g.clone(), D: D.clone(), off, c: clock, t, id: this.sc + this.who.id };
  }
  /** 새 타석: 준비 동작부터 시작한다 */
  rite() { const r = this.zz?.r || [0, 0], k = RITES.find(x => r[0] < x[0]) || RITES[0]; this.rk = { ...k[1], v: .98 + .24 * r[1], K: null }; this.rt = k[1].s; this.rush = 0; this.tap = 0; this.mx = null; }
  /** 준비 동작의 몸을 P에 덮는다. 끝으로 갈수록 그 선수의 자세가 된다 */
  _rite(P, t) {
    const q = this.rk, A = RITE(t), B = RITE(.75), k = 1 - (1 - q.d) * (1 - ss(t, 1.45, 1.85)), w = ss(t, 2.1, RITE_END), wf = ss(t, 2.28, 2.8), I = {}; RITE_K.forEach((n, i) => I[n] = lerp(B[i], A[i], k)); const D1 = batDir(P.th, P.el), D = V(I.Dx, I.Dy, I.Dz).normalize().lerp(D1, w).normalize(), th = Math.atan2(-D.x, -D.z) * DG;
    for (const n of RITE_K) if (n[0] != 'D') P[n] = lerp(I[n], P[n], n[0] == 'F' ? wf : w); P.Fy += .055 * Math.sin(Math.PI * wf); P.Bw = lerp(-88, P.Bw, w); P.Bp = lerp(2, P.Bp, w); P.th = th + 360 * Math.round((P.th - th) / 360); P.el = Math.asin(clamp(D.y, -1, 1)) * DG;
    const tw = q.d * ss(t, .86, 1.03) * (1 - ss(t, 1.37, 1.52)); if (q.d > .5 && !q.K) { const T0 = RITE(1.05), X = { ...P }; RITE_K.forEach((n, i) => { if (n[0] != 'D') X[n] = T0[i]; }); X.Bw = -88; X.Bp = 2; const e = V(T0[12], T0[13], T0[14]).normalize(), g = this._rig(X).addScaledVector(e, .73); q.K = V(.07, .035, .24).sub(g).clampLength(0, .22); } // 배트 끝이 플레이트에 닿는 만큼 손을 옮긴다
    if (tw > 0) { P.kx = (P.kx || 0) + q.K.x * tw; P.ky = (P.ky || 0) + q.K.y * tw; P.kz = (P.kz || 0) + q.K.z * tw; } this.rv = q.d * ss(t, .6, .95) * (1 - ss(t, 1.4, 1.75));
  }
  /** 눈: 준비할 때는 투수, 휘두를 때는 맞는 자리, 치고 나서는 타구 쪽 */
  _eye(t, aim, clk) {
    const h = this.wp('Head').add(V(0, .1, 0)), c = V(0, 0, 1).applyQuaternion(this.wq('Spine1')), k = .62 * ss(t, .93, 1.17) * (1 - ss(t, 1.3, 1.6)), to = (this.eye ? V(this.eye.x * this.side, this.eye.y, this.eye.z) : V(0, 1.75, 16.5)).sub(h).normalize().lerp(V(aim.x, aim.y, aim.z + .1).sub(h).normalize(), k).lerp(V(0, 0, .25).sub(h).normalize(), .92 * (this.rv || 0)), cy = Math.atan2(c.x, c.z), d = Math.atan2(to.x, to.z) - cy, E = this.ey, dt = E && clk > E.c && clk - E.c < .1 && E.id == this.who.id && t < .95 ? (clk - E.c) * 9 : 9, w = 1 - this.bunt * .5; let y = clamp(Math.atan2(Math.sin(d), Math.cos(d)), -1.5, 1.5), x = -clamp(Math.asin(clamp(to.y, -1, 1)), -.72, .3); if (E && dt < 9) { y = E.y + clamp(y - E.y, -dt, dt); x = E.x + clamp(x - E.x, -dt, dt); } this.ey = { x, y, c: clk, id: this.who.id }; y += cy; // 고개는 정해진 빠르기 안에서만 돈다
    this.crane(this.wq('Head').slerp(new T.Quaternion().setFromEuler(new T.Euler(x, y, 0, 'YXZ')), .92 * w), lerp(1.4, 1.02, ss(t, 1.2, 1.5)), 1, .84); // 칠 때는 턱이 앞어깨에서 뒷어깨로 옮겨 가고, 다 감기면 고개도 몸을 따라 돈다
  }
}
/** 앞 동작과의 차이 x0을 T초 안에 없앤다. 돌던 빠르기 v0에서 시작하니 동작이 바뀌는 순간 멈칫하지 않는다. c[3..]: 5차식 */
const carry = (c, x0, v0, T_) => { if (v0 < 0) T_ = Math.min(T_, Math.max(.05, -5 * x0 / v0)); const t = T_, a = Math.max(0, (-8 * v0 * t - 20 * x0) / (t * t)); c[3] = x0; c[4] = v0; c[5] = a; c[6] = T_; c[7] = -(a * t * t + 6 * v0 * t + 12 * x0) / (2 * t ** 5); c[8] = (3 * a * t * t + 16 * v0 * t + 30 * x0) / (2 * t ** 4); c[9] = -(3 * a * t * t + 12 * v0 * t + 20 * x0) / (2 * t ** 3); };
const left = (c, t) => t >= c[6] || !c[3] ? 0 : ((((c[7] * t + c[8]) * t + c[9]) * t + c[5] / 2) * t + c[4]) * t + c[3];
/** a까지는 그대로, 그 뒤로는 점점 덜 돌아 b를 넘지 않는다 */
const soft = (x, a, b) => { const m = Math.abs(x); return m <= a ? x : Math.sign(x) * (a + (b - a) * Math.tanh((m - a) / (b - a))); };
/** 방향 a를 b 쪽으로 max(라디안)까지만 돌린 방향 */
const turn = (a, b, max) => { const x = V().crossVectors(a, b); if (x.lengthSq() < 1e-6) x.set(a.z, 0, -a.x).lengthSq() < 1e-6 && x.set(1, 0, 0); return a.clone().applyAxisAngle(x.normalize(), Math.min(max, a.angleTo(b))); };
/** 방위·높이각 → 배트가 뻗는 방향 */
const batDir = (th, el) => { const a = th * Math.PI / 180, e = el * Math.PI / 180; return V(-Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); };
// ---- 투구: 폼마다 릴리스 시점과 끝이 다르다
/** 포수: 앉아서 사인을 내고, 미트를 내밀어 과녁을 만들고, 놓기 직전에 미트를 한 번 떨궜다가 공이 오는 자리로 옮겨 가 잡는다.
 *  상태 Z는 숫자 묶음이고, 기다릴 때는 부드럽게 따라가고 공이 날아올 때는 날아온 만큼 정확히 옮겨 간다 */
export class Catcher extends Actor {
  constructor() { super('catcher', 'home'); this.Z = null; this.ph = ''; this.n = 0; const m = new T.MeshStandardMaterial({ color: '#b87a3e', roughness: .55, side: 2 }); this.gm = m; this.mitt_(); }
  mitt_() { if (this.gm) this.g.traverse(o => { if (o.isMesh && o.userData.mat == 'glove') o.material = this.gm; }); }
  setPlayer(...a) { super.setPlayer(...a); this.mitt_(); }
  /** 발은 처음 자리에 붙어 있다. 몸이 많이 옮겨 가면 그쪽 발이 따라 나간다 */
  feet() { if (this.ft) return this.ft; this.crouch(this.g.localToWorld(V(0, .6, .5))); return this.ft = ['Left', 'Right'].map(s => this.g.worldToLocal(this.wp(s + 'Foot'))); }
  /** e: {ph, pt, tg 과녁, c 공이 지나갈 자리, u 날아온 정도, rs 놓기까지 남은 초(음수), run 주자, ball} 모두 월드 좌표 */
  tick(e, dt, t) {
    if (e.ph != this.ph) { this.ph = e.ph; this.Z0 = this.Z && { ...this.Z }; if (e.ph == 'sign') this.n = Math.random() * 3 | 0; }
    const g = this.g, L = v => g.worldToLocal(v.clone()), mix = T.MathUtils.lerp, ss = T.MathUtils.smoothstep, cl = clamp, hump = (x, a, b) => Math.sin(Math.PI * cl((x - a) / (b - a), 0, 1)) ** 2;
    const lie = (x, y) => (y < .62 ? mix(-.8, .5, ss(y, .28, .62)) : mix(.5, 1.2, ss(y, .62, 1.05))) , bk = (x, y) => lie(x, y) + ss(-x, .06, .3) * (y > .42 ? 1.45 - .4 * ss(y, .8, 1.1) : -1.5); // 몸 반대쪽 공은 손등을 돌려 받는다
    const Q = { mx: .33, my: .42, mz: .44, r: 0, a: -.4, d: 0, c: 0, k: 0, x: 0, dn: 0, up: 0, rx: -.02, ry: .33, rz: .2, sg: 1, hx: 0, hy: .04, tap: 0 }; let K = 13;
    if (e.ph == 'sign' || e.ph == 'intro') { // 사인: 손가락을 두세 번 바꿔 내고, 길어지면 미트를 툭 치거나 타자를 슬쩍 본다
      const q = e.ph == 'sign' ? e.pt - (e.tb ? .85 : 0) : e.pt + 3, w = (Math.max(0, q) + this.n * 1.7) % 5.1, sg = hump(q, .55, .85) + hump(q, .95, 1.2) + hump(q, 1.3, 1.6) + (q > 2 ? hump(w, 3.5, 3.8) + hump(w, 3.9, 4.2) : 0); Q.ry -= .05 * sg; Q.rz += .03 * sg;
      const tp = q > 2 ? ss(w, 0, .35) * (1 - ss(w, 1.25, 1.6)) : 0, hit = q > 2 ? hump(w, .5, .68) + hump(w, .8, .98) : 0; if (tp > .01) { Object.assign(Q, { mx: mix(Q.mx, .16, tp), my: mix(Q.my, .72, tp), mz: mix(Q.mz, .46, tp), k: tp * .7, rx: mix(Q.rx, -.10 + .09 * hit, tp), ry: mix(Q.ry, .74, tp), rz: mix(Q.rz, .36 + .08 * hit, tp), sg: 1 - tp, up: .2 * tp }); K = 26; }
      if (q > 2) Q.hx = -.5 * e.side * ss(w, 2.2, 2.5) * (1 - ss(w, 3.1, 3.4));
      if (e.tb && e.pt < .95) { // 공을 투수에게 돌려준다: 반쯤 일어나며 팔을 들었다가 가볍게 던진다
        const s = e.pt, a = ss(s, .02, .2), b = ss(s, .22, .36), c = ss(s, .36, .62), d = ss(s, .6, .95), A = (x, y, z, w) => mix(mix(mix(x, y, b), z, c), w, d); K = 32;
        Object.assign(Q, { up: a * 2.6 * (1 - d), rx: A(-.46, -.3, -.12, Q.rx), ry: A(1.14, 1.3, .8, Q.ry), rz: A(-.08, .56, .55, Q.rz), mx: mix(.3, Q.mx, d), my: mix(.8, Q.my, d), mz: mix(.42, Q.mz, d), k: .5 * (1 - d), sg: d, hy: 0 });
      }
    } else if (e.ph == 'over' || !e.ph) { }
    else {
      const p = L(e.tg), ready = { mx: p.x * .9, my: cl(p.y, .34, 1.1), mz: .7, r: 1, a: lie(p.x, p.y), x: p.x * .42, up: 0, sg: 0, rx: e.run ? -.1 : -.34, ry: e.run ? cl(p.y, .4, 1) - .06 : .36, rz: e.run ? .44 : .02, d: ss(e.rs, -.46, -.12), hy: .06 };
      ready.my -= .10 * ready.d; Object.assign(Q, ready); K = e.pt < .5 && e.ph == 'wind' ? 15 : 20;
      if (e.c && e.ph != 'wind') {
        const c = L(e.c), far = Math.abs(c.x), cy = cl(c.y, .2, 1.35), low = ss(-cy, -.5, -.24), end = { mx: c.x, my: cy, mz: .7 - .12 * far - .1 * low, r: 1, a: bk(c.x, cy), x: c.x * (c.x < 0 ? .95 : .56), dn: low, up: ss(cy, .95, 1.3), sg: 0, d: 0, c: 0, k: 0, tap: 0, rx: e.run ? c.x * .6 - .08 : mix(-.34, c.x - .16, .35), ry: e.run ? cy - .06 : mix(.36, cy, .3), rz: e.run ? .46 : .1, hx: 0, hy: 0 };
        if (e.ph == 'fly' || e.ph == 'field') { // 처음에는 지켜보다가, 공이 절반쯤 오면 미트가 따라 나가고 잡기 직전에 자리를 맞춘다
          const q = e.ph == 'fly' ? e.u : 1, m = ss(q, .22, .93), b = ss(q, .12, .85), z = this.Z0 || ready, now = {}; for (const k in end) now[k] = mix(z[k] ?? Q[k], end[k], k == 'x' || k == 'dn' || k == 'up' ? b : k == 'd' ? ss(q, .05, .5) : m); now.my -= .05 * Math.sin(Math.PI * m) * (1 - low); now.mz += .05 * hump(q, .55, 1.05); Object.assign(Q, now); K = 1e3;
        } else { // 잡았다: 손목이 물리며 살짝 밀리고, 그대로 보여 주다가 가슴으로 가져와 공을 뺀다
          const q = e.pt, fr = ss(q, .06, .3) * (far < .6 ? 1 : 0), h = ss(q, .95, 1.35), v = Math.sin(Math.PI * cl(q / .26, 0, 1)) * Math.exp(-q * 3); Object.assign(Q, end); Q.c = ss(q, 0, .045) * (1 - h * .6); Q.mz -= .11 * v + .03 * ss(q, 0, .12); Q.my -= .025 * v; Q.mx += fr * cl(-c.x * .22, -.06, .06); Q.my += fr * cl((.72 - cy) * .14, -.04, .05);
          for (const [k, w] of Object.entries({ mx: .10, my: .76, mz: .34, k: 1, a: .9, x: 0, dn: 0, up: .5, rx: -.02, ry: .78, rz: .36 })) Q[k] = mix(Q[k], w, h); K = 42;
        }
      }
    }
    const Z = this.Z ??= { ...Q }, W = this.W ??= {}, E = Math.exp(-dt * K); for (const k in Q) { const d = Z[k] - Q[k]; if (K > 99) { W[k] = dt > 0 ? cl(-d / dt, -9, 9) : 0; Z[k] = Q[k]; } else { const v = ((W[k] || 0) + K * d) * dt; W[k] = ((W[k] || 0) - K * v) * E; Z[k] = Q[k] + (d + v) * E; } } // 처음부터 확 튀지 않고 천천히 떠나 천천히 멈춘다
    // 자세
    const ft = this.feet(); this.reset(); const sway = Math.sin(t * 1.6) * .006, H = this.b.Hips, gq = g.getWorldQuaternion(new T.Quaternion()); H.position.set(Z.x, .425 + .05 * Z.r + .07 * Z.up - .075 * Z.dn + sway, -.07 + .03 * Z.r + .05 * Z.dn); g.updateMatrixWorld(true);
    const R = (n, x, y = 0, z = 0) => this.setWQ(n, gq.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(x, y, z)))), ln = Z.r * cl((Z.mx - Z.x) * .5, -.35, .35), f = 1 - .5 * Z.up; R('Hips', .05 + .1 * Z.r, 0, -ln * .3); R('LowerBack', (.2 + .12 * Z.r) * f, ln * .1, -ln * .5); R('Spine', (.28 + .14 * Z.r + .3 * Z.dn) * f, ln * .2, -ln * .75); R('Spine1', (.34 + .12 * Z.r + .34 * Z.dn) * f, ln * .3, -ln);
    for (const [i, s, k] of [[0, 'Left', 1], [1, 'Right', -1]]) { const out = Math.max(0, Z.x * k - .1), p = ft[i].clone(); p.x += k * out * 1.1; p.y += .05 * Math.sin(Math.PI * cl(out / .2, 0, 1)); this.leg(s, g.localToWorld(p), V(k * .66, .3 - .16 * Z.dn, .74).applyQuaternion(g.quaternion)); R(s + 'Foot', 0, k * .5); }
    // 머리는 공을 본다
    { const h = g.worldToLocal(this.wp('Head')), b = e.ball && Z.r > .3 ? L(e.ball).sub(h) : V(0, -.02, 1), y = cl(Math.atan2(b.x, Math.max(.25, b.z)), -.6, .6), p = cl(Math.atan2(-b.y, Math.hypot(b.x, Math.max(.25, b.z))), -.2, .55); this.hy_ = (this.hy_ ?? 0) + (y + Z.hx - (this.hy_ ?? 0)) * (1 - Math.exp(-dt * 18)); this.hp_ = (this.hp_ ?? 0) + (p * .8 + Z.hy - (this.hp_ ?? 0)) * (1 - Math.exp(-dt * 18)); R('Neck', this.hp_ * .5 + .1, this.hy_ * .5); R('Head', this.hp_, this.hy_); }
    // 미트: 손가락이 향하는 쪽과 손바닥이 향하는 쪽으로 손을 놓는다
    const B = (f, p, s = 1) => { f.normalize(); p.addScaledVector(f, -p.dot(f)).normalize(); const x = f.multiplyScalar(s), y = p.negate(); return gq.clone().multiply(new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, V().crossVectors(x, y)))); };
    const M_ = KIT.meta.pitcher.Left, mb = (x, y) => { const X = x.normalize(), z = X.clone().cross(y).normalize(); return new T.Matrix4().makeBasis(X, z.clone().cross(X), z); }, m0 = this.m0 ??= mb(V(...M_.axis).cross(V(...M_.up)).multiplyScalar(PALM), V(...M_.up)).transpose(), GQ = (f, p) => gq.clone().multiply(new T.Quaternion().setFromRotationMatrix(mb(p, f).multiply(m0))); // 글러브 끝이 f, 받는 면이 p를 보게
    const c = Math.cos(Z.a), s = Math.sin(Z.a), q = GQ(V(.1, -.8, .6), V(-1, .1, .25)).slerp(GQ(V(c, s, .12 + .55 * Z.c + .25 * Z.d), V(0, -.75 * Z.d - .1, 1)), cl(Z.r, 0, 1)).slerp(GQ(V(-.5, .75, .35), V(-.3, .25, -.9)), cl(Z.k, 0, 1)), mt = g.localToWorld(V(Z.mx, Z.my + sway, Z.mz)), gp = V(...(KIT.meta.catcher?.Left || KIT.meta.pitcher.Left).grip).applyQuaternion(q), pl = V(1, mix(-.5, .25, ss(-Z.a, -.2, .6)), -.1).applyQuaternion(g.quaternion);
    const wr = mt.clone().sub(gp), sh = this.wp('LeftArm'), rm = this.rest.LeftForeArm.length() + this.rest.LeftHand.length() - .012, zm = Math.sqrt(Math.max(0, rm * rm - (wr.x - sh.x) ** 2 - (wr.y - sh.y) ** 2)); wr.z = Math.min(wr.z, sh.z + zm); this.ik('Left', wr, pl); this.ik('Left', wr, pl); this.setWQ('LeftHand', q); // 팔이 닿는 데까지만 앞으로 내민다
    this.ik('Right', g.localToWorld(V(Z.rx, Z.ry, Z.rz)), V(-1, -.1 * Z.sg, -.4 + .3 * Z.sg).applyQuaternion(g.quaternion)); if (Z.sg > .02) this.setWQ('RightHand', this.wq('RightHand').slerp(B(V(.05, -1, .2), V(.3, 0, -1), -1), cl(Z.sg, 0, 1)));
  }
}
/** 심판 얼굴 셋: 선수 두 명의 얼굴 생김새를 섞고 머리색을 바꿔, 어느 선수와도 같지 않게 한다. [바탕 얼굴, 섞을 얼굴, 바탕 비율, 머리 끝, 머리 뿌리, 키, 몸집] */
const UFACE = [[14, 47, .62, '#8d8a86', '#6f6c68', 1.0, .95], [29, 8, .58, '#2a211c', '#1d1713', 1.03, .45], [55, 20, .6, '#5b5550', '#46403b', 1.015, .75]], UPIC = 200;
function umpFaces() { const A = FC.h.cast; if (A[UPIC]) return; UFACE.forEach(([a, b, w, hc, rc, k, bk], i) => { const p = A[a], q = A[b], x = FC.i8(p.d, FC.h.n * 3), y = FC.i8(q.d, FC.h.n * 3), D = new Float32Array(x.length); for (let n = 0; n < D.length; n++) D[n] = x[n] * p.s * w + y[n] * q.s * (1 - w); A[UPIC + i] = { ...p, s: 1, D, hc, rc, tx: a }; BODY[UPIC + i] = [k, bk]; }); SPEC.add(UPIC + 1); }
const USUIT = {}, umpSuit = bk => USUIT[bk] ??= (() => { const m = new T.MeshStandardMaterial({ normalMap: KIT.mat.home.suit.normalMap, normalScale: new T.Vector2(.9, .9), roughness: .86, side: 2 }); m.onBeforeCompile = s => { // 검은 셔츠에 진회색 바지
  s.uniforms.uBk = { value: bk }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uBk;varying vec3 vRp;varying vec3 vRn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRp=position;vRn=normal;\n{ float w=smoothstep(-.10,.06,position.y)*(1.-smoothstep(.16,.34,position.y))*smoothstep(.0,.8,abs(normal.x)*.6+max(normal.z,0.)); float e=smoothstep(-.60,-.42,position.y)*(1.-smoothstep(.50,.58,position.y))*(1.-smoothstep(.36,.46,abs(position.x))); transformed+=normal*uBk*e*mix(.009,.034,w); transformed+=normal*.012*(1.-smoothstep(-.62,-.46,position.y)); }');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRp;varying vec3 vRn;').replace('#include <map_fragment>', `float py=vRp.y; vec3 sh=vec3(.018,.020,.026), pt=vec3(.115,.122,.135); float b=smoothstep(.012,.020,py); diffuseColor.rgb=mix(pt,sh,b); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012),smoothstep(-.022,-.016,py)*(1.-smoothstep(.014,.020,py)));`); }; m.customProgramCacheKey = () => 'ump'; return m; })();
const UCAP = {}; const umpCap = () => UCAP.m ??= new T.MeshStandardMaterial({ color: '#101216', side: 2, roughness: .8 });
/** 신호: [초, 오른손 x y z, 왼손 x y z, 몸 숙임, 몸 비틀기]. 손 자리는 선 자세에서 몸 기준(m) */
const SIGN = {
  strike: [1.05, [[0, -.24, 1.0, .26, .15, 1.05, .24, 0, 0], [.13, -.30, 1.66, .26, .15, 1.05, .24, .02, 0], [.24, -.68, 1.40, .16, .15, 1.05, .24, .02, -.18], [.75, -.66, 1.39, .17, .15, 1.05, .24, .02, -.15], [1.05, -.24, 1.0, .26, .15, 1.05, .24, 0, 0]]],
  k: [1.75, [[0, -.24, 1.0, .26, .2, 1.0, .26, 0, 0], [.18, -.10, 1.42, .52, .16, 1.38, .50, .10, .25], [.36, -.58, 1.34, -.20, .22, 1.42, .46, .04, -.75], [.52, -.32, 1.74, .04, .20, 1.10, .26, .06, -.70], [.62, -.34, 1.40, .30, .20, 1.05, .26, .17, -.60], [.72, -.37, 1.53, .18, .20, 1.05, .26, .10, -.58], [1.35, -.37, 1.53, .18, .20, 1.05, .26, .08, -.56], [1.75, -.24, 1.0, .26, .2, 1.0, .26, 0, 0]]],
  out: [1.3, [[0, -.24, 1.0, .26, .2, .98, .26, 0, 0], [.17, -.34, 1.74, -.05, .2, 1.0, .26, -.03, .12], [.27, -.38, 1.42, .26, .2, 1.0, .26, .12, -.16], [.37, -.40, 1.55, .13, .2, 1.0, .26, .06, -.12], [.98, -.40, 1.55, .13, .2, 1.0, .26, .04, -.10], [1.3, -.24, 1.0, .26, .2, .98, .26, 0, 0]]],
  safe: [1.35, [[0, -.24, 1.0, .26, .24, 1.0, .26, 0, 0], [.14, .10, 1.24, .36, -.10, 1.20, .40, .16, 0], [.27, -.80, 1.30, .14, .80, 1.30, .14, .20, 0], [.35, -.74, 1.28, .18, .74, 1.28, .18, .18, 0], [1.0, -.74, 1.28, .18, .74, 1.28, .18, .14, 0], [1.35, -.24, 1.0, .26, .24, 1.0, .26, 0, 0]]],
  foul: [1.25, [[0, -.24, 1.0, .26, .24, 1.0, .26, 0, 0], [.18, -.36, 1.98, .12, .36, 1.98, .12, -.03, 0], [.26, -.34, 1.94, .14, .34, 1.94, .14, 0, 0], [.95, -.34, 1.94, .14, .34, 1.94, .14, 0, 0], [1.25, -.24, 1.0, .26, .24, 1.0, .26, 0, 0]]],
  hr: [2.5, [[0, -.24, 1.0, .26, .2, .98, .26, 0, 0], [.25, -.24, 2.0, .14, .2, .98, .26, -.04, 0], [2.15, -.24, 2.0, .14, .2, .98, .26, -.04, 0], [2.5, -.24, 1.0, .26, .2, .98, .26, 0, 0]]]
};
/** 심판: 가벼운 야수 모델에 검은 셔츠와 얼굴 셋 중 하나. home이면 마스크를 쓴다 */
export class Umpire extends Actor {
  constructor(i = 0, home) { super((umpFaces(), 'fielder'), 'home'); this.hm = home; this.c = null; this.face(i); this.s = null; }
  face(i) { super.setPlayer('home', { num: '', name: '', pic: UPIC + i }); this.g.traverse(o => { if (!o.isMesh) return; const n = o.userData.mat; if (n == 'skin') this.lhand(o); if (n == 'glove') o.visible = false; else if (n == 'suit') o.material = umpSuit(UFACE[i][6] + (this.hm ? .35 : 0)); }); this.hd.c.material = umpCap(); if (this.hm) this.mask(); this.exit(); }
  mask() {
    if (this.mk) return; let m; KIT.glb.catcher.scene.traverse(o => { if (o.isSkinnedMesh && o.material.name == 'mask') m = o; }); const sk = m.skeleton, e = sk.boneInverses[sk.bones.findIndex(b => b.name == 'Head')].elements, g = m.geometry.clone(); for (const k of ['skinIndex', 'skinWeight']) g.deleteAttribute(k); g.translate(e[12], e[13], e[14]);
    this.mk = new T.Mesh(g, new T.MeshStandardMaterial({ color: '#23262b', metalness: .5, roughness: .4 })); this.mk.castShadow = true; this.b.Head.add(this.mk);
  }
  /** 신호를 건다. k: strike 스트라이크 · k 삼진 · out 아웃 · safe 세이프 · foul 파울 · hr 홈런 */
  call(k) { if (k == 'strike' && this.c?.k == 'k') return; this.c = { k, t: 0 }; }
  /** p: {x, z, yaw, v 속도, c 걸음 위치, h 1 선 자세 ~ 0 무릎 짚은 자세}, look 보는 곳 */
  show(p, look, dt, t) {
    const c = this.c; let a = 0, q = null; if (c) { c.t += dt; const S = SIGN[c.k]; if (c.t >= S[0]) this.c = null; else { a = ss(c.t, 0, .1) * (1 - ss(c.t, S[0] - .3, S[0])); q = (S.f ??= curve(S[1]))(c.t); } }
    this.lk = look; if (p.v > .3) this.runAt(p.x, p.z, p.yaw, p.c, 0, t, null, 0, p.v); else this.standAt(p.x, p.z, p.yaw + (q ? q[7] * a : 0), lerp(p.h, .96, a), null, 0, 0, Math.sin(t * 1.3 + p.x) * .006, t); this.lk = null; if (a < .01) return;
    const G = this.g, gq = G.getWorldQuaternion(new T.Quaternion()), X = V(1, 0, 0).applyQuaternion(gq); for (const [n, w] of [['LowerBack', .4], ['Spine', .6]]) this.setWQ(n, _c4.setFromAxisAngle(X, q[6] * a * w).multiply(this.wq(n, _c5)));
    if (c.k == 'hr') { const w = ss(c.t, .2, .4) * (1 - ss(c.t, 2, 2.2)), r = c.t * 9; q[0] += Math.cos(r) * .13 * w; q[2] += Math.sin(r) * .13 * w; }
    for (const [s, i, k] of [['Right', 0, -1], ['Left', 3, 1]]) { const w = G.localToWorld(V(q[i], q[i + 1], q[i + 2])), up = q[i + 1] > 1.5; this.ik(s, this.wp(s + 'Hand').lerp(w, a), V(k, up ? -.15 : -.7, up ? 0 : -.35).applyQuaternion(gq)); if (c.k == 'safe') this.setWQ(s + 'Hand', this.wq(s + 'Hand').slerp(gq, a * ss(Math.abs(q[i]), .3, .6))); }
    this.exit();
  }
}
export function setPitcher(a, team, p, rubber, h) {
  a.setPlayer(team, p, !!p.left); const f = KIT.meta.pitcher.forms[p.form]; a.form = { clip: 'p_' + p.form, rel: f.rel, end: f.end }; a.enter(); a.g.position.set(0, 0, 0); a.g.rotation.set(0, 0, 0);
  a.pose(a.form.clip, .05); const q = a.wp('RightToeBase'); a.pose(a.form.clip, f.rel + .125); const l = a.wp('LeftToeBase'), yaw = Math.PI - Math.atan2(l.x - q.x, l.z - q.z);
  q.applyAxisAngle(V(0, 1, 0), yaw); a.form.pos = V(-q.x, h, rubber - .12 - q.z); a.form.yaw = yaw; pitchPose(a, .05);
}
/** 달리는 동작에서 두 걸음(왼발·오른발)이 딱 한 번 도는 길이(초). 동작 끝의 남는 부분은 다음 바퀴 첫머리와 겹쳐 녹여서 이음매가 없다 */
const LOOP = .73;
export function pitchPose(a, t, clk) { const s = t - a.form.rel; a.enter(); a.g.position.copy(a.form.pos); a.g.rotation.set(0, a.form.yaw, 0); a.pose(a.form.clip, clamp(a.form.rel + WARP(s), 0, a.form.end)); a.drive(s, .2); a.whip(s, 1); a.alive(performance.now() / 1000, 1 - ss(t, .11, .34)); a.settle('pitch', clk ?? null); a.crane(a.wq('Head')); a.jaw(a.em ? a.emote(a.em) || 0 : 0); a.store('pitch', clk); a.exit(); }
/** 놓는 순간 앞뒤의 시간 배분. 원본 동작은 공을 놓고 나서야 손이 제일 빨라서, 힘을 모을 때는 조금 머물고 놓는 순간에 팔이 가장 빠르게 지나가게 당긴다. [놓기까지 남은 초, 동작 시간] */
const WARPC = curve([[-.62, -.62], [-.36, -.385], [-.15, -.2], [-.07, -.085], [0, .042], [.05, .115], [.2, .27], [.62, .62]], 1), WARP = s => Math.abs(s) < .62 ? WARPC(s)[0] : s;
/** 채찍: [초, 가슴이 골반보다 덜 돈 각, 팔이 뒤로 젖혀진 각]. 골반이 먼저 돌고 가슴 → 팔꿈치 → 손 순서로 풀린다 */
const WHIP = curve([[-.36, 0, 0], [-.13, -1, .25], [-.055, -.72, 1], [0, -.05, .22], [.045, .3, -.3], [.12, .34, -.2], [.42, 0, 0]]);
