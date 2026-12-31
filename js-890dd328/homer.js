// 홈런 연출: 타구를 따라가는 화면 말고도 여러 시점을 번갈아 보여 준다
//  fly 지금까지의 타구 화면 · ump 심판 눈으로 광각, 빠던까지 · cmd 느린 공에 커맨드가 박히고 타구를 바짝 쫓기 · mound 투수가 올려다보다 고개를 떨군다
//  orbit 맞는 순간이 멈추고 카메라가 한 바퀴 · wall 담장 위에서 날아오는 공을 맞는다
import * as T from 'three';
import * as D from './data.js';
import * as Snd from './sound.js';
import { fenceAt } from './world.js';
import { FLIPS, SW } from './actors.js';
import { runPos } from './play.js';
import { U, g, C, text, tw, rect, arrow, key, burst } from './ui.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), cl = T.MathUtils.clamp, lerp = T.MathUtils.lerp, sm = T.MathUtils.smoothstep, H = 720, back = t => { t = cl(t, 0, 1) - 1; return 1 + 2.7 * t * t * t + 1.7 * t * t; };
export const KINDS = ['fly', 'ump', 'cmd', 'mound', 'orbit', 'wall'], PRE = { cmd: 2.35, orbit: 1.7 }, FL = Object.keys(FLIPS), WATCH = .62;
/** 빠던이 끝나고 뛰기 시작할 때까지 */
const go = f => WATCH + FLIPS[f].r + .62, TITLE = { mound: 1.15 };
const pull = (K, l) => { let b = []; try { b = JSON.parse(localStorage.getItem(K) || '[]').filter(x => l.includes(x)); } catch { } const last = b[0]; let q = b.slice(1); if (!q.length) { q = [...l].sort(() => Math.random() - .5); if (q[0] == last) q.push(q.shift()); } const v = q[0]; try { localStorage.setItem(K, JSON.stringify(q)); } catch { } return v; };
/** 다음 연출과 빠던. 한 바퀴를 다 돌기 전에는 같은 것이 나오지 않는다. 실시간 대전은 두 화면이 같은 난수(r)로 고른다 */
export const pick = r => r == null ? { k: pull('hs_k', KINDS), f: pull('hs_f', FL) } : { k: KINDS[Math.floor(r * KINDS.length) % KINDS.length], f: FL[Math.floor(r * 977) % FL.length] };

let E = null; export const init = e => { E = e; };
const at = (h, t) => h.path[cl(Math.round(t * 60), 0, h.path.length - 1)], hs = () => E?.G?.hs;
/** 홈런이 난 순간 한 번. q: pick()의 결과 */
export function begin(q) {
  if (q.k == 'ump' && q.f == 'drop') q = { ...q, f: 'flat' }; // 등 뒤에서 보면 그냥 떨구는 건 몸에 가린다
  const G = E.G, h = G.hit, p = G.play, br = p.runs.find(r => r.bat), o = G.hs = { k: q.k, f: q.f, pre: PRE[q.k] || 0, u: 0, s: E.batter.side, pc: E.A.pc, type: h.r.type, n: 1 + G.bases.filter(Boolean).length, box: E.batter.home.x * E.batter.side };
  if (q.k != 'fly') p.shots.length = 0; if (['ump', 'orbit'].includes(q.k)) { o.flip = 1; const d = go(q.f) - br.t0; br.t0 += d; br.t1 += d; }
  if (q.k == 'wall') { const e = at(h, h.t), a = Math.atan2(e.x, e.z), r = fenceAt(a * 57.3), i = h.path.findIndex(v => Math.hypot(v.x, v.z) > r); o.w = { a, r, t: i < 0 ? h.t : i / 60 }; }
  if (q.k == 'ump') { const f = E.F[8]; f.mv.push({ a: f.p0.clone(), b: V(-o.s * 2.15, 0, -.5), t0: .05, t1: .75 }); }
  o.tt = p.dec + (TITLE[q.k] || 0); if (q.k == 'mound') { p.trot = p.dec + 1.15; p.end += .3; } return o;
}
/** 맞은 순간 앞에 붙는 장면(느린 화면, 멈춘 화면)이 도는 중인가 */
export const pre = () => { const o = hs(); return o && o.pre && o.u < o.pre ? o : null; }, delay = () => hs()?.pre || 0;
export const skip = () => { const o = pre(); if (o && o.u > .25) o.u = Math.max(o.u, o.pre - .02); };
const KT = (i, n) => n > 3 ? .16 + i * .28 : .2 + i * .38, cmds = t => (D.LHIT[t] || D.LHIT.contact).c;
/** 앞 장면의 시간을 흘린다. 끝나는 순간 true: 여기서 진짜 타구가 출발한다 */
export function run(dt) {
  const o = pre(), { batter, pitcher, ball, A, G, FX } = E, pi = G.pitch, u0 = o.u; o.u += dt; const x = Math.min(1, o.u / o.pre);
  if (o.k == 'cmd') {
    const l = cmds(o.type), n = l.length, kt = i => KT(i, n); l.forEach((_, i) => { if (u0 < kt(i) && o.u >= kt(i)) { Snd.play('cd_hit3', .9, 1 + i * .12); Snd.play('stamp', .5, 1 + i * .1); E.shake(.05 + i * .02); E.post.zoom = .35; } });
    if (!u0) { FX.clear(); Snd.play('wipe', .5, .7); } if (u0 < 1.7 && o.u >= 1.7) Snd.play('heart', 1);
    // 남은 비행시간 r: 처음엔 느릿하게, 맞기 직전에 거의 멈췄다가 확 붙는다
    const v = x < .86 ? lerp(.30, .055, 1 - (1 - x / .86) ** 1.7) : lerp(.055, 0, ((x - .86) / .14) ** 2), t = Math.max(0, pi.dur - v * pi.dur / .42); pi.at(t, ball.position); ball.rotation.x -= dt * 9; ball.rotation.z += dt * 2; ball.visible = true; o.v = v;
    batter.lf = A.stride = 1; batter.pl = A.plant = 1 - sm(v, .125, .345); batter.lo = 1 - sm(v, 0, .36); batter.eye = ball.position.clone(); const bt = v < .125 ? SW.hit - v * 2.0 : lerp(SW.hold - .03, SW.hit - .25, sm(.2 - v, 0, .075)); batter.type = o.type; batter.swing(Math.min(SW.hit, bt), v > .13 ? 1 - sm(.25 - v, 0, .1) : 0, 50 + o.u, -9 + o.u); E.pitchPose(pitcher, Math.min(pitcher.form.end, o.pc - v / .42 * pi.ta)); FX.tick(dt * .3);
  } else {
    if (!u0) { Snd.play('cd_rise', .5, .8); FX.spark(pi.cross, 1.3); } A.bt = SW.hit + x * .012; batter.lf = batter.pl = A.stride = A.plant = 1; batter.eye = pi.cross.clone(); batter.swing(A.bt, 0, 50, -9 + o.u); ball.position.copy(pi.cross); ball.visible = true; FX.tick(dt * (.07 + .3 * Math.exp(-o.u * 14)));
  }
  for (const f of E.F) f.a.root.visible = true; if (o.u < o.pre) return false; A.bt = SW.hit; E.pitchPose(pitcher, o.pc); return true;
}
/** 이 연출이 고른 카메라. 없으면 null(원래 중계 화면) */
export function shot(t, ball) {
  const o = hs(); if (!o || o.k == 'fly') return null; const G = E.G, h = G.hit, s = o.s, pi = G.pitch, e = at(h, h.t), a = Math.atan2(e.x, e.z);
  if (pre()) {
    if (o.k == 'cmd') { const k = sm(o.u / o.pre, .1, .95), b = ball, B = V(s * .62, 1.12, .1), p = V(b.x - s * lerp(.30, .95, k), b.y + lerp(.13, .06, k), b.z + lerp(1.15, 1.95, k)), d = b.clone().sub(p).normalize(), f = B.clone().sub(p).normalize(); return { key: 'cmd', at: p, to: p.clone().addScaledVector(d.lerp(f, lerp(.5, .72, k)).normalize(), 4).add(V(0, lerp(-.12, -.5, k), 0)), fov: lerp(30, 46, k), k: 24 }; }
    const x = o.u / o.pre, z = x * x * (3 - 2 * x), th = lerp(-2.75, .62, z) * s, r = lerp(4.1, 2.75, z), c = V(s * .42, lerp(1.0, .98, z), .32); return { key: 'orb', at: V(c.x + Math.sin(th) * -r, lerp(2.3, .62, z), c.z + Math.cos(th) * r), to: c, fov: lerp(46, 52, z), k: 30 };
  }
  if (G.play.trot && t > G.play.trot) { // 베이스를 도는 타자 앞에서 뒷걸음치며 따라간다
    const q = runPos(G.play.runs.find(r => r.bat), t), y = o.ty = o.ty == null ? q.yaw : o.ty + Math.atan2(Math.sin(q.yaw - o.ty), Math.cos(q.yaw - o.ty)) * .05, f = V(Math.sin(y), 0, Math.cos(y)), d = V(f.z, 0, -f.x), u = sm(t, G.play.trot, G.play.trot + 3); return { key: 'trot', at: q.p.clone().addScaledVector(f, lerp(4.6, 3.7, u)).addScaledVector(d, lerp(1.5, .7, u)).setY(lerp(.75, 1.15, u)), to: q.p.clone().setY(.82), fov: 42, k: 14 };
  }
  if (o.k == 'ump') { // 심판 눈높이의 넓은 화면. 맞는 순간 고개가 타구를 따라 들렸다가 타자에게 돌아온다
    const end = Math.max(WATCH + FLIPS[o.f].r + 1.25, Math.min(h.t - 1.1, 3.9)); if (t > end) return null; const u = sm(t, .05, .5) * (1 - sm(t, 1.0, 1.7)), w = sm(t, WATCH + FLIPS[o.f].r - .1, WATCH + FLIPS[o.f].r + .35), sw = Math.sin(t * 2.1) * .012, p = V(-s * .12, 1.74 + sw, -2.55), q = V(s * .5, 1.2 + .28 * w, 1.6).lerp(V(Math.sin(a) * 9, 4.6, Math.cos(a) * 9), u * .42), j = Math.exp(-t * 7) * .05;
    return { key: 'ump', at: p.add(V(Math.sin(t * 60) * j, Math.cos(t * 47) * j, 0)), to: q, fov: lerp(78, 70, sm(t, 1.2, 2.2)), k: t < .15 ? 30 : 6 };
  }
  if (o.k == 'cmd') { // 타구 바로 뒤에 붙어 난다. 담장을 앞두고 카메라가 멈춰 서면 공만 관중석으로 사라진다
    const T0 = h.t * .7; if (t > G.play.dec + .9) return null; const q = Math.min(t, T0), b = at(h, q), n = at(h, q + .12), d = n.clone().sub(b).normalize(), r = lerp(1.25, 4.6, sm(q, .1, T0)), up = lerp(.2, 1, sm(q, 0, 1.2)); const sd = V(d.z, 0, -d.x).normalize(), p = b.clone().addScaledVector(d, -r).addScaledVector(sd, s * lerp(.34, 1.4, sm(q, .1, T0))).add(V(0, up, 0)); p.y = Math.max(.35, p.y); E.post.zoom = Math.max(E.post.zoom, .5 * (1 - sm(q, 0, T0)));
    return { key: 'zoom', at: p, to: t < T0 ? b.clone().addScaledVector(d, 7).lerp(b, .35) : ball.clone(), fov: lerp(80, 54, sm(t, .15, T0)), k: t < T0 ? 26 : 12 };
  }
  if (o.k == 'mound') { // 투수의 눈. 고개가 공보다 조금 늦게 따라가고, 넘어가기 전에 발밑으로 떨어진다
    if (t > G.play.dec + 1.15) return null; const p = E.pitcher.wp('Head'), H_ = p.clone().setY(Math.max(1.55, p.y + .08)), dn = sm(t, h.t - 1.45, h.t - .75), bt = at(h, Math.max(0, t - .05)).clone().sub(H_), hz = Math.hypot(bt.x, bt.z) || 1, el = cl(Math.atan2(bt.y, hz), -.5, 1.0), yw = Math.atan2(bt.x, bt.z); o.y ??= Math.PI; { const d = Math.atan2(Math.sin(yw - o.y), Math.cos(yw - o.y)), dt = cl(t - (o.yt ?? t), 0, .05); o.y += d * (1 - Math.exp(-dt * lerp(9, 2.2, dn))); o.yt = t; }
    const e_ = lerp(t < .1 ? -.1 : el, -1.12, dn), br = Math.sin(t * 2.6) * .012 * (1 + dn); H_.y += br - .1 * dn; const f = V(Math.sin(o.y), 0, Math.cos(o.y)); return { key: 'mound', at: H_.clone().addScaledVector(f, .1 + .06 * dn), to: H_.clone().addScaledVector(f, Math.cos(e_) * 4 + .1).add(V(0, Math.sin(e_) * 4, 0)), fov: lerp(56, 50, dn), k: t < .06 ? 40 : 13 };
  }
  if (o.k == 'orbit') { const end = WATCH + FLIPS[o.f].r + 1.2; if (t > end) return null; const u = sm(t, 0, 1.1); return { key: 'hero', at: V(s * lerp(-.2, -.95, u), lerp(.62, .5, u), lerp(2.55, 3.5, u)), to: V(s * .5, lerp(1.0, 1.42, u), .1), fov: lerp(52, 46, u), k: 9 }; }
  if (o.k == 'wall') { const w = o.w; if (t < w.t - 2.3 || t > G.play.dec + 1) return null; const d = V(Math.sin(w.a), 0, Math.cos(w.a)), sd = V(d.z, 0, -d.x), u = sm(t, w.t - .28, w.t + .18), b = ball.clone(); // 담장 바로 위에서 달려오는 외야수와 공을 마주 보다가, 넘어가는 순간 홱 돌아본다
    const p = d.clone().multiplyScalar(w.r + .5).addScaledVector(sd, 1.5).setY(4.1), n = d.clone().multiplyScalar(w.r - 22).setY(5.5), q = n.lerp(b, t < w.t - .28 ? lerp(.3, .8, sm(t, w.t - 1.7, w.t - .5)) : 1); return { key: 'wall', at: p.addScaledVector(d, -1.2 * u), to: q, fov: lerp(70, 58, u), k: t > w.t - .3 ? 15 : 9 }; }
  return null;
}
/** 배우 손질: 투수 시점에서는 머리를 치우고, 심판 시점에서는 심판을 감추고 포수를 옆으로 비킨다. pt: 지금 단계의 초 */
let hid = [];
export function actors(ph, t) {
  for (const f of hid) f.a.root.visible = true; hid = [];
  const o = hs(), on = o && ph == 'field', m = on && o.k == 'mound' && t < E.G.play.dec + 1.15; E.pitcher.b.Head.scale.setScalar(m ? .001 : 1); if (!on) return; if (o.k == 'ump') E.ump.root.visible = false;
  if (E.G.shk == 'trot' && o.k != 'fly') { const c = E.cam.position; hid = E.F.filter(f => f.a.root.visible && Math.hypot(f.p.x - c.x, f.p.z - c.z) < 3.4); for (const f of hid) f.a.root.visible = false; } // 달리는 타자를 가리는 야수
}
/** 타자 몸을 빠던이 맡는 동안 true. 배트가 땅에 닿는 순간 소리와 먼지 */
export function bat(t, ball) {
  const o = hs(), { batter, FX } = E; if (!o?.flip || pre() || t < WATCH) return false; const br = E.G.play.runs.find(r => r.bat); let hit;
  if (t < br.t0) hit = batter.flip(t - WATCH, o.f, ball, t); else hit = batter.fly(t - WATCH); if (!o.thr && t - WATCH > FLIPS[o.f].r) { o.thr = 1; Snd.play('throw', .5, .8); Snd.play('ooh', .5); } if (hit) { Snd.play('batdrop', .8); FX.dust(batter.fp.e, .4); } return t < br.t0 ? 1 : 2;
}

/** 연출 화면이 도는 동안에는 점수판을 치운다. 홈런이 확정되면 돌려놓는다 */
/** 공을 바로 뒤에서 쫓는 동안: 궤적 띠는 가늘게, 공은 크게 */
export const chase = () => { const o = hs(); return o?.k == 'cmd' && !pre() && E.G.shk == 'zoom'; };
export const clean = (ph, t) => { const o = hs(); return !!(o && o.k != 'fly' && (pre() || ph == 'field' && (!E.G.settled || o.k == 'mound' && t < E.G.play.trot) && shot(t, E.ball.position))); };
// ---- 화면 위 그림
const NAME = n => ['', '솔로', '투런', '스리런', '만루'][n] || '';
/** 두꺼운 이탤릭 글자 한 덩이가 앞에서 날아와 박힌다 */
export function draw(M, dt) {
  const G = M.G, o = G?.hs, w = U.W; if (!o || M.paused) return; const p = pre(), t = M.pt, ph = M.ph; if (ph != 'field' && ph != 'res') return;
  if (o.k == 'cmd' && !p && ph == 'field') { // 속도선: 공이 가는 곳에서 바깥으로 쏟아진다
    const k = cl(1 - t / (G.hit.t * .7), 0, 1), f = Math.floor(U.t * 24); if (k > 0) { g.save(); g.translate(w / 2, H * .46); g.fillStyle = `rgba(255,255,255,${.1 + .32 * k})`; for (let i = 0; i < 40; i++) { const a = (i * 2.399 + f * 1.7) % 6.283, r0 = (1 + ((i * 97 + f * 53) % 60) / 100) / Math.hypot(Math.cos(a) / (w * .33), Math.sin(a) / (H * .29)), L = 140 + 320 * k, e = 1 + 3.4 * k; g.rotate(a); g.beginPath(); g.moveTo(r0, 0); g.lineTo(r0 + L, -e); g.lineTo(r0 + L, e); g.fill(); g.rotate(-a); } g.restore(); }
  }
  // 위아래 검은 띠: 연출 화면이 도는 동안만
  { const on = clean(ph, t); if (on) M.N.toast = null; o.lb = lerp(o.lb || 0, on ? 1 : 0, 1 - Math.exp(-dt * (on ? 14 : 8))); if (o.lb > .02) { const h = 46 * o.lb; rect(0, 0, w, h, '#05070b'); rect(0, H - h, w, h, '#05070b'); } }
  if (p?.k == 'cmd') { // 커맨드가 하나씩 화면에 박힌다
    const l = cmds(o.type), n = l.length, kt = i => KT(i, n), r = Math.min(62, w * .05), gap = r * 2.75, x0 = w / 2 - (n - 1) * gap / 2, y = 584;
    l.forEach((s, i) => { const u = o.u - kt(i); if (u < 0) return; const z = 1 + 2.4 * Math.exp(-u * 17), x = x0 + i * gap, q = String(s), d = parseInt(q); if (!(o.pp > i)) { o.pp = i + 1; burst(x, y, 26, [C.gold, '#fff'], { v: 560, r: 6, l: .45 }); } g.save(); g.translate(x, y); g.scale(z, z); g.globalAlpha *= cl(u * 14, 0, 1); g.beginPath(); g.arc(0, 0, r * 1.12, 0, 7); g.fillStyle = 'rgba(6,9,15,.82)'; g.fill(); if (d) arrow(d, 0, 0, r, '#fff', 'rgba(255,255,255,.12)', q.includes('!')); else key(q[0], 0, 0, r, C.red); g.restore(); const k = 1 - u / .4; if (k > 0) { g.save(); g.globalAlpha *= k; g.lineWidth = 9 * k; g.strokeStyle = '#fff'; g.beginPath(); g.arc(x, y, r * (1.2 + (1 - k) * 1.5), 0, 7); g.stroke(); g.restore(); } });
    if (o.u > o.pre - .12) rect(0, 0, w, H, `rgba(255,255,255,${.85 * (1 - (o.pre - o.u) / .12)})`);
  }
  if (p?.k == 'orbit' && o.u < .16) rect(0, 0, w, H, `rgba(255,255,255,${.8 * (1 - o.u / .16)})`);
  if (o.k == 'cmd' && !p && ph == 'field') { // 치솟는 비거리
    const h = G.hit;
    const b = E.ball.position, d = Math.min(h.dist, Math.round(Math.hypot(b.x, b.z) / Math.hypot(at(h, h.t).x, at(h, h.t).z) * h.dist)), a = sm(t, .1, .35) * (1 - sm(t, G.play.dec, G.play.dec + .3)); if (a > .01) { g.save(); g.globalAlpha *= a; text(`${d}`, w - 78, 628, 96, { f: 'i', a: 'right', c: d >= h.dist ? C.gold : '#fff', o: 'rgba(6,10,16,.8)', ow: 12 }); text('m', w - 72, 644, 40, { f: 'i', o: 'rgba(6,10,16,.8)', ow: 8 }); text(`타구속도 ${Math.round(h.r.ev)}km/h`, w - 40, 566, 25, { a: 'right', o: 'rgba(6,10,16,.8)', ow: 6 }); g.restore(); }
  }
  if (o.k == 'mound' && ph == 'field') { const h = G.hit, dn = sm(t, h.t - 1.45, h.t - .6) * (t < G.play.trot ? 1 : 0); if (dn > 0) { const q = g.createRadialGradient(w / 2, H / 2, H * .18, w / 2, H / 2, w * .58); q.addColorStop(0, `rgba(4,7,12,${.12 * dn})`); q.addColorStop(1, `rgba(4,7,12,${.82 * dn})`); rect(0, 0, w, H, q); } }
  // 홈런 글자
  const u = ph == 'res' ? 9 : t - o.tt; if (u > 0 && u < 2.5) {
    if (!o.b1) { o.b1 = 1; Snd.play('cd_hit4', .8); burst(w / 2, 572, 90, [C.gold, '#fff', C.red], { v: 820, r: 9 }); } const f = 1 - sm(u, 2.2, 2.5), s = NAME(o.n), z = 128, L = tw('홈런', z, 'd'); g.save(); g.globalAlpha *= f; g.translate(w / 2, 572); g.save(); g.transform(1, 0, -.16, 1, 0, 0); const bw = (L + 380) * Math.min(1, u / .16); rect(-bw / 2, -72, bw, 138, 'rgba(8,12,19,.78)'); rect(-bw / 2, -72, bw * Math.min(1, u / .3), 8, C.red); rect(bw / 2 - bw * Math.min(1, u / .3), 58, bw * Math.min(1, u / .3), 9, C.gold); g.restore();
    [...'홈런'].forEach((c, i) => { const v = u - i * .09; if (v <= 0) return; const q = 1 + 1.9 * Math.exp(-v * 15), x = (i - .5) * L * .52; g.save(); g.translate(x, -4); g.scale(q, q); g.globalAlpha *= cl(v * 12, 0, 1); text(c, 0, 0, z, { f: 'd', a: 'center', c: '#fff', o: '#7d0f1a', ow: 20 }); g.restore(); });
    if (u > .3) { const e = sm(u, .3, .5), d = Math.round(G.hit.dist * cl((u - .3) / .7, 0, 1)); g.globalAlpha *= e; text(o.go || s, -L / 2 - 34 - (1 - e) * 60, -4, 40, { f: 'd', a: 'right', c: C.gold, max: 170 }); text(`${d}m`, L / 2 + 30 + (1 - e) * 60, -2, 54, { f: 'i', c: C.gold }); } g.restore();
  }
}
