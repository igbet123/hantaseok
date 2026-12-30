// 첫 시작: 9회말 2사 만루에서 투스트라이크까지 몰렸다가 만루홈런. 카메라가 뒤로 빠지면 거실 TV로 보던 중계다. 환호하는데 폰이 울리고, 예를 누르면 하얘지며 진짜 게임으로 들어간다
import * as T from 'three';
import * as D from './data.js'; import * as P from './phys.js'; import * as UI from './ui.js'; import * as Snd from './sound.js'; import { Actor } from './actors.js';
const { U, C } = UI, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), cl = T.MathUtils.clamp, lerp = T.MathUtils.lerp, sm = T.MathUtils.smoothstep, rand = (a, b) => a + Math.random() * (b - a), pick = a => a[(Math.random() * a.length) | 0];

// ---------- 타석
/** 좋은 타자 아무나 한 명과 상대 팀. 카드도 기록도 진짜 구단과는 섞이지 않는다 */
export function setup() {
  const l = D.POOL.filter(p => p.k != 'p' && p.r > 2 && p.st[1] >= 60), star = pick(l.length ? l : D.POOL.filter(p => p.k != 'p' && p.r > 2)), rest = D.POOL.filter(p => p.k != 'p' && p.r > 0 && p.r < 4 && p.id != star.id && p.sn != star.sn).sort(() => Math.random() - .5);
  const men = [...rest.slice(0, 3), star, ...rest.slice(3, 8)], POS = ['CF', '2B', 'SS', 'DH', '1B', 'LF', '3B', 'RF', 'C'], nine = men.map((b, ord) => ({ ...D.foe(b, b == star ? 6 : 0), pos: POS[ord], ord, home: 0 })), opp = D.oppTeam(4, 2);
  return { opp: { ...opp, fr: undefined, nine: opp.nine }, extra: { dm: { n: 0, foul: 0 }, half: 1, inn: 9, len: 9, o: 2, b: 1, s: 0, score: [6, 3], line: [[0, 2, 0, 1, 0, 0, 3, 0, 0], [1, 0, 0, 0, 2, 0, 0, 0]], nine, bases: [nine[2], nine[1], nine[0]], bi: 3, boss: 0, gn: '결승전' } };
}
/** 던질 공은 전부 존 한가운데 언저리. 마지막 공은 앞에서 멈춰 서서 칠 때까지 기다린다 */
export function pitch(G) {
  const br = Object.keys(G.foe.acep.br).filter(k => k != 'knuckle'), two = G.s == 2, id = two || !G.dm.n++ || !br.length ? 'fast' : pick(br);
  return { id, q: two ? .55 : .8, vel: -4, brk: .8, stuff: 0, at: V(rand(-.09, .09), two ? .8 : rand(.7, .84), P.ZONE.z) };
}
/** 투스트라이크 전에 맞은 공은 전부 파울. 두 번째는 폴대 옆으로 크게 빗나간다 */
export function foul(G, r, side) {
  const big = G.dm.foul > 0, d = r.early === false ? 1 : r.early ? -1 : pick([-1, 1]), pull = -side * d * -1; // 이르면 당겨 치고 늦으면 밀어 친다
  return big ? { ...r, kind: 'foul', back: 0, solid: .8, ang: pull * rand(50, 56), la: rand(27, 32), ev: rand(166, 174) } : Math.random() < .5 ? { ...r, kind: 'foul', back: 1, solid: .3, ang: rand(150, 178) * pick([-1, 1]), la: rand(38, 50), ev: rand(118, 130) } : { ...r, kind: 'foul', back: 0, solid: .5, ang: pull * rand(64, 80), la: rand(34, 46), ev: rand(128, 146) };
}
export const slam = (type, left) => ({ type, kind: 'hit', solid: .98, ang: (left ? -1 : 1) * rand(12, 22), la: rand(28.5, 31), ev: rand(186, 192), pure: 1 });

// ---------- 거실
const W_ = 1.72, H_ = W_ * 9 / 16, Y_ = 1.22; let S = null;
export const tv = { on: 0, t: 0, off: 0, rt: null };
/** 모서리가 둥근 상자 */
function rbox(w, h, d, r, m) { const b = Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001), x = w / 2 - b, y = h / 2 - b, s = new T.Shape(); s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); const g = new T.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 4, curveSegments: 4 }); g.translate(0, 0, -d / 2 + b); return new T.Mesh(g, m); }
const canvas = (w, h, f, srgb = 1) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
/** TV 위에 얹는 중계 자막 */
const bug = (en, c) => canvas(1280, 720, (g, w, h) => {
  const t = (s, x, y, z, col = '#fff', f = 'BHS', a = 'left') => { g.font = `${z}px ${f}`; g.textAlign = a; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, x, y); };
  g.fillStyle = 'rgba(8,12,20,.9)'; g.beginPath(); g.roundRect(44, 40, 330, 112, 10); g.fill(); [[en, 6, c], ['BLAZE', 7, '#c8202c']].forEach(([n, s, k], i) => { g.fillStyle = k; g.fillRect(52, 48 + i * 50, 208, 46); t(n, 66, 72 + i * 50, 30); t(s, 236, 72 + i * 50, 36, '#fff', 'Barl', 'center'); }); t('9회말', 318, 82, 30, '#fff', 'BHS', 'center'); t('경기 끝', 318, 116, 22, '#f3c033', 'BHS', 'center');
  g.fillStyle = '#e0222e'; g.beginPath(); g.roundRect(w - 176, 44, 132, 50, 8); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(w - 150, 69, 8, 0, 7); g.fill(); t('LIVE', w - 132, 71, 32);
  const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, 'rgba(160,18,28,.96)'); q.addColorStop(.6, 'rgba(160,18,28,.9)'); q.addColorStop(1, 'rgba(160,18,28,0)'); g.fillStyle = q; g.fillRect(0, h - 172, w, 96); g.fillStyle = '#f3c033'; g.fillRect(0, h - 172, 14, 96); t('끝내기 만루홈런', 52, h - 122, 62); t('블레이즈 7 : 6 역전승', 560, h - 120, 34, '#ffe9c9');
});
function build(R) {
  const s = new T.Scene(), std = (c, r = .8, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: r, ...o }), add = (m, x, y, z, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; s.add(m); return m; }, wood = canvas(512, 512, (g, w, h) => { for (let i = 0; i < 8; i++) { const k = 78 + Math.random() * 16; g.fillStyle = `rgb(${k},${k * .62},${k * .4})`; g.fillRect(0, i * 64, w, 64); for (let j = 0; j < 26; j++) { g.fillStyle = `rgba(30,14,6,${Math.random() * .14})`; g.fillRect(0, i * 64 + Math.random() * 64, w, 1 + Math.random() * 2); } g.fillStyle = 'rgba(12,6,3,.7)'; g.fillRect(0, i * 64, w, 2); g.fillRect((i * 197) % w, i * 64, 2, 64); } }); wood.wrapS = wood.wrapT = T.RepeatWrapping; wood.repeat.set(2.4, 2.4);
  s.background = new T.Color('#05070b');
  // 벽, 바닥, 깔개
  const wall = canvas(1024, 512, (g, w, h) => { g.fillStyle = '#33454a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '0,0,0'},.025)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }); add(new T.Mesh(new T.PlaneGeometry(12, 4), std('#fff', .95, { map: wall })), 0, 2, -.1); add(rbox(12, .14, .04, .012, std('#d9d2c2', .6)), 0, .07, -.07);
  { const f = new T.Mesh(new T.PlaneGeometry(12, 9), std('#fff', .5, { map: wood })); f.rotation.x = -Math.PI / 2; add(f, 0, 0, 4.4); const r = new T.Mesh(new T.PlaneGeometry(3.4, 1.9), std('#fff', 1, { map: canvas(512, 286, (g, w, h) => { g.fillStyle = '#8c2a2c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e8dcc4'; g.lineWidth = 7; g.strokeRect(16, 16, w - 32, h - 32); g.lineWidth = 3; g.strokeRect(32, 32, w - 64, h - 64); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .16})`; g.fillRect(Math.random() * w, Math.random() * h, 1, 3); } }) })); r.rotation.x = -Math.PI / 2; add(r, 0, .012, 1.5); }
  // TV와 받침장
  const u = { t: { value: null }, o: { value: null }, k: { value: 0 }, off: { value: 0 }, sh: { value: 0 } }, scr = add(new T.Mesh(new T.PlaneGeometry(W_, H_), new T.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform sampler2D t,o;uniform float k,off,sh;varying vec2 v;void main(){
    float sy=mix(1.,.014,smoothstep(0.,.5,off)),sx=mix(1.,.0,smoothstep(.5,1.,off));vec2 p=v-.5;vec3 c=vec3(.006,.008,.012);
    if(abs(p.y)<.5*sy&&abs(p.x)<.5*sx+.0001*step(off,.99)){vec2 q=vec2(p.x/max(sx,.001),p.y/sy)+.5;c=texture2D(t,q).rgb;vec4 b=texture2D(o,q);c=mix(c,b.rgb*1.35,b.a*sh);c=mix(c,vec3(2.2),smoothstep(.1,.5,off));}
    c*=1.-.07*k*(.5+.5*sin(v.y*2260.));float r=dot(p*vec2(1.,.9),p);c*=1.-.35*k*smoothstep(.16,.5,r);c+=k*.018*smoothstep(.02,.0,abs(p.x*.9+p.y-.42)-.09);gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` })), 0, Y_, 0);
  add(rbox(W_ + .05, H_ + .05, .05, .014, std('#0b0d10', .35, { metalness: .4 })), 0, Y_, -.028); add(rbox(.5, .02, .26, .008, std('#14171b', .4, { metalness: .5 })), 0, .57, -.02); add(rbox(.09, .2, .04, .01, std('#14171b', .4)), 0, .66, -.03); { const l = add(new T.Mesh(new T.SphereGeometry(.006, 8, 6), new T.MeshBasicMaterial({ color: '#ff3b30' })), W_ / 2 - .05, Y_ - H_ / 2 - .013, .001); s.userData.led = l; }
  const oak = std('#6d4a30', .55); add(rbox(2.5, .4, .46, .02, oak), 0, .33, .06); for (const x of [-.82, 0, .82]) add(rbox(.78, .32, .02, .008, std('#7d583a', .5)), x, .33, .295); for (const x of [-.52, .1, 1.1]) add(rbox(.02, .1, .02, .006, std('#c9a566', .3, { metalness: .8 })), x, .36, .312); for (const x of [-1.15, 1.15]) add(rbox(.05, .14, .3, .01, std('#3b2718')), x, .07, .06);
  // 벽 장식: 페넌트, 포스터, 창밖의 밤
  const penn = canvas(512, 256, (g, w, h) => { g.beginPath(); g.moveTo(6, 6); g.lineTo(w - 6, h / 2); g.lineTo(6, h - 6); g.closePath(); g.fillStyle = '#b3202c'; g.fill(); g.lineWidth = 8; g.strokeStyle = '#f3e6cc'; g.stroke(); g.fillStyle = '#f3e6cc'; g.fillRect(4, 0, 26, h); g.font = '84px BHS'; g.textBaseline = 'middle'; g.fillText('BLAZE', 52, h / 2 + 4); }); { const m = add(new T.Mesh(new T.PlaneGeometry(.8, .4), std('#fff', .9, { map: penn, transparent: true })), 1.52, 1.72, -.085); m.rotation.z = -.1; }
  add(rbox(.62, .86, .03, .008, std('#1a1410', .5)), -1.5, 1.45, -.08); add(new T.Mesh(new T.PlaneGeometry(.55, .79), std('#fff', .8, { map: canvas(440, 632, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#f0b23a'); q.addColorStop(.55, '#d9542b'); q.addColorStop(1, '#3a1420'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = '#fff4dc'; g.beginPath(); g.arc(w / 2, 250, 118, 0, 7); g.fill(); g.strokeStyle = '#c8202c'; g.lineWidth = 7; for (const d of [-1, 1]) { g.beginPath(); g.arc(w / 2 + d * 150, 250, 104, d > 0 ? 2.25 : -.9, d > 0 ? 4.03 : .9); g.stroke(); } g.fillStyle = '#fff4dc'; g.textAlign = 'center'; g.font = '104px BHS'; g.fillText('한 타석', w / 2, 500); g.font = '34px BHS'; g.fillText('다음 공이 온다', w / 2, 562); }) })), -1.5, 1.45, -.062);
  { const X = 3.0, n = canvas(512, 640, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#0a1430'); q.addColorStop(1, '#3a3560'); g.fillStyle = q; g.fillRect(0, 0, w, h); for (let i = 0; i < 13; i++) { const x = i * 42 - 10, hh = 120 + Math.random() * 240; g.fillStyle = `rgb(${14 + i % 3 * 5},${18 + i % 3 * 5},${36 + i % 3 * 6})`; g.fillRect(x, h - hh, 40, hh); for (let a = 0; a < hh / 18 - 1; a++) for (let b = 0; b < 3; b++) if (Math.random() < .42) { g.fillStyle = ['#ffd98a', '#ffe9b8', '#a9d0ff'][(Math.random() * 3) | 0]; g.fillRect(x + 6 + b * 11, h - hh + 8 + a * 18, 6, 8); } } g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(380, 110, 30, 0, 7); g.fill(); }); add(new T.Mesh(new T.PlaneGeometry(1.1, 1.36), new T.MeshBasicMaterial({ map: n, color: '#9aa4c0' })), X, 1.62, -.085); const f = std('#e4dccb', .5); add(rbox(1.22, .06, .06, .01, f), X, 2.33, -.07); add(rbox(1.3, .07, .12, .01, f), X, .92, -.05); for (const x of [-.58, 0, .58]) add(rbox(.05, 1.4, .06, .01, f), X + x, 1.62, -.07); const cur = std('#5d2730', .95); for (const d of [-1, 1]) for (let i = 0; i < 5; i++) { const c = new T.Mesh(new T.CylinderGeometry(.05, .06, 1.9, 10), cur); add(c, X + d * (.62 + i * .075), 1.5, .0 + (i % 2) * .03); } }
  // 장식장 위: 트로피와 화분
  { const go = std('#d8a93a', .28, { metalness: .9 }), pts = [[.0, 0], [.07, 0], [.07, .02], [.02, .05], [.016, .1], [.05, .14], [.085, .2], [.09, .27]].map(p => new T.Vector2(...p)); const m = new T.Mesh(new T.LatheGeometry(pts, 28), go); m.material.side = 2; add(m, 1.08, .55, .06); add(rbox(.16, .05, .16, .01, std('#1b120c')), 1.08, .555, .06); m.position.y = .58; }
  { const pot = new T.Mesh(new T.CylinderGeometry(.075, .055, .13, 20), std('#d8d2c4', .7)); add(pot, -1.08, .6, .06); const lf = std('#3f7a3a', .7, { side: 2 }); for (let i = 0; i < 15; i++) { const g = new T.PlaneGeometry(.045, .3, 1, 6), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const v = (p.getY(j) + .15) / .3; p.setX(j, p.getX(j) * Math.sin(Math.PI * (.12 + v * .86))); p.setZ(j, v * v * .14); p.setY(j, v * .3); } g.computeVertexNormals(); const l = add(new T.Mesh(g, lf), -1.08, .65, .06); l.rotation.set(rand(.1, .7), i * 2.4, 0, 'YXZ'); l.scale.setScalar(rand(.7, 1.15)); } }
  // 앞쪽: 탁자, 팝콘, 글러브 대신 공, 소파
  const tz = 1.72; add(rbox(1.5, .05, .62, .015, oak), .25, .4, tz); for (const [x, z] of [[-.42, -.24], [.92, -.24], [-.42, .24], [.92, .24]]) add(rbox(.05, .38, .05, .01, oak), x, .19, tz + z);
  { const st = canvas(256, 64, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#c8202c' : '#fff6e6'; g.fillRect(i * 16, 0, 16, h); } }), b = new T.Mesh(new T.CylinderGeometry(.15, .1, .17, 28, 1, true), std('#fff', .7, { map: st, side: 2 })); add(b, -.32, .51, tz); const pc = std('#ffeec2', .8), ge = new T.IcosahedronGeometry(.026, 1), im = new T.InstancedMesh(ge, pc, 90), m4 = new T.Matrix4(); for (let i = 0; i < 90; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * .13; m4.makeTranslation(-.32 + Math.cos(a) * r, .585 + (.13 - r) * .4 + Math.random() * .02, tz + Math.sin(a) * r); im.setMatrixAt(i, m4); } s.add(im); }
  { const c = new T.Mesh(new T.CylinderGeometry(.033, .033, .125, 20), std('#2f6fb0', .3, { metalness: .6 })); add(c, .86, .49, tz + .08); add(new T.Mesh(new T.SphereGeometry(.037, 20, 14), std('#f4efe4', .6)), .62, .462, tz + .1); const r = add(rbox(.05, .02, .18, .008, std('#15181c', .5)), -.06, .436, tz + .1); r.rotation.y = .5; }
  const so = canvas(256, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 14000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .12})`; g.fillRect(Math.random() * w, Math.random() * h, 1, 2); } }); so.wrapS = so.wrapT = T.RepeatWrapping; so.repeat.set(3, 3); const cloth = std('#3e5c77', .95, { map: so }), sz = 3.0;
  add(rbox(2.5, .72, .24, .09, cloth), -.1, .6, sz + .16); add(rbox(2.5, .36, .9, .07, cloth), -.1, .28, sz - .3); for (const x of [-1.42, 1.22]) add(rbox(.24, .62, 1.0, .09, cloth), x, .42, sz - .28); 
  // 등: 갓을 쓴 스탠드
  { const x = -2.35, z = .55; add(new T.Mesh(new T.CylinderGeometry(.012, .012, 1.5, 10), std('#2a2420', .4, { metalness: .6 })), x, .78, z); add(new T.Mesh(new T.CylinderGeometry(.14, .16, .03, 28), std('#2a2420', .4)), x, .015, z); add(new T.Mesh(new T.CylinderGeometry(.13, .22, .28, 32, 1, true), new T.MeshBasicMaterial({ color: '#ffc877', side: 2 })), x, 1.6, z); const l = new T.PointLight('#ffb765', 7, 7, 1.7); l.position.set(x, 1.55, z + .1); s.add(l); }
  s.add(new T.HemisphereLight('#7f93b8', '#3a2a20', 1.15)); const gl = new T.PointLight('#cfe6ff', 5, 6, 1.6); gl.position.set(0, Y_, .5); s.add(gl); const rim = new T.DirectionalLight('#9db4e6', 1.1); rim.position.set(2.5, 3, 5); s.add(rim);
  // 뒤쪽 벽: 앞에서 얼굴을 볼 때만 보인다
  { const Z = 6.3, back = (m, x, y, z = Z - .04) => { add(m, x, y, z, Math.PI); return m; }; back(new T.Mesh(new T.PlaneGeometry(14, 6), std('#fff', .95, { map: wall })), 0, 3, Z); const fr = std('#1a1410', .5); for (const [x, y, w, h, c] of [[-1.15, 1.75, .5, .66, '#b98a3c'], [-.42, 1.9, .42, .42, '#6d8fa3'], [1.5, 1.8, .7, .5, '#a5483c']]) { back(rbox(w, h, .03, .008, fr), x, y); back(new T.Mesh(new T.PlaneGeometry(w - .07, h - .07), std(c, .9)), x, y, Z - .06); } for (const y of [.55, .95, 1.35, 1.75]) back(rbox(1.3, .03, .26, .006, oak), 2.9, y, Z - .14); for (let i = 0; i < 44; i++) { const h = rand(.2, .31); back(rbox(rand(.022, .045), h, .17, .004, std(pick(['#8c2a2c', '#2f5d7a', '#c9a566', '#3f7a5a', '#d8d2c4', '#44404a']), .8)), 2.32 + (i % 11) * .115 + rand(-.01, .01), .565 + (i / 11 | 0) * .4 + h / 2, Z - .13); } }
  { const l = new T.PointLight('#ffb876', 17, 9, 1.3); l.position.set(-1.95, 1.72, 5.2); s.add(l); add(new T.Mesh(new T.CylinderGeometry(.012, .012, 1.5, 10), std('#2a2420', .4, { metalness: .6 })), -1.95, .85, 5.35); add(new T.Mesh(new T.CylinderGeometry(.14, .24, .3, 32, 1, true), new T.MeshBasicMaterial({ color: '#ffc877', side: 2 })), -1.95, 1.72, 5.35); const k = new T.PointLight('#8fb4ff', 7, 8, 1.4); k.position.set(2.2, 1.9, 4.6); s.add(k); }
  // 탁자 위의 폰
  const ph = new T.Group(), PW = .078, PH = .164; { const r = .013, q = (w, h, r) => { const p = new T.Shape(), x = w / 2, y = h / 2; p.moveTo(-x + r, -y); p.lineTo(x - r, -y); p.quadraticCurveTo(x, -y, x, -y + r); p.lineTo(x, y - r); p.quadraticCurveTo(x, y, x - r, y); p.lineTo(-x + r, y); p.quadraticCurveTo(-x, y, -x, y - r); p.lineTo(-x, -y + r); p.quadraticCurveTo(-x, -y, -x + r, -y); return p; }; const b = new T.Mesh(new T.ExtrudeGeometry(q(PW, PH, r), { depth: .006, bevelEnabled: true, bevelSize: .001, bevelThickness: .001, bevelSegments: 2, curveSegments: 8 }), std('#15181d', .32, { metalness: .7 })); b.position.z = -.007; ph.add(b); }
  const pc_ = document.createElement('canvas'); pc_.width = 720; pc_.height = Math.round(720 * (PH - .006) / (PW - .006)); const pt_ = new T.CanvasTexture(pc_); pt_.colorSpace = T.SRGBColorSpace; pt_.anisotropy = 8; const ps = new T.Mesh(new T.PlaneGeometry(PW - .006, PH - .006), new T.MeshBasicMaterial({ map: pt_, transparent: true, toneMapped: false })); ps.position.z = .0008; ph.add(ps); ph.rotation.set(-Math.PI / 2, 0, -.07); ph.position.set(.3, .4335, tz - .02); s.add(ph); const pl = new T.PointLight('#dfe9ff', 0, 1.6, 1.8); pl.position.set(.3, .56, tz + .02); s.add(pl);
  // 소파에 앉은 나
  const me = new Actor('pitcher', 'home'); s.add(me.root); const cam = new T.PerspectiveCamera(36, 1.78, .02, 40);
  return { s, u, cam, gl, me, scr, sz, ph, pc: pc_, px: pt_, pl, PW: PW - .006, PH: PH - .006, key: '' };
}
export function open(G) {
  tv.on = 1; tv.t = tv.off = 0; tv.end = 0; tv.R = null; tv.en = G.foe.en; tv.c = G.foe.c; tv.pic = D.base('hani'); Snd.tv(1);
}
export function close() { tv.on = 0; Snd.tv(0); tv.rt?.dispose(); tv.rt = null; if (S) { S.u.o.value?.dispose(); S.me.smile?.dispose(); S.me.hand?.dispose(); S.s.traverse(o => { if (o.isMesh && !o.isSkinnedMesh && !o.userData.add) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } }); S = null; } }
/** 투수 모델을 팬으로: 글러브를 빼고 오른손을 거울처럼 뒤집어 왼손을 만들고, 입을 벌려 소리치게 한다 */
function fan(me) {
  me.g.traverse(o => { if (o.isMesh && o.userData.mat == 'glove') o.visible = false; }); const o = me.g.getObjectsByProperty('isSkinnedMesh', true).find(o => o.userData.mat == 'skin'), g = o.geometry, P = g.attributes.position, B = o.skeleton.bones, at = n => B.findIndex(b => b.name == n), rh = at('RightHand'), rf = at('RightForeArm'), lh = at('LeftHand'), lf = at('LeftForeArm'), SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, J = me.jh;
  const main = i => { let m = 0, j = 0; for (let q = 0; q < 4; q++) if (SW.getComponent(i, q) > m) { m = SW.getComponent(i, q); j = SI.getComponent(i, q); } return j == rh || j == rf; }, map = new Map(), A = { position: [], normal: [], uv: [], skinIndex: [], skinWeight: [] }, I = [], N = g.attributes.normal, U_ = g.attributes.uv, id = i => { if (map.has(i)) return map.get(i); const k = A.uv.length / 2; map.set(i, k); A.position.push(-P.getX(i), P.getY(i), P.getZ(i)); A.normal.push(-N.getX(i), N.getY(i), N.getZ(i)); A.uv.push(U_.getX(i), U_.getY(i)); for (let q = 0; q < 4; q++) { const j = SI.getComponent(i, q); A.skinIndex.push(j == rh ? lh : j == rf ? lf : j); A.skinWeight.push(SW.getComponent(i, q)); } return k; };
  for (let t = 0; t < g.index.count; t += 3) { const [a, b, c] = [0, 1, 2].map(k => g.index.getX(t + k)); if (main(a) && main(b) && main(c)) I.push(id(a), id(c), id(b)); }
  const h = new T.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2], ['skinWeight', 4]]) h.setAttribute(k, new T.Float32BufferAttribute(A[k], n)); h.setAttribute('skinIndex', new T.Uint16BufferAttribute(A.skinIndex, 4)); h.setIndex(I); const m = new T.SkinnedMesh(h, o.material); m.bind(o.skeleton, o.bindMatrix); m.frustumCulled = false; m.userData.add = 1; o.parent.add(m); me.hand = h;
  const f = g.clone(), Q = f.attributes.position = P.clone(); for (let i = 0; i < Q.count; i++) { let x = (P.getX(i) - J[0]) * 10, y = (P.getY(i) - J[1]) * 10, z = (P.getZ(i) - J[2]) * 10; if (y > .3 || y < -1 || z < .2) continue; const c = 1 - sm(Math.abs(x), .1, .27), lip = sm(-y, .284, .3), w = lerp(sm(-y, .22, .5), lip, c) * (1 - sm(-y, .75, .98) * .6), a = .19 * w, dy = y + .02, dz = z - .3, e = Math.exp(-(((Math.abs(x) - .24) / .12) ** 2 + ((y + .28) / .16) ** 2)); y = -.02 + dy * Math.cos(a) - dz * Math.sin(a) + .07 * e; z = .3 + dz * Math.cos(a) + dy * Math.sin(a) - .02 * e; x += Math.sign(x) * .035 * e; Q.setXYZ(i, x / 10 + J[0], y / 10 + J[1], z / 10 + J[2]); } f.computeVertexNormals(); o.geometry = f; me.smile = f;
  // 벌린 입 안: 어두운 속과 윗니
  const sh = (w, y0, y1, k) => { const q = new T.Shape(); q.moveTo(-w, y0 + .03); q.quadraticCurveTo(0, y0 - .012, w, y0 + .03); q.quadraticCurveTo(w * k, y1, 0, y1); q.quadraticCurveTo(-w * k, y1, -w, y0 + .03); const e = new T.ShapeGeometry(q, 14), p = e.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setXYZ(i, x * .1, y * .1, (1.052 - x * x * 2.6 + (y - y0) * .42) * .1); } return e; }, mo = (e, c, z) => { const m = new T.Mesh(e, new T.MeshBasicMaterial({ color: c })); m.position.z = z; me.b.Head.add(m); return m; }; me.mouth = [mo(sh(.168, -.29, -.415, .8), '#2b0b0d', 0), mo(sh(.13, -.292, -.328, .9), '#d9d2c6', .0022)];
}
/** 처음 치는 사람에게 크게 보여 주는 한마디 [글, 눌러야 할 방향]. pt가 0이면 이닝 안내가 떠 있는 중 */
export const coach = (G, ph, pt) => ph == 'wait' ? !pt || pt < .35 ? null : G.rdy ? ['투수를 봐', 0] : G.s > 1 && pt < 1.7 ? ['홈런이면 역전이다', 0] : ['준비되면 ← 누르기', 4] : ph == 'wind' ? ['← 누르고 기다려', 4] : ph == 'fly' && !G.sw ? G.s > 1 ? null : ['→ 누르면서 A', 6] : null;
const STOP = .062;
/** 마지막 공은 홈플레이트 앞에서 스르르 멈춘다. 줄어든 시간을 돌려준다 */
export function freeze(G, pt, dt) { const q = G.pitch.ta - pt, k = cl((q - STOP) / .2, 0, 1), m = G.dm; m.fz = 1 - k; if (m.fz > .55 && (m.hb = (m.hb ?? 0) - dt) <= 0) { m.hb = .82; Snd.play('heart', 1.1); } return Math.min(dt * k, Math.max(0, q - STOP)); }
/** 멈춘 동안: 둘레를 어둡게 하고 누를 단추만 크게 */
export function hold(G, left) {
  const { g } = UI, w = U.W, H = UI.H, a = sm(G.dm.fz, .25, .9); g.save(); g.globalAlpha = a; const q = g.createRadialGradient(w / 2, H * .5, H * .3, w / 2, H * .5, w * .62); q.addColorStop(0, 'rgba(4,7,12,0)'); q.addColorStop(1, 'rgba(4,7,12,.72)'); g.fillStyle = q; g.fillRect(0, 0, w, H);
  const z = 78 + 5 * Math.sin(U.t * 7.5), x = w * (left ? .345 : .685); UI.text('지금! A', x, 540, z, { f: 'd', a: 'center', c: C.gold, o: 'rgba(6,10,17,.85)', ow: 14 }); UI.text('홈런이면 역전이다', x, 604, 30, { f: 'd', a: 'center', o: 'rgba(6,10,17,.8)', ow: 8 });
  if (U.coarse) for (const d of [0, .5]) { const k = (U.t * 1.25 + d) % 1; g.globalAlpha = a * (1 - k); g.lineWidth = 10; g.strokeStyle = C.gold; g.beginPath(); g.arc(w - 128, 578, 84 + 52 * k, 0, 7); g.stroke(); } g.restore();
}
/** 거실의 순서(초): 뒤에서 본 거실 → 환호하는 얼굴 → 폰이 떨린다 → 폰 화면 → 묻는다 */
const FACE = 3.5, RING = 5.7, PHONE = 7.0, ASK = 8.7, BEATS = [[RING, () => Snd.buzz()], [RING + .05, () => Snd.ding()], [ASK, () => { Snd.buzz(.8); Snd.ding(1.122); }]];
export const tick = dt => { if (!tv.on) return; const a = tv.t; tv.t += dt; for (const [t, f] of BEATS) if (a < t && tv.t >= t) f(); if (tv.end) tv.off = Math.min(1, tv.off + dt / .7); };
/** 예를 눌렀다. 화면이 하얘지고, 하얀 채로 넘어가 게임에서 걷힌다 */
export const yes = () => { tv.end = 1; Snd.play('perfect', .9); Snd.play('shimmer', .7, 1, .05); };
let wh = 0; export const white = dt => { wh = tv.on ? tv.end ? sm(tv.off, .08, .85) : 0 : Math.max(0, wh - Math.min(dt, .05) / .9); if (wh > 0) { const { g } = UI; g.save(); g.globalAlpha = 1 - (1 - wh) ** 2; UI.rect(0, 0, U.W, UI.H, '#fff'); g.restore(); } };
const PULL = 3.2, view = t => T.MathUtils.smootherstep(t, .25, PULL);
/** 경기 화면을 TV 크기의 판에 그리고, 그 판이 걸린 거실을 화면에 그린다. 첫 순간에는 TV가 화면에 꼭 맞아서 이음매가 없다 */
export function render(R, post, scene, cam, dt) {
  if (!S) { S = build(R); S.u.o.value = bug(tv.en, tv.c); S.me.setPlayer('home', { ...tv.pic, name: '열혈팬', num: 7 }); fan(S.me); tv.rt = new T.WebGLRenderTarget(1280, 720, { type: T.HalfFloatType, depthBuffer: true }); }
  const t = tv.t, A = cam.aspect, f0 = cam.fov, e = view(t), TA = 16 / 9;
  // 지금 보이던 만큼이 TV 가운데에 그대로 오게 넓혀 그린다
  if (A > TA) cam.fov = Math.atan(Math.tan(f0 * Math.PI / 360) * A / TA) * 360 / Math.PI; cam.aspect = TA; cam.updateProjectionMatrix(); if (tv.off < .6) post.render(scene, cam, dt, tv.rt); cam.fov = f0; cam.aspect = A; cam.updateProjectionMatrix();
  const { s, u, cam: c, gl, me, sz } = S; u.t.value = tv.rt.texture; u.k.value = sm(t, .2, 1.6); u.sh.value = sm(t, .8, 1.5); u.off.value = tv.off;
  const d0 = (A > TA ? W_ / A : H_) / 2 / Math.tan(c.fov * Math.PI / 360), far = 5.1 * Math.max(1, 1.62 / A), shot = t < FACE ? 0 : t < PHONE ? 1 : 2; c.aspect = A;
  gl.intensity = (shot == 1 ? 6.4 : 4.2) + Math.sin(t * 7.3) * .5 + Math.sin(t * 17) * .35; s.userData.led.material.color.set('#2a4a34');
  const lit = sm(t, RING, RING + .12), bz = t > RING && t < RING + .74 && (t - RING) % .42 < .32 || t > ASK && t < ASK + .74 && (t - ASK) % .42 < .32 ? 1 : 0; S.pl.intensity = .5 * lit; S.ph.position.x = .3 + bz * Math.sin(t * 170) * .0007; S.ph.rotation.z = -.07 + bz * Math.sin(t * 143) * .006; screen(t);
  // 만세를 부르다가 폰이 울리면 팔을 내리고 내려다본다
  const up = sm(t, .9, 1.3) * (1 - sm(t, RING + .25, RING + .7)), hop = up * Math.abs(Math.sin(t * 6.4)), look = sm(t, RING + .2, RING + .6), Q = me.g.quaternion; me.g.visible = shot < 2;
  if (shot == 1) me.standAt(.06, 2.16, Math.PI, .1 + .3 * (1 - hop) * up + .12 * look, null, 0, .13 * hop, Math.sin(t * 1.4) * .006, t); else me.standAt(.12, sz - .42, Math.PI, .35, null, 0, -.66 + .05 * hop + .04 * up, Math.sin(t * 1.4) * .006, t);
  me.enter(); if (up > .01) for (const [n, k] of [['Left', 1], ['Right', -1]]) me.ik(n, me.wp(n + 'Hand').lerp(me.g.localToWorld(V((.42 + .05 * Math.sin(t * 9 + k)) * k, 1.98 + .05 * hop, .12)), up), V(k, -.4, -.3).applyQuaternion(Q));
  if (shot == 1) { const h = me.wp('Head'), f = (x, y, z, w) => { const d = V(x, y, z).sub(h); me.setWQ('Head', me.wq('Head').slerp(new T.Quaternion().setFromEuler(new T.Euler(-Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(d.x, d.z), 0, 'YXZ')), w)); }; f(0, Y_ + .25, 0, .8 * (1 - look)); f(.3, .43, tzz, .5 * look); } me.exit();
  if (shot == 0) { const at = V(lerp(0, .62, e), lerp(Y_, 1.66, e), lerp(d0, far, e)); c.position.copy(at).add(V(Math.sin(t * .7) * .012 * e, Math.sin(t * .9) * .008 * e, 0)); c.lookAt(lerp(0, -.02, e), lerp(Y_, 1.0, e), 0); }
  else if (shot == 1) { const k = t - FACE; c.position.set(.40 - k * .03, 1.12 + Math.sin(t * .9) * .006, .36 + k * .07); c.lookAt(.08, 1.6 - .12 * look, 2.2); }
  else { const k = T.MathUtils.smootherstep(t, PHONE, PHONE + 1.5), w = sm(tv.off, 0, 1), p = S.ph.position, W = S.PW / .5 / 2 / Math.tan(c.fov * Math.PI / 360) / A, d = Math.max(.105, W) * (1 - .55 * w); c.position.set(lerp(.36, p.x, k) + Math.sin(t * .8) * .0008, p.y + lerp(.3, d, k), p.z + lerp(.34, .012 + d * .16, k)); c.lookAt(p.x, p.y, p.z + lerp(0, .012, k) - .024 * k); }
  c.updateProjectionMatrix(); R.setRenderTarget(null); R.render(s, c);
}
const tzz = 1.7;
/** 폰 화면. 달라질 때만 다시 그린다: 첫 알림이 내려오고, 이어서 묻는 알림이 뜬다 */
function screen(t) {
  const n = Math.round(sm(t, RING, RING + .35) * 20) / 20, a = Math.round(sm(t, ASK, ASK + .4) * 24) / 24, h = tv.press ? 1 : 0, key = `${n}|${a}|${h}`; if (key == S.key) return; S.key = key; const { pc } = S, g = pc.getContext('2d'), w = pc.width, H = pc.height; g.clearRect(0, 0, w, H); g.save(); g.beginPath(); g.roundRect(0, 0, w, H, 92); g.clip();
  const T_ = (s, x, y, z, c = '#fff', f = 'Plex', al = 'left', wt = 700) => { g.font = `${wt} ${z}px ${f}, sans-serif`; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(s, x, y); }; g.fillStyle = '#05070b'; g.fillRect(0, 0, w, H); if (n > 0) {
    g.globalAlpha = n; const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#16233f'); q.addColorStop(.5, '#26406a'); q.addColorStop(1, '#5a2f45'); g.fillStyle = q; g.fillRect(0, 0, w, H); g.fillStyle = 'rgba(255,255,255,.06)'; g.beginPath(); g.arc(w * .5, H * .9, 330, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.10)'; g.lineWidth = 12; for (const d of [-1, 1]) { g.beginPath(); g.arc(w / 2 + d * 420, H * .9, 290, d > 0 ? 2.25 : -.9, d > 0 ? 4.03 : .9); g.stroke(); }
    const D_ = new Date(); T_(`${D_.getMonth() + 1}월 ${D_.getDate()}일 ${'일월화수목금토'[D_.getDay()]}요일`, w / 2, 176, 40, 'rgba(255,255,255,.9)', 'Plex', 'center'); T_(`${D_.getHours() % 12 || 12}:${String(D_.getMinutes()).padStart(2, '0')}`, w / 2, 288, 168, '#fff', 'Barl', 'center');
    const x = 34, W = w - 68, y = 430 - (1 - n) * 90, hh = 208 + a * 196; g.globalAlpha = n; g.fillStyle = 'rgba(244,247,252,.94)'; g.beginPath(); g.roundRect(x, y, W, hh, 44); g.fill();
    g.fillStyle = '#c8202c'; g.beginPath(); g.roundRect(x + 32, y + 34, 96, 96, 24); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 80, y + 82, 30, 0, 7); g.fill(); g.strokeStyle = '#c8202c'; g.lineWidth = 4; for (const d of [-1, 1]) { g.beginPath(); g.arc(x + 80 + d * 36, y + 82, 26, d > 0 ? 2.25 : -.9, d > 0 ? 4.03 : .9); g.stroke(); }
    T_('한 타석', x + 156, y + 58, 40, '#1a2230', 'BHS', 'left', 400); T_('지금', x + W - 36, y + 58, 30, '#6d7788', 'Plex', 'right', 600); g.globalAlpha = n * (1 - a); T_('방금 그 홈런, 보셨습니까?', x + 156, y + 112, 37, '#2a3444', 'Plex', 'left', 600); g.globalAlpha = n * a; T_('직접 해보시겠습니까?', x + 156, y + 114, 46, '#1a2230');
    if (a > 0) { const bx = x + 32, by = y + 220 + (1 - a) * 30, bw = W - 64, bh = 146; g.globalAlpha = a; g.fillStyle = h ? '#96141e' : '#c8202c'; g.beginPath(); g.roundRect(bx, by, bw, bh, 34); g.fill(); T_('예', w / 2, by + bh / 2 + 4, 76, '#fff', 'BHS', 'center', 400); }
  } g.restore(); S.px.needsUpdate = true;
}
/** 폰 화면의 한 점이 지금 화면 어디에 있나 */
const spot = (x, y) => { const v = V((x / S.pc.width - .5) * S.PW, (.5 - y / S.pc.height) * S.PH, .001); S.ph.updateMatrixWorld(true); S.cam.updateMatrixWorld(true); v.applyMatrix4(S.ph.matrixWorld).project(S.cam); return [(v.x + 1) / 2 * U.W, (1 - v.y) / 2 * UI.H]; };
/** 거실이 보이는 동안의 글자와 단추 */
export function caption(done) {
  const { g } = UI, w = U.W, H = UI.H, t = tv.t, bar_ = 56 * sm(t, .3, 1.5) * (1 - sm(t, PHONE + .2, PHONE + 1)); if (bar_ > 0) { UI.rect(0, 0, w, bar_, '#04060a'); UI.rect(0, H - bar_, w, bar_ + 1, '#04060a'); }
  if (t > 1.2 && t < PHONE) UI.hit('dmnx', 0, 0, w, H, { on: () => { tv.t = Math.max(tv.t, t < FACE ? FACE : t < RING ? RING - .01 : PHONE); }, label: '다음', skipKey: 1 });
  const a = sm(t, PHONE + .25, PHONE + .6) * (1 - sm(t, ASK - .1, ASK + .2)); if (a > 0) { g.save(); g.globalAlpha = a; UI.text('한 타석?', 64, H - 96, 62, { f: 'd', o: 'rgba(4,6,10,.8)', ow: 12 }); g.restore(); }
  tv.press = 0; if (t > ASK + .35 && !tv.end && S) { const [x0, y0] = spot(66, 650), [x1, y1] = spot(654, 796), q = UI.hit('dmgo', Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0), { on: done, def: 1, label: '예' }); tv.press = q.p > .3; }
}
