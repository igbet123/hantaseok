// 구장: 잔디, 흙, 라인, 담장, 관중석, 조명탑, 전광판
import * as T from 'three';
import { aisles, onAisle, dressPark } from './stadium.js'; import { dressYard } from './yard.js';
import { groundMaterial, markMap, lawnEdge, bag } from './ground.js';

export const RUBBER = 18.44;
export const MOUND = 0.25;
export const fenceAt = deg => 122 - 22 * Math.pow(Math.min(Math.abs(deg), 45) / 45, 1.6);
/** 파울 지역 벽까지의 거리. 홈 뒤로 갈수록 가깝다 */
export const foulAt = deg => { const b = Math.abs(deg); return b <= 135 ? T.MathUtils.lerp(101, 24, Math.pow((Math.max(45, b) - 45) / 90, .55)) : T.MathUtils.lerp(24, 19, (b - 135) / 45); };
/** 더그아웃 앞 난간까지. 그 밖에서는 벽 */
export const railAt = deg => { const b = Math.abs(deg); return foulAt(b) - (b > 100 && b < 126 ? 3.1 : 0); };
/** 백네트: 홈 뒤쪽, 벽 위로 NET.h까지 */
export const NET = { a: 122, h: 9.4 };
/** 그 자리 관중석의 높이. 그라운드 안이면 0 */
export function standAt(deg, r, y = 0) {
  const b = Math.abs(deg); if (b <= 45) { const d = r - fenceAt(b) - 3; return d < 0 ? 0 : b < 9 ? Math.min(15, d * 2.5) : 3.6 + Math.min(17, d) * .612; }
  const d = r - foulAt(b); return d < 0 ? 0 : d > 14 && y > 11 ? 13.5 + Math.min(16, d - 14) * .656 : 1.3 + Math.max(0, d - .6) * .63;
}

const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(4242);

function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}
function tex(c, repeat) {
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const speckle = (g, w, h, n, cols, a, b) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = cols[(rnd() * cols.length) | 0];
    g.globalAlpha = 0.15 + rnd() * 0.5;
    g.fillRect(rnd() * w, rnd() * h, a, b * (0.5 + rnd()));
  }
  g.globalAlpha = 1;
};

export function buildWorld(scene) {
  const W = {};
  // 하늘: 해 질 녘
  const sky = new T.Mesh(new T.SphereGeometry(420, 32, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms: W.sky = { a: { value: new T.Color() }, b: { value: new T.Color() }, c: { value: new T.Color() }, st: { value: 0 } },
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 p;uniform vec3 a,b,c;uniform float st;float h2(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}float ns(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);}
      void main(){float h=clamp(p.y,0.,1.);vec3 k=mix(a,b,smoothstep(0.,.22,h));k=mix(k,c,smoothstep(.14,.62,h));vec2 q=p.xz/(p.y+.16)*1.5;float n=ns(q)*.5+ns(q*2.1+3.)*.27+ns(q*4.3+7.)*.15+ns(q*9.1)*.08;float cl=smoothstep(.50,.80,n)*smoothstep(.02,.16,h);
      k=mix(k,mix(a*1.25,vec3(dot(a,vec3(.4)))+.12,.35),cl*(.62-.42*st));vec2 g=floor(p.xz/(p.y+.3)*170.);k+=step(.9965,h2(g))*st*smoothstep(.1,.4,h)*(1.-cl)*h2(g+5.)*.9;gl_FragColor=vec4(k,1.);}`
  }));
  scene.add(sky);
  scene.fog = new T.Fog('#8d5a63', 130, 420);

  // 그라운드: 위치로 계산하는 잔디와 흙, 마운드
  const lgC = canvas(1024, 512, () => { }), lgT = new T.CanvasTexture(lgC); lgT.colorSpace = T.SRGBColorSpace; lgT.anisotropy = 8; lgT.premultiplyAlpha = true;
  /** 잔디에 칠한 그림: 왼쪽 반은 둥근 B 마크, 오른쪽 반은 글자(가을야구면 그 말로) */
  W.turf = fall => { const g = lgC.getContext('2d'), F = z => `${z}px "BHS","Black Han Sans",sans-serif`; g.clearRect(0, 0, 1024, 512); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.fillStyle = '#f4efe2'; g.beginPath(); g.arc(256, 256, 236, 0, 7); g.fill(); g.fillStyle = '#b3202c'; g.beginPath(); g.arc(256, 256, 212, 0, 7); g.fill(); g.strokeStyle = '#f4efe2'; g.lineWidth = 8; g.beginPath(); g.arc(256, 256, 190, 0, 7); g.stroke(); g.fillStyle = '#f4efe2'; g.font = F(300); g.fillText('B', 256, 272); const s = fall ? '가을야구' : 'BLAZE'; g.font = F(fall ? 150 : 190); g.strokeStyle = '#b3202c'; g.lineWidth = 44; g.save(); g.translate(768, 262); g.scale(1, fall ? 2.1 : 1.95); g.strokeText(s, 0, 0, 470); g.fillText(s, 0, 0, 470); g.restore(); lgT.needsUpdate = true; W.fall_ = fall; };
  const S = 300, MK = W.marks = markMap(), soil = groundMaterial(MK, lgT); W.soil = soil.userData.U;
  const ground = new T.Mesh(new T.PlaneGeometry(S, S), soil); ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, S / 2 - 60); ground.receiveShadow = true; scene.add(ground);
  { const pts = []; for (let i = 0; i <= 14; i++) { const u = i / 14, r = u * 2.95, k = T.MathUtils.smoothstep(r, 1.55, 2.95); pts.push(new T.Vector2(Math.max(.001, r), MOUND * (1 - k) + .001)); } const mound = new T.Mesh(new T.LatheGeometry(pts, 72), soil); mound.material.side = T.DoubleSide; mound.position.set(0, 0, RUBBER - .3); mound.receiveShadow = true; scene.add(mound); }
  W.lawn = lawnEdge(scene);
  const white = new T.MeshStandardMaterial({ color: '#f4f0e8', roughness: .9 });
  const box = (w, h, d, x, y, z, m = white, ry = 0) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.y = ry; o.receiveShadow = true; scene.add(o); return o; };
  box(0.61, 0.05, 0.15, 0, MOUND + 0.02, RUBBER);
  // 홈플레이트
  const sh = new T.Shape([[-.216, .216], [.216, .216], [.216, 0], [0, -.216], [-.216, 0]].map(p => new T.Vector2(...p)));
  const plate = new T.Mesh(new T.ShapeGeometry(sh), white); plate.rotation.x = Math.PI / 2; plate.material = white.clone(); plate.material.side = T.DoubleSide; plate.position.y = 0.024; plate.receiveShadow = true; scene.add(plate);
  // 파울 폴과 그물, 베이스
  for (const q of [1, -1]) { const m = new T.MeshStandardMaterial({ color: '#f1c531', emissive: '#553f00' }), X = q * 100.2 * Math.SQRT1_2, Zp = 100.2 * Math.SQRT1_2; box(.16, 15, .16, X, 7.5, Zp, m).receiveShadow = false; const n = box(.9, 11, .02, X - q * .32, 9.2, Zp + .32, new T.MeshStandardMaterial({ color: '#f1c531', emissive: '#553f00', transparent: true, opacity: .35 }), q * Math.PI / 4); n.receiveShadow = false; }
  for (const [x, z] of [[19.4, 19.4], [-19.4, 19.4], [0, 38.8]]) bag(scene, x, z, Math.PI / 4);
  // 홈플레이트의 검은 테두리, 투수판 옆 로진백
  { const e = new T.Mesh(new T.ShapeGeometry(new T.Shape([[-.235, .235], [.235, .235], [.235, -.008], [0, -.243], [-.235, -.008]].map(p => new T.Vector2(...p)))), new T.MeshStandardMaterial({ color: '#17141a', side: 2 })); e.rotation.x = Math.PI / 2; e.position.y = .018; e.receiveShadow = true; scene.add(e);
    const rz = new T.Mesh(new T.SphereGeometry(.075, 16, 10), new T.MeshStandardMaterial({ color: '#d8d0c2', roughness: 1 })); rz.scale.set(1.2, .55, .9); rz.position.set(.95, MOUND + .035, RUBBER + .35); rz.castShadow = true; scene.add(rz); }

  // 담장
  const adC = canvas(4096, 256, () => { }), wlC = canvas(2048, 128, () => { }), adT = tex(adC, [1, 1]), wlT = tex(wlC, [1, 1]);
  /** 담장 그림. 글꼴을 다 읽은 뒤 한 번 더 부른다 */
  W.paint = () => {
    const pad = (g, w, h, n, base, dark) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { const x = i * w / n, q = g.createLinearGradient(x, 0, x + w / n, 0); q.addColorStop(0, 'rgba(0,0,0,.38)'); q.addColorStop(.06, 'rgba(255,255,255,.07)'); q.addColorStop(.5, 'rgba(255,255,255,.03)'); q.addColorStop(.95, 'rgba(0,0,0,.05)'); q.addColorStop(1, 'rgba(0,0,0,.42)'); g.fillStyle = q; g.fillRect(x, 0, w / n, h); } for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '10,8,6' : '200,190,170'},${rnd() * .07})`; const r = 4 + rnd() * 34; g.beginPath(); g.ellipse(rnd() * w, h * (.35 + rnd() * .65), r, r * .5, rnd() * 3, 0, 7); g.fill(); } const q = g.createLinearGradient(0, h * .7, 0, h); q.addColorStop(0, 'rgba(120,74,44,0)'); q.addColorStop(1, 'rgba(120,74,44,.42)'); g.fillStyle = q; g.fillRect(0, h * .7, w, h * .3); };
    let g = adC.getContext('2d'), F = '"BHS","Black Han Sans",sans-serif'; pad(g, 4096, 256, 24, '#173534'); g.fillStyle = '#f1c531'; g.fillRect(0, 0, 4096, 20); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 20, 4096, 6); g.textBaseline = 'middle'; g.textAlign = 'center';
    const ad = (x, w, bg, fg, t, z, sub) => { if (bg) { g.fillStyle = bg; g.fillRect(x - w / 2, 48, w, 186); } g.fillStyle = fg; g.font = `${z}px ${F}`; g.fillText(t, x, sub ? 122 : 146, w - 30); if (sub) { g.font = `44px ${F}`; g.fillText(sub, x, 198, w - 30); } };
    ad(357, 574, null, '#f6f1e6', 'BLAZE BALLPARK', 85); ad(943, 426, '#c4242b', '#f6f1e6', '한 구 한 구', 95); ad(1694, 508, null, '#f1c531', '다음 공이 온다', 85); ad(2263, 459, '#e9e2d2', '#1c1a1e', '불꽃 국밥', 80, '9회말까지 뜨끈하게'); ad(3016, 476, '#1b4f7a', '#f6f1e6', '파도 음료', 80, '갈증은 삼진'); ad(3570, 459, null, '#e9674f', 'EST. 2026', 88); adT.needsUpdate = true;
    g = wlC.getContext('2d'); pad(g, 2048, 128, 18, '#1d4a44'); g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = 'rgba(246,241,230,.85)'; g.font = `62px ${F}`; g.fillText('BLAZE', 340, 62); g.fillStyle = 'rgba(241,197,49,.85)'; g.fillText('한 타석', 1360, 62); wlT.needsUpdate = true;
  }; W.paint();
  const ring = (a0, a1, n, rad, y0, y1, m, r2, tile = 58) => {
    const P = [], U = [], I = []; let len = 0, px0, pz0;
    for (let i = 0; i <= n; i++) {
      const a = a0 + (a1 - a0) * i / n, q = a * Math.PI / 180, r = rad(a), R = r2 ? r2(a) : r;
      P.push(Math.sin(q) * r, y0, Math.cos(q) * r, Math.sin(q) * R, y1, Math.cos(q) * R); const mx = Math.sin(q) * (r + R) / 2, mz = Math.cos(q) * (r + R) / 2; if (i) len += Math.hypot(mx - px0, mz - pz0); px0 = mx; pz0 = mz; U.push(-len / tile, 0, -len / tile, 1);
      if (i < n) { const k = i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    const o = new T.Mesh(g, m); scene.add(o); return o;
  };
  ring(-45, 45, 60, fenceAt, 0, 3.6, new T.MeshStandardMaterial({ map: adT, side: 2, roughness: .9 }));
  // 관중석: 좌석과 사람들을 그린 경사면
  const seatC = canvas(512, 512, (g, w, h) => {
    const rows = 8, rh = h / rows; g.fillStyle = '#2a2530'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < rows; r++) { const y = r * rh; g.fillStyle = r % 2 ? '#37303d' : '#322b38'; g.fillRect(0, y, w, rh); g.fillStyle = '#17131a'; g.fillRect(0, y + rh - 8, w, 8); for (let i = 0; i < 12; i++) { g.fillStyle = rnd() < .5 ? '#6d232a' : '#7b2a31'; g.beginPath(); g.roundRect(i * w / 12 + 5, y + 14, w / 12 - 10, rh - 26, 6); g.fill(); } }
  });
  const stand = rows => new T.MeshStandardMaterial({ map: tex(seatC, [1, rows / 8]), color: '#a89aa2', side: 2, roughness: 1 });
  const seats = []; // 관중 한 명 한 명의 자리 [x, y, z, 사람, 난수]
  const parts = [], sit = (a0, a1, r0, dr, y0, y1, rows, step, gate = 0) => {
    const Q = { a0, a1, r: r0, dr, y0, y1, rows, gate }; Q.ai = aisles(Q); parts.push(Q);
    for (let j = rows - 1; j >= 0; j--) { const v = (j + .5) / rows, R = a => r0(a) + dr * v; let acc = rnd() * step, px, pz; for (let a = a0; a <= a1; a += .1) { const q = a * Math.PI / 180, r = R(a), x = Math.sin(q) * r, z = Math.cos(q) * r; if (px != null) acc += Math.hypot(x - px, z - pz); px = x; pz = z; if (acc >= step) { acc -= step; if (rnd() < .965 && !onAisle(Q, a, v, r)) seats.push(x + (rnd() - .5) * .12, y0 + (y1 - y0) * v - .12, z, (rnd() * 48) | 0, rnd()); } } }
  };
  const conc = new T.MeshStandardMaterial({ color: '#4a4350', side: 2, roughness: 1 });
  const out = a => fenceAt(a) + 3;
  ring(-45, -9, 24, out, 3.6, 14, stand(20), a => out(a) + 17, 7); ring(9, 45, 24, out, 3.6, 14, stand(20), a => out(a) + 17, 7);
  ring(-9, 9, 8, out, 0, 15, new T.MeshStandardMaterial({ color: '#16302c', side: 2, roughness: 1 }), a => out(a) + 6);
  // 내야 쪽 관중석
  const foul = foulAt;
  ring(45, 315, 90, a => foul(a > 180 ? a - 360 : a), 0, 1.3, new T.MeshStandardMaterial({ map: wlT, emissiveMap: wlT, emissive: '#ffffff', emissiveIntensity: .18, side: 2, roughness: .85 }), null, 22);
  ring(45, 315, 90, a => foul(a > 180 ? a - 360 : a) + .6, 1.3, 11, stand(18), a => foul(a > 180 ? a - 360 : a) + 16, 7);
  ring(45, 315, 90, a => foul(a > 180 ? a - 360 : a) + 14, 13.5, 24, stand(18), a => foul(a > 180 ? a - 360 : a) + 30, 7);
  ring(45, 315, 90, a => foul(a > 180 ? a - 360 : a) + 13.9, 11, 13.5, conc);
  const fo = a => foul(a > 180 ? a - 360 : a);
  sit(45, 315, a => fo(a) + 14, 16, 13.5, 24, 15, .95); sit(-44.5, -9.5, out, 17, 3.6, 14, 17, .85, .52); sit(9.5, 44.5, out, 17, 3.6, 14, 17, .85, .52); sit(45, 315, a => fo(a) + .6, 15.4, 1.3, 11, 17, .8, .55);
  W.crowd = makeCrowd(scene, seats); W.park = dressPark(scene, W, { ring, box, fo, out, conc, parts }); { const f = W.crowd.tick; W.crowd.tick = (dt, t, b) => { f(dt, t, b); W.park.tick(dt, t, W.crowd.u.uHype.value); W.yard.tick(dt, t); }; } W.yard = dressYard(scene, W, { ring, fo });
  // 백네트: 홈 뒤 관중석 앞에 친 그물과 기둥
  { const c = canvas(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#0d1110'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke(); }), t = tex(c, [1, 26]); t.anisotropy = 8;
    const m = new T.MeshBasicMaterial({ map: t, transparent: true, opacity: .34, side: 2, depthWrite: false }), r = a => fo(a) + .12; ring(NET.a, 360 - NET.a, 60, r, 1.3, NET.h, m, null, .31); W.net = m;
    const pm = new T.MeshStandardMaterial({ color: '#20302c', roughness: .5, metalness: .4 }); for (let i = 0; i <= 8; i++) { const a = NET.a + (360 - NET.a * 2) * i / 8, q = a * Math.PI / 180, R = r(a) + .06; if (i % 8 && i % 2) continue; box(.09, NET.h, .09, Math.sin(q) * R, NET.h / 2, Math.cos(q) * R, pm).receiveShadow = false; } ring(NET.a, 360 - NET.a, 60, a => r(a) + .02, NET.h - .05, NET.h + .03, pm); }
  // 거리 표지
  /** 담장 그림의 광고 사이 빈자리로 옮긴다 (그림 폭 4096, 58m마다 반복) */
  const gaps = [1291, 2628, 3983], along = []; { let l = 0, p; for (let i = 0; i <= 900; i++) { const a = -45 + i / 10, q = a * Math.PI / 180, r = fenceAt(a), x = Math.sin(q) * r, z = Math.cos(q) * r; if (p) l += Math.hypot(x - p[0], z - p[1]); p = [x, z]; along.push([a, (((-l / 58) % 1 + 1) % 1) * 4096]); } }
  const snapGap = a => along.filter(q => Math.abs(q[0]) < 43.8 && gaps.some(g => Math.abs(g - q[1]) < 16)).reduce((b, q) => Math.abs(q[0] - a) < Math.abs(b - a) ? q[0] : b, 99);
  for (const [a, t] of [[-43.5, 100], [-24, 114], [-11.5, 121], [11.5, 121], [24, 114], [43.5, 100]]) { const a_ = snapGap(a), c = canvas(256, 128, () => { }), x = tex(c); (W.signs ??= []).push([c, x, Math.round(fenceAt(a_))]); const q = a_ * Math.PI / 180, r = fenceAt(a_) - .24, o = new T.Mesh(new T.PlaneGeometry(3.1, 1.55), new T.MeshStandardMaterial({ map: x, transparent: true, roughness: .9 })); o.position.set(Math.sin(q) * r, 1.95, Math.cos(q) * r); o.lookAt(0, 1.95, 0); scene.add(o); }
  const pt0 = W.paint; W.paint = () => { pt0(); W.park.repaint(); W.yard.paint(); W.turf(W.fall_ || 0); for (const [c, x, t] of W.signs) { const g = c.getContext('2d'); g.clearRect(0, 0, 256, 128); g.fillStyle = '#e9b91f'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#0c1f1c'; g.fillRect(7, 7, 242, 114); g.font = '112px "BHS","Black Han Sans",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 10; g.strokeStyle = '#0c1d1c'; g.strokeText(t, 128, 68); g.fillStyle = '#f6f1e6'; g.fillText(t, 128, 68); x.needsUpdate = true; } }; W.paint();
  dugouts(scene, foul, box);
  // 전광판
  const sbC = canvas(1024, 512, () => { }); W.board = sbC; W.boardTex = tex(sbC);
  const sb = new T.Mesh(new T.PlaneGeometry(34, 17), new T.MeshBasicMaterial({ map: W.boardTex, fog: false })); sb.position.set(0, 27, 134); sb.rotation.y = Math.PI; scene.add(sb);
  box(36, 19, 1, 0, 27, 134.8, conc); box(2, 20, 1, -12, 9, 134.8, conc); box(2, 20, 1, 12, 9, 134.8, conc);
  // 조명탑
  const lampC = canvas(256, 128, (g, w, h) => { g.fillStyle = '#25222a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 6; i++)for (let j = 0; j < 3; j++) { const x = 22 + i * 42, y = 22 + j * 42, k = g.createRadialGradient(x, y, 2, x, y, 20); k.addColorStop(0, '#fff'); k.addColorStop(.6, '#fff3d2'); k.addColorStop(1, '#6b6152'); g.fillStyle = k; g.beginPath(); g.arc(x, y, 18, 0, 7); g.fill(); } });
  const glowC = canvas(128, 128, (g) => { const k = g.createRadialGradient(64, 64, 0, 64, 64, 64); k.addColorStop(0, 'rgba(255,244,214,.75)'); k.addColorStop(.3, 'rgba(255,226,176,.22)'); k.addColorStop(1, 'rgba(255,220,170,0)'); g.fillStyle = k; g.fillRect(0, 0, 128, 128); });
  const lampM = new T.MeshBasicMaterial({ map: tex(lampC), fog: false }), glowM = new T.SpriteMaterial({ map: tex(glowC), blending: T.AdditiveBlending, depthWrite: false, fog: false }), lampB = lampM.clone(), glowB = glowM.clone();
  for (const a of [-58, -26, 26, 58, 128, -128]) {
    const q = a * Math.PI / 180, r = Math.abs(a) > 100 ? 52 : Math.abs(a) > 45 ? 122 : 146, x = Math.sin(q) * r, z = Math.cos(q) * r;
    box(1, 46, 1, x, 23, z, conc); const l = new T.Mesh(new T.PlaneGeometry(15, 7.5), [-58, 26, 128].includes(a) ? lampB : lampM); l.position.set(x, 48, z); l.lookAt(0, 0, 18); scene.add(l);
    const s = new T.Sprite([-58, 26, 128].includes(a) ? glowB : glowM); s.scale.set(46, 34, 1); s.position.set(x * .99, 48, z * .99); scene.add(s);
  }
  // 조명
  const hemi = new T.HemisphereLight('#ffe9da', '#5d5038', 1.25); scene.add(hemi);
  const key = new T.DirectionalLight('#fff1dc', 2.9); key.position.set(-14, 26, 6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 70 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03;
  key.target.position.set(0, 0, 9); scene.add(key, key.target); W.key = key;
  const rim = new T.DirectionalLight('#ff9d76', 1.3); rim.position.set(12, 10, 40); scene.add(rim);
  const fill = new T.DirectionalLight('#b9c8ff', .7); fill.position.set(6, 14, -30); scene.add(fill);

  /** 리그마다 다른 하늘과 빛: 0 맑은 오후, 1 노을, 2 어스름, 3 밤, 4 결승의 밤 */
  W.mood = i => { const m = [['#cfe3ee', '#7fb2d8', '#3b7cc0', 0, '#bcd3dc', '#f2f7ff', '#66703f', 1.5, '#fff6e4', 3.3, '#cfe2ff', .5, 1.1, .25], ['#db7a50', '#7a4a69', '#232650', .1, '#8d5a63', '#ffe9da', '#5d5038', 1.25, '#ffe2bd', 2.9, '#ff9d76', 1.3, 1.6, .8], ['#7a5a86', '#3d3a6c', '#171a3c', .45, '#4a4468', '#d9dcff', '#4c4a3c', 1.0, '#fff1dc', 2.7, '#a48cff', 1.1, 2.2, 1], ['#24344e', '#121b33', '#070a18', .9, '#1c2740', '#c3d2f5', '#3c4433', .85, '#f4f6ff', 2.9, '#8fb4ff', 1.2, 2.8, 1.15], ['#3a2550', '#1a1236', '#06050f', 1, '#241a38', '#d6c9ff', '#40402f', .9, '#fff3dd', 3.1, '#ff8f6a', 1.5, 3.2, 1.3]][i];
    W.sky.a.value.set(m[0]); W.sky.b.value.set(m[1]); W.sky.c.value.set(m[2]); W.sky.st.value = m[3]; scene.fog.color.set(m[4]); hemi.color.set(m[5]); hemi.groundColor.set(m[6]); hemi.intensity = m[7]; key.color.set(m[8]); key.intensity = m[9]; rim.color.set(m[10]); rim.intensity = m[11]; lampM.color.setScalar(m[12]); glowM.opacity = Math.min(1, m[13]); W.park.mood(m[0], m[1], m[4], m[3]); W.yard.mood(m[3]); W.crowd.u.uLit.value = m[3] > .8 ? .05 : 0; };
  W.mood(1);
  /** 홈런 조명 쇼: 불이 한꺼번에 꺼졌다가 조명탑이 번갈아 터지고 팀 색 빛이 훑는다. 낮 경기는 조명탑만 */
  { const lt = [hemi, key, rim, fill], c0 = new T.Color(); let S_ = null; W.lights = (c, s = 3.2) => { S_ ??= { b: lt.map(l => l.intensity), rc: rim.color.clone(), l: lampM.color.r, g: glowM.opacity }; Object.assign(S_, { t: 0, s, c, d: [.1, .34, .5, .62, .66][W.md ?? 1] }); };
    W.lightsTick = dt => { const q = S_; if (!q) return; q.t += dt; const u = q.t / q.s; if (u >= 1) { lt.forEach((l, i) => { l.intensity = q.b[i]; }); rim.color.copy(q.rc); lampM.color.setScalar(q.l); lampB.color.setScalar(q.l); glowM.opacity = glowB.opacity = q.g; S_ = null; return; }
      const e = Math.min(1, q.t / .08) * (1 - T.MathUtils.smoothstep(u, .74, 1)), dk = 1 - q.d * e, b = Math.floor(q.t * 5.4) % 2, p = Math.exp(-(q.t * 5.4 % 1) * 2.2); lt.forEach((l, i) => { l.intensity = q.b[i] * (i == 2 ? 1 + 1.6 * e * p : dk); }); rim.color.copy(q.rc).lerp(c0.set(b ? q.c : '#ffd98a'), e); const on = 1 + 1.5 * p, off = .22; lampM.color.setScalar(q.l * (1 + ((b ? on : off) - 1) * e)); lampB.color.setScalar(q.l * (1 + ((b ? off : on) - 1) * e)); glowM.opacity = Math.min(1, q.g * (1 + ((b ? 1.6 : .15) - 1) * e)); glowB.opacity = Math.min(1, q.g * (1 + ((b ? .15 : 1.6) - 1) * e)); };
    W.lightsOff = () => { if (S_) { S_.t = S_.s; W.lightsTick(0); } }; const md = W.mood; W.mood = i => { W.lightsOff(); W.md = i; md(i); lampB.color.copy(lampM.color); glowB.opacity = glowM.opacity; }; W.mood(1); }
  // 피치클락: 외야 담장 위와 포수 뒤 벽
  const ckC = canvas(256, 160, () => { }), ckT = tex(ckC), ckM = new T.MeshBasicMaterial({ map: ckT, fog: false, toneMapped: false });
  const ck = (w, h, x, y, z, ry) => { const f = new T.Mesh(new T.BoxGeometry(w * 1.1, h * 1.16, .2), new T.MeshStandardMaterial({ color: '#17131a' })); f.position.set(x, y, z); f.rotation.y = ry; const o = new T.Mesh(new T.PlaneGeometry(w, h), ckM); o.position.set(x + Math.sin(ry) * .12, y, z + Math.cos(ry) * .12); o.rotation.y = ry; scene.add(f, o); };
  ck(1.9, 1.2, -4.3, 1.75, -18.2, .12); ck(7.5, 4.7, 8.4, 9.6, 124.2, Math.PI);
  /** 7획 숫자판. 꺼진 획도 희미하게 남긴다 */
  const SEG = [0x77, 0x24, 0x5d, 0x6d, 0x2e, 0x6b, 0x7b, 0x25, 0x7f, 0x6f], seg7 = (g, x, d, c) => { const w = 78, h = 58, k = 15, P = [[k * .7, 0, w - k * 1.4, 0], [0, k * .7, 0, h - k * 1.4], [w, k * .7, 0, h - k * 1.4], [k * .7, h, w - k * 1.4, 0], [0, h + k * .7, 0, h - k * 1.4], [w, h + k * .7, 0, h - k * 1.4], [k * .7, 2 * h, w - k * 1.4, 0]]; g.lineCap = 'round'; g.lineWidth = k; P.forEach(([X, Y, a, b], i) => { g.strokeStyle = d != null && SEG[d] >> i & 1 ? c : '#1c181d'; g.beginPath(); g.moveTo(x + X, 22 + Y); g.lineTo(x + X + a, 22 + Y + b); g.stroke(); }); };
  W.drawClock = (n, warn) => { const g = ckC.getContext('2d'), c = warn ? '#ff4436' : '#ffb52e'; g.fillStyle = '#0e0b10'; g.fillRect(0, 0, 256, 160); seg7(g, 30, n > 9 ? n / 10 | 0 : null, c); seg7(g, 148, n == null ? null : n % 10, c); ckT.needsUpdate = true; };
  W.drawClock(null);
  W.away = 'TIDES'; W.drawBoard = s => {
    const g = sbC.getContext('2d'); g.fillStyle = '#120f14'; g.fillRect(0, 0, 1024, 512); g.textBaseline = 'middle';
    g.font = '58px "BHS","Black Han Sans",sans-serif'; g.fillStyle = '#f6f1e6'; g.textAlign = 'left'; g.fillText(W.away, 50, 100, 250); g.fillText('BLAZE', 50, 200);
    g.textAlign = 'center'; g.fillStyle = '#8f8791'; g.font = '34px "BHS","Black Han Sans",sans-serif'; const i0 = Math.max(0, (s.line?.[0]?.length || 0) - 9, (s.line?.[1]?.length || 0) - 9); for (let i = 0; i < 9; i++)g.fillText(i0 + i + 1, 330 + i * 58, 38); g.fillText('R', 900, 38);
    g.font = '50px "BHS","Black Han Sans",sans-serif';
    [0, 1].forEach(t => { for (let i = 0; i < 9; i++) { const v = s.line?.[t]?.[i0 + i]; g.fillStyle = '#f1c531'; g.fillText(v ?? '', 330 + i * 58, 102 + t * 100); } g.fillStyle = '#e9674f'; g.fillText(s.score?.[t] ?? 0, 900, 102 + t * 100); });
    const dots = (l, n, m, x, c) => { g.fillStyle = '#f6f1e6'; g.textAlign = 'left'; g.font = '50px "BHS","Black Han Sans",sans-serif'; g.fillText(l, x, 330); for (let i = 0; i < m; i++) { g.fillStyle = i < n ? c : '#332d38'; g.beginPath(); g.arc(x + 70 + i * 52, 328, 19, 0, 7); g.fill(); } };
    dots('B', s.b || 0, 3, 60, '#58b368'); dots('S', s.s || 0, 2, 390, '#f1c531'); dots('O', s.o || 0, 2, 690, '#e9674f');
    g.fillStyle = '#f6f1e6'; g.textAlign = 'center'; g.font = '56px "BHS","Black Han Sans",sans-serif'; g.fillText(s.msg || '플레이 볼', 512, 440); W.boardTex.needsUpdate = true;
  };
  /** 홈런더비 전광판: 남은 시간(보너스 때는 아웃), 점수, 콤보 */
  W.drawDerby = s => {
    const g = sbC.getContext('2d'), F = (z, n = 1) => `${z}px "BHS","Black Han Sans",sans-serif`, q = g.createLinearGradient(0, 0, 0, 512), hot = s.cb > 6 ? ['#5c1030', '#16060f'] : s.cb > 3 ? ['#5a2408', '#170a05'] : ['#12264a', '#080d18']; q.addColorStop(0, hot[0]); q.addColorStop(1, hot[1]); g.fillStyle = q; g.fillRect(0, 0, 1024, 512); g.textBaseline = 'middle';
    g.fillStyle = 'rgba(243,192,51,.9)'; g.fillRect(0, 0, 1024, 8); g.fillRect(0, 504, 1024, 8); g.font = F(46); g.textAlign = 'left'; g.fillStyle = '#f3c033'; g.fillText('홈런더비', 46, 58); g.textAlign = 'right'; g.fillStyle = '#f6f1e6'; g.fillText(s.n || '', 978, 58, 460);
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = F(196); g.fillText((s.sc || 0).toLocaleString(), 512, 212, 960);
    if (s.b) { g.font = F(56); g.fillStyle = '#ff9ad8'; g.textAlign = 'left'; g.fillText('보너스 타임', 46, 372); for (let i = 0; i < 3; i++) { g.fillStyle = i < s.o ? '#ff4b3a' : '#2c2630'; g.beginPath(); g.arc(420 + i * 66, 370, 24, 0, 7); g.fill(); } } else { g.font = F(92); g.fillStyle = s.t <= 10 ? '#ff6a58' : '#f6f1e6'; g.textAlign = 'left'; g.fillText(`${s.t / 60 | 0}:${String(s.t % 60).padStart(2, '0')}`, 46, 374); }
    g.textAlign = 'right'; g.font = F(92); g.fillStyle = s.cb > 1 ? '#ffb14a' : '#5c6678'; g.fillText(s.cb > 1 ? `${s.cb}콤보` : `${s.hr}개`, 978, 374); g.font = F(40); g.textAlign = 'left'; g.fillStyle = '#aab6c6'; g.fillText(`홈런 ${s.hr}개`, 46, 462); g.textAlign = 'right'; g.fillText(s.far ? `최장 ${s.far}m` : '', 978, 462); W.boardTex.needsUpdate = true;
  };
  W.drawBoard({});
  return W;
}

/** 더그아웃: 지붕, 벤치, 배트걸이, 난간, 헬멧. 양쪽 파울 지역의 낮은 벽 앞 */
function dugouts(scene, foul, box) {
  const M = o => new T.MeshStandardMaterial({ roughness: .8, ...o }), dark = M({ color: '#1b2624', side: 2 }), roof = M({ color: '#173c37', roughness: .55 }), trim = M({ color: '#c4242b' }), wood = M({ color: '#8a5f3a' }), rail = M({ color: '#d9d4c8', metalness: .5, roughness: .35 }), floor = M({ color: '#3b3a3c' }), pad = M({ color: '#2f6a60' });
  for (const s of [1, -1]) {
    const a = 113 * Math.PI / 180, r = foul(113) - 1.5, G = new T.Group(), L = 15; G.position.set(s * Math.sin(a) * r, 0, Math.cos(a) * r); G.lookAt(0, 0, 6); scene.add(G);
    const B = (w, h, d, x, y, z, m, ry = 0) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.x = ry; o.receiveShadow = true; G.add(o); return o; };
    B(L, 2.3, .12, 0, 1.15, -1.35, dark); B(L + .3, .16, 3.0, 0, 2.36, -.05, roof, .05); B(L + .34, .26, .1, 0, 2.30, 1.47, trim); B(L, .08, 2.7, 0, .04, 0, floor); for (const x of [-L / 2, L / 2]) B(.12, 2.3, 2.8, x, 1.15, 0, dark);
    for (const [y, z] of [[.48, -.85], [.80, -1.22]]) B(L - 1.2, .07, y < .6 ? .42 : .06, 0, y, z, wood); for (let i = -3; i <= 3; i++) B(.07, .46, .36, i * 2.2, .24, -.85, dark);
    for (const y of [.55, 1.02]) { const o = new T.Mesh(new T.CylinderGeometry(.03, .03, L - 3, 8), rail); o.rotation.z = Math.PI / 2; o.position.set(-1, y, 1.42); G.add(o); } B(L - 3, .42, .1, -1, .27, 1.42, pad); for (let i = 0; i <= 6; i++) { const o = new T.Mesh(new T.CylinderGeometry(.03, .03, 1.02, 8), rail); o.position.set(-1 - (L - 3) / 2 + i * (L - 3) / 6, .51, 1.42); G.add(o); }
    for (let i = 0; i < 8; i++) { const o = new T.Mesh(new T.CylinderGeometry(.033, .014, .84, 10), M({ color: ['#c99a5f', '#1f1b1e', '#8e2b22', '#d8b27a'][i % 4], roughness: .35 })); o.position.set(L / 2 - 1.2 + i * .12 - .4, .62, 1.05); o.rotation.x = .18; o.castShadow = true; G.add(o); }
    for (let i = 0; i < 9; i++) { const o = new T.Mesh(new T.SphereGeometry(.135, 14, 10), M({ color: s < 0 ? '#b3202c' : '#1f6f86', roughness: .25 })); o.scale.y = .9; o.position.set(-L / 2 + 1 + i * .42, .98, -1.18); G.add(o); }
    const li = new T.Mesh(new T.PlaneGeometry(L - 1, .10), new T.MeshBasicMaterial({ color: '#fff0cf' })); li.rotation.x = Math.PI / 2; li.position.set(0, 2.25, -.4); G.add(li);
    // 대기타석의 배트 링과 송진 방석
    const X = s * 11.3, on = new T.Mesh(new T.CylinderGeometry(.72, .72, .012, 40), M({ color: s < 0 ? '#7c1d25' : '#1b4d5c', roughness: 1 })); on.position.set(X, .012, -6.4); on.receiveShadow = true; scene.add(on); const bt = new T.Mesh(new T.CylinderGeometry(.033, .014, .84, 12), M({ color: '#c99a5f', roughness: .35 })); bt.rotation.set(Math.PI / 2, 0, .7 * s); bt.position.set(X + .2, .05, -6.2); bt.castShadow = true; scene.add(bt);
  }
}
/** 관중: 3D 인물을 찍은 사진 시트(48명 × 4자세)를 좌석마다 세운다. 흐린 사진과 선명한 사진을 섞어 초점 밖처럼 보이게 */
function makeCrowd(scene, S) {
  const n = S.length / 5, g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1.3, 1.9); q.translate(0, .95 - .3, 0); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  const pos = new Float32Array(n * 3), who = new Float32Array(n * 2); for (let i = 0; i < n; i++) { pos.set(S.slice(i * 5, i * 5 + 3), i * 3); who.set(S.slice(i * 5 + 3, i * 5 + 5), i * 2); }
  g.setAttribute('aP', new T.InstancedBufferAttribute(pos, 3)); g.setAttribute('aW', new T.InstancedBufferAttribute(who, 2)); g.instanceCount = n;
  const L = f => { const t = new T.TextureLoader().load('assets-1d63c106/' + f); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.premultiplyAlpha = true; return t; };
  const u = { a: { value: L('crowd.webp') }, b: { value: L('crowd_blur.webp') }, uBlur: { value: .7 }, uT: { value: 0 }, uHype: { value: 0 }, uFall: { value: 0 }, uLit: { value: 0 }, uWv: { value: -9 }, fc: { value: scene.fog.color } };
  const m = new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec3 aP;attribute vec2 aW;uniform float uT,uHype,uFall,uLit,uWv;varying vec2 vU,vQ;varying float vD,vS,vF,vL;
      void main(){float r=aW.y;vQ=uv;vF=fract(r*5.77+aW.x*.13)<uFall*.42?1.+fract(r*91.7):0.;float c=fract(r*7.31+floor(uT*(.25+r*.2)+r*9.)*.37);float p=c<uHype?(fract(r*13.7)<.45?2.:3.):(c>.86?1.:0.);float wa=abs(atan(aP.x,aP.z)-uWv+(r-.5)*.05);if(wa<.11)p=fract(r*5.1)<.5?2.:3.;
        vL=fract(r*47.7)<uLit?1.:step(.9975,fract(r*63.1+floor(uT*9.+r*20.)*.6180))*step(.28,uHype)*3.;
        float id=aW.x*4.+p,col=mod(id,16.),row=floor(id/16.);vU=vec2((col+.012+uv.x*.976)/16.,1.-(row+1.-(.016+uv.y*.955))/12.);
        vec3 to=cameraPosition-aP;vec2 d=normalize(to.xz);float b=p>1.5?abs(sin(uT*(5.+r*2.)+r*40.))*.10:0.;
        float sz=.92+.17*fract(r*17.3);vec3 w=aP+vec3(d.y,0.,-d.x)*position.x*sz+vec3(0.,position.y*sz+b+(wa<.11?.22*(1.-wa/.11):0.),0.);vS=.72+.34*fract(r*31.);vec4 v=viewMatrix*vec4(w,1.);vD=-v.z;gl_Position=projectionMatrix*v;}`,
    fragmentShader: `uniform sampler2D a,b;uniform float uBlur,uT,uHype;uniform vec3 fc;varying vec2 vU,vQ;varying float vD,vS,vF,vL;
      void main(){vec4 c=mix(texture2D(a,vU),texture2D(b,vU),uBlur);
        if(vF>.5){float k=uT*(5.+vF*2.5+uHype*5.)+vF*60.,s=.015+uBlur*.07,A=sin(k)*.5;vec2 q=vQ-vec2(.5+.20*sin(k),.90-.05*abs(sin(k)));q=vec2(q.x+q.y*A,q.y+sin(q.x*16.+k*1.7)*.012);float t=(1.-smoothstep(.17-s,.17+s,abs(q.x)))*(1.-smoothstep(.062-s*.6,.062+s*.6,abs(q.y)));vec3 w=fract(vF*37.)<.72?vec3(.80,.05,.07):vec3(.95,.92,.86);c=mix(c,vec4(w*(.86+.3*sin(q.x*16.+k*1.7)),1.),t*(1.-uBlur*.25));}
        c.rgb*=vec3(.60,.52,.56)*vS;if(vL>.5){vec2 q=(vQ-vec2(.5+.24*sin(vS*90.),.80+.1*sin(vS*50.+uT*2.)))*vec2(1.3,1.9);float e=dot(q,q),k=vL>2.?2.2:1.;float g=exp(-e*(vL>2.?60.:420.))*k;c+=vec4(vec3(1.,.97,.88)*g*1.5,g*.35);}if(c.a<.01)discard;c.rgb=mix(c.rgb,fc*c.a,smoothstep(130.,420.,vD));gl_FragColor=c;
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
  const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = -5; scene.add(o); let hype = 0, till = 0;
  let wv = 0; return { n, u, /** 파도타기 한 바퀴 */ wave() { if (wv <= 0) wv = 7; }, fall(v) { u.uFall.value = v ? 1 : 0; }, cheer(v, s) { hype = v; till = s; }, tick(dt, t, blur) { till -= dt; if (wv > 0) { wv -= dt; u.uWv.value = wv > 0 ? 3.4 - 6.8 * (1 - wv / 7) : -9; } u.uT.value = t; u.uHype.value += (Math.max(till > 0 ? hype : 0, .04 + u.uFall.value * .12) - u.uHype.value) * Math.min(1, dt * 5); u.uBlur.value += (blur - u.uBlur.value) * Math.min(1, dt * 6); } };
}
