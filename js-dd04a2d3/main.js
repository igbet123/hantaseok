// 경기 흐름: 3D 장면, 투구·타격 판정, 규칙, 리그 결과
import * as T from 'three';
import { buildWorld, RUBBER, MOUND, fenceAt } from './world.js';
import { dirtAt } from './ground.js';
import { loadKit, Actor, Catcher, Batter, SW, setPitcher, pitchPose, makeBall, setClub } from './actors.js';
import * as Y from './play.js';
import * as D from './data.js'; import * as CL from './cloud.js'; import * as ST from './site.js'; import * as AC from './acct.js'; import * as LG from './login.js'; import * as VS from './seen.js';
import * as I from './input.js';
import * as P from './phys.js';
import * as Snd from './sound.js';
import * as UI from './ui.js';
import * as SC from './screens.js';
import * as HUD from './hud.js'; import * as LU from './lineup.js'; import { Crew } from './umps.js'; import * as BK from './book.js'; import * as DB from './derby.js'; import * as KB from './keys.js'; import './derbyui.js'; import * as NET from './net.js'; import * as LV from './live.js'; import * as UP from './up.js'; import * as DR from './dream.js'; import * as HS from './homer.js';
import { makePost, makeParts } from './fx.js';

const { U } = UI, { toast, flash, N } = HUD, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), cl = T.MathUtils.clamp, lerp = T.MathUtils.lerp, rand = (a, b) => a + Math.random() * (b - a), pick = a => a[(Math.random() * a.length) | 0];
D.loadSave(); window.__img = n => UI.IMG[n]; /** 화면 속 공은 실제보다 조금 느리게 난다. 느린 공일수록 배율도 커져서 구속 차이가 눈에 더 잘 보인다 */
const slowOf = (kmh, me) => (me ? 1.27 : 1.365) + cl((148 - kmh) * .0024, -.03, .11), swT = s => D.SWING[s.type]?.sw || .15;
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 44032; return w + (c >= 0 && c % 28 ? a : b); };

// ---------- 렌더러
const glc = document.getElementById('gl'), R = new T.WebGLRenderer({ canvas: glc, antialias: false, powerPreference: 'high-performance' });
R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(40, 1.7, .1, 900), W = buildWorld(scene), post = makePost(R), FX = makeParts(scene); let scale = 1;
function size() { UI.layout(); const q = D.S.q, pr = Math.min(devicePixelRatio || 1, [1, 1.5, 2][q]) * scale; post.on = q ? 1 : 0; R.setPixelRatio(pr); R.setSize(U.cw, U.ch, false); cam.aspect = U.cw / U.ch; cam.updateProjectionMatrix(); const s = R.getDrawingBufferSize(new T.Vector2()); post.size(s.x, s.y, q == 2 ? 4 : 2); FX.mat.uniforms.h.value = s.y; W.lawn.mesh.visible = q > 0 && scale > .6; }
addEventListener('resize', size); size();

// ---------- 배우
let pitcher, batter, catcher, F = [], RN = [], ball;
const zone = new T.Group(), ret = new T.Group(), cell = new T.Mesh(new T.PlaneGeometry(P.ZONE.x * 2 / 3, (P.ZONE.hi - P.ZONE.lo) / 3), new T.MeshBasicMaterial({ color: '#ffd84a', transparent: true, opacity: .4, side: 2, depthTest: false, toneMapped: false })), spin = new T.Mesh(new T.RingGeometry(.055, .072, 24), new T.MeshBasicMaterial({ transparent: true, depthTest: false, toneMapped: false })), trail = [];
{ const m = new T.LineBasicMaterial({ color: '#f6f1e6', transparent: true, opacity: .75 }), x = P.ZONE.x, a = P.ZONE.lo, b = P.ZONE.hi, z = P.ZONE.z, L = p => zone.add(new T.Line(new T.BufferGeometry().setFromPoints(p.map(q => V(q[0], q[1], z))), m));
  L([[-x, a], [x, a], [x, b], [-x, b], [-x, a]]); const m2 = m.clone(); m2.opacity = .25; for (let i = 1; i < 3; i++) for (const p of [[[-x + x * 2 * i / 3, a], [-x + x * 2 * i / 3, b]], [[-x, a + (b - a) * i / 3], [x, a + (b - a) * i / 3]]]) zone.add(new T.Line(new T.BufferGeometry().setFromPoints(p.map(q => V(q[0], q[1], z))), m2));
  zone.add(cell); cell.renderOrder = 7; cell.visible = false; zone.grid = m2;
  const rm = new T.MeshBasicMaterial({ color: '#ffd84a', side: 2, transparent: true, depthTest: false, toneMapped: false }); ret.add(new T.Mesh(new T.RingGeometry(.07, .088, 32), rm), new T.Mesh(new T.CircleGeometry(.014, 16), rm)); ret.renderOrder = 9; ret.visible = false; scene.add(zone, ret, spin); spin.visible = false; spin.renderOrder = 8;
  for (let i = 0; i < 14; i++) { const o = new T.Mesh(new T.SphereGeometry(.034, 10, 8), new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .34 * (1 - i / 14), depthWrite: false })); o.visible = false; scene.add(o); trail.push(o); } }
/** 타구와 송구의 궤적: 카메라를 보는 띠 두 겹. 굵기를 화면 기준으로 맞춰 멀리 뜬 공도 하늘·관중석 앞에서 또렷하다 */
const ribbon = (() => {
  const n = 44, mk = (w, op, ord) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 8), 4)); const I = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(I); const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: 2, toneMapped: false })); m.frustumCulled = false; m.renderOrder = ord; m.visible = false; scene.add(m); return { m, w, op }; };
  const L = [mk(9, .42, 5), mk(3.6, .95, 6)], d = V(), s = V(), e = V(), c0 = new T.Color(), dk = new T.Color('#0b1526'), o = { on: 0, c: '#ffffff', draw(tr) {
    const k = o.on && tr?.length > 2; for (const q of L) q.m.visible = !!k; if (!k) return; c0.set(o.c); const px = Math.tan(cam.fov * Math.PI / 360) * 2 / 720, N_ = Math.min(n, tr.length);
    L.forEach((q, z) => { const P_ = q.m.geometry.attributes.position, C = q.m.geometry.attributes.color, col = z ? c0 : dk; for (let i = 0; i < n; i++) { const j = Math.min(i, N_ - 1), p = tr[j], a = tr[Math.max(0, j - 1)], b = tr[Math.min(N_ - 1, j + 1)]; d.copy(a).sub(b); e.copy(cam.position).sub(p); s.crossVectors(d, e); const l = s.length(), u = j / (N_ - 1), w = Math.max(e.length() * px * q.w, z ? .03 : .07) * (o.z || 1) * (1 - u * .75); s.multiplyScalar(l > 1e-6 ? w / l : 0); P_.setXYZ(i * 2, p.x + s.x, p.y + s.y, p.z + s.z); P_.setXYZ(i * 2 + 1, p.x - s.x, p.y - s.y, p.z - s.z); const al = i >= N_ ? 0 : q.op * Math.pow(1 - u, z ? .9 : 1.3); C.setXYZW(i * 2, col.r, col.g, col.b, al); C.setXYZW(i * 2 + 1, col.r, col.g, col.b, al); } P_.needsUpdate = C.needsUpdate = true; });
  } }; return o;
})();
/** 뜬공이 떨어질 자리 */
const drop = new T.Mesh(new T.RingGeometry(.86, 1, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffe27a', transparent: true, depthWrite: false, toneMapped: false })); drop.visible = false; scene.add(drop);
const mark = new T.Mesh(new T.RingGeometry(.05, .062, 28), new T.MeshBasicMaterial({ color: '#fff', side: 2, transparent: true, depthTest: false, toneMapped: false })); mark.visible = false; scene.add(mark);

// ---------- 상태
let ump; let G = null, ph = 'menu', pt = 0, view = 'menu', camP = V(4, 1.6, 14), camL = V(0, 1.2, 18), camF = 32, shake = 0, stop = 0, stop0 = 0, paused = false, sure = 0, fw = 0;
const A = { bt: 0, btMode: 'idle', pc: 0, pcMode: 'idle' }, CLOCK = [15, 18]; // 주자 없을 때 / 있을 때
const match = () => G?.mode == 'match', derby = () => G?.mode == 'derby', isP = () => G && (match() ? G.half == 0 : G.mode != 'bat' && G.mode != 'derby'), curP = () => G.pit, curB = () => G.nine[G.bi % 9], aiB = () => G.foe.men[G.ai % 9], aiP = () => G.foe.acep, L = () => G.L, setPh = p => { ph = p; pt = 0; G && (G.hb = 0); };
/** 실시간 대전이면 상대와 주고받는 창구. 공은 던지는 쪽이, 맞은 뒤의 일은 치는 쪽이 정해서 보내고 두 화면이 같은 결과를 그린다 */
const net = () => G?.net, num = NET.num, r3 = NET.r3;
/** 지금이 말 공격인가. G.half는 늘 0 우리 수비, 1 우리 공격이고, 대전에 참가한 쪽(G.vis)은 초에 먼저 친다 */
const bot = () => G.half == (G.vis ? 0 : 1);
const scoring = () => match() && (G.bases[1] || G.bases[2]), CV = D.CV;
/** 9이닝 경기인가. 선발은 길게 던지고, 상대도 투수를 바꾼다 */
const long = () => match() && G.len > 3;
/** 지치기 시작하는 투구 수와 피로(0~1). 체력이 바닥나면 .5, 그 뒤로도 계속 쌓인다. 덜 쉬고 나온 투수(s < 1)는 첫 공부터 그만큼 무겁다 */
const limit = (sta, ace) => long() && ace ? 35 + sta * 6.8 : 17 + sta * 5.6, HEAVY = .6, tire = (n, lim, ace, s = 1) => cl(Math.max(0, (n - lim) / (long() && ace ? 60 : 40)) + (1 - s) * HEAVY, 0, 1);
/** 체력 통의 크기와 지금까지 닳은 양. s는 마운드에 오를 때의 체력(0~1), 중간계투는 공 하나에 두 배로 닳는다 */
const tank = (lim, ace) => lim + (long() && ace ? 30 : 20), worn = (n, lim, role, s = 1) => (1 - s) * tank(lim, role == 'sp') + n * (D.DRAIN[role] || 1), gasIn = () => G.pl[G.pl.length - 1]?.g ?? 1, foeR = (i, l = G.foe.pl) => !i ? 'sp' : i == l.length - 1 ? 'cp' : 'rp';
/** 지금 던지는 투수의 남은 체력. v 0~1, lo 아래면 이미 지친 것 */
const gas = (me = isP()) => { const role = me ? G.role : foeR(G.fq.i), ace = role == 'sp', n = me ? G.n : G.fq.n, lim = me && G.lim || limit(me ? curP().sta : aiP().sta, ace), T_ = tank(lim, ace); return { v: cl(1 - worn(n, lim, role, me ? gasIn() : 1) / T_, 0, 1), lo: 1 - lim / T_, n }; };
/** 스킬이 보는 지금 상황. 투구 정보는 p로 넘긴다 */
/** 바로 앞 공부터 거슬러 서로 다른 구종이 이어진 횟수 */
const varied = () => { let n = 0; for (let i = G.prev.length - 1; i > 0 && G.prev[i].id != G.prev[i - 1].id; i--) n++; return n; };
function ctx(p) { const me = isP(), b = me ? aiB() : curB(), mt = match(), B = G.bases, a = me ? null : aiP(), o = G.ep; return { b: G.b, s: G.s, o: G.o, inn: G.inn, last: mt && G.inn >= G.len, diff: mt ? G.score[1] - G.score[0] : 0, on: !!scoring(), run: mt && B.some(Boolean), full: mt && B.every(Boolean), boss: mt && G.boss, under: mt && G.foe.ovr > G.teamO, night: mt && G.foe.tier >= 3, ord: G.bi % 9, fit: !me && b.home, pos: me ? null : b.pos, opp: !me && a.left != b.left, same: me && curP().left == b.left, lead: G.lead, pen: G.used, kRow: o.kr, clean: o.cl, prevHit: !me && o.ph, seen: me ? 0 : G.prev.length, vary: varied(), wn: o.wn, hits: me ? 0 : G.box['m' + b.id]?.h || 0, av: me ? 0 : o.av[b.id] || 0, last1: G.prev[G.prev.length - 1]?.id, fouls: me ? 0 : G.plog.filter(x => x.k == 'foul').length, afterBall: !me && G.plog[G.plog.length - 1]?.k == 'ball', focus: !me && !!G.useFocus, relS: me && G.rel?.acc >= .95, ...p }; }
/** 켜진 스킬의 합. show면 화면에 알린다 */
function buffs(o, c, show) { const { r, on } = D.act(o, c); if (match()) for (const k of isP() ? G.helpP : G.bases.flatMap(x => x?.id && x.sk ? Object.keys(x.sk).filter(q => D.SKILL[q]?.team == 'bat') : [])) { const f = D.SKILL[k].fx; for (const x in f) r[x] = (r[x] || 0) + f[x]; on.push(k); } if (show && match()) for (const k of on) if (!G.shown[k]) { G.shown[k] = 1; N.sk.push({ k, t: 0 }); if (N.sk.length > 5) N.sk.shift(); if (D.SKILL[k].r == 2) Snd.play('shimmer', .5); } return r; }

/** 경기 도중 저장: 타석이 끝날 때마다 적어 둔다. 리그와 친선이 한 자리씩 쓴다 */
const packFoe = f => ({ tier: f.tier, idx: f.idx ?? 0, fr: f.fr || 0, n: f.n, en: f.en, c: f.c, add: f.add, ovr: f.ovr, L: f.L, nine: f.nine.map(x => [x.p.id, x.pos]), adds: f.adds || 0, pl: f.pl }), openFoe = o => ({ ...o, fr: o.fr || undefined, adds: o.adds || undefined, ace: D.base(o.pl[0][0]), nine: o.nine.map(([id, pos]) => ({ p: D.base(id), pos })) });
const slot = () => G.foe.fr ? 1 : 0, wipe = () => { if (!G.net) D.S.sus[slot()] = null; };
function keep() { if (!match() || G.net || G.dm) return; const id = b => b ? b.id : 0, { len, inn, half, o, score, line, bi, ai, lead, focus, gn, boss, n, ep, ms, tot, pts, grow, box, pl, fq } = G; D.S.sus[slot()] = JSON.parse(JSON.stringify({ v: 1, len, inn, half, o, score, line, bi, ai, lead, focus, gn, boss, n, ep, ms, tot, pts, grow, box, pl, fq, bk: G.bk, used: G.used || 0, bases: G.bases.map(id), nine: G.nine.map(b => [b.id, b.pos]), pit: [G.pit.id, G.role], pen: G.pen.map(p => [p.id, p.role, p.used ? 1 : 0, p.g]), foe: packFoe(G.foe) })); D.save(); }
function resumeG(k) { const q = D.S.sus[k]; if (!q) return 0; try { start('match', {}, JSON.parse(JSON.stringify(q))); return 1; } catch (e) { console.error(e); D.S.sus[k] = null; D.save(); leave(); SC.open('home', null, true); UI.note('저장된 경기를 불러오지 못했어.'); return 0; } }
/** 마운드에 선 투수. 중간계투와 마무리는 맡은 일의 효과를 받는다 */
const boost = (p, role) => { const f = D.RFX[role]; return f ? { ...p, ...Object.fromEntries(Object.entries(f).map(([k, v]) => [k, p[k] + v / CV])) } : p; }, mound = (id, role) => boost(D.mine(id), role), foeP = (l, i) => boost(D.foe(D.base(l[i][0]), l[i][1]), foeR(i, l));
/** 불펜. 9이닝인데 계투가 모자라면 오늘 쉬는 선발이 급하게 나온다 */
function bull(len) { const all = D.pens(), l = all.filter(x => x[1] == 'rp'), sp = [...new Set(D.spOn())], i = sp.indexOf(D.starter()); if (len > 3) for (let k = sp.length - 1; k > 0 && l.length < 3; k--) l.push([sp[(i + k) % sp.length], 'ex']); return [...l, ...all.filter(x => x[1] == 'cp')].map(([id, r]) => [id, r, 0, D.stam(id)]); }
/** 기록원이 보는 지금 상황 */
const bc = () => ({ h: G.half, bat: (isP() ? aiB() : curB()).id, pit: (isP() ? curP() : aiP()).id, mate: (isP() ? aiP() : curP()).id, bases: G.bases, inn: G.inn, o: G.o }), rbi = (p, x) => BK.pa(G.bk, bc(), x, p);
/** 우리 투수의 이닝·삼진·실점 */
const outsP = () => G.half ? (G.inn - (G.vis ? 1 : 0)) * 3 : (G.inn - 1) * 3 + G.o, pitIn = (id, g = 1) => G.pl.push({ id, g, o0: outsP(), s0: G.tot.so, r0: G.score[0] }), pitOut = () => { const q = G.pl[G.pl.length - 1]; q.o = outsP() - q.o0; q.so = G.tot.so - q.s0; q.r = G.score[0] - q.r0; q.e = gas(true).v; }, arms = () => G.pl.map(q => [q.id, q.e]);
/** 상대 벤치. 이닝을 시작할 때와 타석이 끝날 때 투수를 바꿀지 정한다. 바꿨으면 1 */
function foeCall(top) {
  if (!long() || G.net) return 0; const F_ = G.foe, q = G.fq, l = F_.pl, end = l.length - 1, lim = limit(aiP().sta, !q.i), used = worn(q.n, lim, foeR(q.i)), last = G.inn >= G.len, d = G.score[0] - G.score[1], now = (G.inn - 1) * 3 + G.o; let j = -1;
  if (top) { if (last && q.i < end && (d >= 0 || q.i == end - 1)) j = end; else if (used > lim * .88 || q.i && q.i < end - 1 && G.inn > 6 && now - q.o0 > 2) j = q.i + 1; } else if (used > lim + 8 || q.ri > 3 && G.inn > 3 && used > lim * .5) j = q.i + 1; // 계투는 7회부터 한 이닝씩 끊어 간다
  if (j < 0 || j > end || j == end && !last && G.inn < G.len - 1 && used < lim + 25) return 0; G.fq = { i: j, n: 0, r: 0, ri: 0, o0: now }; F_.acep = foeP(l, j); return 1;
}
const foeNew = () => { const a = aiP(); toast('상대 투수 교체', `#${a.num} ${a.n} · ${a.desc}`, 1.6, 'B'); };

function start(mode, extra = {}, q = null) {
  if (!extra.dm) VS.step(3); D.mute.v = extra.dm ? 1 : 0; D.mute.f = extra.net || (q ? q.foe : extra.opp)?.fr ? 1 : 0;
  if (mode == 'derby') { const id = extra.bid, a = DB.pitcher(); extra = { dz: DB.fresh(id), opp: { ...D.nextOpp(), fr: 0, n: '올스타', en: 'DERBY', c: '#1d3f7a', tier: 4, idx: 0, ace: a, add: 0, adds: 0, L: 1 }, nine: Array(9).fill({ ...D.mine(id), pos: 'DH', ord: 0, home: 0 }), rate: 1 }; }
  Snd.init(); const S = D.S, foe = q ? openFoe(q.foe) : extra.opp || D.nextOpp(), len = q?.len || extra.len || S.inn, line9 = q?.nine || S.nine; const up = b => foe.adds?.[b.id] ?? foe.add; foe.pl = q?.foe.pl || [[foe.ace.id, up(foe.ace)], ...(mode == 'match' && len > 3 && !extra.net ? D.foePen(foe) : [])]; foe.acep = foeP(foe.pl, q?.fq.i || 0); foe.men = foe.nine.map(x => ({ ...D.foe(x.p, up(x.p)), pos: x.pos }));
  G = { mode, half: mode == 'bat' || mode == 'derby' ? 1 : 0, inn: 1, len, score: [0, 0], line: [[], []], o: 0, b: 0, s: 0, bases: [0, 0, 0], clk: 15, prev: [], plog: [], bi: 0, ai: 0, focus: 0, useF: 0, n: 0, lead: 1, boss: !!S.lg.ps && !foe.fr, gn: D.gameN(), foe, L: foe.L, pit: D.mine(extra.pid || D.starter()), role: 'sp', pl: [], fq: { i: 0, n: 0, r: 0, ri: 0, o0: 0 }, pen: (q?.pen || bull(len)).map(([id, role, used, g = 1]) => ({ id, role, used, g, p: D.mine(id) })), nine: line9.map(([id, pos], ord) => ({ ...D.mine(id), pos, ord, home: pos == D.base(id).pos })), ep: { wn: 0, kr: 0, cl: 0, ph: 0, av: {} }, shown: {}, teamO: D.teamOvr(), helpP: line9.filter(x => x[1] == 'C').flatMap(([id]) => S.own[id].sk.filter(k => D.SKILL[k].team == 'pit')), ms: { p: {}, b: Array.from({ length: 9 }, () => ({})), pk: 0 }, tot: { so: 0, h: 0, hr: 0, s: 0 }, pts: {}, grow: [], box: {}, bk: BK.fresh(), ...extra };
  if (q) { const { foe: _, nine: _n, pen: _p, pit, bases, len: _l, ...z } = q, find = id => id ? (q.half ? G.nine : foe.men).find(b => b.id == id) : 0; Object.assign(G, z, { bases: bases.map(find) }); G.role = pit[1]; G.pit = mound(pit[0], pit[1]); if (!G.pl.length) pitIn(G.pit.id); if (!q.bk) G.bk = BK.patch(q); }
  else if (mode == 'match') pitIn(G.pit.id, D.stam(G.pit.id));
  if (G.les) { G.pit = { ...G.pit }; if (G.les.k == 'p') { const p = D.lp(G.les.id); if (p.fb) G.pit.fb = p.fb; else if (p.id == 'change') G.pit.fb = 'four'; if (!p.fb) G.pit.br = { [p.id]: G.pit.br[p.id] || { lv: 2, xp: 0 } }; } }
  G.help = match() && !foe.fr && !extra.net && !extra.dm ? D.helpNow() : 0; G.gap = match() ? cl((D.teamOvr() - foe.ovr) / 12, -1.1, foe.tier || foe.fr || extra.net ? .5 : D.EASE.gap) : 0; // 전력 차: 양 팀 타자의 타이밍 여유에 똑같이 걸린다. 강한 쪽은 넓어지고 약한 쪽은 좁아진다. 첫 리그에서는 앞선 만큼 더 벌어진다
  G.fld = D.POSN.slice(0, 8).map(pos => { const m = line9.find(x => x[1] == pos); return { p: D.base(m[0]), v: D.stats(m[0])[4] + D.fit(m[0], pos) + D.fldSk(m[0], pos) }; }); G.ofld = D.POSN.slice(0, 8).map(pos => { const m = foe.men.find(x => x.pos == pos); return { p: m, v: m.fld }; });
  if (G.net) { const e = extra.peer; G.half = G.vis ? 1 : 0; G.gap *= .5; G.nf = null; foe.men.forEach((m, i) => { m.spd = e.sp[i]; }); G.ofld.forEach((f, i) => { f.v = e.fv[i]; }); G.fld.forEach(f => { f.v = Math.round(f.v); }); G.nine.forEach(b => { b.spd = Math.round(b.spd); }); } // 수비와 발은 상대가 보내 준 진짜 능력치로
  setClub(foe.en, foe.c); W.away = foe.en; W.mood(foe.tier); W.crowd.fall(match() && G.boss); if (!!W.fall_ != !!(match() && G.boss)) W.turf(match() && G.boss ? 1 : 0); W.yard.folk.make ??= () => new Actor('fielder', 'home'); W.yard.folk.dress(foe.en + foe.c); W.park.home(derby() ? ['홈런더비', '한 방에 넘겨라', '홈런더비', '연속 홈런 콤보'] : match() ? ['BLAZE BALLPARK', `블레이즈 대 ${foe.n}`, '한 구 한 구', G.boss ? '가을야구' : '오늘도 야구'] : ['BLAZE BALLPARK', '한 구 한 구', '다음 공이 온다', '블레이즈 파이팅']); W.crowd.u.uLit.value = derby() ? .13 : W.crowd.u.uLit.value; I.mode.play = true; Object.assign(N, { toast: null, combo: null, intro: null, sc: null, bump: null, log: [], sk: [], pen: 0 }); paused = false; Snd.field(1); Snd.music(derby() ? 'derby' : null); dress(); Snd.need([...G.nine, ...foe.men].map(b => 'n_' + b.id)); next(true); hud();
  UI.resReset(); if (derby()) { ready(); return; } if (G.dm) { introB(); innCard('2사 만루 · 3점 차'); return; } if (q) { introB(); innCard('이어서'); return; } if (match()) { keep(); ump.draw(); G.ip = LU.plan(G, D.S.win + D.S.loss < 1 && !foe.fr && !G.net); Snd.need(Object.values(G.ip.say).flat().map(x => x[0])); setPh('intro'); view = 'intro'; A.pcMode = 'idle'; ipage(0); } else introB();
}
/** 이닝 교대 자막 */
const innCard = s => { N.inn = { t: 0, a: `${G.inn}회${bot() ? '말' : '초'}`, b: G.half ? '공격' : '수비', s, n: [G.foe.en, 'BLAZE'], sc: [...G.score], c: G.foe.c }; Snd.play('stamp', .7, .85, .22); Snd.play('organ', .4, .96, .3); UI.say(`${G.inn}회 ${bot() ? '말' : '초'} ${G.half ? '공격' : '수비'}`); };
const skipIntro = () => { if (ph != 'intro') return; const q = G.ip; if (q?.sw) introP(q.hm); if (q && !q.go) { q.go = 1; Snd.call([['l_st', .1]]); } G.ip = null; next(true); introB(); };
/** 경기 전 소개의 쪽을 넘긴다. 마운드에는 소개할 팀의 선발이 선다 */
const introP = e => setPitcher(pitcher, e.me ? 'home' : 'away', e.sp, RUBBER, MOUND);
function ipage(i) {
  const q = G.ip, k = q.l[i]; if (!k) return skipIntro(); q.i = i; q.t = 0; if (q.l[i + 1] == 'pa') { q.sw = 1; introP(q.aw); } if (k == 'ph') { q.sw = 0; introP(q.hm); q.go = 1; }
  if (k == 'hm') { const l = (q.hm.me ? G.fld : G.ofld), c = F.filter(f => f.k > 0 && f.k < 8 && q.hm.men.some(m => m.id == l[f.k - 1]?.p.id)); q.f = c.sort((a, b) => Math.hypot(a.x, a.z) * .1 - Math.hypot(b.x, b.z) * .1 - (D.ovrOf(D.base(l[a.k - 1].p.id).st) - D.ovrOf(D.base(l[b.k - 1].p.id).st)))[0]; q.fw = D.base(l[q.f.k - 1].p.id); }
  zone.visible = false; cut(); if (q.say[k].length) Snd.call(q.say[k]); if (k == 'vs') { Snd.play('drum', .7, 1, .05); Snd.play('organ', .35, 1, .5); } else if (k == 'aw' || k == 'hm') { Snd.play('wipe', .5); W.crowd.cheer(k == 'hm' ? .6 : .3, 3); Snd.cheer(k == 'hm' ? .55 : .25, 3); }
}
/** 지금 쪽에서 가까이 비추는 선수 */
const introA = () => { const q = ph == 'intro' && G?.ip; if (!q) return null; const k = q.l[q.i]; return k == 'vs' ? null : k == 'aw' ? batter : k == 'hm' ? q.f?.a : pitcher; };
function nextIntro() { if (ph == 'intro' && G.ip && G.ip.t > .15) ipage(G.ip.i + 1); }
const introWho = () => { const q = G?.ip, k = q?.l[q.i]; return k == 'aw' ? D.base(q.aw.men[(q.aw.me ? G.bi : G.ai) % 9].id) : k == 'hm' ? q.fw : null; };
function dress() {
  const me = isP(), d = me ? 'home' : 'away', o = me ? 'away' : 'home', nine = me ? G.fld : G.ofld; setPitcher(pitcher, d, me ? curP() : aiP(), RUBBER, MOUND); F.forEach(f => { if (f.k) { const q = nine[f.k - 1].p; f.a.setPlayer(d, { ...q, name: q.sn }); } }); runners(); batUp();
}
/** 누상 주자에게 실제 출루한 타자의 이름과 번호를 입힌다 */
function runners() { const o = isP() ? 'away' : 'home'; RN.forEach((r, i) => { const w = G.bases[i]; if (w && w !== r.w) { r.w = w; r.a.setPlayer(o, { num: w.num, name: w.sn, skin: w.skin, pic: w.pic }, false); } }); }
function batUp() { const b = isP() ? aiB() : curB(); batter.setPlayer(isP() ? 'away' : 'home', b, !!b.left); batter.setForm(b.form, b.sw?.contact ? b.st : b.sw); batter.type = b.type; batter.lf = batter.pl = batter.lo = A.stride = A.plant = 0; batter.eye = null; A.bt = .13; { const k = G.dm || G.mode == 'bat' && G.nbx ? null : match() ? `${G.inn}.${G.half}.${G.ai}.${G.bi}` : G.mode; if (k && k != G.rtk) batter.rite(); else if (!k) batter.rt = null; G.rtk = k; } batter.swing(.13, 0, (batter.fz?.c ?? 0) + .001); } // 새 타자가 들어설 때만 준비 동작
let fr2 = 0; function idleRunners(dt) { RN.forEach((r, i) => { const on = match() && G.bases[i] && ph != 'field'; if (ph != 'field') r.a.root.visible = !!on; if (!on || r.b != G.bases[i]) { r.b = G?.bases?.[i]; r.ld = Y.LEAD; r.q = { from: i + 1, to: i + 1, t0: 0, t1: 0 }; } if (on) { const to = ph == 'fly' ? G.sw?.bunt ? i == 2 ? 4.7 : 3.8 : 3.1 : Y.LEAD, d = to - r.ld, v = Math.abs(d) < .02 ? 0 : Math.sign(d); r.ld += cl(d, -2.6 * dt, 5.4 * dt); r.q.ld = r.ld; r.q.mv = Math.abs(d) > .15 ? v : 0; Y.runnerPose(r.a, r.q, I.now() % 1000, i); } }); }
/** 타석 소개 자막 */
function introB() { if (!match()) return; const b = isP() ? aiB() : curB(), x = G.box[(isP() ? 'o' : 'm') + b.id]; N.intro = { p: D.base(b.id), t: 0, c: isP() ? G.foe.c : UI.C.red, s: `${(isP() ? G.ai : G.bi) % 9 + 1}번 ${b.pos} · ${D.strOf(b)}${x ? ` · 오늘 ${x.ab}타수 ${x.h}안타` : ''}`, o: D.ovrOf(b.raw) }; }
function next(first) {
  if (G.nbx) { G.nbx = 0; D.save(); setPh('over'); UI.go(() => { leave(); SC.open('rook', null, true); }); return; } // 입문자 패스에서 온 연습은 단계를 깨면 돌아간다
  G.tb = !first && ph == 'res' && !G.hit && G.pitch && catcher.root.visible && !G.kc ? 1 : 0; const back = !first && ph == 'res' && !G.play && A.pcMode == 'throw' && A.fm == pitcher.form && A.pc > rel() && A.pc < pitcher.form.end && pitcher.root.visible; // 던진 동작이 끝까지 이어져 발판으로 돌아온다
  ball.visible = true; ret.visible = spin.visible = mark.visible = false; trail.forEach(t => t.visible = false); A.btMode = 'idle'; A.pcMode = back ? 'back' : 'idle'; if (!back) A.pc = 0; batter.bunt = 0; if (G.dm) G.dm.wp = G.dm.go = G.dm.fz = null; Object.assign(G, { pitch: null, sw: null, hit: null, caught: 0, tr: [], cmd: null, rel: null, cell: null, d0: 0, rp: null, play: null, rdy: 0, press: null, bf: null, eyeB: null, settled: 0, skip: 0, stl: null, hs: null, ft: 0, shk: null, clk: CLOCK[G.bases.some(Boolean) ? 1 : 0], clkN: null, wr: null, nf: null, tbp: null }); N.ringAt = null; N.prep = null; if (net()) turn();
  W.yard.folk.side(isP() ? 1 : 0); runners(); batter.root.visible = match() || G.mode == 'bat' || derby(); batUp(); pitcher.root.visible = true; F.forEach(f => { f.p.set(f.x, 0, f.z); f.still = 0; f.watch = 0; f.h = 0; }); catcher.g.position.set(0, 0, -1.75); catcher.g.rotation.set(0, 0, 0); idleRunners(0); W.drawClock(match() && !G.dm ? G.clk : null); view = isP() ? 'pit' : 'bat'; catcher.root.visible = isP(); zone.visible = true; I.clear(); if (derby()) { G.tg = DB.aim(G.dz); G.rate = 1; N.tm = null; } const kc = G.kc; G.kc = G.kb = G.kp = 0; if (first || derby() || kc) cut(); setPh(isP() ? 'sign' : 'wait'); hud(); hint();
}
/** 다음 공 차례가 됐다고 알린다. 지금 점수판을 같이 보내 두 화면이 어긋났는지 확인한다 */
const sheet = () => [G.inn, bot() ? 1 : 0, G.o, G.b, G.s, G.vis ? G.score[1] : G.score[0], G.vis ? G.score[0] : G.score[1], ...G.bases.map(b => b ? b.id : 0)];
function turn() { const q = net(); q.next(); q.say('i', { d: sheet() }); }
/** 매 프레임: 온 소식을 풀고, 끊김과 어긋남을 살핀다 */
function netTick() {
  const q = net(); q.pump(); if (ph == 'over') return; if (q.bye) return q.bye == 2 ? netOver(null, '두 화면이 어긋나 경기를 멈췄다') : netOver(true, '상대가 나갔다'); if (q.z) return netOver(false, '연결이 오래 끊겼다');
  const t = q.link.gone(); q.lost = t > 3.5 ? t : 0; if (q.link.st == 'none' || t > 45) return netOver(q.link.up() ? true : null, '연결이 끊겼다');
  const d = q.has('i')?.d; if (Array.isArray(d) && !q.ck && ['sign', 'wait', 'wind', 'fly'].includes(ph)) { q.ck = 1; const me = sheet(); if (JSON.stringify(d) != JSON.stringify(me)) { q.bad++; console.warn('대전 어긋남', JSON.stringify(me), JSON.stringify(d)); if (d[0] !== me[0] || d[1] !== me[1]) return netOver(null, '두 화면이 어긋나 경기를 멈췄다'); if (G.vis) { const l = isP() ? G.foe.men : G.nine; G.o = num(d[2], 0, 2); G.b = num(d[3], 0, 3); G.s = num(d[4], 0, 2); G.score = [num(d[6], 0, 999), num(d[5], 0, 999)]; G.bases = d.slice(7, 10).map(id => l.find(b => b.id === id) || 0); runners(); idleRunners(0); hud(); } } }
  if (ph == 'wait') {
    while (q.ev.length && q.ev[0].n < q.n) q.ev.shift(); if (N.inn && (q.ev[0]?.n == q.n || q.has('w'))) N.inn.t = Math.max(N.inn.t, 1.9);
    while (ph == 'wait' && q.ev[0]?.n == q.n) { const m = q.ev.shift(); if (m.k == 'x') violate(); else if (m.k == 'k') { if (G.bases[0]) pick1(m); } else foeUp(m); }
    if (ph == 'wait') { N.hint = q.has('i') ? G.focus >= 100 ? 'D 집중 · 공이 오면 방향 + A' : '공이 오면 방향 + A' : '투수가 오는 중'; if (pt > 75) return netOver(true, '상대가 자리를 비웠다'); }
  }
  if (ph == 'fly' && G.nf && !q.has('r')) { if (pt > 60) return netOver(true, '상대가 자리를 비웠다'); if (!q.has('a') && pt > 1.4 + q.link.rtt) N.hint = '타자를 기다리는 중'; else if (q.has('a')) N.hint = ''; }
  if (isP() && ['wind', 'fly'].includes(ph) && !G.stl) { const g = q.has('g'); if (g && G.bases[g.i] && g.i < 2 && !G.bases[g.i + 1]) { G.stl = { i: g.i }; takeOff(); toast('뛴다!', `${G.bases[g.i].sn} · 주력 ${G.bases[g.i].spd}`, .9, 'C'); } }
}
/** 상대가 투수를 바꿨다 */
function foeUp(m) { const p = D.POOL.find(x => x.id === m.id && x.k == 'p'), f = G.foe; if (!p) return; const role = D.RFX[m.role] ? m.role : 'ex', ad = Math.round(num(m.ad, 0, 40, f.add)); f.pl.push([p.id, ad]); G.fq = { i: f.pl.length - 1, n: 0, r: 0, ri: 0, o0: 0 }; f.acep = boost(D.foe(p, ad), role); G.prev = []; setPitcher(pitcher, 'away', aiP(), RUBBER, MOUND); G.clk = CLOCK[1]; foeNew(); hud(); }
/** 끝까지 못 치른 경기. win이 null이면 승패 없이 끝낸다 */
function netOver(win, why) {
  const q = net(); if (!q.bye && !q.z) q.link.send(win == null ? { k: 'bye', x: 1 } : { k: 'z' }); q.link.over = 1; if (win && !q.bye) q.link.won = 1; UI.note(why); if (win != null && G.inn * 6 + G.o + G.bi + G.ai > 9) return finish(win); setPh('over'); UI.go(() => { leave(); SC.open('live', null, true); });
}
function cut() { const c = camFor(); camP.copy(c[0]); camL.copy(c[1]); camF = c[2]; }
/** 불펜에서 고를 수 있는 투수들. 한 번 내려간 투수는 다시 오를 수 없다. 마무리는 마지막 두 이닝에만 */
const penL = () => G.pen.map(q => ({ ...q, no: q.used ? '이미 던졌다' : q.role == 'cp' && G.inn < G.len - 1 ? `${G.len - 1}회부터` : '' }));
const penOpen = v => { if (v && ph != 'sign') return; N.pen = v; I.mode.play = !v; I.clear(); UI.focusReset(); };
function relieve(id) { if (!match() || !isP() || ph != 'sign') return; const q = penL().find(x => x.id == id); if (!q || q.no) return; net()?.say('m', { id, role: q.role, ad: Math.round(D.ovr(id) - D.ovrOf(D.base(id).st)) }); growP(); pitOut(); G.pen.find(x => x.id == id).used = 1; G.used = G.role = q.role; penOpen(0); G.pit = mound(id, q.role); pitIn(id, q.g); G.n = G.tired = G.lim = 0; G.prev = []; setPitcher(pitcher, 'home', G.pit, RUBBER, MOUND); I.clear(); toast('투수 교체', `#${G.pit.num} ${G.pit.n} · ${G.pit.desc}`, 1.5, 'B'); G.clk = CLOCK[1]; hud(); }

// ---------- 입력
/** 지금 누르고 있는 화살표 [좌우, 위아래]. 커맨드 끝에 남은 방향은 바꾸거나 잠깐 더 쥐고 있어야 코스로 친다 */
function aimDir() { const d = I.dir; if (d != G.d0) G.d0 = 0; return d == 5 || G.d0 && pt < .4 ? [0, 0] : [(d - 1) % 3 - 1, Math.ceil(d / 3) - 2]; }
I.listen('dir', d => { if (G && !paused && d != 5 && ['sign', 'wait', 'wind'].includes(ph)) { const n = I.hist.filter(h => h.d != 5 && I.now() - h.t < .7).length; Snd.play('count', .5, ph == 'wind' ? .8 : .85 + Math.min(5, n) * .12); } if (ph == 'fly' && !derby() && !(G?.dm && G.s > 1) && G?.sw && !G.sw.done && [1, 4, 7].includes(d) && I.now() - G.sw.at < .095) { G.sw.done = true; Snd.play('cloth', .8); G.sw = { cancel: true }; A.btMode = 'check'; net()?.say('c'); toast('체크스윙', '', .7); } });
I.listen('down', b => {
  if (!G || paused || net()?.menu) return; if (HS.pre()) { if (b == 'A') HS.skip(); return; } N.lastB = { b, t: I.now() }; if (ph == 'intro') return b == 'A' && nextIntro();
  if (G.dm && (b != 'A' || DR.tv.on || G.hit?.hr || ph == 'wind' && G.s > 1)) return; if (G.dm && ph == 'wait' && pt > .4 && !N.inn) G.dm.go = 1; if (ph == 'field' && b == 'A' && G.play && G.settled && pt > G.settled + .35) { G.skip = 1; return; }
  if (b == 'S' && canPick()) return pick1(); if (b == 'S' && canSteal() >= 0 && !(ph == 'wind' && I.readBunt())) return order(); if (isP()) { if (b != 'A') return; if (ph == 'sign') G.press = I.readPitch(Object.keys(brs()), I.now(), G.pit.fb) || (I.hist.some(h => h.d != 5 && I.now() - h.t < 1.2) ? { id: 'fast', acc: .3, bad: 1 } : null); else if (ph == 'wind' && G.rel == null) release(); return; }
  if (b == 'D' && G.focus >= 100 && (ph == 'wait' || net() && ph == 'wind')) { G.useF = 1; G.focus = 0; toast('집중', '느린 공 · 도착점 표시', 1.1, 'S'); Snd.good(); post.zoom = .6; hud(); }
  if (b == 'A' && (ph == 'fly' || ph == 'wind' && A.pc > rel() - .25) && !G.sw && !batter.bunt) swing(0);
  if (b == 'S' && !derby() && ['wind', 'fly'].includes(ph) && !G.sw) { const a = I.readBunt(); if (a) { Snd.play('cloth', .9); G.sw = { bunt: a, at: I.now(), done: true }; A.btMode = 'bunt'; net()?.say('b'); } else flash('번트는 → 유지 후 ← 와 함께 S'); }
});
I.listen('up', (b, h) => { if (paused || net()?.menu) return; if (G && isP() && b == 'A' && ph == 'sign' && G.press) { const c = G.press; G.press = null; if (h >= .26 && brs().change && c.id == 'fast' && !c.bad) c.id = 'change'; chosen(c); } else if (G && b == 'A' && ph == 'sign' && isP()) flash('먼저 방향 커맨드를 넣고 A'); });
const les = k => G?.les && (!k || G.les.k == k) ? G.les : null;
const brs = () => G.mode == 'trial' ? { ...curP().br, [G.trial]: { lv: 0 } } : curP().br, known = () => les('p') ? [D.lp(G.les.id).id] : ['fast', ...Object.keys(brs())];
function chosen(c) {
  if (les('p') && c.id != known()[0]) { Snd.bad(); flash(`${D.lp(G.les.id).n} 커맨드를 따라 해 봐`); return; }
  if (G.mode == 'trial' && c.id != G.trial) { flash(`시험 중에는 ${D.PITCH[G.trial].n}만 던질 수 있어`); return; }
  G.cmd = c; const s = P.spec(c.id, curP().fb), gr = D.GRADE(c.acc); toast(s.n, c.bad ? '커맨드 실패 · 기본 직구' : `커맨드 ${gr}`, .9, gr); if (gr == 'S') D.count('cmd', 1, match()); if (!c.bad) D.count('pitch', 1, 0); (c.acc > .8 ? Snd.good : c.acc < .5 ? Snd.bad : Snd.tick)(); net()?.say('w'); G.cell = [0, 0]; G.d0 = I.dir == 5 ? 0 : I.dir; G.rp = P.courseOf(G.cell, 0, 0, 1); ret.visible = true; if (!net()) aiSteal(); setPh('wind'); A.pcMode = 'throw'; A.pc = WIND; hint();
}
const rel = () => pitcher.form.rel, relT = () => rel() - .085, HANG = .45, WIND = .1; // 제때를 넘기면 공을 쥔 손이 느려진다: 늦게 놓을 틈
/** 완벽한 순간까지 남은 시간(초). 음수면 아직 이르고 양수면 늦었다 */
const tau = () => { const d = A.pc - relT(); return d < 0 ? d : d / HANG; };
/** 제대로 던진 것으로 치는 폭과, 크게 어긋난 끝. 폭의 절반 안쪽은 어긋남이 없는 셈이다 */
const relW = () => .0546 * (1 + (buffs(curP(), ctx()).feel || 0) / 100), WASTE = .155, courseAt = (c, e, w = relW()) => P.courseOf(c, e, w * .45, WASTE);
function release() {
  buzz(10); net()?.say('v'); const e = tau(), a = Math.abs(e), w = relW(), c = G.cell = aimDir(), arr = c[0] || c[1], o = cl((a - w) / (WASTE - w), 0, 1.7), acc = cl(1.08 - a / (w / .42), 0, 1), late = arr && e > 0, near = a <= w, p = courseAt(c, e, w), g = D.GRADE(acc);
  G.rel = { e, acc, o, w, q: late ? a <= WASTE ? Math.max(acc, .76) : cl(.76 - (a - WASTE) * 4, 0, .76) : acc }; const bad = !near && !(late && a <= WASTE); // 늦어서 빠진 공은 위력이 남고, 빨라서 몰린 공은 위력도 떨어진다
  toast(g == 'S' ? '완벽한 릴리스' : near ? arr ? '모서리에 걸쳤다' : '한가운데' : !arr ? '가운데를 벗어났다' : late ? P.inZone(p) ? '모서리에 걸쳤다' : a <= WASTE ? '존 밖으로 뺐다' : '크게 빠졌다' : '가운데로 몰렸다', '', .6, near ? g == 'S' ? 'S' : 'A' : bad ? 'D' : 'B');
  if (g == 'S') D.count('rel', 1, match()); (bad ? Snd.bad : Snd.good)();
}

// ---------- 투구 발사
const power = (v, lv, fat) => cl(v + lv * .12 - fat * 5 - 1.6, -2.5, 9);
/** 제구 능력치(0~10점)에 따라 노린 곳에서 흩어지는 폭(m). 완벽하게 놓아도 이만큼은 흔들린다. 우리 투수도 상대 투수도 같다 */
const ctlSd = c => .009 + .064 * Math.pow(cl(1 - c / 7.5, 0, 1), 1.5);
function launch() {
  const from = ball.position.clone(); let id, fb, q, target, vel, brk = 1, cmdA = 1, flat = 0, stuff = 0; const two = G.s == 2;
  if (isP()) {
    const me = curP(), r = G.rel?.q ?? 0, held = G.rel || (G.cell = aimDir(), G.cell[0] || G.cell[1]), tg = courseAt(G.cell, G.rel ? G.rel.e : held ? .2 : 0), s = G.cmd.id == 'fast' ? me.fbk : me.br[G.cmd.id] || { lv: 0 }, kd = P.spec(G.cmd.id, me.fb).kind, bf = G.bf = buffs(me, ctx({ id: G.cmd.id, kind: kd, in: tg.x * batter.side, y: tg.y }), 1), lim = G.lim = limit(me.sta + (bf.sta || 0) / CV, G.role == 'sp') + (bf.iron || 0), fat = tire(worn(G.n, lim, G.role, gasIn()), lim, G.role == 'sp', gasIn()), ctl = me.ctl + (bf.ctl || 0) / CV;
    stuff = power(kd == 'fast' ? me.vel + (bf.vel || 0) / CV + (bf.kmh || 0) * 1.1 : me.brk + (bf.brk || 0) / CV + (bf.bk || 0) * .35, s.lv, fat); // 공의 위력: 직구는 구속, 변화구는 변화가 상대 타이밍과 타구 속도를 깎는다
    id = G.cmd.id; fb = me.fb; cmdA = G.cmd.acc; q = cl(cmdA * .5 + r * .5 - fat * .5 + (ctl - 1.5) * .012 * r, 0, 1); if (id == 'knuckle') { q *= .78; flat = Math.random() < .22 - s.lv * .008 ? 1 : 0; if (flat) q = Math.min(q, .42); } vel = (me.vel + (bf.vel || 0) / CV) * .7 + (bf.kmh || 0) + (id == 'fast' ? s.lv * .35 : 0) - fat * 9; brk = (.72 + s.lv * .03 + (me.brk + (bf.brk || 0) / CV) * .022) * (id != 'fast' ? 1 + (bf.bk || 0) / 100 : 1); target = tg.clone();
    const sc = (ctlSd(ctl) * (1.35 - .35 * (G.rel?.acc || 0)) + (1 - q) * (G.rel ? .11 : .24) * Math.max(.4, 1 - ctl * .07)) * Math.max(.3, 1 - (bf.sc || 0) / 100) * (id == 'knuckle' ? 1.5 : 1); target.x += P.gauss() * sc; target.y += P.gauss() * sc + (held ? 0 : .25);
    if (q < .4) { brk *= .3; target.x *= .4; target.y = lerp(target.y, .8, .5); } G.n++; if (match()) BK.pitch(G.bk, bc()); if (fat > .12 && !G.tired) { G.tired = 1; flash('체력 저하 · 완성도 감소'); hud(); }
    if (net()) { target.set(r3(target.x), r3(target.y), P.ZONE.z); q = r3(q); vel = r3(vel); brk = r3(brk); stuff = r3(stuff); }
    const m = G.ms.p[id] ??= { n: 0, s: 0, k: 0, h: 0, xp: 0 }; m.n++; if (cmdA >= .95 && G.rel && G.rel.o <= 1) m.s++; if (match()) m.xp += q >= .92 ? 2 : q >= .8 ? 1 : 0;
  } else if (net()) {
    const m = net().has('p'); id = m.id === 'fast' || Object.hasOwn(D.PITCH, m.id) ? m.id : 'fast'; fb = Object.hasOwn(D.FAST, m.fb) ? m.fb : 'four'; q = num(m.q, 0, 1); vel = num(m.v, -40, 40, 0); brk = num(m.br, 0, 3, 1); stuff = num(m.st, -3, 12, 0); flat = m.fl ? 1 : 0; target = V(num(m.x, -1.2, 1.2, 0), num(m.y, .08, 2, .7), P.ZONE.z); G.nz = { dev: num(m.dv, 0, 60), gb: num(m.gb, 0, 40) }; G.fq.n++;
  } else {
    const a = aiP(), l = G.mode == 'bat' ? Math.min(3, L()) : L(); fb = a.fb; id = Math.random() < .5 - (two ? .15 : 0) ? 'fast' : pick(Object.keys(a.br)); if (G.prev.slice(-2).every(p => p.id == id) && G.prev.length > 1) id = id == 'fast' ? pick(Object.keys(a.br)) : 'fast';
    if (G.les) { const p = les('s') ? D.lp(G.les.id) : null, lk = G.les.id; if (p) { id = p.id; fb = p.fb || fb; } else if (lk == 'upper') id = Math.random() < .5 ? 'fast' : pick(['change', 'fork']); else if (['contact', 'down', 'bunt'].includes(lk)) id = 'fast'; else id = Math.random() < .45 ? 'fast' : pick(Object.keys(D.PITCH).filter(x => x != 'knuckle')); }
    q = cl(.62 + l * .025 + P.gauss() * .13, .2, 1); vel = -7 + l * .9; brk = .72 + l * .035; if (les('s')) { q = .86; brk = .95; vel = -3; }
    let ft = 0; if (match()) { G.fq.n++; BK.pitch(G.bk, bc()); } if (long()) { const r = foeR(G.fq.i), ace = r == 'sp', lm = limit(a.sta, ace), f = ft = tire(worn(G.fq.n, lm, r), lm, ace); q = cl(q - f * .3, .2, 1); vel += (D.RFX[r]?.vel || 0) / CV * .7 - f * 9; if (f > .08 && !G.fq.w) { G.fq.w = 1; flash('상대 투수가 지쳤다'); } }
    if (!G.les) stuff = power(P.spec(id, fb).kind == 'fast' ? a.vel : a.brk, 0, ft);
    const want = Math.random() < (G.b == 3 ? .85 : two ? .5 : .66), low = P.spec(id, fb).kind != 'fast'; const ex = want ? rand(.02, .19) : rand(.24, .42);
    target = V(pick([-1, 1]) * ex, want ? rand(.54, 1.0) : low ? rand(.22, .5) : rand(.5, 1.25), P.ZONE.z); if (low && want) target.y = rand(.5, .82); if (l < 0 && match() && Math.random() < Math.min(.5, -l * .09)) target.set(rand(-.09, .09), rand(.66, .9), P.ZONE.z); /* 서툰 투수의 실투 */ const sc = ctlSd(a.ctl) + (1 - q) * .06; target.x += P.gauss() * sc; target.y += P.gauss() * sc;
    if (G.dm) { const z = DR.pitch(G); ({ id, q, vel, brk, stuff } = z); target = z.at; } if (derby()) { id = 'fast'; q = .5; vel = -DB.pace(G.dz); brk = .5; stuff = 0; target.set(G.tg.x, G.tg.y, P.ZONE.z); }
    if (G.les) { const Y = { contact: .78, bunt: .8, upper: .58, down: .98 }[G.les.id]; if (Y) target.set(rand(-.09, .09), Y + rand(-.04, .04), P.ZONE.z); else if (les('s')) target.set(rand(-.12, .12), id == 'fork' ? rand(.44, .62) : rand(.62, .88), P.ZONE.z); }
  }
  const nt = net(); target.y = Math.max(.08, target.y); const pi = G.pitch = P.throwPitch(id, fb, from, target, q, vel, brk, pitcher.mir ? -1 : 1, flat); pi.stuff = stuff; G.seq = P.sequence(G.prev, id, fb, target); G.seq.keep = { id, x: target.x, y: target.y }; pi.cross = pi.at(pi.dur); pi.strike = P.inZone(pi.cross); pi.t0 = I.now();
  const n = G.seq.tags.filter(t => !/같은|눈에/.test(t)).length; if (isP()) { G.seq.mul *= Math.max(.45, 1 - (G.bf.tm || 0) / 100); if (n) G.seq.mul *= 1 - (buffs(curP(), ctx({ mix: n })).mix || 0) / 100; }
  if (nt) { if (isP()) nt.say('p', { id, fb, q, v: vel, br: brk, st: stuff, fl: flat, x: target.x, y: target.y, mu: r3(G.seq.mul), dv: r3(G.bf.dev || 0), gb: r3(G.bf.gb || 0) }); else G.seq.mul = num(nt.has('p').mu, .2, 2, 1); }
  pi.slow = isP() ? slowOf(pi.kmh, 1) : slowOf(pi.kmh) * (G.useF ? 1.5 : 1) * (G.les ? Math.max(1, 1.32 - (G.lk || 0) * .12) : G.dm ? 1.22 : 1); G.useFocus = G.useF; G.useF = 0; pi.ta = pi.dur * pi.slow; if (nt) { if (isP()) G.nf = { u: 0, t: I.now() + pi.dur * slowOf(pi.kmh) + nt.link.rtt + .05 }; else nt.say('a', { t: r3(pi.ta) }); } setPh('fly'); hint(); Snd.whoosh(); if (pi.q > .9) Snd.play('perfect', .5); FX.chalk(from); if (isP()) FX.dust(V(pitcher.wp('LeftToeBase').x, 0, pitcher.wp('LeftToeBase').z).setY(.2), .6);
  if (isP() && G.seq.tags.length && match()) { N.combo = { t: 0, n: n > 1 ? n : 0, s: G.seq.tags.join(' + ') }; if (n >= 2) { D.count('combo'); Snd.play('up', .3, 1 + n * .08); } } if (isP() && !nt && batter.root.visible) aiSwing(pi);
}
/** 대전에서 던진 쪽의 공. 타자의 스윙과 결과가 건너올 때까지 걸리는 만큼 아주 조금 천천히 날려서, 홈에 닿는 순간과 결과가 맞아떨어지게 한다 */
function flyNet(dt) {
  const q = net(), f = G.nf, pi = G.pitch, t = I.now(), a = q.has('a'), r = q.has('r'), s = q.has('s'); if (a && !f.a) { f.a = 1; f.t = t + (r ? .3 : num(a.t, .2, 3, .7) + .045); } const left = Math.max(f.t - t, r ? .016 : a ? .12 : pt > q.link.rtt + .3 ? 2 : .12); // 타자가 아직 앞 장면을 보고 있으면 공이 느려지고, 타석에 들어서는 순간 다시 이어진다
  f.u += (pi.dur - f.u) * Math.min(1, dt / left); const u = f.u / pi.dur;
  if (q.has('b') && A.btMode == 'idle') { A.btMode = 'bunt'; G.sw = { bunt: 1, done: true }; }
  if (s && !G.sw && (u >= num(s.f, 0, 1) || r)) { const type = Object.hasOwn(D.SWING, s.t) ? s.t : 'contact'; G.sw = { type, done: true }; batter.type = type; batter.aimPt.copy(pi.cross); batter.aimPt.y = cl(batter.aimPt.y, .3, 1.2); startSwing(cl((num(s.h, 0, 3, 1) - u) / Math.max(.05, 1 - u) * left, .05, .3)); Snd.whoosh(1); FX.dust(V(.5 * batter.side, 0, .35), .35); }
  if (q.has('c') && G.sw && A.btMode == 'swing') { A.btMode = 'check'; G.sw = { cancel: true }; }
  if (r && t >= f.t - .004) { f.u = pi.dur; arriveNet(r); }
}
/** 치는 쪽이 정한 결과를 그대로 옮긴다 */
function arriveNet(R) {
  const pi = G.pitch; G.prev.push(G.seq.keep); if (G.prev.length > 6) G.prev.shift(); mark.position.copy(pi.cross); mark.visible = true; mark.material.color.set(pi.strike ? '#ffd84a' : '#7fd0ff');
  if (R.c == 'hit' && R.r) { A.hitAt = I.now(); batter.aimPt.copy(pi.cross); return hit(null, R); } if (R.c == 'hbp') return plunk(); const miss = R.c == 'miss';
  Snd.mitt(pi.q); FX.pop(V(pi.cross.x, cl(pi.cross.y, .2, 1.3), -1.1), pi.q); if (pi.q > .85) shake = .012; if (miss) Snd.play('gasp', .35); call(miss ? 'miss' : R.c == 'ball' ? 'ball' : 'look', typeof R.w == 'string' ? R.w.slice(0, 16) : '');
}
const AIT = 1.1, EYE = 2;
/** 상대 타자가 배트를 맞추는 정확도. 컨택에서 공의 위력(직구는 구속, 변화구는 변화, 숙련과 지친 정도까지)을 뺀 차이로 정한다. 같은 급이면 1, 투수가 앞설수록 타이밍이 크게 어긋나고 타자가 앞설수록 잘 맞는다 */
const HK = .11, handOf = (b, pi) => Math.exp(-cl(b.con - pi.stuff - 1.6, -6.5, 6.5) * HK);
function aiSwing(pi) {
  const l = L(), { type } = aiB(), off = c => Math.max(Math.abs(c.x) - .25, P.ZONE.lo - c.y, c.y - P.ZONE.hi, 0), out = off(pi.cross), s = pi.s, eye = pi.from ? P.seen(pi, EYE) : pi.cross, look = P.inZone(eye, .03); // 칠지 말지는 존 앞에서 본 공으로만 정한다. 방망이에 맞는지는 실제로 들어온 자리로
  let p = look ? .74 : .5 - off(eye) * 2.6 - l * (l < 0 ? .035 : .012); if (!look && s.kind != 'fast') p += .14 * pi.q; if (G.s == 2) p += .15; if (G.b == 3) p -= .15; if (pi.q < .4) p += .15; if (!look) p -= .08 * G.plog.filter(x => x.k == 'ball').length; if (Math.random() > p) return;
  let sg = (.052 - l * .0016) * (.25 + 1.3 * pi.q) , bias = 0; const last = G.prev[G.prev.length - 1]; if (last) bias = (P.spec(pi.id, curP().fb).v - P.spec(last.id, curP().fb).v) * .0011 * pi.q; if (pi.q < .4) sg *= .55; if (s.wob) { sg *= pi.flat ? .5 : .88; bias *= .5; } else sg *= .88 + .1 * pi.bk; const hk = handOf(aiB(), pi); sg *= .96 * hk; sg *= .92 + .02 * Math.min(1.3, Math.abs(pi.cross.x) / .165) + .02 * Math.min(1.3, Math.abs(pi.cross.y - .765) / .205); if (!pi.strike) sg *= 1 + Math.min(1.1, out * 6); if (l < 0) sg = Math.hypot(sg, l * D.EASE.sw); /* 서툰 타자는 한가운데 공도 타이밍을 놓친다 */ sg *= AIT;
  G.sw = { ai: 1, type: G.s == 2 && Math.random() < .5 ? 'contact' : type, acc: cl(1 - Math.abs(P.gauss()) * .17 * hk ** 1.4, .15, 1), dt: bias + P.gauss() * sg, start: 0 }; G.sw.start = pi.ta - swT(G.sw); batter.type = G.sw.type;
}
/** 지금 자세에서 이어서 휘두른다. 맞는 순간까지 남은 시간에 맞춰 빠르기를 정한다 */
function startSwing(d) { A.btMode = 'swing'; A.bt = Math.max(A.bt, .5); A.swDur = d; A.swV = (SW.hit - A.bt) / d; }
/** 연출의 투스트라이크 스윙. 언제 휘둘러도 공과 방망이가 만나는 순간을 맞추고, 그동안 시간이 느려진다 */
function swingDm(pi) { G.dm.fz = 0; const d = cl(pi.ta - pt, .15, .34); G.dm.wp = { u: pt / pi.slow, t: pt, d }; pi.ta = pt + d; startSwing(d); Snd.play('heart', .9); post.zoom = .5; }
function swing(auto) { const r = auto ? { type: 'contact', acc: 1 } : I.readSwing(), pi = G.pitch; G.sw = { ...r, at: I.now() }; batter.type = r.type; if (G.dm && G.s > 1 && pi) swingDm(pi); else startSwing(swT(r)); if (net()) { const ta = pi?.ta || 1, f = pi ? pt / ta : 0; net().say('s', { t: r.type, f: r3(f), h: r3(f + swT(r) / ta) }); } if (!pi) G.sw.early = 1; else { batter.aimPt.copy(pi.cross); batter.aimPt.y = cl(batter.aimPt.y, .3, 1.2); } Snd.whoosh(1); FX.dust(V(.5 * batter.side, 0, .35), .35); }
/** 맞는 순간의 계산. 내 타자도 상대 타자도 이 함수 하나로만 정한다. b 타자 카드, q 타자 스킬, z 투수 스킬, adv 전력 차 */
function contact(b, s, dt, pi, adv, q, z, help = 0) { // help: 처음 다섯 경기의 도움. 그 밖에는 양 팀이 똑같다
  const r = P.resolveSwing({ type: s.type, acc: lerp(s.acc, 1, D.HELP.acc * help), dt, at: pi.cross, con: b.con + (q.con || 0) / CV, pow: b.pow + (q.pow || 0) / CV - 1, lv: b.sw[s.type].lv, mul: G.seq.mul * (1 + .34 * adv) * (1 + (q.win || 0) / 100) * (1 + D.HELP.win * help), pq: pi.q, drop: pi.s.lift < 2 ? 1 : 0, side: batter.side });
  if (r.ev) { r.ev += (q.ev || 0) - (z.dev || 0) - pi.stuff * 1.3; r.la -= z.gb || 0; } return r;
}
/** 스윙이 확정되는 순간(체크스윙 유예 뒤) 결과를 계산 */
function commit() {
  const s = G.sw, pi = G.pitch; s.done = true; const at = pi.cross; let r;
  const c = ctx({ kind: pi.s.kind, in: at.x * batter.side, y: at.y, type: s.type });
  if (s.ai) r = contact(aiB(), s, s.dt, pi, -G.gap, {}, buffs(curP(), c, 1)); else if (derby()) r = DB.swing(curB(), s, (s.at + swT(s) - pi.t0) - pi.ta, pi, G.tg.k, batter.side, DB.tight(G.dz)); else r = contact(curB(), s, (s.at + swT(s) - pi.t0) - pi.ta, pi, G.gap, G.bf = buffs(curB(), c, 1), G.nz || {}, G.help);
  if (G.dm) r = G.s > 1 ? DR.slam(s.type, batter.side < 0) : r.kind == 'miss' ? r : DR.foul(G, r, batter.side); s.res = r; if (!s.ai && s.at != null && !(G.dm && G.s > 1)) N.tm = { t: 0, u: cl((s.at + swT(s) - pi.t0 - pi.ta) / Math.max(.03, r.win || .09), -1.6, 1.6), k: r.kind == 'miss' ? 0 : r.solid }; batter.aimPt.copy(at); if (r.kind == 'miss') { batter.aimPt.y += at.y > D.SWING[s.type].yi ? -.16 : .14; batter.aimPt.y = cl(batter.aimPt.y, .3, 1.2); batter.aimPt.x = cl(at.x, -.25, .3); } else A.hitAt = pi.t0 + pi.ta;
}
const logP = k => G.plog.push({ x: G.pitch.cross.x, y: G.pitch.cross.y, k });
function arrive() {
  const pi = G.pitch, s = G.sw; G.prev.push(G.seq.keep); if (G.prev.length > 6) G.prev.shift(); if (s && !s.cancel && !s.done) commit(); const r = s?.res; if (!match()) G.ms.pk++;
  mark.position.copy(pi.cross); mark.visible = true; mark.material.color.set(pi.strike ? '#ffd84a' : '#7fd0ff');
  if (s?.bunt) { const b = curB(), h = Math.abs(pi.cross.x) < .36 && Math.abs(pi.cross.y - .8) < .55 ? P.bunt({ s: s.bunt, con: b.con, q: pi.q, y: pi.cross.y, add: (buffs(b, ctx({ bunt: 1 }), 1).bunt || 0) / 100 }) : null; if (!h) { ball.userData.mitt = 1; Snd.mitt(pi.q); return call('miss', '번트 헛스윙'); } return hit(h); }
  if (r && r.kind != 'miss') return hit(r); if (match() && !s && pi.cross.x * batter.side > .5 && pi.cross.y > .25 && pi.cross.y < 1.6 && Math.random() < .7) return plunk(); Snd.mitt(pi.q); FX.pop(V(pi.cross.x, cl(pi.cross.y, .2, 1.3), -1.1), pi.q); if (!isP() || pi.q > .85) shake = .012; if (r) Snd.play('gasp', .35); if (derby()) return dzPass(r); if (r) return call('miss', r.why, r); call(pi.strike ? 'look' : 'ball');
}
const buzz = v => { if (D.S.snd && UI.U.coarse) try { navigator.vibrate?.(v); } catch { } };
/** 얼마나 급한 상황인가 0~1. 득점·동점·역전, 득점권, 막판 접전. 치는 쪽 기준으로만 계산해서 공수가 같다 */
function tense(sc) {
  if (!match()) return 0; const d = (G.score[0] - G.score[1]) * (G.half ? -1 : 1), late = G.inn >= G.len && (G.len > 1 || G.o > 1), men = G.bases.filter(Boolean).length; if (bot() && G.inn >= G.len && d <= 0 && d + sc > 0) return 1; // 끝내기
  let v = sc ? .35 + .1 * (sc - 1) + (d <= 0 && d + sc >= 0 ? .3 : 0) : 0; if (G.bases[1] || G.bases[2]) v += .15; if (men == 3) v += .1; if (late && Math.abs(d) < 3) v += .2; if (late && Math.abs(d) < 2 && G.o > 1) v += .15; return Math.min(v, .95);
}
/** 타구 중계. 안타와 장타, 호수비는 늘 말한다: 보통 안타는 공이 떨어진 뒤 '안타입니다', 급할 때 수비 사이로 빠지면 빠지는 순간에, 장타만 '○○가 쳐냈고'부터. 잘 맞았는데 잡힌 타구는 가끔, 나머지 범타는 심판 판정만. 어느 팀이 쳤는지는 보지 않는다 */
const said_ = []; function announce(h, b, p) {
  if (derby() || h.foul) return 0; if (h.r.bunt) { if (!match() || h.out || p.outs || h.k == null) return 0; Snd.call([['v_safe', p.dec], ['x_hit5', p.dec + .7]], p.end + 1.7); return 1; } const hd = HS.delay(); const at = i => h.path[Math.min(h.path.length - 1, Math.max(0, Math.round(i * 60)))], dg = q => Math.atan2(q.x, q.z) * 57.3, e = h.path[h.path.length - 1], a = dg(e), pull = b.left ? a < 0 : a > 0, mt = match();
  const pk = l => { const q = l.filter(k => !said_.includes(k)), v = (q.length ? q : l)[(Math.random() * (q.length || l.length)) | 0]; said_.push(v); if (said_.length > 7) said_.shift(); return v; }, H = (k, t) => ['h_' + k, t], line = h.r.la < 21 && h.r.ev > 168;
  const far = () => line ? pk(['ln', 'ln3']) : pk([...(Math.abs(a) < 11 ? ['mid', 'mid2'] : pull ? ['pu1', 'pu2', 'pu3'] : ['op1', 'op2', 'op3', 'op4']), 'far', 'far2']), sc = mt && G.o + p.outs < 3 ? p.score : 0, all = p.runs.every(q => q.bat || q.from > 3 || q.to == 4 && !q.out), runs = () => pk([sc > 2 ? 'r3' : sc > 1 ? 'r2' : 'r1', ...(all && sc < 3 ? ['al'] : [])]);
  const x = tense(sc), inf = h.k != null && (h.k < 5 || h.k == 8), trk = h.out && !h.thr && h.k > 4 && h.k < 8 && fenceAt(dg(h.at)) - Math.hypot(h.at.x, h.at.z) < 7, hot = x > .3, rush = h.rush && p.outs, well = h.out && !h.sup && !trk && (h.thr ? h.r.ev > 148 && h.r.solid > .6 : h.r.solid > .62);
  { const v = h.hr ? mt ? 1 : .5 : x == 1 || h.sup ? 1 : h.out || p.outs && inf ? trk ? .45 + .4 * x : rush ? .5 : well ? .32 + .3 * x : sc || x > .45 ? x * .45 : 0 : 1, on = v == 1 || Math.random() < v * (G.hush && !h.hr && x < 1 ? v < .5 ? .5 : .85 : 1); G.hush = on; if (!on) return 0; }
  if (h.hr) {
    const n = 1 + G.bases.filter(Boolean).length, d = mt ? (G.score[0] - G.score[1]) * (G.half ? -1 : 1) : 9, end = mt && bot() && G.inn >= G.len && d <= 0 && d + n > 0, C_ = !mt ? 0 : end ? 'walk' : n == 4 ? 'slam' : d < 0 && d + n > 0 ? 'rev' : d < 0 && d + n == 0 ? 'tie' : 0, l = [H(far(), .45)];
    l.push(H(C_ ? pk(['go1', 'go4', 'go5', 'go6', 'go7']) : h.dist >= 132 ? pk(['big', 'big2']) : line ? pk(['ln2', 'go1', 'go4', 'go7']) : mt && n > 1 && n < 4 && Math.random() < .5 ? 'n' + n : pk(['go1', 'go2', 'go3', 'go4', 'go5', 'go6', 'go7', 'go8', 'go9']), h.t - .7));
    if (C_) l.push(H(end && n == 4 ? 'ws' : pk({ walk: ['walk', 'walk2', 'walk3'], slam: ['slam', 'slam2'], rev: ['rev', 'rev2'], tie: ['tie', 'tie2'] }[C_]), 0)); if (mt && (h.t > 4.1 || h.t > 3 && Math.random() < .5)) { if (h.t <= 4.1) l.shift(); l.unshift(['n_' + b.id, .1]); } Snd.call(hd ? l.map(([k, t, o]) => [k, t + hd, o]) : l); return 1;
  }
  const X = (k, t, o) => ['x_' + k, t, o], go = (l, n = 0) => { Snd.call([...l.slice(0, n), ...l.slice(n).sort((x, y) => x[1] - y[1])], p.end + 1.7); return 1; } /* 앞의 n개는 순서를 지킨다 */, R = sc ? p.runs.filter(q => q.to == 4 && q.from < 4 && !q.bat && !q.out).sort((x, y) => x.t1 - y.t1).slice(0, sc) : [], bt = p.runs.find(q => q.bat), low = h.r.la < 22;
  /** 홈으로 들어오는 주자. 어느 베이스에서 뛰었는지에 맞춰 부른다 */
  const home = () => !R.length ? sc ? [H(runs(), p.dec)] : [] : Math.random() < .2 ? [H(runs(), p.dec)] : [R[0].from == 3 ? X('s3', R[0].t1 - 1.6, { alt: 'h_r1' }) : R[0].from == 2 ? X('s2', R[0].t1 - 2.4) : H('r1', R[0].t1), ...(R.length > 2 ? [H('r3', R[2].t1)] : R[1] ? [X(R[1].from == 2 ? 's32' : 's1', R[1].t1 - 1.6, all ? { alt: 'h_al' } : {})] : [])];
  const come = () => R[0]?.from != 3 ? home() : R.length > 2 ? [H('r3', R[2].t1)] : R[1] ? [X(R[1].from == 2 ? 's32' : 's1', R[1].t1 - 1.6, all ? { alt: 'h_al' } : {})] : [H('r1', R[0].t1)];
  if (h.sup) return go(h.out && !h.thr ? [X(pk(h.sup == 'leap' ? ['jp', 'sv4', 'sv4', 'sv1', 'sv2', 'sv5'] : ['dv', 'sv3', 'sv3', 'sv1', 'sv2', 'sv5']), h.t + .05), ...home()] : [X(h.sup == 'leap' ? 'jp' : 'sv6', h.t + .05), ...home(), ...(p.outs > 1 ? [['v_dp', p.dec]] : p.outs ? [X('sv7', p.dec - .55)] : [['v_safe', p.dec], X('hit5', p.dec + .7)])]);
  if (rush && p.outs < 2) return go([X(pk(['sv7', 'sv5', 'sv1']), p.dec - .2), ...home()]);
  if (h.out && !h.thr) { // 뜬공·직선타. 멀리 뻗다가 워닝트랙(폭 5m)이나 그 바로 앞에서 잡힐 때, 홈으로 뛸 때, 급한 고비를 막 넘겼을 때만
    if (trk) return go([[...H(far(), .45), { opt: .9 }], H('rob', h.t + .1), ...home()]); if (sc) return go([[p.outs > 1 ? 'v_dp' : 'v_out', h.t + .15], ...home()]);
    return go([p.outs > 1 ? ['v_dp', p.dec] : well && Math.random() < .8 ? X(pk(h.k > 0 && h.k < 5 && low ? ['ct1', 'ct2'] : ['ct1', 'ct1', 'ct3']), h.t + .05) : X(['gp', 'g1', 'g2', 'gs', 'g3', 'glf', 'gcf', 'grf', 'gc'][h.k], h.t + .02)]);
  }
  if (well && p.outs == 1 && !sc) return go([X('ct3', h.t + .05), ['v_out', p.dec + .1]]);
  if (h.out || p.outs && inf) return go([[p.outs > 1 ? 'v_dp' : p.outs ? 'v_out' : 'v_safe', p.dec], ...home()]);
  if (inf) { const t = Math.max(h.t, bt?.t1 ?? p.dec); return go([...home(), ['v_safe', t], X('hit5', t + .7)]); }
  const when = d => { const i = h.path.findIndex(q => Math.hypot(q.x, q.z) > d); return i < 0 ? h.t : i / 60; }, side = Math.abs(dg(at(when(45)))) > 38.5, dn = h.first ?? h.t, tail = p.outs ? [Math.random() < .6 ? X('sv7', p.dec - .5) : ['v_out', p.dec]] : [];
  if (h.bases > 1) { // 담장 직격, 선상, 좌·우중간, 키를 넘기는 타구
    const t1 = h.first ?? h.t; let w = 0; for (let i = 0; i <= t1 * 60 && i < h.path.length; i++) { const q = h.path[i]; if (Math.hypot(q.x, q.z) > fenceAt(dg(q)) - .4) { w = i / 60; break; } } const q = at(w || t1), g = dg(q), k = w ? H('fw', w) : side && low ? X(pk(['ld', 'ld2']), when(32)) : Math.random() < .2 ? X('db2', Math.max(1.1, (dn > when(41) ? dn : when(66)) - .5)) : H(Math.abs(g) > 33 ? (g > 0 ? 'dl' : 'dr') : Math.abs(g) > 7 && Math.abs(g) < 25 ? pk([g > 0 ? 'gl' : 'gr', 'gap']) : Math.hypot(q.x, q.z) > 78 ? 'ov' : 'gap', Math.max(1.1, (dn > when(41) ? dn : when(66)) - .75));
    return go([...(mt ? [['n_' + b.id, .1]] : []), k, ...(h.bases == 3 ? [H('t3', h.t + .6)] : []), ...come(), ...(!sc && h.bases == 2 && !p.outs ? [[...(Math.random() < .5 ? H('t2', p.dec - .2) : X('db1', p.dec - .3)), { late: 1.4 }]] : []), ...tail], mt ? 2 : 1);
  }
  // 내야수가 서 있는 깊이를 지나는 때. 공이 가는 방향에서 가장 가까운 두 명으로 잰다
  const air = at(when(41)).y > 2.6 && (h.first ?? 0) > when(41), pass = when(F.filter(f => f.k > 0 && f.k < 5).map(f => [Math.abs(Math.atan2(f.p.x, f.p.z) * 57.3 - dg(at(when(30)))), Math.hypot(f.p.x, f.p.z)]).sort((x, y) => x[0] - y[0]).slice(0, 2).reduce((v, q) => v + q[1] / 2, 0));
  if (!hot) return go([X(pk(['hit', 'hit2', 'hit3', 'hit4']), (dn > pass ? dn : pass + .25) + .12), ...tail]); // 보통 안타: 떨어지거나 완전히 빠져나간 뒤
  const L = { ld: .97, ld2: .94, dp: .85, in1: .67, in2: .99 }, k = side && low ? pk(['ld', 'ld2']) : air ? 'dp' : pk(['in1', 'in2', 'ps']), t = (air && !(side && low) ? dn : pass) - (L[k] ?? .91); // '빠져나갑니다'·'떨어집니다'가 그 순간에 나오게 앞당긴다
  return go([k == 'ps' ? H(k, Math.max(.1, t)) : X(k, Math.max(.1, t)), ...(R.length ? [] : [[...X(pk(['hit', 'hit3']), dn + .35), { late: 1.6 }]]), ...come(), ...tail], 1);
}
function hit(r, R) {
  const nt = net(); if (R) { const o = R.r; r = { type: Object.hasOwn(D.SWING, o.type) ? o.type : 'contact', kind: o.kind == 'foul' ? 'foul' : 'hit', solid: num(o.solid, 0, 1), ang: num(o.ang, -360, 360, 0), la: num(o.la, -90, 90, 0), ev: num(o.ev, 5, 260), spd: num(o.spd, 0, 160, 50) }; if (o.back) r.back = 1; if (o.bunt) r.bunt = true; if (o.pure) r.pure = 1; }
  if (!isP() || !match()) buzz(r.solid > .82 ? [18, 30, 60] : r.solid > .4 ? 28 : 12);
  const b = isP() ? aiB() : curB(), fl = isP() ? G.fld : G.ofld; if (!R) r.spd = b.spd + (isP() ? 0 : G.bf?.spd || 0); if (!isP() && match() && r.solid > .6 && b.sk?.avalanche) G.ep.av[b.id] = Math.min(5, (G.ep.av[b.id] || 0) + 1); let sd, cr = G.pitch.cross; {
    let sk = [isP() ? curP().ctl * .1 : nt ? aiP().ctl * .1 : L() * .3, ...fl.map(f => (f.v - 50) / 11 + (isP() || nt ? .4 : L() * .22))];
    if (nt) { // 같은 숫자, 같은 씨앗이면 두 화면의 타구와 수비가 똑같다
      if (!R) { const w = pitcher.wp('Hips'); for (const k of ['ang', 'la', 'ev', 'solid', 'spd']) r[k] = r3(r[k]); R = { c: 'hit', r: { type: r.type, kind: r.kind, solid: r.solid, ang: r.ang, la: r.la, ev: r.ev, spd: r.spd, back: r.back, bunt: r.bunt ? 1 : 0, pure: r.pure }, sk: sk.map(r3), x: r3(cr.x), y: r3(cr.y), hx: r3(w.x), hz: r3(w.z), s: NET.seed(), go: G.stl?.on ? { i: G.stl.i, t: r3(Math.min(1.1, Y.gained(G.stl.r, G.stl.t) / 27.4 * Y.per(G.stl.r.s))) } : 0 }; nt.say('r', R); }
      sd = num(R.s, 0, 4294967295); cr = V(num(R.x, -3, 3, 0), num(R.y, 0, 4, .7), P.ZONE.z); sk = sk.map((v, i) => num(R.sk?.[i], -20, 20, 0));
    } if (!les()) sk.p = [.3, ...fl.map(f => P.superP(f.v))]; G.hit = NET.seeded(sd, () => P.flight(cr, r, sk)); if (G.dm) { for (let i = 0; i < 60 && (r.kind == 'foul' ? !G.hit.foul || G.hit.out : !G.hit.hr); i++) { r = r.kind == 'foul' ? DR.foul(G, r, batter.side) : DR.slam(r.type, batter.side < 0); r.spd = b.spd; G.hit = P.flight(cr, r, sk); } if (r.kind == 'foul') G.dm.foul++; } } G.hit.r = r; G.hit.who = b; logP('hit'); Snd.crack(r.solid, G.hit.hr && !G.hit.foul); shake = r.solid * .05; G.hold = r.solid > .35 && !r.bunt ? 1 : 0; if (!G.hold) view = 'field'; W.drawClock(null); zone.visible = false; setPh('field'); trail.forEach(t => t.visible = false);
  const h = G.hit; if (r.solid > .35) { stop = .06 + r.solid * .08; post.flash = r.solid * .13; post.zoom = r.solid * .9; } FX.spark(G.pitch.cross, r.solid); if (r.solid > .6 && !isP() && !derby()) D.count('solid', 1, match()); if (r.bunt) FX.dust(V(0, 0, .8), .6);
  F.forEach(f => { f.p.set(f.k ? f.x : nt ? num(R.hx, -4, 4, 0) : pitcher.wp('Hips').x, 0, f.k ? f.z : Math.min(17, nt ? num(R.hz, 10, 20, 16.6) : pitcher.wp('Hips').z)); if (f.k == 8) f.p.set(0, 0, -1.6); if (!f.k) f.yaw = pitcher.g.rotation.y * (pitcher.mir ? -1 : 1); }); F.forEach(f => { f.fv = f.k ? (isP() ? G.fld : G.ofld)[f.k - 1].v - 50 : 0; }); G.play = NET.seeded(sd == null ? sd : sd ^ 0x5bd1e995, () => Y.plan(h, { o: match() ? G.o : 0, bases: match() ? G.bases : [0, 0, 0], go: nt ? R.go ? { i: num(R.go.i, 0, 2), t: num(R.go.t, 0, 1.1) } : null : G.stl?.on ? { i: G.stl.i, t: Math.min(1.1, Y.gained(G.stl.r, G.stl.t) / 27.4 * Y.per(G.stl.r.s)) } : null }, F)); { for (const q of G.play.runs) if (!q.bat) q.ld = RN[q.from - 1]?.ld; const q = G.play.runs.find(q => q.bat), v = q && batter.b.Hips.getWorldPosition(V()); if (q) q.box = { x: v.x, z: v.z }; } G.hs = null; if (h.hr && !h.foul && match() && !G.dm && (!isP() || G.foe.fr || nt)) HS.begin(window.dbg?.hs || HS.pick(nt ? sd % 9973 / 9973 : null)); G.said = announce(h, b, G.play); G.stl = null; catcher.root.visible = true; RN.forEach(q => q.a.root.visible = false);
  if (derby()) return dzHit(h, r); if (!h.foul && !h.out && !HS.delay()) { const v = h.hr ? 1 : .6; Snd.cheer(v, h.hr ? 6 : 3); W.crowd.cheer(h.hr ? .95 : .55, h.hr ? 7 : 4); }
  if (!isP() || !match()) { const t = r.dt == null ? '' : ` · ${Math.abs(r.dt * 1000).toFixed(0)}ms ${r.early ? '빠름' : '늦음'}`; r.bunt ? toast('번트', '', .8, 'B') : toast(r.back ? '스친 타구' : r.solid > .82 ? '완벽한 정타' : r.solid > .6 ? '정타' : r.solid > .35 ? '빗맞음' : '힘없는 타구', `${Math.round(r.ev)}km/h · ${Math.round(r.la)}°${t}`, 1.1, r.solid > .82 ? 'S' : r.solid > .6 ? 'A' : 'C'); }
}
// ---------- 판정과 규칙
const pm = () => G.ms.p[G.pitch?.id || 'fast'] ??= { n: 0, s: 0, k: 0, h: 0, xp: 0 }, bm = t => G.ms.b[G.bi % 9][t] ??= { h: 0, x: 0, hr: 0, xp: 0 }, pts = (id, n) => G.pts[id] = (G.pts[id] || 0) + n, box = (ab, h, hr = 0) => { const k = (isP() ? 'o' : 'm') + (isP() ? aiB() : curB()).id, x = G.box[k] ??= { ab: 0, h: 0, hr: 0 }; x.ab += ab; x.h += h; x.hr = (x.hr || 0) + hr; };
/** 수업 한 구의 채점. ok면 한 칸 전진하고, 아니면 무엇이 어긋났는지 짚어 준다 */
function lesson(ok, a, b) { G.ln = (G.ln || 0) + 1; if (ok) { G.lk = (G.lk || 0) + 1; Snd.good(); } const g = lgoal(), fin = G.lk >= g; toast(fin ? '합격' : a, fin ? '수업 완료' : `${b} · ${G.lk || 0} / ${g}`, fin ? 1.8 : 1.5, ok ? 'S' : 'C'); if (fin) { G.wait = Math.max(G.wait, 1.9); G.lend = 1; } hud(); }
const lgoal = () => les('p') ? 5 : les('s') ? 3 : D.LHIT[G.les.id].g;
function lessonCall(k, sub, r) {
  if (les('p')) { const c = G.cmd.acc, a = G.rel?.acc ?? 0, e = G.rel?.e || 0, ok = c >= .82 && a >= .66; return lesson(ok, ok ? '제대로 들어갔다' : c < .82 ? '커맨드가 흐렸다' : e < 0 ? '조금 일찍 놓았다' : '조금 늦게 놓았다', `${G.pitch.kmh}km/h · 완성도 ${D.GRADE(G.pitch.q)}`); }
  if (G.les.id == 'check' && les('h')) return lesson(k == 'ball', k == 'ball' ? '잘 참았다' : k == 'miss' ? '속았다' : '이건 스트라이크였다', sub);
  const w = r?.why, on = G.sw?.type && G.sw.type != G.les.id && ['contact', 'upper', 'down'].includes(G.les.id) && les('h'); lesson(0, on ? `${D.LHIT[G.les.id].n}으로 쳐 봐` : k == 'miss' ? '헛스윙' : k == 'ball' ? '빠진 공' : '지켜봤다', w ? `${w} · ${sub}` : sub);
}
function lessonHit(h) {
  const r = h.r, id = G.les.id, fair = !h.foul, sw = ['contact', 'upper', 'down'].includes(id) && les('h');
  const ok = les('s') ? fair && r.solid > .35 : id == 'bunt' ? fair && r.bunt : id == 'check' ? fair && r.solid > .5 : id == 'mix' ? r.solid > .6 && fair : fair && r.type == id && !r.bunt && (id != 'upper' || r.la > 8);
  lesson(ok, ok ? h.hr ? '홈런' : r.bunt ? '잘 댔다' : r.solid > .6 ? '정타' : '맞혔다' : !fair ? '파울' : sw && r.type != id ? `${D.LHIT[id].n}으로 쳐 봐` : id == 'upper' ? '더 띄워야 한다' : '빗맞았다', r.dt == null ? '방망이를 공 높이에' : `${Math.abs(r.dt * 1000).toFixed(0)}ms ${r.early ? '빠름' : '늦음'} · ${Math.round(r.ev)}km/h`);
}
function lessonEnd() { const l = G.les, k = `${l.k}_${l.id}`, first = !D.S.les[k]; D.S.les[k] = 1; D.save(); setPh('over'); UI.go(() => { leave(); SC.open('prac', { from: l }, true); UI.confetti(first ? 80 : 30); Snd.ui('lv'); UI.note(`${l.k == 'h' ? D.LHIT[l.id].n : D.lp(l.id).n + (l.k == 'p' ? ' 던지기' : ' 보고 치기')} 수업을 끝냈어.`); }); }
// ---------- 홈런더비: 규칙과 점수는 derby.js, 여기서는 던지고 치고 세는 순서만
const DZW = .8, READY = 3.1, scr = v => { pv.copy(v).project(cam); return [(pv.x + 1) / 2 * U.W, (1 - pv.y) / 2 * 720]; }; // DZW: 놓기 이만큼 전부터 와인드업을 보여 준다
const dzBoard = () => { const z = G.dz; W.drawDerby({ t: Math.ceil(z.t), sc: z.sc, cb: z.cb, b: z.bonus, o: z.o, hr: z.hr, far: z.far, n: curB().n }); };
/** 시작 자막과 셋 세기. 카메라가 포수 뒤 높은 곳에서 타석으로 내려온다 */
function ready() { N.intro = null; N.hint = ''; G.tg = null; zone.visible = false; setPh('ready'); view = 'ready'; A.pcMode = 'idle'; cut(); W.crowd.cheer(.7, 4); Snd.cheer(.6, 4); Snd.play('drum', .7, 1, .1); }
function dzClock(dt) {
  if (!derby() || paused) return; const z = G.dz; if (ph == 'ready') { const n = Math.ceil((READY - pt) / .8); if (n < 4 && n != z.cd) { z.cd = n; Snd.play('drum', .5, 1.1 + (3 - n) * .12); Snd.tick(620 + (3 - n) * 130); } return; }
  if (z.bonus || z.over || ph == 'over') return; const a = Math.ceil(z.t); z.t = Math.max(0, z.t - dt); const b = Math.ceil(z.t); if (a == b) return; dzBoard(); if (b == 30 || b == 10) z.warn = { t: 0, s: `${b}초` }; if (b && b <= 10) { Snd.tick(b <= 3 ? 1240 : 930); Snd.play('heart', .5); N.beat = .7; } if (!b) Snd.play('organ', .5, 1.12);
}
const dzCut = () => { const z = G.dz; if (z.cb > 2) z.lost = { t: 0, n: z.cb }; z.cb = 0; };
/** 방망이에 안 맞은 공 */
function dzPass(r) { const z = G.dz; setPh('res'); G.wait = .3; z.n++; if (!r) return; z.sw++; dzCut(); z.say = { t: 0, a: '헛스윙', b: Math.abs(r.dt) > r.win ? r.early ? '빨랐다' : '늦었다' : '높이가 안 맞았다', c: '#ff9a62' }; Snd.play('gasp', .35); dzBoard(); }
/** 홈런은 크기와 상관없이 같은 시간에 날아가고, 아닌 타구는 바로 끊는다. 보너스 타임에는 끝까지 지켜본다 */
function dzHit(h, r) {
  const z = G.dz, p = G.play, long_ = z.bonus && !h.foul && r.la > 14 && h.dist > 85; z.n++; z.sw++; N.hint = ''; p.runs = []; p.shots = []; z.pop = null; z.say = null; z.tap = { t: 0, pure: r.pure && !h.foul, fit: r.fit, hr: h.hr }; G.rate = h.hr ? cl(h.t / 2.35, 1.15, 2.4) : long_ ? cl(h.t / 2.1, 1, 2.4) : 1.15;
  if (h.hr) { p.dec = h.t + .02; p.end = h.t + .34 * G.rate; const n = z.cb + 1; if (r.pure) { Snd.play('perfect', .7); post.flash = .2; } buzz([24, 30, 70]); Snd.cheer(Math.min(1, .7 + n * .04), 3.4); W.crowd.cheer(Math.min(1, .75 + n * .03), 4.5); if (h.dist >= DB.BIG || n % 5 == 0 || Math.random() < .2) Snd.call([[pick(h.dist >= DB.BIG ? ['h_big', 'h_big2', 'h_far', 'h_go6'] : ['h_go1', 'h_go4', 'h_go5', 'h_go7', 'h_mid']), .12]]); }
  else { p.dec = long_ ? h.t : .3; p.end = p.dec + (long_ ? .7 : .62); if (long_) { Snd.cheer(.6, 2); Snd.play('ooh', .5, 1, 1.4); } }
}
function dzSettle() {
  const z = G.dz, h = G.hit, r = h.r; G.settled = pt; if (h.hr) {
    z.cb++; if (z.bonus) z.bn++; W.park.flash([`${h.dist}m`, '홈런', `${z.cb}콤보`, '홈런'], 2.6, z.cb > 6 ? '#8a1050' : '#c8202c'); if (z.cb % 5 == 0) W.crowd.wave(); z.mx = Math.max(z.mx, z.cb); z.hr++; D.count('dhr', 1, 0); z.far = Math.max(z.far, h.dist); z.pure += r.pure; z.fit += r.fit; const q = DB.score(h.dist, r.pure, r.fit, z.cb), e = ball.position, k = 1 + Math.min(12, z.cb) * .055; z.sc += q.all; z.bump = 1; z.pop = { ...q, d: h.dist, n: z.cb, t: 0 }; UI.say(`${h.dist}미터 홈런, ${q.all}점`);
    FX.fire(e.x, Math.max(9, e.y + 6), e.z); FX.pop(e, 2.2); fw = Math.min(16, 2 + z.cb + (z.bonus ? 4 : 0)); shake = Math.min(.14, .03 + z.cb * .008 + (h.dist >= DB.BIG ? .05 : 0)); Snd.hit('firework', .9, panOf(e)); Snd.play('coin', .55, k); Snd.play('up', .32, k); if (z.cb % 5 == 0) { Snd.play('lv', .8, 1 + z.cb * .01); post.flash = .16; } if (h.dist >= DB.BIG) Snd.play('cd_hit4', .5); buzz(20);
  } else { dzCut(); if (z.bonus) { z.o++; Snd.play('stamp', 1, .85); shake = .04; } z.say = { t: 0, a: z.bonus ? `${z.o}아웃` : h.foul ? '파울' : h.dist > 95 && r.la > 14 ? '아깝다' : r.fit ? '빗맞았다' : `${DB.LANE[G.tg.k].n}으로 쳐 봐`, b: z.bonus || h.foul ? h.foul ? '파울' : `${Math.round(h.dist)}m` : r.dt == null ? '' : `${Math.abs(r.dt * 1000).toFixed(0)}ms ${r.early ? '빠름' : '늦음'}`, c: z.bonus ? '#ff7a6b' : '#d5deea' }; if (z.bonus) Snd.play('ooh', .5); }
  dzBoard();
}
function dzNext() {
  const z = G.dz; if (z.over) { VS.step(4); setPh('over'); UI.go(() => { leave(); SC.open('dend', DB.report(z), true); }); return; }
  const end = z.bonus && z.o >= DB.OUTS; if (!end && (z.bonus || z.t > 0)) return next(); // 시계가 0이어도 이미 던진 공까지는 친다
  G.play = G.hit = G.pitch = G.sw = G.tg = null; zone.visible = mark.visible = ret.visible = catcher.root.visible = false; N.tm = null; N.hint = ''; view = 'bat'; A.btMode = A.pcMode = 'idle'; cut(); setPh('res'); W.crowd.cheer(.95, 5); Snd.cheer(1, 4); z.pop = z.say = z.tap = null; if (end) { z.over = 1; G.wait = 1.7; fw = 14; Snd.play('organ', .6); Snd.play('reveal', .5); } else { z.bonus = 1; z.bt = 0; G.wait = 2.1; Snd.play('reveal', .7); Snd.play('drum', .8, 1, .05); Snd.tempo(1.07); } dzBoard();
}
function strikeout() { N.kT = 0; N.kMe = isP(); G.kb = G.sw ? .6 : .22; G.ks = Math.random() < .68 ? 'down' : 'sky'; G.kp = 0; Snd.play('stamp', 1, .9, .05); ump.call('k'); G.o++; box(1, 0); if (match()) { rbi({}, 'so'); BK.outs(G.bk, bc()); } roar(); if (!isP()) G.ep.ph = 0; if (isP()) { pm().k++; pm().xp += 4; G.tot.so++; pts(curP().id, 3); D.count('so'); G.ep.kr++; G.ep.cl++; if (curP().sk?.whitenight) G.ep.wn = 1; W.park.flash(['삼진', 'K', curP().sn, 'K'], 3, '#0b1a33'); W.crowd.cheer(.6, 3.5); post.zoom = .5; } Snd.cheer(isP() ? .7 : .15, 3); Snd.voice('v_so', .15); G.wait = G.kp ? 2.9 : 1.8; endAB(); }
/** 포효는 이닝을 끝내는 삼진에서만. 득점권이나 막판 접전을 넘겼으면 거의 늘, 경기를 끝냈으면 늘, 아니면 둘에 하나. 양 팀 투수가 똑같다 */
let roar_ = ''; function roar() {
  if (!match() || G.dm || G.o < 3) return; const d = Math.abs(G.score[0] - G.score[1]), men = G.bases[1] || G.bases[2], last = G.inn >= G.len, fin = last && d && G.score[G.half] < G.score[1 - G.half], hot = fin || men || last && d < 3; if (Math.random() > (fin ? 1 : hot ? .92 : .5)) return;
  const l = (hot ? ['roar', 'slam', 'upper', 'pump', 'smack'] : ['pump', 'sky', 'smack', 'upper']).filter(k => k != roar_), k = window.dbg?.roar || l[Math.random() * l.length | 0]; roar_ = k; G.fin = fin; G.kp = hot ? 2 : 1; G.kk = k; G.kv = { roar: Math.random() < .5 ? 'low' : 'face', slam: 'front', upper: Math.random() < .5 ? 'front' : 'low', pump: 'front', smack: Math.random() < .5 ? 'face' : 'front', sky: 'low' }[k];
}
function call(k, why = '', r) {
  let m, sub = why, g = ''; setPh('res'); G.wait = 1.25; const pi = G.pitch; logP(k); FX.dust(V(pi.cross.x, 0, -1.1), .25);
  if (k == 'ball') { G.b++; m = '볼'; if (!isP()) G.focus = Math.min(100, G.focus + 22 + curB().eye * 2 + (buffs(curB(), ctx({ take: 1 }), 1).foc || 0)); } else { G.s++; m = k == 'look' ? '스트라이크' : '헛스윙'; ump.call('strike'); g = 'x'; }
  sub = k != 'miss' || isP() ? `${pi.s.n} ${pi.kmh}km/h` : r ? `${why} · ${Math.abs(r.dt * 1000).toFixed(0)}ms ${r.early ? '빠름' : '늦음'} · ${pi.s.n}` : why;
  if (G.mode == 'trial') return trialStep(); if (les()) { G.b = G.s = 0; Snd.voice(k == 'ball' ? 'v_ball' : 'v_strike', .1); return lessonCall(k, sub, r); } if (!match()) { G.b = G.s = 0; Snd.voice(k == 'ball' ? 'v_ball' : 'v_strike', .1); toast(m, isP() ? `${sub} · 완성도 ${D.GRADE(pi.q)}` : sub, 1, isP() ? D.GRADE(pi.q) : g); return hud(); }
  if (G.s >= 3) { m = '삼진'; strikeout(); } else if (G.b >= 4) { m = '볼넷'; const f = walk(); G.wait = f ? 2.6 : 1.7; f ? Snd.call([['v_walk', .1], ['h_bb', .8]]) : Snd.voice('v_walk', .1); Snd.play('applause', .5, 1, .1); endAB(); } else Snd.voice(k == 'ball' ? 'v_ball' : 'v_strike', .1); toast(m, sub, 1.1, isP() == (k != 'ball') ? 'A' : 'C'); hud(); aftermath(k, why);
}
// ---------- 도루, 견제, 폭투, 낫아웃, 몸에 맞는 공
/** 도루 성공 확률. 주력 40이면 다섯에 하나, 50이면 절반이 안 되고, 70이면 열에 아홉. 포수 수비, 구종, 견제가 깎거나 더한다 */
const stealP = (i, kd) => cl(.45 + (G.bases[i].spd - 50) * .0225 - ((isP() ? G.fld : G.ofld)[7].v - 55) * .006 + (kd ? kd == 'fast' ? -.05 : .06 : 0) - (i ? .08 : 0) - (G.pks ? .12 : 0), .06, .95), pct = v => `성공 ${Math.round(v * 20) * 5}%`;
/** 뛸 수 있는 가장 앞선 주자의 자리. 없으면 -1 */
const thief = () => match() ? [1, 0].find(i => G.bases[i] && !G.bases[i + 1]) ?? -1 : -1, canSteal = () => match() && !isP() && (ph == 'wait' && !G.rdy || net() && ph == 'wind' && !G.stl && A.pc < rel() - .55) ? thief() : -1, canPick = () => match() && isP() && ph == 'sign' && !!G.bases[0] && !G.bases[1] && (G.pks || 0) < 2 && !G.press;
function order() { if (G.stl) { G.stl = null; Snd.ui('back'); return toast('도루 취소', '', .6); } const i = thief(), r = G.bases[i]; G.stl = { i }; Snd.ui('lock'); toast('기습 도루', `주력 ${Math.round(r.spd)} · ${pct(stealP(i))}`, 1, 'B'); if (ph == 'wind') { takeOff(); net().say('g', { i }); } }
/** 투수가 움직이기 시작하면 뛴다 */
function takeOff() { const r = G.bases[G.stl.i]; Object.assign(G.stl, { on: 1, t: 0, r: { from: G.stl.i + 1, to: G.stl.i + 2, t0: .16, t1: .16 + Y.per(r.spd) - .1, s: r.spd } }); Snd.play('gasp', .4); }
/** 상대 주자는 발이 빠를수록 자주 뛴다. 견제를 받으면 몸을 사린다 */
function aiSteal() { const i = thief(); G.stl = null; if (i < 0) return; const s = G.bases[i].spd, gap = G.score[0] - G.score[1], p = (.006 + Math.max(0, stealP(i) - .5) * .2) * (i ? .4 : 1) * (G.pks ? .5 : 1) * (Math.abs(gap) > 3 ? .3 : 1); if (Math.random() < p) { G.stl = { i }; takeOff(); toast('뛴다!', `${G.bases[i].sn} · 주력 ${s}`, .9, 'C'); } }
function sideplay(p, who) { G.hit = p.h; G.hit.who = who; G.play = p; G.caught = 1; G.said = 1; G.settled = 0; G.skip = 0; G.tr = []; G.stl = null; view = 'field'; G.snap = 1; W.drawClock(null); zone.visible = ret.visible = spin.visible = mark.visible = false; N.ringAt = null; catcher.root.visible = true; RN.forEach(q => { q.a.root.visible = false; }); setPh('field'); }
const posts = () => F.forEach(f => f.p.set(f.k ? f.x : 0, 0, f.k ? f.z : 16.6));
function pick1(R) { const nt = net(); G.pks = (G.pks || 0) + 1; posts(); const s = G.bases[0].spd, out = R ? !!R.o : Math.random() < (G.pks > 1 ? .05 : .08) + (60 - s) * .0006, sd = R ? num(R.s, 0, 4294967295) : nt ? NET.seed() : null; if (nt && !R) nt.say('k', { o: out ? 1 : 0, s: sd }); if (A.pcMode == 'back') A.pc = .05; A.pcMode = 'idle'; sideplay(NET.seeded(sd, () => Y.pickoff({ bases: G.bases, out }, F))); }
/** 헛스윙이나 볼 뒤에 이어지는 일을 정한다. st 도루, dr 낫아웃, wi 폭투 */
function fate(k) {
  const g = G.stl?.on ? G.stl : null, pi = G.pitch, b = G.bases, def = (isP() ? G.fld : G.ofld)[7].v, kd = pi.s.kind; if (G.b >= 4 || G.o >= 3) return; const K = G.abOver, s = net() ? NET.seed() : null;
  if (g) return { t: 'st', i: g.i, ok: Math.random() < stealP(g.i, kd), gain: Y.gained(g.r, g.t), s };
  if (K && k == 'miss' && pi.cross.y < .3 && !b[0]) return { t: 'dr', ok: Math.random() < .08 + ((isP() ? aiB() : curB()).spd - 50) * .002, s };
  if (!K && b.some(Boolean) && (pi.cross.y < .24 || Math.abs(pi.cross.x) > .5) && Math.random() < ((pi.id == 'fork' || pi.id == 'knuckle') ? .3 : .16) * cl(1.4 - (def - 40) * .016, .5, 1.5)) return { t: 'wi', s };
}
function aftermath(k, why) {
  const nt = net(), b = G.bases, f = nt && isP() ? nt.has('r')?.f : fate(k); if (nt && !isP()) nt.say('r', { c: k, w: why, f }); G.stl = null; if (!f) return; const sd = nt ? num(f.s, 0, 4294967295) : null, ok = !!f.ok; posts();
  if (f.t == 'st') { const i = num(f.i, 0, 1), r = b[i]; if (r) sideplay(NET.seeded(sd, () => Y.steal({ i, ok, gain: num(f.gain, 0, 27), bases: b, left: batter.side < 0 }, F)), r); }
  else if (f.t == 'dr') { const who = isP() ? aiB() : curB(); sideplay(NET.seeded(sd, () => Y.dropped({ bases: b, spd: who.spd, ok }, F)), who); }
  else if (f.t == 'wi') sideplay(NET.seeded(sd, () => Y.wild({ bases: b }, F, G.pitch.cross)));
}
function plunk() { if (net() && !isP()) net().say('r', { c: 'hbp' }); logP('ball'); setPh('res'); G.wait = 1.9; G.stl = null; Snd.hit('bdirt', .8); Snd.play('gasp', .7); shake = .03; FX.pop(G.pitch.cross, .8); toast('몸에 맞는 공', '타자 1루로', 1.5, isP() ? 'C' : 'A'); if (walk('hbp')) Snd.call([['h_bb', .7]]); endAB(); hud(); }
function settleSide() {
  const p = G.play, h = G.hit, me = isP(); G.settled = pt; if (h.sp == 'steal') BK.steal(G.bk, bc(), h.who.id, !p.outs); let good = h.sp == 'steal' ? !p.outs != me : h.sp == 'pick' ? me : h.sp == 'wild' ? !me : !p.bases[0] == me; if (h.sp == 'drop' && p.bases[0]) { G.o--; } moveBases(p); ump.call(p.outs || h.sp == 'drop' && !p.bases[0] ? 'out' : 'safe');
  if (p.outs) { G.o += p.outs; if (me) { D.count('out', p.outs); pts(curP().id, p.outs); } W.crowd.cheer(.6, 3); Snd.cheer(.5, 2.5); Snd.voice('v_out', .1); } else if (h.sp == 'steal') { Snd.voice('v_safe', .1); if (!me) pts(h.who.id, 1); W.crowd.cheer(.7, 3.5); Snd.cheer(.6, 3); } if (p.score) run(p.score, p.how); if (h.sp == 'drop' && p.bases[0]) BK.alive(G.bk, { ...bc(), bat: h.who.id }); BK.outs(G.bk, bc());
  toast(p.how, p.score && h.sp != 'wild' ? `${p.sub} · ${p.score}점` : p.sub, 1.4, good ? 'S' : 'C'); if (G.o >= 3 && !G.abOver) { G.abOver = true; G.keepB = 1; } hud(); // 타석 도중 이닝이 끝나면 그 타자가 다음 회 선두로 나온다
}
/** 피치클락 위반은 투수에게만 있다: 볼 하나. 타자는 준비를 안 해도 벌이 없고, 시간이 되면 투수가 그냥 던진다(공 없이 스트라이크가 오르는 일이 없게) */
function violate() {
  if (net() && isP()) net().say('x', { b: 0 }); G.pitch = null; G.press = null; ret.visible = false; N.ringAt = null; A.pcMode = 'idle'; setPh('res'); G.wait = 2; let m = '피치클락 위반', sub = '시간 초과 · 볼 하나'; Snd.bad();
  if (++G.b >= 4) { m = '볼넷'; sub = '피치클락 위반'; walk(); endAB(); } toast(m, sub, 1.7, 'D'); hud();
}
function runClock(dt) { const nt = net(); if (!match() || G.dm || N.inn || N.pen && !nt || !['sign', 'wait'].includes(ph) || nt && (!nt.has('i') || nt.lost)) return; G.clk -= dt; const n = Math.max(0, Math.ceil(G.clk)), lim = isP() || nt ? 0 : 8, warn = n - lim <= 5 && !G.rdy; if (n !== G.clkN) { G.clkN = n; W.drawClock(n, warn); if (warn && n > lim) Snd.tick(n - lim <= 3 ? 1180 : 880); } if (nt) { if (isP() && G.clk <= 0) violate(); return; } if (isP()) { if (G.clk <= 0) violate(); } else if (G.clk <= lim && !G.rdy) { G.rdy = pt; flash('투수가 던진다'); } }
function trialStep() { const ok = G.cmd.acc >= .82 && (G.rel?.acc ?? 0) >= .66; G.tn = (G.tn || 0) + 1; if (ok) G.tk = (G.tk || 0) + 1; toast(ok ? '성공' : '실패', `커맨드 ${D.GRADE(G.cmd.acc)} · 릴리스 ${D.GRADE(G.rel?.acc ?? 0)} · ${G.tk || 0}/${G.tn}`, 1.2, ok ? 'S' : 'D'); G.b = G.s = 0; G.wait = 1.3; hud(); }
/** 볼넷. 밀어내기로 점수가 나면 1 */
function walk(k = 'bb') { const b = G.bases, w = isP() ? aiB() : curB(); let f = 0; if (match()) BK.pa(G.bk, bc(), k, { on: 1, rbi: b[0] && b[1] && b[2] ? 1 : 0 }); if (b[0]) { if (b[1]) { if (b[2]) { G.sc = [b[2].id]; run(1, k == 'hbp' ? '밀어내기 사구' : '밀어내기 볼넷'); f = 1; } b[2] = b[1]; } b[1] = b[0]; } b[0] = w; if (!isP()) pts(w.id, 1); return f; }
function run(n, how) { W.yard.folk.cheer(G.half ? 0 : 1, 2.4 + n * .8); if (match()) BK.runs(G.bk, bc(), n, G.sc, how); if (G.half == 1) { G.fq.r += n; G.fq.ri += n; fw = Math.max(fw, 2 + n * 2); Snd.play('lv', .55, 1, .5); } Snd.cheer(.6, 3); W.crowd.cheer(.9, 5); if (G.half) W.park.flash(G.hit?.hr ? ['홈런', `${n}점`, '넘어갔다', `${n}점`] : ['득점', `${n}점`, '블레이즈', `${n}점`], 5); G.score[G.half] += n; G.line[G.half][G.inn - 1] = (G.line[G.half][G.inn - 1] || 0) + n; if (G.half == 1) D.count('run', n); }
/** 플레이 대본의 주자 이동을 실제 선수로 옮긴다 */
function moveBases(p) { const o = G.bases, n = [0, 0, 0]; G.sc = p.runs.filter(r => r.to == 4 && !r.out && (r.bat || r.from && o[r.from - 1])).sort((a, b) => b.from - a.from).map(r => (r.bat ? G.hit.who : o[r.from - 1]).id); G.fo = p.runs.find(r => r.out && !r.bat && o[r.from - 1]); if (G.fo) G.fo = o[G.fo.from - 1].id; for (const r of p.runs) if (r.to < 4 && r.to > 0 && !r.out && p.bases[r.to - 1]) n[r.to - 1] = r.bat ? G.hit.who : o[r.from - 1]; p.bases.forEach((x, i) => { if (x && !n[i]) n[i] = G.hit.who; }); G.bases = n; }
/** 플레이 결과를 점수판에 반영 (공이 잡히거나 주자가 살아난 순간) */
function settle() {
  if (derby()) return dzSettle(); if (G.hit.sp) return settleSide(); const h = G.hit, r = h.r, me = isP(), p = G.play, who = h.who; G.settled = pt; let m, sub = '', good = false;
  if (h.foul && !h.out) { m = '파울'; ump.call('foul'); Snd.voice('v_foul'); if (h.dist > 60 && !me) Snd.play('ooh', .45); if (G.s < 2 || r.bunt) G.s++; if (!me) G.focus = Math.min(100, G.focus + 10); if (G.s >= 3 && match()) { G.o++; box(1, 0); rbi({}, 'so'); BK.outs(G.bk, bc()); m = '쓰리번트 아웃'; endAB(); } }
  else if (h.out) { const fc = !p.outs; ump.call(fc ? 'safe' : 'out'); m = p.how; sub = p.sub || ''; if (h.sup && /^(직선타|뜬공|내야 뜬공|땅볼)$/.test(m)) { sub = `${m} · ${sub}`; m = '슈퍼 캐치'; } const sac = /희생/.test(m); if (match()) { G.o += p.outs; moveBases(p); rbi({ rbi: p.score && G.o < 3 && p.outs < 2 ? p.score : 0, on: p.bases.some((x, i) => x && G.bases[i] == who), fo: G.fo }, sac || fc && r.bunt ? 'sac' : 'out'); if (p.score && G.o < 3) { run(p.score, p.how); sub += `${sub ? ' · ' : ''}${p.score}점`; if (!me) pts(who.id, p.score * 2); } if (me) { pm().xp += 2; pts(curP().id, p.outs); D.count('out', p.outs); } box(sac || fc && r.bunt ? 0 : 1, 0); if (me) { G.ep.kr = 0; G.ep.cl = fc ? 0 : G.ep.cl + 1; } else G.ep.ph = 0; endAB(); } W.crowd.cheer(p.outs > 1 ? .8 : .4, 3); if (p.outs > 1) Snd.cheer(.7, 3); if (!G.said) Snd.voice(p.outs > 1 ? 'v_dp' : fc ? 'v_safe' : 'v_out'); good = sac || p.adv || fc ? !me : me; }
  else {
    const n = h.bases; ump.call('safe'); m = h.hr ? G.dm ? '끝내기 만루홈런' : '홈런' : p.how || (h.k == null ? '인정 2루타' : '안타'); if (h.hr) { sub = `비거리 ${h.dist}m`; if (!me || !match()) { fw = 14; Snd.play('organ', .5, 1.06, 3.4); post.flash = .12; } } else if (!G.said && (r.bunt || h.k < 5)) Snd.voice('v_safe'); good = !me;
    if (match()) { moveBases(p); rbi({ n, rbi: p.score || 0, on: n < 4 }, 'hit'); G.o += p.outs; if (p.outs) { ump.call('out'); if (me) { D.count('out', p.outs); pts(curP().id, p.outs); W.crowd.cheer(.7, 3); } } if (p.sub) sub += (sub ? ' · ' : '') + p.sub; if (p.score) { run(p.score, h.hr ? '홈런' : n > 1 ? `${n}루타` : '적시타'); sub += `${sub ? ' · ' : ''}${p.score}점`; } box(1, 1, h.hr ? 1 : 0); if (me) { G.ep.kr = G.ep.cl = 0;  pm().h++; pts(curP().id, -1); } else { G.ep.ph = 1; const s = bm(r.type); s.h++; if (n > 1) s.x++; if (n > 3) { s.hr++; G.tot.hr++; D.count('hr'); } G.tot.h++; D.count('hit'); pts(who.id, [0, 2, 3, 4, 5][n] + (p.score || 0) * 2); s.xp += [0, 5, 8, 10, 13][n]; } endAB(); }
  }
  if (match() && !(h.foul && !h.out)) BK.outs(G.bk, bc());
  if (!me && !h.foul && h.out && r.solid > .7 && match()) bm(r.type).xp += 2; if (!match()) { G.b = G.s = 0; if (G.mode == 'bat') G.pr = [(G.pr?.[0] || 0) + (h.foul && !h.out ? 0 : 1), (G.pr?.[1] || 0) + (!h.foul && !h.out ? 1 : 0), Math.max(G.pr?.[2] || 0, h.foul ? 0 : h.dist)]; }
  if (les()) return lessonHit(h); if (h.hr && G.hs) { if (bot() && G.inn >= G.len && G.score[G.half] > G.score[1 - G.half]) G.hs.go = '끝내기'; W.lights(me ? G.foe.c : UI.C.red, G.hs.n > 3 || G.hs.go ? 4.6 : 3.2); if (G.hs.n > 3) W.crowd.wave(); } else toast(m, sub, h.hr ? 2.2 : 1.4, h.foul && !h.out ? '' : good ? 'S' : 'C'); hud();
}
function endAB() { G.abOver = true; }
/** 긴장과 응원: 풀카운트 심장 소리, 2스트라이크 박수, 타석 사이 오르간 */
let beat = 0, clapT = 0; function mood(dt) {
  if (!match() || !['sign', 'wait', 'wind'].includes(ph)) return; const hot = G.s == 2 && G.b == 3 || G.inn >= G.len && G.o == 2 && Math.abs(G.score[0] - G.score[1]) < 2 && scoring(); if (hot && (beat -= dt) < 0) { beat = .95; Snd.play('heart', .75); N.beat = 1; }
  if ((clapT -= dt) < 0) { clapT = 5; if (isP() && G.s == 2) { Snd.play('claps', .42, .97 + Math.random() * .06); W.crowd.cheer(.22, 3); } }
}
function advanceGame() {
  if (G.dm && G.abOver) { G.wait = 1e9; return; }
  if (derby()) return dzNext();
  if (G.mode == 'trial' && G.tn >= 10) return trialEnd(); if (G.lend) return lessonEnd();
  if (match() && !G.abOver && bot() && G.inn >= G.len && G.score[G.half] > G.score[1 - G.half]) return finish();
  if (match() && G.abOver) {
    G.abOver = false; G.shown = {}; G.pks = 0;  G.b = G.s = 0; G.prev = []; G.plog = []; G.lead = 0; if (Math.random() < .3 && !G.useOrg) Snd.play('organ', .32, 1, .5); if (G.keepB) G.keepB = 0; else if (isP()) G.ai++; else G.bi++;
    const last = G.inn >= G.len, up = G.score[G.half], dn = G.score[1 - G.half]; if (bot() && last && up > dn) return finish();
    if (G.o >= 3) { G.line[G.half][G.inn - 1] ??= 0; BK.outs(G.bk, bc(), 1); if (last && (bot() ? up != dn : dn > up)) return finish(); if (bot()) G.inn++; G.half ^= 1; G.o = 0; G.ep.wn = G.ep.ph = G.fq.ri = 0; const ex = G.inn > G.len; G.bases = [0, 0, 0]; if (ex) { G.bases[1] = isP() ? G.foe.men[(G.ai + 8) % 9] : G.nine[(G.bi + 8) % 9]; BK.ghost(G.bk, G.half, G.bases[1].id); } // 연장은 무사 2루에서 시작해 반드시 승부가 난다
      G.lead = 1; G.focus = Math.min(G.focus, 60); const nw = G.half && foeCall(1), st7 = long() && G.half && G.inn == 7; keep(); UI.go(() => { if (!G) return; dress(); next(true); introB(); innCard(ex ? '연장 · 무사 2루에서 시작' : st7 ? '스트레치 타임' : G.half ? net() ? '방향 + A로 스윙' : '준비 동작부터' : '커맨드부터'); if (st7) { W.crowd.wave(); W.crowd.cheer(.8, 6); Snd.cheer(.5, 4); Snd.play('claps', .5, 1, 1.2); } if (nw) foeNew(); }); setPh('over'); return; }
    const nw = !isP() && foeCall(0); if (nw) setPitcher(pitcher, 'away', aiP(), RUBBER, MOUND); keep(); next(); introB(); if (nw) foeNew(); return;
  }
  next();
}
// ---------- 경기 끝 / 성장
/** 이번 경기에서 쌓은 구종 숙련을 투수 카드에 새긴다 */
function growP() { const me = curP(), o = D.S.own[me.id]; for (const [id, m] of Object.entries(G.ms.p)) if (o.m[id]) lift('p', o.m[id], m, `${me.n} ${P.spec(id, me.fb).n}`); o.so += Object.values(G.ms.p).reduce((a, m) => a + m.k, 0); o.x++; G.ms.p = {}; }
function lift(k, s, m, n) { const a = s.lv; D.addXp(k, s, m.xp); const w = D.tryWall(k, s, m); if (w) G.grow.push(`${n} 벽을 넘었다 · 숙련 ${s.lv}`); else if (s.lv > a) G.grow.push(`${n} 숙련 ${a} → ${s.lv}`); }
function finish(w) {
  VS.step(4);
  const [a, h] = G.score, win = w ?? h > a, me = curP(); pitOut(); wipe(); growP(); G.nine.forEach((b, i) => { const o = D.S.own[b.id]; for (const [t, m] of Object.entries(G.ms.b[i])) { o.h += m.h; o.hr += m.hr; lift('b', o.m[t], m, `${b.n} ${D.SWING[t].n}`); } });
  const wt = i => (G.pts[i] || 0) * (G.len > 3 && D.base(i).k == 'p' ? .5 : 1), top = Object.keys(G.pts).filter(i => D.S.own[i]).sort((x, y) => wt(y) - wt(x)); // 긴 경기는 투수 점수가 저절로 쌓이므로 절반만 본다
  const sum = (l, k) => l.reduce((s, q) => s + q[k], 0), ip = o => `${o > 2 || !(o % 3) ? o / 3 | 0 : ''}${o % 3 ? ` ${o % 3}/3` : ''}`.trim() + '이닝', row = (n, l) => [n, `${ip(sum(l, 'o'))} · 삼진 ${sum(l, 'so')} · 실점 ${sum(l, 'r')}${l.length > 1 ? '' : ` · 체력 ${Math.round(l[0].e * 100)}%`}`], [p1, ...pn] = G.pl, log = [row(D.base(p1.id).sn, [p1])]; if (pn.length) log.push(row(pn.length > 1 ? `불펜 ${pn.length}명` : D.base(pn[0].id).sn, pn));
  G.nine.filter(b => G.box['m' + b.id]?.h).sort((x, y) => wt(y.id) - wt(x.id)).forEach(b => { const x = G.box['m' + b.id]; log.push([b.sn, `${x.ab}타수 ${x.h}안타${x.hr ? ` ${x.hr}홈런` : ''}`]); });
  const rep = G.foe.fr ? D.reportFr(win, G.foe.fr) : D.report(win, { ...G.tot, ra: a, len: G.len, arms: arms() }); SC.X.arg = null; const res = { win, score: G.score, line: G.line, opp: G.foe, mvp: { id: top[0] || me.id }, bk: BK.sheet(G.bk, win ? 1 : 0, G.len, { m: G.nine.map(b => [b.id, b.pos]), o: G.foe.men.map(b => [b.id, b.pos]) }), inn: G.inn, len: G.len, vis: G.vis ? 1 : 0, rep, grow: G.grow, net: G.net ? 1 : 0 }; W.crowd.cheer(win ? .9 : .05, 9); if (win) fw = 10; setPh('over'); N.toast = null; UI.go(() => { leave(); SC.open('result', res, true); });
}
function trialEnd() { const ok = (G.tk || 0) >= 8, id = G.pid, n = D.PITCH[G.trial].n, k = G.tk || 0; if (ok) D.S.own[id].m[G.trial] = { lv: 0, xp: 0, open: 0 }; D.save(); setPh('over'); UI.go(() => { leave(); SC.SCR.card.tab = 2; SC.open('card', { id }, true); if (ok) { UI.confetti(80); Snd.ui('up'); } UI.note(ok ? `${josa(n, '을', '를')} 익혔어. 이제 실전에서 키워 봐.` : `10구 중 ${k}구 성공 · 8구 필요`); }); }
/** 경기장을 비우고 메뉴 뒤 풍경으로 */
function leave() { G = null; D.mute.f = 0; ph = 'menu'; view = 'menu'; paused = false; sure = 0; I.mode.play = false; Snd.field(0); zone.visible = ret.visible = spin.visible = mark.visible = false; trail.forEach(t => t.visible = false); catcher.root.visible = batter.root.visible = false; RN.forEach(q => { q.a.root.visible = false; q.w = null; }); W.drawClock(null); idleField(); show(); cut(); }
function idleField() { F.forEach(f => { if (f.k && f.k != 8) { const m = D.S.nine.find(x => x[1] == D.POSN[f.k - 1]); const b = D.base(m[0]); f.a.setPlayer('home', { ...b, name: b.sn }); f.p.set(f.x, 0, f.z); f.a.standAt(f.x, f.z, Math.atan2(-f.x, -f.z), 0); f.a.root.visible = true; } }); }
function show() { setPitcher(pitcher, 'home', D.mine(D.starter()), RUBBER, MOUND); A.pc = 0; pitcher.root.visible = true; ball.visible = true; W.mood(D.S.lg.tier); W.crowd.fall(!!D.S.lg.ps); W.away = D.nextOpp().en; W.drawBoard({ msg: D.gameN() }); }
// ---------- 카메라
const glow = new T.PointLight('#fff0dc', 0, 5, 1.6); scene.add(glow);
function camFor() {
  if (view == 'menu') { const a = performance.now() / 9000; return [V(-2.5 + Math.sin(a) * .5, 1.35, RUBBER - 4.9), V(-.95, 1.28, RUBBER - .3), 32]; }
  if (view == 'ready') { const u = T.MathUtils.smoothstep(pt, .25, READY - .35), s = batter.side; return [V(lerp(-1.6, -.28 * s, u), lerp(9.5, 1.52, u), lerp(-16.5, -3.15, u)), V(lerp(0, .08 * s, u), lerp(13, .62, u), lerp(96, 8, u)), lerp(50, 42, u)]; }
  if (view == 'intro' && introA()) { // 소개하는 선수를 가까이
    const q = introA(), I_ = G.ip, u = Math.min(1, I_.t / LU.LEN[I_.l[I_.i]]), h = q.wp('Head'), f = q == batter ? V(-.55 * batter.side, 0, 1) : q == pitcher ? V(.3, 0, -1) : V(-I_.f.x, 0, -I_.f.z).normalize().add(V(.25, 0, 0)); f.normalize(); const s = V(f.z, 0, -f.x);
    if (q != pitcher) { const D_ = 3.5 - u * .22, fv = 25, hw = D_ * Math.tan(fv * Math.PI / 360) * cam.aspect; h.y -= .36; return [h.clone().addScaledVector(f, D_).addScaledVector(s, .2 - u * .16).add(V(0, .05, 0)), h.clone().addScaledVector(s, hw * .58), fv]; } // 선수는 화면 왼쪽에, 오른쪽은 타순판 자리
    h.y += .06;
    return [h.clone().addScaledVector(f, 2.0 - u * .14).addScaledVector(s, .55 - u * .22).add(V(0, -.12, 0)), h.clone().addScaledVector(s, -.16).add(V(0, -.03, 0)), 20];
  }
  if (view == 'intro') { const u = T.MathUtils.smoothstep(G?.ip?.t ?? pt, 0, 3.2); return [V(lerp(46, -3, u), lerp(24, 2.4, u), lerp(70, 27, u)), V(0, lerp(3, 1.1, u), lerp(12, 4, u)), lerp(46, 24, u)]; }
  if ((view == 'pit' || view == 'bat') && G?.kc) { const h = pitcher.wp('Hips'), k = pitcher.mir ? -1 : 1, u = T.MathUtils.smoothstep(pt, G.kc, G.kc + 1.5), c = (x, y, z, X, Y, f) => [V((h.x + x) * k, y, h.z + z), V((h.x + X) * k, Y, h.z), f];
    if (G.kv == 'low') return c(-1.05 + .5 * u, .72, -2.9 + .15 * u, .12, 1.56, 33 - 2 * u); if (G.kv == 'face') return c(-.62 + .2 * u, 1.7, -2.9 + .4 * u, .06, 1.64, 21); return c(-.8, 1.55, -3.3 + .35 * u, .16, 1.5, 26); }
  if (view == 'pit') return ph == 'wind' ? [V(-1.12, 2.62, 30), V(.10, .72, 0), 6.6] : ['fly', 'res'].includes(ph) ? [V(-1.12, 2.62, 30), V(.06, .78, 0), 8.2] : [V(-1.12, 2.62, 30), V(-.02, .92, 0), 11.6];
  if (view == 'bat') return [V(-.28 * batter.side, 1.52, -3.15), V(.08 * batter.side, .62, 8), 42];
  if (G?.play) { if (ph == 'field') G.ft = pt; const s = HS.shot(G.ft, ball.position) ?? Y.shot(G.play, G.ft, F, ball.position), k = s?.key || (G.play.trot && G.ft > G.play.trot ? 'trot' : ''); if (k !== (G.shk || '')) { G.shk = k; G.snap = 1; } if (s) return [s.at, s.to, s.fov * (cam.aspect < 1.6 ? 1.1 : 1), s.k]; }
  const f = G?.play ? Y.focus(G.play, G.ft, F, ball.position) : { c: ball.position.clone(), w: 14 }, c = f.c, d = Math.hypot(c.x, c.z), at = f.cut ? V(c.x * .2 - 4, 4.5, c.z * .35 - 9) : V(c.x * .12, 6 + Math.min(17, d * .17), -11 + Math.min(34, d * .27)), D_ = at.distanceTo(c), h = f.w / Math.min(1.75, cam.aspect) * .98; return [at, c.add(V(0, .3, 0)), cl(Math.atan(h / 2 / D_) * 360 / Math.PI, 6, 50)];
}
// ---------- 발자국, 바운드: 흙과 잔디가 다르게 반응한다
const near = p => cl(1.15 - Math.hypot(p.x - camL.x, p.z - camL.z) / 22, 0, 1), panOf = p => { pv.copy(p).project(cam); return cl(pv.x * .7, -.8, .8); };
function foot(o, ph_, p, yaw) { const n = Math.floor(ph_ * 2); if (o.stp === n) return; o.stp = n; const s = n % 2 ? .11 : -.11, q = V(p.x + Math.cos(yaw) * s, 0, p.z - Math.sin(yaw) * s), d = dirtAt(q.x, q.z) > 0, v = near(q); if (d) { W.marks.step(q.x, q.z, yaw, .42); FX.dust(q, .16); Snd.step('step', v * v * .25, panOf(q)); } else { FX.grass(q, .28); Snd.step('grass', v * v * .19, panOf(q)); } }
function bounce(p, v, dir) { const d = dirtAt(p.x, p.z) > 0, k = cl(v / 14, .25, 1.2); if (d) { FX.dust(p, .5 + k, dir); FX.ring(p, .5 * k); W.marks.soft(p.x, p.z, .16 + .1 * k, .7); } else FX.grass(p, .8 + k, dir); Snd.hit(d ? 'bdirt' : 'bgrass', cl(k, .2, 1) * Math.max(.35, near(p)), panOf(p), .05); }
// ---------- 매 프레임
/** 느린 화면·멈춘 화면이 끝나고 진짜 타구가 출발하는 순간 */
function hrGo() { stop = .1; G.snap = 1; post.flash = .16; post.zoom = 1.1; shake = .1; Snd.crack(1, 1); FX.spark(G.pitch.cross, 1.2); buzz([18, 30, 60]); Snd.cheer(1, 6); W.crowd.cheer(.95, 7); }
/** 홈런이 확정된 뒤의 잔치: 조명 쇼와 꽃가루 */
function hrParty(dt) { W.lightsTick(paused ? 0 : dt); if (paused || !G?.hs || ph != 'field' || !G.settled || (G.hs.pa = (G.hs.pa || 0) - dt) > 0) return; G.hs.pa = .12; if (G.play.trot && pt > G.play.trot - .3) { const b = batter.root.visible ? batter.b.Hips.getWorldPosition(pv2) : null; if (b) FX.paper(b.x, 5.5, b.z, 5, 9); } }
let last = I.now(), fpsN = 0, fpsT = 0, rt = 0; const pv = V(), pv2 = V();
/** 화면이 굳었던 시간은 타이밍 판정에서 뺀다. 굳기 전에 누른 스윙은 공과 함께 밀고, 굳은 뒤에 누른 것은 그대로 둔다 */
function thaw(d) { G.pitch.t0 += d; if (G.sw?.at < last) G.sw.at += d; if (A.hitAt) A.hitAt += d; }
function frame() {
  requestAnimationFrame(frame); const n = I.now(), dt = Math.min(.2, n - last); if (n - last > .2 && ph == 'fly' && !paused && !isP() && G?.pitch) thaw(n - last - dt); last = n; const live = view != 'menu' || ['home', 'result', 'load', 'play', 'dend'].includes(SC.X.cur);
  if (net()) netTick(); if (G?.hold && stop <= 0 && (ph != 'field' || pt > .17 || HS.pre())) { G.hold = 0; view = 'field'; G.snap = 1; catcher.root.visible = true; } if (!paused) { let d = dt; if (stop > 0) { stop0 = Math.max(stop0, stop); stop -= dt; const k = 1 - Math.max(0, stop) / stop0; if (stop <= 0) stop0 = 0; d = dt * (.07 + .93 * k * k); } else if (G?.dm?.wp && ph == 'fly') d = dt * .42; else if (G?.dm && ph == 'fly' && G.s > 1 && !G.sw) d = DR.freeze(G, pt, dt); else if (ph == 'field' && derby()) d = dt * G.rate; else if (ph == 'field' && !G.settled && net()?.ahead()) d = dt * 2.5; if (stop <= 0 && HS.pre()) { d = 0; if (HS.run(net()?.ahead() ? dt * 2.5 : dt)) hrGo(); } else step(d); runClock(dt); dzClock(dt); FX.tick(d); W.marks.tick(n); W.lawn.t.value = n; W.net.opacity = lerp(W.net.opacity, .34, 1 - Math.exp(-dt * 5)); if (fw > 0 && (rt -= dt) < 0) { rt = derby() ? .09 + Math.random() * .12 : .22 + Math.random() * .3; fw--; const x = rand(-60, 60); FX.fire(x, rand(34, 62), rand(118, 160)); Snd.hit('firework', .7, -x / 90, .1, .18); } }
  if (G?.hold && view == 'bat') catcher.root.visible = false; // 타석 화면이 이어지는 동안 포수 머리가 공을 가리지 않게
  post.tick(dt); const cu = introA(); glow.intensity = cu ? cu == pitcher ? 2.6 : 4.6 : 0; if (cu) { const q = cu; glow.position.copy(camP).add(V(.3, .35, 0)); q.enter(); const h = q.wp('Head'), d = camP.clone(); if (q.mir) d.x *= -1; d.sub(h); q.crane(q.wq('Head').slerp(new T.Quaternion().setFromEuler(new T.Euler(-Math.atan2(d.y, Math.hypot(d.x, d.z)) + .04, Math.atan2(d.x, d.z), 0, 'YXZ')), .86), 1.34); q.exit(); }
  if (live) {
    hrParty(dt); W.yard.hold = ph == 'wind' || ph == 'fly'; { const k = ph == 'field' ? G?.hit?.k ?? -1 : -1, f = k >= 0 && F[k]; W.yard.folk.u.uE.value.set(f ? f.p.x : 0, f ? f.p.z : 900); } W.crowd.tick(dt, performance.now() / 1000, view == 'pit' ? 1 : view == 'field' ? .45 : .75); const c = camFor(), k = view == 'field' ? 1 - Math.exp(-dt * (c[3] || 6.5)) : 1 - Math.exp(-dt * 9); if (view == 'field' && (ph == 'field' && pt < .04 || G?.snap)) { if (G) G.snap = 0; camP.copy(c[0]); camL.copy(c[1]); camF = c[2]; } if (!paused) { camP.lerp(c[0], k); camL.lerp(c[1], k); camF = lerp(camF, c[2] - 5 * (G?.dm?.fz || 0), k); }
    { const q = W.key.target.position; if (view == 'field') q.set(camL.x, 0, camL.z); else q.set(0, 0, 9); W.key.position.set(q.x - 14, 26, q.z - 3); }
    shake *= Math.exp(-dt * 9); cam.position.copy(camP).add(V(P.gauss() * shake, P.gauss() * shake, 0)); cam.lookAt(camL); if (Math.abs(cam.fov - camF) > .01) { cam.fov = camF; cam.updateProjectionMatrix(); }
    ball.scale.setScalar(view == 'field' ? Math.max(1, cam.position.distanceTo(ball.position) * Math.tan(cam.fov * Math.PI / 360) * (G?.play && G.hit?.k != null && ph == 'field' && pt > G.hit.t ? .24 : .30)) : view == 'pit' && ph == 'fly' ? 1.5 : 1); cam.updateMatrixWorld(); { const z = HS.chase(); ribbon.z = z ? .34 : 1; if (z) ball.scale.multiplyScalar(1.7); } ribbon.draw(G?.tr); ret.quaternion.copy(cam.quaternion); spin.quaternion.copy(cam.quaternion); mark.quaternion.copy(cam.quaternion); if (!window.dbg?.fast) DR.tv.on ? DR.render(R, post, scene, cam, dt) : post.render(scene, cam, dt);
    if (isP() && G.rp && ph == 'wind') { cam.updateMatrixWorld(); const at = v => { pv.copy(v).project(cam); return [(pv.x + 1) / 2 * U.W, (1 - pv.y) / 2 * 720]; }; N.ringAt = at(G.rp); } else N.ringAt = null;
    if (derby()) { G.at2 = null; if (G.tg && ['wait', 'wind', 'fly'].includes(ph)) { const p = scr(pv2.set(G.tg.x, G.tg.y, G.tg.z)), z = scr(pv2.set(G.tg.x, G.tg.y + .1, G.tg.z)); G.at2 = [p[0], p[1], Math.abs(p[1] - z[1]) / .1]; } }
  }
  if (G) W.yard.folk.shoot(R); DR.tick(dt); if (!window.dbg?.noui) { UI.begin(n, dt); SC.X.kb = 0; if (DR.tv.on) DR.caption(dreamEnd); else if (G) { if (M.paused || !HS.clean(ph, pt)) HUD.draw(M, dt); HS.draw(M, dt); } else SC.draw(dt); I.mode.show = SC.X.kb; DR.white(dt); if (SC.X.cur != 'load') { KB.lostNote(U.W); UP.draw(G, calm() && !SC.X.modal && !LG.shown() && SC.X.cur == 'home'); } UI.end(); }
  fpsN++; fpsT += dt; if (fpsT > 4) { if (G) M.fps = Math.round(fpsN / fpsT); if (fpsN / fpsT < 28 && scale > .5 && live && !window.dbg) { scale *= .8; size(); } fpsN = fpsT = 0; }
}
/** 상대 투수의 팔 빠르기. 상대가 공을 놓는 순간에 내 화면의 손도 맞춘다 */
const windNet = () => { const q = net(), d = rel() - A.pc; if (q.has('p')) { G.wr ??= d < .3 ? 0 : 1.5; return G.wr || cl(d / .05, 1.2, 5); } /* 이미 던져 둔 공이면 와인드업부터 보여 준다 */ return q.has('v') ? 1.2 : A.pc > relT() ? HANG : 1; };
function step(dt) {
  ribbon.on = 0; drop.visible = false;
  pt += dt; const t = performance.now() / 1000, me = isP(); if (G) mood(dt);
  if (ph == 'intro') { const q = G.ip; if (!q) return skipIntro(); q.t += dt; LU.ticks(q.l[q.i], q.t, dt, Snd); if (q.t > LU.LEN[q.l[q.i]]) { ipage(q.i + 1); if (ph != 'intro') return; } }
  // 투수
  if (view == 'menu') { A.pc += dt * .7 * (A.pc > rel() - .4 && A.pc < rel() + .2 ? .4 : 1); if (A.pc > pitcher.form.end) A.pc = 0; }
  else if (A.pcMode == 'throw') { A.fm = pitcher.form; A.pc = Math.min(pitcher.form.end, A.pc + dt * (net() && !me && ph == 'wind' ? windNet() : me && ph == 'wind' && A.pc > relT() ? G.rel ? 1.2 : HANG : 1)); if (net() && !me && ph == 'wind' && !net().has('p')) A.pc = Math.min(A.pc, rel() - .004); }
  else if (A.pcMode == 'back') { A.pc += dt * (ph == 'sign' && I.dir != 5 ? 1.5 : 1); if (A.pc >= pitcher.form.end) { A.pcMode = 'idle'; A.pc = .05; A.pm = 'idle'; } }
  else A.pc = .06 + Math.sin(t * 1.7) * .05;
  if (A.pm == 'back' && A.pcMode != 'back' && A.fm == pitcher.form && pitcher.sv) { pitcher.sv.m = 'back'; A.mx = t; } A.pm = A.pcMode; // 다 돌아오기 전에 다음 동작이 시작되면 잠깐 녹여 잇는다
  pitcher.em = ph == 'res' && G?.kp && !G.play ? { k: G.kk, u: pt - .42 } : null;
  if (ph == 'res' && G?.kp && !G.play && (view == 'pit' || view == 'bat') && !G.kc && pt > .46 && G.wait > 1.5) { G.kc = pt; cut(); } // 포효하면 투수에게로
  if (ph == 'res' && G?.kp == 2 && !G.play && G.kc && pt > .98 && pt - dt <= .98) { shake = Math.max(shake, .016); W.crowd.cheer(1, 4); Snd.cheer(isP() ? .9 : .5, 3); } // 터지는 순간
  if (ph != 'field' && !(ph == 'res' && G.play)) pitchPose(pitcher, A.pc, t - (A.mx ?? -9) < .4 ? t : undefined);
  // 투구 전 단계
  if (ph == 'wait' && derby()) { A.pcMode = 'throw'; A.pc = rel() - DZW; A.fm = pitcher.form; setPh('wind'); hint(); }
  if (ph == 'ready' && pt > READY) next(true);
  if (net()?.ahead()) { if (ph == 'intro') return skipIntro(); if (ph == 'field' && G.settled) G.skip = 1; if (ph == 'res') G.wait = Math.min(G.wait || 1.2, .35); } // 상대가 벌써 다음 공을 시작했다
  if (ph == 'wait') {
    const inp = I.prepNow(); if (!G.rdy && !net() && (G.dm ? pt > .4 && !N.inn && (inp || G.dm.go) : !match() ? pt > .9 : pt > .4 && I.tapped([1, 4, 7, 6]))) { G.rdy = pt + (G.dm ? .45 : match() ? rand(.45, aiP().id == 'ryu' ? .9 : 1.9) : 0) + (G.useF ? .4 : 0); if (match()) { if (!G.dm) N.hint = '준비 완료 · 투수를 봐'; Snd.tick(620); } }
    if (net()?.has('w') && pt > .3) { if (G.stl) { takeOff(); net().say('g', { i: G.stl.i }); } A.pcMode = 'throw'; A.fm = pitcher.form; A.pc = WIND; setPh('wind'); hint(); }
    else if (G.rdy && pt > G.rdy && A.pcMode != 'back') { if (G.stl) takeOff(); A.pcMode = 'throw'; A.pc = .3; setPh('wind'); hint(); }
  }
  { const on = me && ph == 'wind' && !!G.cell; if (on) { if (!G.rel) G.cell = aimDir(); G.rp.lerp(G.rel ? courseAt(G.cell, G.rel.e, G.rel.w) : courseAt(G.cell, 0), 1 - Math.exp(-dt * 22)); ret.position.copy(G.rp); }
    cell.visible = on && !G.rel; zone.grid.opacity = lerp(zone.grid.opacity, on ? .7 : .25, 1 - Math.exp(-dt * 12)); if (cell.visible) { cell.position.set(G.cell[0] * P.ZONE.x * 2 / 3, .765 + G.cell[1] * .19, P.ZONE.z); cell.material.opacity = .3 + Math.sin(t * 7) * .08; } }
  if (match() && ph != 'field') idleRunners(dt);
  if (G?.stl?.on && ['wind', 'fly'].includes(ph)) { const q = G.stl; q.t += dt; const a = RN[q.i].a; Y.runnerPose(a, q.r, Math.min(q.t, q.r.t1 - .7), q.i); }
  if (ph == 'wind' && A.pc >= rel()) launch(); else if (ph == 'wind' && net() && !me && net().has('p') && A.pc >= rel() - .006) launch();
  // 타자
  if (batter.root.visible && view != 'menu') {
    const inp = !me && G ? I.prepNow() : null, load = inp && [1, 4, 7].includes(inp.d) ? Math.min(1, inp.t / .4) : 0; A.load = lerp(A.load || 0, load, 1 - Math.exp(-dt * 12)); batter.bunt = lerp(batter.bunt, A.btMode == 'bunt' ? 1 : 0, 1 - Math.exp(-dt * 16));
    if (!me && inp && A.btMode == 'idle') { const q = { 1: 'upper', 4: 'contact', 7: 'down' }[inp.d]; batter.type = q || batter.type; N.prep = q; } else if (!inp) N.prep = null;
    const step_ = ph == 'fly' || ph == 'wind' && A.pc > rel() - .26; if (step_ && A.btMode == 'idle') A.stride = Math.min(1, (A.stride || 0) + dt / .6); // 공이 떠나기 전에 발을 들어 힘을 모으고
    { const a = A.plant || 0, ta = G?.pitch?.ta; if (ph == 'fly' && ta) A.plant = Math.max(a, T.MathUtils.smoothstep(pt, ta - .345, ta - .125)); else if (ph == 'fly' || ph == 'field' || ph == 'res') A.plant = Math.min(1, a + dt * 4); else if (A.btMode != 'swing') A.plant = 0; if (a < .85 && A.plant >= .85 && ph == 'fly') { FX.dust(V(.5 * batter.side, 0, .45), .2); Snd.play('step', .3); } // 방망이가 나오기 전에 먼저 딛는다
      batter.lf = A.btMode == 'bunt' ? 0 : T.MathUtils.smoothstep(A.stride || 0, 0, 1); batter.pl = A.plant; { const ta = G?.pitch?.ta; batter.lo = ph == 'fly' && ta ? T.MathUtils.smoothstep(pt, ta - .33, ta + .07) : Math.max(0, batter.lo - dt * 2); } const e = ph == 'fly' && ball.visible || ph == 'res' && A.btMode == 'idle' && pt < .5 ? ball.position : null; batter.eye = e && e.z > -1.4 ? (batter.eye || V(0, 1.75, 16.5)).lerp(e, 1 - Math.exp(-dt * 25)) : batter.eye && batter.eye.lerp(V(0, 1.75, 16.5), 1 - Math.exp(-dt * 4)); }
    batter.rush = ph == 'wind' ? A.pc > rel() - .5 ? 2 : 1 : ph == 'sign' || ph == 'wait' ? 0 : 2; if (batter.tap) { batter.tap = 0; Snd.play('tip', .22, .8); }
    const s = G?.sw; if (ph == 'fly' && s) { if (s.ai && A.btMode == 'idle' && pt >= s.start + s.dt) { startSwing(swT(s)); commit(); Snd.whoosh(1); FX.dust(V(.5 * batter.side, 0, .35), .35); } else if (!s.ai && !s.done && I.now() - s.at > .095) commit(); }
    if (A.btMode == 'swing') { let v = A.swV || 2.1; if (G?.dm?.wp && ph == 'fly') v = (SW.hit - A.bt) / Math.max(.012, G.pitch.ta - pt); else if (A.bt < SW.hit && A.hitAt && s?.res && s.res.kind != 'miss') v = (SW.hit - A.bt) / Math.max(.012, A.hitAt - I.now()); if (A.bt >= SW.hit) v = lerp(cl(A.swV || 2.1, 1.6, 2.4), .85, T.MathUtils.smoothstep(A.bt, 1.2, 1.56)); A.bt = Math.min(SW.end, A.bt + dt * v); if (A.bt < SW.hit && ph == 'field') A.bt = SW.hit; }
    else if (A.btMode == 'check') { A.bt = lerp(A.bt, SW.hold - .12, 1 - Math.exp(-dt * 6)); }
    else { const idle = .13 + Math.sin(t * 2.1) * .11, st = T.MathUtils.smoothstep(A.stride || 0, 0, 1); A.bt = step_ || ph == 'res' ? lerp(idle, SW.hold - .03, st) : idle; if (!step_ && ph != 'res') A.stride = 0; A.hitAt = 0; }
    const br = G?.play?.runs.find(q => q.bat), go = br && (ph == 'field' && pt > br.t0 || ph == 'res' || ph == 'over'); if (go && ph == 'field') Y.runnerPose(batter, br, pt); if (G?.hs && HS.bat(ph == 'field' ? pt : G.ft, ball.position)); else if (go) { if (batter.drop(t)) { Snd.play('batdrop', .6); FX.dust(batter.toss.e, .25); } } else if (ph == 'res' && G?.kb && pt > G.kb) batter.flip(pt - G.kb, G.ks, V(.25 * batter.side, G.ks == 'sky' ? 7 : 0, G.ks == 'sky' ? 9 : 1.9), pt); else batter.swing(A.bt, A.btMode == 'idle' ? A.load : 0, t, pt);
  } else if (view == 'menu') batter.root.visible = false;
  // 공
  if (ph == 'fly') {
    if (G.nf) { flyNet(dt); if (ph != 'fly') return; } const pi = G.pitch, u = G.nf ? G.nf.u : G.dm?.wp ? lerp(G.dm.wp.u, pi.dur, cl((pt - G.dm.wp.t) / G.dm.wp.d, 0, 1)) : pt / pi.slow; pi.at(Math.min(u, pi.dur), ball.position); ball.rotation.x -= dt * 26; ball.rotation.z += dt * (pi.s.kind == 'brk' ? 22 : 4); const tc = isP() && pi.q > .9 ? '#ffd84a' : '#ffffff';
    for (let i = 0; i < trail.length; i++) { const tt = u - (i + 1) * .011; trail[i].visible = tt > 0; trail[i].material.color.set(tc); trail[i].scale.copy(ball.scale); if (tt > 0) pi.at(tt, trail[i].position); }
    const f = u / pi.dur; if (!me) { const see = G.useFocus ? .05 : .42 - (curB().eye + (G.eyeB ||= buffs(curB(), ctx()), G.eyeB.eye || 0) / CV) * .02; spin.visible = f > see && f < .97; spin.position.copy(ball.position); spin.scale.setScalar(1 + (1 - f) * 2.2); spin.material.color.set({ fast: '#ff5a4a', brk: '#59b7ff', off: '#7be07b' }[pi.s.kind]); if (G.useFocus) { mark.visible = true; mark.position.copy(pi.cross); mark.material.color.set('#fff'); } }
    if (!G.nf && pt >= pi.ta) arrive();
  } else if (ph == 'field') {
    const h = G.hit, p = G.play, tt = Math.min(pt, p.end); for (const f of F) { if (!f.k && pt < .75 && !(f.mv[0]?.t0 < .6) && !(A.pc > rel() + .94)) { A.pc += A.pc > rel() ? dt : dt * .4; pitchPose(pitcher, A.pc, tt); Y.handOver(f, p, tt); continue; } Y.fielderPose(f, tt, ball.position, p); }
    for (const q of p.runs) {
      if (!q.bat) Y.runnerPose(RN[q.from - 1].a, q, tt, q.from); if (q.run != null) foot(q, q.run, q.at, q.yaw);
      if (q.sl && pt > q.t1 - .5 && pt < q.t1 + .05 && q.at) { FX.dust(q.at, .5); if (!q.dst) { q.dst = 1; const b = Y.BASE[q.to]; W.marks.skid(b.x, b.z, q.yaw || 0); Snd.hit('slide', .45 + .55 * near(b), panOf(b)); FX.dust(q.at, 1.6); } }
      if (q.to != q.from && !q.sl && !q.dst && pt > q.t1 - .1) { q.dst = 1; const b = Y.BASE[q.to]; FX.dust(b, .6); Snd.hit('step', .5, panOf(b)); }
    }
    for (const f of F) if (f.run != null) foot(f, f.run, f.p, f.yaw);
    const b0 = pv2.copy(ball.position); Y.ballAt(p, pt, F, ball.position); ball.rotation.x += dt * 20;
    if (h.k == null || pt < h.t) { const vy = (ball.position.y - b0.y) / Math.max(dt, .001), i = Math.min(h.path.length - 2, Math.floor(pt * 60)); if (b0.y > .12 && ball.position.y <= .13 && !(G.bnc > pt - .08)) { G.bnc = pt; bounce(ball.position, Math.abs(vy), { x: (ball.position.x - b0.x) * 30, z: (ball.position.z - b0.z) * 30 }); } const r0 = Math.hypot(b0.x, b0.z), r1 = Math.hypot(ball.position.x, ball.position.z); if (!G.wall && !h.hr && r0 > 88 && r1 < r0 - .001) { G.wall = 1; Snd.hit('wall', 1, panOf(ball.position)); FX.pop(ball.position, 1.4); shake = .05; } if (h.r.solid > .82 && !(G.hs?.k == 'cmd' && pt < h.t * .66)) FX.ember(ball.position); }
    G.tr ??= []; G.tr.unshift(ball.position.clone()); G.tr.length = Math.min(G.tr.length, 44); const fly = h.k == null || pt < h.t || p.throws.some(x => pt > x.t0 && pt < x.t1); trail.forEach(o => { o.visible = false; }); const air = h.k == null || pt < h.t; if (!fly) G.tr.length = 0; ribbon.on = fly; ribbon.c = !air ? '#ffffff' : h.r.solid > .82 ? '#ffb02e' : '#ffffff'; { const e = h.path && !h.sp && (!h.foul || h.out || h.ch && !h.seat && !h.net) && air && h.r.la > 16 && (!h.foul || pt < h.t) ? h.hr ? null : h.path[Math.min(h.path.length - 1, Math.round((h.first ?? h.t) * 60))] : null; drop.visible = !!e; if (e) { const u = cl(pt / (h.first ?? h.t), 0, 1), s = 1.1 + 2.6 * (1 - u) + Math.sin(pt * 9) * .08; drop.position.set(e.x, .06, e.z); drop.scale.setScalar(s); drop.material.opacity = .28 + .5 * u; } }
    for (const x of h.bump || []) if (!x.d && pt > x.t) { x.d = 1; const s = h.path[Math.min(h.path.length - 1, Math.round(x.t * 60))], v = near(s); if (x.k == 'net') { Snd.hit('cloth', 1, panOf(s)); Snd.hit('ooh', .22, panOf(s)); W.net.opacity = .8; } else if (x.k == 'fence') { G.wall = 1; Snd.hit('wall', 1, panOf(s)); Snd.hit('ooh', .7, panOf(s)); FX.pop(s, 2); FX.dust(s, 1.2); shake = .09; W.crowd.cheer(.8, 3); } else if (x.k == 'wall') Snd.hit('wall', .3 + .6 * v, panOf(s)); else if (!h.hr) { Snd.hit('bdirt', .25 + .4 * v, panOf(s)); Snd.play('gasp', .4, 1, .05); FX.pop(s, .6); } }
    if (h.k != null && !G.caught && pt > h.t) { G.caught = 1; Snd.mitt(h.sup ? .95 : .45); FX.pop(ball.position, .7); if (h.sup) { Snd.play('ooh', .55); Snd.play('applause', .8, 1.04, .2); Snd.cheer(.75, 3); W.crowd.cheer(.75, 4); } if (h.out && !h.thr && !h.sup) Snd.play('applause', .75, 1, .1); } for (const x of p.throws) { if (!x.w && pt > x.t0) { x.w = 1; Snd.hit('throw', .7, panOf(ball.position)); } if (!x.m && pt > x.t1) { x.m = 1; Snd.mitt(.7); FX.pop(ball.position, .8); } }
    if (!G.settled && pt >= p.dec) settle(); if (G.settled && (pt >= p.end || G.skip || net() && pt > G.settled + (h.hr ? 2.4 : 1.2))) { setPh('res'); G.wait = G.skip ? .05 : .35; } }
  else if (ph == 'res' && !G.pitch) ball.position.copy(pitcher.palm('Right'));
  else if (ph == 'res' && !G.hit) { if (catcher.root.visible) ball.position.copy(catcher.palm('Left')).lerp(G.pitch.cross, 1 - cl(pt / .05, 0, 1)); else ball.position.set(0, -1, 0); trail.forEach(o => o.visible = false); }
  else if (ph == 'sign' && G.tb && pt < .98) { if (pt < .36) ball.position.copy(catcher.palm('Right')); else { const u = (pt - .36) / .62; if (!G.tbp) { G.tbp = ball.position.clone(); Snd.hit('throw', .22, 0); } ball.position.lerpVectors(G.tbp, pitcher.palm('Left'), u); ball.position.y += 2.4 * u * (1 - u); } if (pt > .955 && G.tb == 1) { G.tb = 2; Snd.mitt(.16); } } // 포수가 투수에게 공을 돌려준다
  else if (ph == 'sign' && A.pcMode == 'back') ball.position.copy(pitcher.palm('Left'));
  else if (ph != 'res' && ph != 'over' && A.pc < rel()) ball.position.copy(pitcher.palm('Right'));
  if (view == 'menu') { ball.visible = A.pc < rel(); ball.position.copy(pitcher.palm('Right')); }
  if (G?.dm && G.hit?.hr && G.settled && !DR.tv.on && pt > G.settled + 2.5 && ph == 'field') { DR.open(G); W.crowd.cheer(1, 12); }
  if (ph == 'res') { spin.visible = false; if (pt > (G.wait || 1.2)) advanceGame(); }
  // 공을 쫓는 야수 이름표
  N.tag = null; if (ph == 'field' && view == 'field' && !G.settled && (G.hit.k ?? G.play.ch?.[0]) != null && pt < G.play.end) { const th = G.play.throws.find(x => pt > x.t0 && pt < x.t1 + .5), k = th ? th.recv : [...G.play.throws].reverse().find(x => pt >= x.t1)?.recv ?? G.hit.k ?? G.play.ch[0], f = F.find(q => q.k == k), who = k ? (isP() ? G.fld : G.ofld)[k - 1]?.p : isP() ? curP() : aiP(); if (f && who) { pv.set(f.p.x, 2.25, f.p.z).project(cam); if (pv.z < 1) N.tag = [(pv.x + 1) / 2 * U.W, (1 - pv.y) / 2 * 720, `${k ? D.POSN[k - 1] : 'P'} ${who.n}`, isP() ? UI.C.red : G.foe.c]; } }
  // 주자 그림: 카메라가 공을 좇느라 뛰는 주자가 화면 밖으로 나가면 켠다
  if (ph == 'field' && view == 'field' && match() && G.play && !G.dm && !G.hit.hr && (!G.hit.foul || G.hit.out)) {
    const d = N.dia ??= { a: 0, on: 0 }, t = Math.min(pt, G.play.end); d.q = G.play.runs.filter(q => q.bat ? !(G.hit.out && !G.hit.thr) : q.from < 4); d.t = t; d.b = ball.position;
    if (d.q.some(q => { if (q.to == q.from || t < q.t0 || t > q.t1 + .25 || q.out && t > q.out + .5) return 0; const w = Y.runPos(q, t).p; pv.set(w.x, .9, w.z).project(cam); return pv.z > 1 || Math.abs(pv.x) > .97 || Math.abs(pv.y) > .97; })) d.on = .7; d.on -= dt; d.a = cl(d.a + (d.on > 0 ? dt : -dt) * 6, 0, 1);
  } else if (N.dia) N.dia = null;
  // 심판 넷
  ump.tick({ on: !!G && match(), ph, pt, P: G?.play, run: !!G?.bases?.some(Boolean), ball: ball.position, cam, view, near: ph == 'field' && G.play ? [...F.map(f => f.p), ...G.play.runs.filter(r => !r.gone).map(r => Y.runPos(r, pt).p)] : [], live: D.S.q > 0 }, paused ? 0 : dt, t);
  HS.actors(ph, pt);
  // 포수, 야수
  if (catcher.root.visible && view != 'field') { const pi = G?.pitch, tg = ret.visible ? ret.position : V(0, .62, 0); catcher.tick({ ph, pt, tg: V(tg.x, tg.y, -1.2), c: pi && V(pi.cross.x, pi.cross.y, -1.2), u: ph == 'fly' && pi ? cl(G.nf ? G.nf.u / pi.dur : pt / pi.ta, 0, 1) : 1, rs: ph == 'wind' ? A.pc - relT() : 0, run: !!G?.bases.some(Boolean), tb: G?.tb && ph == 'sign', side: batter.side, ball: ball.visible && ball.position }, paused ? 0 : dt, t); }
  if (view == 'bat' || view == 'intro' || G?.kc) { // 야수도 살아 있다: 평소엔 편히 서 있다가 투수가 움직이면 낮추고, 공이 오면 가볍게 뛰어 발을 맞춘다. 한 프레임에 절반씩만 움직인다
    const go = ph == 'wind' || ph == 'fly', u = ph == 'fly' && G?.pitch ? pt / (G.pitch.ta || 1) : 0, hop = .07 * Math.sin(Math.PI * cl((u - .68) / .26, 0, 1)), live = D.S.q > 0; fr2 ^= 1;
    for (const f of F) if (f.k && f.k != 8 && (live ? (f.k & 1) == fr2 || !f.still || f == G?.ip?.f : !f.still)) { const to = go ? 0 : .72; f.rh = f.still ? lerp(f.rh ?? to, to, 1 - Math.exp(-dt * 2 * 5)) : to; f.still = 1; f.a.em = null; f.a.lk = null; f.a.standAt(f.x, f.z, Math.atan2(-f.x, -f.z), live ? f.rh : 0, null, 0, live ? hop : 0, 0, live ? t : undefined); }
  }
}
function hint() { if (G?.dm) { N.hint = { wait: '← 누르고 기다려', wind: '← 누르고 기다려', fly: '→ 누르면서 A' }[ph] ?? ''; return; } if (derby()) { N.hint = G.dz.n < 4 && !G.dz.bonus ? '고리 높이에 맞는 스윙' : ''; return; } const m = { sign: '구종 커맨드 + A', wind: isP() ? '겹칠 때 A · 화살표로 코스' : net() ? '방향 + A' : '준비 방향을 누르고 대기', fly: '', wait: G?.focus >= 100 ? 'D 집중 · 준비 방향을 누르면 시작' : match() ? '준비 방향을 누르면 시작' : '준비 방향을 누르고 대기' }[ph]; if (m != null) N.hint = m; }
function hud() { if (derby()) return dzBoard(); if (G) W.drawBoard({ score: G.score, line: G.line, b: G.b, s: G.s, o: G.o, msg: isP() ? `투수 ${curP().n}` : `타자 ${curB().n}` }); }

// ---------- 메뉴와 연결
let pzAt = 0; /** 첫 시작 타석: 처음이면 끝나고 무료 영입으로, 다시 보기면 있던 화면으로 */
let dmBack = null; const dream = back => { const q = DR.setup(); dmBack = back || null; SC.X.arg = null; UI.go(() => { SC.X.cur = null; start('match', { ...q.extra, opp: q.opp }); }); };
const dreamOut = () => { DR.close(); leave(); D.mute.v = 0; const first = !D.S.seen; D.S.seen = 1; D.save(); SC.open(dmBack || (first ? 'scout' : 'home'), null, true); };
const dreamEnd = () => { if (DR.tv.end) return; DR.yes(); setTimeout(dreamOut, 760); }, dreamSkip = () => { setPh('over'); UI.go(dreamOut); };
const pause = () => { if (G?.dm) return; const q = net(); if (q) { if (ph != 'over' && !q.menu) { q.menu = 1; sure = 0; I.mode.play = false; I.clear(); UI.focusReset(); } return; } if (G && !paused && ph != 'over') { pzAt = I.now(); paused = true; sure = 0; I.mode.play = false; UI.focusReset(); } }, resume = () => { if (net()?.menu) { net().menu = 0; I.mode.play = !N.pen; I.clear(); return; } if (!paused) return; const d = I.now() - pzAt; paused = false; I.mode.play = true; I.clear(); if (G?.pitch) G.pitch.t0 += d; if (G?.sw?.at) G.sw.at += d; if (A.hitAt) A.hitAt += d; };
const suspend = () => { const fr = G.foe.fr; UI.go(() => { leave(); SC.open(fr ? 'duel' : 'home', null, true); UI.note('저장했어. 이 타석부터 이어서 하면 돼.'); }); setPh('over'); };
const quit = () => { if (net()) { net().link.send({ k: 'bye' }); D.save(); UI.go(() => { leave(); SC.open('duel', null, true); }); setPh('over'); return; } const mt = match(), g = G, ar = mt ? (pitOut(), arms()) : []; if (mt) { wipe(); D.save(); } UI.go(() => { if (mt && g.foe.fr) { leave(); SC.open('duel', null, true); } else if (mt) { const rep = D.report(false, { so: 0, h: 0, hr: 0, ra: 1, arms: ar }, 1); leave(); SC.open(rep.ev ? 'league' : 'home', null, true); } else { leave(); if (g?.mode == 'derby') SC.open('derby', null, true); else SC.open('prac', { from: g?.les }, true); } }); setPh('over'); };
const io = document.getElementById('io'), ta = document.getElementById('code'), M = {
  N, get G() { return G; }, get ph() { return ph; }, get pt() { return pt; }, get paused() { return paused || !!net()?.menu; }, bot: () => bot(), get sure() { return sure; }, tau, set sure(v) { sure = v; }, A, relT, isP, known, curB, aiB, get pitcher() { return pitcher; }, get batter() { return batter; }, lefty: () => batter.mir, start, dream, dreamSkip, pause, resume, quit, suspend, resumeG, gas, long, aiP, canSteal, canPick, relieve, skipIntro, nextIntro, introWho, pen: penL, penOpen, audio: () => Snd.init(), music: n => Snd.music(n), voice: (n, d) => Snd.voice(n, d), opts: () => { Snd.setOn(D.S.snd, D.S.mus); scale = 1; size(); },
  scene(n) { if (n == 'home' || n == 'play') { idleField(); show(); cut(); } }, copy: async () => { const c = D.exportCode(); try { await navigator.clipboard.writeText(c); UI.note('저장 코드를 복사했어.'); } catch { ask('저장 코드', c, () => { }); ta.select(); } }, paste: () => ask('저장 코드', '', v => { if (!v || v == D.exportCode()) return; try { D.importCode(v); M.opts(); UI.note('불러왔어.'); SC.open('home'); } catch { UI.note('코드가 올바르지 않아.'); } }), ask: (...a) => ask(...a), login: v => LG.open(v), enter: () => LV.enter(), copyText: async (c, l, ok) => { try { await navigator.clipboard.writeText(c); UI.note(ok); } catch { ask(l, c, () => { }); ta.select(); } }
};
/** 글자를 받는 작은 창 */
let askOk = null; function ask(label, v, ok, rows = 5) { io.querySelector('label').textContent = label; ta.rows = rows; ta.value = v; askOk = ok; io.hidden = false; ta.focus(); }
ta.addEventListener('keydown', e => { if (e.key == 'Enter' && ta.rows == 1) { e.preventDefault(); document.getElementById('ioOk').click(); } if (e.key == 'Escape') io.hidden = true; });
document.getElementById('ioOk').onclick = () => { const v = ta.value.trim(), f = askOk; io.hidden = true; askOk = null; f?.(v); }; document.getElementById('ioNo').onclick = () => { io.hidden = true; };
U.first = () => Snd.init(); UI.snd.f = Snd.ui; SC.bind(M); D.doneCb.f = k => { UI.note(`미션 완료 · ${D.MISSION[k].n}`); Snd.ui('coin'); }; D.nbUp.f = i => { const q = D.nbNow(); UI.note(`입문자 패스 ${i}단계 완료${G && match() && q ? ` · 다음은 ${q.n}` : ''}`); Snd.ui('lv'); N.nb = { t: 0 }; if (G?.nb) G.nbx = 1; }; D.zUp.m = n => { UI.note(`패스 미션 완료 · ${n}`, '#fff'); Snd.ui('shimmer'); }; D.zUp.f = l => { UI.note(l >= D.ZP.n ? '뉴 제로패스 완주. 제로 랜덤팩이 기다린다' : `뉴 제로패스 ${l}단계`, '#fff'); Snd.ui('up'); };
addEventListener('keydown', e => { if (!io.hidden || LG.shown()) return; if (e.code == 'Escape') { if (G) M.paused ? resume() : pause(); else SC.esc(); return; } if (I.mode.play) { Snd.init(); return; } if (I.mode.show && e.code != 'Enter') { if (['KeyA', 'Space'].includes(e.code) || e.code.startsWith('Arrow')) e.preventDefault(); return; } if (e.code.startsWith('Arrow')) { UI.nav(e.code); e.preventDefault(); } else if (['Enter', 'KeyA', 'Space'].includes(e.code) && !e.repeat) { Snd.init(); UI.nav('ok'); e.preventDefault(); } });
addEventListener('blur', () => { if (!U.coarse && !net()) pause(); }); // 다른 곳을 눌러 키가 끊기면 멈춘다
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (!net()) pause(); Snd.setOn(0, 0); } else { LV.wake(); last = I.now(); Snd.setOn(D.S.snd, D.S.mus); } });

// ---------- 계정 저장
const calm = () => !G && !['zopen', 'open', 'result', 'vs', 'sync', 'dend', 'dpay'].includes(SC.X.cur); CL.ui.free = calm;
CL.ui.done = k => { M.opts(); if (SC.X.cur == 'load') return; SC.open('home', null, true); if (k == 'take') UI.note('계정 기록 불러옴'); };
LG.bind({ note: s => UI.note(s), copy: () => M.copyText(ST.url, '게임 주소', `복사했어. ${ST.real} 주소창에 붙여 넣으면 돼.`), done: k => { if (k == 'in') { UI.note('로그인했다.'); if (SC.X.cur == 'guest') SC.guestGo(); } else { UI.note(`${D.S.nk}, 좋은 이름이다.`); DB.send(); } } });
/** 로그인한 사람: 별명이 없으면 한 번 묻고, 더비 기록을 올리고, 지난 날 순위를 정산한다 */
let askd = 0; const online = () => { const home = SC.X.cur == 'home' && !SC.X.modal && !LG.shown(); if (!D.S.nk) { if (home && !askd) { askd = 1; LG.open('nick'); } return; } DB.send(); DB.settle(); if (DB.R.res.length && (home || SC.X.cur == 'derby' && !LG.shown())) SC.open('dpay', { from: SC.X.cur }); };
/** 두 기록이 갈라졌으면 고르는 화면으로. 손님에게는 시작 안내를 한 번, 세 경기를 하면 의견을 한 번 묻는다 */
const cloudStep = () => {
  VS.login(AC.A.uid); if (SC.X.cur == 'load' || !calm()) return; CL.tick(); if (CL.st.conf) return LG.close(), SC.open('sync'); if (AC.A.uid && CL.st.mode == 'account') online(); if (SC.X.cur != 'home' || SC.X.modal || !SC.isGuest()) return;
  if (!ST.told()) return SC.open('guest'); if (!ST.fbSt() && D.S.win + D.S.loss >= 3) { ST.fbSt(1); UI.note('벌써 세 경기! 메뉴에서 의견을 들려줘.'); }
};
CL.boot(); VS.start(D.touched());

// ---------- 시작
(async () => {
  try {
    SC.X.cur = 'load'; ph = 'load'; LV.early(); const ff = [['BHS', 'bhs', '400'], ['Plex', 'plexb', '700'], ['Plex', 'plexs', '600'], ['Barl', 'barl', '700'], ['Barl', 'barli', '800', 'italic']].map(([n, f, w, s]) => new FontFace(n, `url(assets-1d63c106/font/${f}.woff2)`, { weight: w, style: s || 'normal' }).load().then(x => document.fonts.add(x)).catch(() => 0));
    let go = 0; const mini = () => { if (go) return; UI.begin(I.now(), .016); SC.draw(.016); UI.end(); requestAnimationFrame(mini); }; await Promise.race([Promise.all(ff), new Promise(r => setTimeout(r, 6000))]); mini(); Snd.preload();
    const ui = UI.loadUI([...['coin', 'ticket', 'stone', 'i_lineup', 'i_team', 'i_scout', 'i_mission', 'i_ball', 'trophy', 'pack', 'pack2', 'ticket2', 'swap', 'safe', 'zpack', 'flags', ...D.BAG.map(k => 'pk_' + k)], ...[0, 1, 2, 3, 4].map(i => 'lg' + i), 'i_codex', 'field', 'zsign', 'spA', 'spB', 'spC', 'cb0', 'cb1', 'cb2', 'cb3', 'cb4a', 'cb4b', 'cb4c', 'cf0', 'cf1', 'cf2', 'cf3', 'cf4', 'w_steel', 'w_dark', 'w_red', 'w_white', 'w_slot', 'w_slotp', 'w_paper', 'w_wood', 'b_red', 'b_gold', 'b_navy', 'b_cream', 'b_off', 'b_white', 'bg_locker', 'bg_trophy', 'bg_desk', 'bg_white', 'bg_stage'].map(n => n + '.webp')), pics = Promise.all(D.POOL.map(p => UI.loadPic(p.pic)));
    await loadKit(p => { SC.X.load = p * .92; }); await Promise.all([ui, pics]); W.paint();
    pitcher = new Actor('pitcher', 'home'); batter = new Batter('away'); catcher = new Catcher(); catcher.g.position.set(0, 0, -1.75); ball = makeBall(); scene.add(pitcher.root, batter.root, catcher.root, ball); catcher.root.visible = false; ump = new Crew(scene); HS.init({ get G() { return G; }, batter, pitcher, ball, A, FX, get F() { return F; }, cam, post, get ump() { return ump.home; }, pitchPose, shake: v => { shake = Math.max(shake, v); } });
    F = P.POS.map(([n, x, z], k) => ({ n, x, z, k, p: V(x, 0, z), mv: [], cat: [], thr: [] })).map(f => { f.a = f.k == 0 ? pitcher : f.k == 8 ? catcher : new Actor('fielder', 'home'); if (f.k && f.k != 8) scene.add(f.a.root); return f; });
    RN = [0, 1, 2].map(() => { const a = new Actor('runner', 'away'); a.root.visible = false; scene.add(a.root); return { a }; }); Snd.setOn(D.S.snd, D.S.mus); W.drawBoard({ msg: '한 타석' }); leave(); SC.X.load = 1; go = 1; VS.step(1); setInterval(cloudStep, 400);
    if (location.search.includes('dbg')) window.dbg = { M, get ump() { return ump; }, UP, P, CL, scene, ball, get G() { return G; }, get ph() { return ph; }, get pt() { return pt; }, get view() { return view; }, set view(v) { view = v; }, A, D, I, F, RN, Y, W, U, UI, SC, N, HUD, FX, LV, post, cam, R, start, step, next, dress, hit, DB, sideplay, call, plunk, finish, rel, relT, violate, leave, contact, aiSwing, get AIT() { return AIT; }, pitcher, batter, setStop: v => { stop = v; }, skipIntro, keep, resumeG, adv: advanceGame }; frame();
  } catch (e) { console.error(e); SC.X.err = '불러오기 실패. 새로고침해 줘. ' + (e.message || ''); UI.begin(0, 0); SC.draw(0); UI.end(); }
})();
