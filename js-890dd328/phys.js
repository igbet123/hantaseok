// 공 물리: 투구 궤적, 타구, 수비 판정
import * as T from 'three';
import { FAST, PITCH, SWING } from './data.js';
import { fenceAt, foulAt, railAt, standAt, NET } from './world.js';
export const ZONE = { x: .216, lo: .48, hi: 1.05, r: .037, z: .3 };
export const inZone = (p, m = 0) => Math.abs(p.x) < ZONE.x + ZONE.r + m && p.y > ZONE.lo - ZONE.r - m && p.y < ZONE.hi + ZONE.r + m; // m: 이만큼 빠진 공도 존으로 본다(상대 타자의 눈)
const cl = T.MathUtils.clamp, lerp = T.MathUtils.lerp, sm = T.MathUtils.smoothstep;
/** 파워 1점(능력치 5쯤)이 더하는 타구 속도 km/h, 공기 저항. 타구가 빨라진 만큼 저항도 커서 비거리는 덜 늘어난다 */
const PW = 3.7, DRAG = .0069, soft = v => v > 180 ? 180 + (v - 180) * .5 : v; export const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random());

export const spec = (id, fb) => id == 'fast' ? { ...FAST[fb], kind: 'fast', tun: 1 } : PITCH[id];
/** q: 투구 완성도 0~1, 목표 지점 → 등가속도 궤적 */
export function throwPitch(id, fb, from, target, q, vel, brk = 1, hand = 1, flat = 0) {
  const s = spec(id, fb), kmh = (s.v + vel) * (.94 + .06 * q), b = brk * (.45 + .55 * q) * 1.55, d = from.z - ZONE.z, dur = d / (kmh / 3.6 * .95);
  const p = s.kind == 'fast' ? 2.1 : 2.35, D2 = dur * dur / 2, ax = s.run * hand * b * 1.15 * D2, ay = Math.min(8.8, s.lift * b) * D2, vz = -d / dur; // 휘는 힘은 뒤로 갈수록 세진다: 홈 앞에서 꺾인다
  const ph = Math.random() * 6;
  return { id, s, kmh: Math.round(kmh), q, dur, bk: b, flat, from: from.clone(), target: target.clone(), at(t, o = new T.Vector3()) {
    const u = t / dur, e = Math.pow(Math.max(0, u), p) - u; o.set(lerp(from.x, target.x, u) + ax * e, lerp(from.y, target.y, u) + ay * e - 9.8 * D2 * (u * u - u), from.z + vz * t);
    if (s.wob && !flat) { const k = Math.sin(Math.PI * cl(t / dur, 0, 1)); o.x += Math.sin(t * 13 + ph) * .075 * k; o.y += Math.sin(t * 17 + ph * 2) * .055 * k; } return o;
  } };
}
/** 상대 타자의 눈: 존 바로 앞 m미터에서 본 공을 그대로 이어 어디로 들어올지 짐작한 자리. 보통 공이 떠오르는 만큼(3.5)은 몸에 익었지만, 거기서부터 남다르게 더 꺾이는 만큼은 모른다 */
export function seen(pi, m = 2) {
  const u = 1 - m / (pi.from.z - ZONE.z), p = pi.at(u * pi.dur), D2 = pi.dur * pi.dur / 2, e = Math.pow(u, pi.s.kind == 'fast' ? 2.1 : 2.35) - u;
  return new T.Vector3(pi.from.x + (p.x - pi.from.x) / u, pi.from.y + (p.y - pi.from.y - 9.8 * D2 * (u - u * u) - 3.5 * pi.bk * D2 * e) / u, ZONE.z);
}
/** 공이 갈 자리. c: 누르고 있던 화살표 [좌우, 위아래], e: 릴리스 오차(초, 음수면 빠름), d: 제때로 쳐 주는 폭, m: 크게 어긋난 끝
 *  화살표가 없으면 정확할수록 한가운데. 있으면 제때는 그쪽 모서리, 빠르면 가운데로 몰리고, 늦으면 그쪽 바깥으로 나간다 */
export const EDGE = { x: .205, y: .27 };
export function courseOf(c, e, d, m) {
  const o = cl((Math.abs(e) - d) / (m - d), 0, 1.5); if (!c[0] && !c[1]) return new T.Vector3(0, .765 + (e < 0 ? .36 : -.36) * o, ZONE.z);
  const k = e < 0 ? Math.max(0, 1 - 1.5 * o) : 1 + o; return new T.Vector3(c[0] * EDGE.x * k, .765 + c[1] * EDGE.y * k, ZONE.z);
}
/** 볼배합 콤보: 직전 공과의 관계 → 타이밍 창 배율 */
export function sequence(prev, id, fb, target) {
  const out = { mul: 1, tags: [] }, p = prev[prev.length - 1]; if (!p) return out; const a = spec(id, fb), b = spec(p.id, fb);
  if (p.id == id) { const n = prev.slice().reverse().findIndex(x => x.id != id), k = n < 0 ? prev.length : n; out.mul *= 1 + Math.min(.3, .1 * k); out.tags.push(k > 1 ? '눈에 익음!' : '같은 공'); return out; }
  if (Math.abs(a.v - b.v) >= 13) { out.mul *= .82; out.tags.push('완급'); }
  if (Math.abs(target.y - p.y) > .3) { out.mul *= .88; out.tags.push('높낮이'); }
  if (Math.abs(target.x - p.x) > .28) { out.mul *= .92; out.tags.push('좌우'); }
  if (a.tun && b.tun) { out.mul *= .86; out.tags.push('터널'); }
  return out;
}
/** 뒤로 가는 파울. 방망이가 공의 밑동이나 윗동을 스치면 앞으로 못 가고 뒤로 튄다. 실제로도 가장 흔한 파울이다
 *  절반쯤은 백네트로 곧장, 셋에 하나는 높이 떠서 포수가 쫓아가고, 나머지는 땅을 때린다 */
function backFoul(r, side, ev) {
  const u = Math.random(), sg = (r.dt < 0 ? 1 : -1) * side * (Math.random() < .82 ? 1 : -1), pop = u >= .5 && u < .84, dirt = u >= .84, ang = sg * (180 - Math.min(pop ? 88 : 62, Math.abs(gauss()) * (pop ? 42 : 27)));
  return { ...r, kind: 'foul', back: 1, solid: .12 + Math.random() * .2, ang, la: pop ? 63 + Math.random() * 24 : dirt ? -34 + Math.random() * 26 : 9 + Math.random() * 36, ev: ev * (pop ? .62 + Math.random() * .26 : dirt ? .4 + Math.random() * .25 : .6 + Math.random() * .24) };
}
/** 스윙 판정. dt: 초(음수=빠름), at: 홈플레이트 통과점 */
export function resolveSwing({ type, acc, dt, at, con, pow, lv, mul = 1, pq = .7, drop = 0, side = 1, bf = 1 }) {
  const s = SWING[type], win = s.win * (1 + con * .035 + lv * .015) * mul * (.72 + .28 * acc) * (1.04 - .2 * pq);
  const yr = s.yr * (1 + con * .02), vy = 1 - Math.abs(at.y - s.yi) / yr, vx = 1 - Math.max(0, Math.abs(at.x) - .2) / .26, r = { type, dt, win, early: dt < 0 }, top = s.ev + pow * PW + lv * .8;
  if (Math.abs(dt) > win || vy <= -.12 || vx <= 0) { // 살짝 어긋난 헛스윙은 끝에 스쳐 뒤로 빠지기도 한다
    if (vx > 0 && Math.abs(dt) < win * 1.14 && vy > -.34 && Math.random() < .5) return backFoul(r, side, top);
    return { ...r, kind: 'miss', why: Math.abs(dt) > win ? (dt < 0 ? '빨랐다' : '늦었다') : vx <= 0 ? '너무 멀다' : at.y > s.yi ? '공 아래를 갈랐다' : '공 위를 갈랐다' }; }
  const tq = 1 - Math.abs(dt) / win, m = cl(vy + (type == 'upper' ? drop * .25 : 0), 0, 1), solid = cl(tq * .5 + m * .28 + acc * .16 + vx * .06 + gauss() * .07 - (1 - vx) * .2, 0, 1);
  if (Math.random() < bf * .62 * cl((.84 - solid) / .84, 0, 1)) return backFoul(r, side, top);
  let ang = -dt / win * 46 + gauss() * 7; ang += at.x * side * 26; const edge = tq < .16 && Math.random() < .75;
  if (edge) ang = (dt < 0 ? 1 : -1) * (50 + Math.random() * 48); ang *= side;
  const la = s.la + (at.y - s.yi) * -14 + gauss() * (3 + (1 - solid) * 24) + (solid < .3 ? (Math.random() < .5 ? 32 : -18) : 0), ev = soft(top * (.48 + .55 * Math.pow(solid, 1.1)));
  return { ...r, kind: Math.abs(ang) > 45 ? 'foul' : 'hit', solid, ang, la: cl(la, -28, 72), ev };
}
export const POS = [['P', 0, 16.5], ['1B', -17, 24], ['2B', -9, 38], ['SS', 9.5, 38], ['3B', 17, 26], ['LF', 39, 72], ['CF', 0, 89], ['RF', -39, 72], ['C', 0, -1.2]];
/** 번트. s 자세(1 제대로, .55 급하게), con 컨택, q 투구 완성도, y 공 높이, add 스킬 → 헛스윙이면 null */
export function bunt({ s, con, q = .7, y = .8, add = 0 }) {
  const R = (a, b) => a + Math.random() * (b - a); if (Math.random() > .54 + s * .3 + con * .022 - (q - .5) * .16 + add) return null; const h = { kind: 'hit', ang: R(-38, 38), la: R(-22, -4), ev: R(24, 46) * (1.2 - .2 * s), solid: .3, bunt: true, type: 'contact' };
  if (Math.random() < .34 - s * .08) { h.kind = 'foul'; h.ang = (Math.random() < .5 ? -1 : 1) * R(52, 172); if (Math.random() < .4) { h.la = R(52, 80); h.ev = R(38, 62); } } else if (Math.random() < .15 - s * .06 + (y > .95 ? .1 : 0)) { h.la = R(44, 68); h.ev = R(36, 50); h.pop = 1; } return h; // 띄우면 그대로 뜬공이다
}
/** 내야 땅볼에서 1루에 살 확률. m: 보통 주자(주력 50)보다 공이 먼저 닿는 시간(초). 느린 타구, 깊은 타구일수록 발이 말을 한다 */
export const beatP = (s, m) => { m += cl((54 - s) * .015, -.42, .42); return m < .05 ? cl(.55 + (s - 50) * .012, .3, .85) : cl(.12 * Math.exp((s - 50) * .045) * Math.exp(-Math.max(0, m - .3) / .32), 0, .8); };
/** 번트 안타 확률 */
export const buntP = (s, m) => cl((.05 + (s - 50) * .0095) * cl(Math.exp((1 - m) / .3), .3, 1.6), .01, .38);
/** 야수가 닿는 거리(m). g 땅볼, a 뜬공은 서서 잡는 범위, gd·ad는 몸을 날려야, al은 뛰어올라야 닿는 범위 */
export const REACH = { g: -1, a: .55, gd: 2.1, ad: 2.6, al: 1.9 };
/** 야수의 반응(초)과 발(m/s). in 내야, out 외야. air 뜬 공을 보고 움직이기까지, gnd 땅볼, back 머리 위로 넘어가는 공에 돌아서는 시간과 뒷걸음 배율
 *  외야수는 맞는 순간이 아니라 공이 뜬 걸 보고 나서 뛴다. low: 내야수가 이보다 낮은 공은 그냥 잡지 못한다(원바운드로 잡아 땅볼). rel 땅볼을 잡아 몸을 돌리고 던지기까지, run 달려가며 집었을 때 더 걸리는 시간, dp 병살 때 서두르는 만큼, piv 받아서 돌아 던지기까지, arm 송구 빠르기, flow 타구가 흐르는 빠르기(날아가는 길과 비거리는 그대로, 모든 타구가 이만큼 빨리 온다) */
export const MOVE = { in: 5.8, air: .84, gnd: .32, low: .7, out: 7.35, see: .58, back: .45, bk: .82, rel: .82, run: .2, dp: .18, piv: .7, dive: .8, arm: 37, flow: 1.05 };
/** 수비 능력치 → 닿기 힘든 공에 몸을 날리거나 뛰어올라 잡아낼 확률 */
export const superP = v => cl((v - 5) / 100, .1, .92);
/** 튄 공을 언제 집는 게 자연스러운가(작을수록 좋다). hop 마지막으로 튄 뒤 흐른 시간, y 높이, near 처음 떨어진 자리와의 거리, late 기다린 시간, chase 공을 등지고 쫓는 정도(0~1)
 *  실제 야수는 공이 땅에 닿는 순간을 채지 않는다: 튀어 올라 몸 앞에 왔을 때나 굴러올 때 잡는다 */
const HOP = (roll, hop, y, near, late, chase) => (roll ? hop < .16 ? .45 : .1 : hop < .16 ? 1.5 - hop * 5 : y > 1.35 ? (y - 1.35) * 1.3 + .1 : y < .16 ? .3 : 0) + (near < 3 ? (3 - near) * .28 : 0) + late * .62 + chase * .5;
/** 타구를 끝까지 시뮬레이션하고 누가 어디서 잡는지 결정. ev 목록은 벽·그물·관중석에 닿은 순간 */
export function flight(from, hit, skill = 0) {
  const a = hit.ang * Math.PI / 180, l = hit.la * Math.PI / 180, v = hit.ev / 3.6, p = from.clone(), u = new T.Vector3(Math.sin(a) * Math.cos(l) * v, Math.sin(l) * v, Math.cos(a) * Math.cos(l) * v), path = [p.clone()], h = 1 / 60, H = h * MOVE.flow, bump = [];
  let first = null, res = null, pend = null, wait = null, last = -9, miss = null, wall = false, seat = null, touch = null, rest = false, cov = null, est = null, wb = false; const fast = (hit.spd ?? 50) - 50, foul = hit.kind == 'foul', lift = lerp(-1.6, 3.3, cl((hit.la - 1) / 17, 0, 1)), M = MOVE, sk = k => skill.length ? skill[k] : skill, S = skill.p && !foul && !hit.bunt ? [] : null; // S: 평범하게는 못 잡지만 몸을 날리면 닿는 순간들
  /** 땅에 닿은 공을 k가 t에 at에서 잡는다 */
  const ground = (k, t, at, t0 = t) => { // t0: 처음 닿을 수 있던 순간. 몇 루타인지는 이걸로 정한다
    const out = k >= 5 && k < 8, db = Math.hypot(at.x + 19.4, at.z - 19.4), self = k == 1 && db < 11, thr = self ? t + .3 + db / 6.2 : Math.max(t + (hit.bunt ? .9 : M.rel + .15) + db / (hit.bunt ? 33 : M.arm), k == 1 ? 3.6 : 0), m = 4.2 - thr; if (out) { const s = est?.t1 ?? t0, w = est ? wb : wall; return res = { out: false, bases: s > 5.7 - fast * .012 ? 3 : s > 3.9 - fast * .012 || w ? 2 : 1, t, k, at }; }
    if (Math.random() < (hit.bunt ? buntP : beatP)(hit.spd ?? 50, m) * (self ? .35 : 1)) return res = { out: false, bases: 1, t: t + cl((m - .1) / 1.6, 0, .42), k, at, late: 1 }; res = { out: true, how: hit.bunt ? '번트 아웃' : '땅볼', t, k, at, thr, self };
  };
  for (let i = 1; i < 780; i++) {
    const t = i * h, sp = u.length(), roll = p.y < .05 && Math.abs(u.y) < .6;
    if (rest) u.set(0, 0, 0); else if (roll) { u.y = 0; p.y = .037; const f = Math.max(0, 1 - H * .75); u.x *= f; u.z *= f; } else { const k = DRAG * sp; u.x -= k * u.x * H; u.z -= k * u.z * H; u.y -= (9.8 - (first == null ? lift * cl(sp / 40, 0, 1) : 0) + k * u.y) * H; }
    p.addScaledVector(u, H);
    if (p.y < .037 && u.y < 0) { p.y = .037; if (first == null) { first = t; const r = Math.hypot(p.x, p.z); cov = POS.map(([, fx, fz], k) => { const o = sm(r - Math.hypot(fx, fz), 2, 12); return Math.max(0, t - M.see - M.back * o) * lerp(1, M.bk, o); }); } // cov: 공이 땅에 닿을 때까지 외야수가 실제로 온 만큼(초). 뒤로 뛰느라 늦은 몫이 땅에 닿는 순간 사라지지 않는다
      if (u.y < -.5) last = t; u.y *= -.44; u.x *= .74; u.z *= .74; if (u.y < .7) u.y = 0; }
    const d = Math.hypot(p.x, p.z), deg = Math.atan2(p.x, p.z) * 180 / Math.PI, side = Math.abs(deg) > 45;
    // 관중석에 떨어진 공은 한 번 튀고 멎는다
    { const g = standAt(deg, d, p.y); if (g && p.y < g && p.y > g - 2.2) { p.y = g; if (seat == null) { seat = t; bump.push({ t, k: 'seat' }); } u.x *= .3; u.z *= .3; u.y = Math.abs(u.y) > 3 ? Math.abs(u.y) * .28 : 0; if (!u.y && Math.hypot(u.x, u.z) < 1.2) rest = true; } }
    // 파울 지역의 벽, 더그아웃 난간, 백네트
    if (side && seat == null) { const lim = railAt(deg), dug = lim < foulAt(deg) - 1, net = Math.abs(deg) > NET.a && d > foulAt(deg) && p.y < NET.h; if (net && p.y >= 1.3 || d > lim - .08 && p.y < (dug ? 2.4 : 1.3) && d < lim + 1.2) { const n = new T.Vector3(p.x / d, 0, p.z / d), k = u.dot(n); if (k > 0) { u.addScaledVector(n, -k * (net ? 1.1 : 1.45)); u.multiplyScalar(net ? .35 : .6); p.x -= n.x * .1; p.z -= n.z * .1; bump.push({ t, k: net ? 'net' : 'wall' }); } } }
    if (!foul && !wall && d > fenceAt(deg) - .1 && !side) { if (p.y > 3.6) { if (first == null) { res ??= { out: false, bases: 4, t, hr: true }; } else { res ??= { out: false, bases: 2, t }; } } else if (!res) { wall = wall || (first == null ? 2 : 1); if (wall == 2) bump.push({ t, k: 'fence' }); const n = new T.Vector3(-p.x / d, 0, -p.z / d), k = u.dot(n); if (k < 0) u.addScaledVector(n, -1.5 * k); u.multiplyScalar(.6); } }
    path.push(p.clone());
    if (res && t > res.t + (res.k == null && !res.foul ? 3 : .1)) break;
    if (foul && !res) {
      touch ??= first ?? bump[0]?.t ?? null; if (touch != null) { if (t > touch + 2.2) break; continue; }
      for (const k of [8, 1, 4, 0, 2, 3, 5, 7]) { // 파울 뜬공: 벽 안쪽에 설 수 있는 야수만
        const [, fx, fz] = POS[k], out = k >= 5 && k < 8, spd = (k == 8 ? 5.2 : out ? 6.5 : 5.7) + sk(k) * .12, lag = k == 8 ? .75 : out ? .42 : .62; if (t < 1.4 || p.y > 2.4 || d > railAt(deg) + .35 || Math.hypot(p.x - fx, p.z - fz) - .9 > (t - lag) * spd) continue;
        res = { out: true, foul: true, how: '파울 플라이', t, k, at: p.clone() }; break; }
      continue;
    }
    // 외야로 빠진 공: 닿을 수 있게 된 순간부터 0.85초 안에서 가장 편한 바운드에 맞춰 집는다
    const step = q => { const dx = p.x - q.fx, dz = p.z - q.fz, dd = Math.hypot(dx, dz), v = dd / Math.max(.1, t - q.lag), hs = Math.hypot(u.x, u.z), ok = dd - .9 <= Math.max(0, t - q.lag) * q.spd, c = HOP(roll, t - last, p.y, Math.hypot(p.x - q.f0.x, p.z - q.f0.z), t - q.t0, hs > 1.5 && dd > 2 ? Math.max(0, (dx * u.x + dz * u.z) / (dd * hs)) * cl((v / q.spd - .7) / .3, 0, 1) : 0); if (ok && p.y < 1.8 && c < q.c - .01) Object.assign(q, { c, t, at: p.clone() }); if (t > q.t0 + .85 && q.c >= .95 && t < q.t0 + 3.2) { const n = c - (t - q.t0) * .62; if (!ok || p.y > 1.8 || n > .7) return false; q.t0 = q.t = t; q.at = p.clone(); q.c = 0; } /* 등 뒤로 떨어지는 공은 채지 못하고 한 번 더 쫓아간다 */ return t > q.t0 + .85 || q.c < (t - q.t0) * .62; };
    if (est && !est.end && step(est)) est.end = 1; if (wait) { if (step(wait)) { ground(wait.k, wait.t, wait.at, wait.t0); wait = null; } continue; }
    // 닿을 수는 있는 땅볼: 몸을 날려 덤비지 않고, 가장 편하게 앞을 막아설 수 있는 순간까지 0.6초 안에서 기다렸다 잡는다
    if (pend) { const q = pend, dd = Math.hypot(p.x - q.fx, p.z - q.fz), v = Math.max(0, dd + .4) / Math.max(.1, t - .28) + (t - last < .13 ? (roll ? .8 : 2.4) - (t - last) * (roll ? 4 : 12) : 0); if (p.y < 1.2 && d < 46 && v < q.v - .02) Object.assign(q, { v, t, at: p.clone() }); if (t > q.t0 + .6 || q.v < 3.6 || d >= 46 || sp < 2) { ground(q.k, q.t, q.at); pend = null; } continue; }
    if (!res) for (let k = 0; k < 9; k++) {
      const [n, fx, fz] = POS[k], out = k >= 5 && k < 8, over = out && first == null ? sm(d - Math.hypot(fx, fz), 2, 12) : 0, spd = ((n == 'C' ? 5 : out ? M.out : hit.bunt ? 5.7 : M.in) + sk(k) * .12) * lerp(1, M.bk, over), reach = first == null ? S ? REACH.a : 1 : out ? 1.2 : S ? REACH.g : .95, lag = first == null ? out ? M.see + M.back * over : hit.bunt ? .62 : M.air : out ? first - .1 - cov[k] : hit.bunt ? .3 : M.gnd, dd = Math.hypot(p.x - fx, p.z - fz);
      if (n == 'C' && t < .7) continue; if (out && first != null && !est && p.y < 1.8 && dd - reach <= (t - M.see + .1) * spd) { est = { k, fx, fz, spd, lag: M.see - .1, t0: t, t1: t, t, at: p.clone(), f0: path[Math.round(first * 60)] || p.clone(), c: 9 }; wb = wall; } // 몇 루타인지, 주자가 더 뛸지 정하는 기준. 실제로 줍는 건 조금 더 늦을 수 있다
      if (S && first != null) { const x = S.find(x => x.k == k); if (x && !x.air && !x.ok && t - x.b < .24 && (roll || t - last >= .12) && p.y < 1 && dd - Math.max(0, t - lag) * spd <= REACH.gd) Object.assign(x, { t, at: p.clone(), ok: 1 }); } // 몸을 날려도 땅에 닿는 순간은 피한다
      if (S && n != 'C' && t > (k ? .34 : .6) && !S.some(x => x.k == k)) { const go = Math.max(0, t - lag) * spd, air = first == null; if (p.y < 1 && (air || !out && t < 2.4 && Math.hypot(p.x, p.z) < 47) && dd - go <= (air ? REACH.ad : REACH.gd) || air && p.y > 2.42 && p.y < 2.8 && dd - go <= REACH.al) S.push({ t, b: t, k, at: p.clone(), air, ok: air || t - last >= .12, kind: p.y < 1 ? 'dive' : 'leap' }); }
      if (first == null && !out && !hit.bunt && p.y < M.low && u.y < 0 && !(p.y > .26 && dd < 1.5 && Math.hypot(p.x - u.x * p.y / u.y, p.z - u.z * p.y / u.y) > Math.hypot(fx, fz) - 1.2)) continue; // 발밑으로 떨어지는 공은 튀고 나서 잡는다: 직선타인지 땅볼인지 헷갈리지 않게. 다만 내 발밑이나 뒤에 떨어질 공은 그 전에 글러브로 받아 낸다
      if (p.y < (first == null ? 2.5 : 1.8) && dd - reach <= Math.max(0, t - lag) * spd) {
        // 서서 닿는 높이보다 위인데 조금 더 내려올 때도 닿을 수 있으면 기다렸다 잡는다. 점프는 지금 아니면 놓치는 공에만
        if (first == null && p.y > 1.95 && u.y < 0) { const w = (p.y - 1.9) / -u.y; if (Math.hypot(p.x + u.x * w - fx, p.z + u.z * w - fz) - reach <= Math.max(0, t + w / M.flow - lag) * spd) continue; }
        const at = p.clone(), dist = Math.hypot(p.x, p.z);
        if (first == null) res = { out: true, how: hit.bunt ? '번트 뜬공' : hit.la > 48 ? '내야 뜬공'.slice(dist < 45 ? 0 : 3) : dist < 45 ? '직선타' : hit.la < 18 ? '직선타' : '뜬공', t, k, at, air: 1 };
        else if (!out && !hit.bunt) pend = { k, fx, fz, t0: t, t, at, v: Math.max(0, dd + .4) / Math.max(.1, t - .28) + (!roll && t - last < .13 ? 2.4 : 0) };
        else if (out) wait = { k, fx, fz, spd, lag, t0: t, t, at, f0: path[Math.round(first * 60)] || at, c: 9 };
        else ground(k, t, at);
        break;
      }
    }
  }
  if (pend) ground(pend.k, pend.t, pend.at); if (wait) ground(wait.k, wait.t, wait.at, wait.t0);
  if (res?.air) first = null; // 잡힌 뒤에 땅에 닿은 건 바운드가 아니다
  if (res?.late) { const i = path.findIndex((q, j) => j / 60 > res.t || j / 60 > res.t - .42 && Math.hypot(q.x, q.z) > 44); res.t = Math.max(.3, (i < 0 ? path.length - 1 : i) / 60); res.at = path[Math.round(res.t * 60)] || path[path.length - 1]; } // 살아 나가는 타구는 조금 더 깊은 곳에서, 조금 늦게 잡힌다
  if (S?.length && !res?.hr && !res?.out) for (const c of S) { // 빠져나갈 공을 몸을 날려 막는다. 수비가 좋을수록 자주 성공한다
    if (res && c.t >= res.t - .02) break; if (!c.air && res?.k < 5) continue; if (Math.random() >= skill.p[c.k]) { miss ??= c; continue; }
    const db = Math.hypot(c.at.x + 19.4, c.at.z - 19.4), dist = Math.hypot(c.at.x, c.at.z), rush = !c.air && (Math.hypot(c.at.x - POS[c.k][1], c.at.z - POS[c.k][2]) - .5) / Math.max(.1, c.t - .24) < 7.6, thr = Math.max(c.t + M.rel + .15 + (rush ? M.run : M.dive) + db / M.arm, c.k == 1 ? 3.6 : 0); miss = null;
    if (c.air) { first = null; res = { out: true, how: dist < 45 || hit.la < 18 ? '직선타' : '뜬공', t: c.t, k: c.k, at: c.at }; } else res = { out: Math.random() >= beatP(hit.spd ?? 50, 4.2 - thr), how: '땅볼', bases: 1, t: c.t, k: c.k, at: c.at, thr }; if (rush) res.rush = 1; else res.sup = c.kind; for (let i = bump.length; i--;) if (bump[i].t > c.t) bump.splice(i, 1); break;
  }
  if (foul && !res) { // 못 잡은 파울: 가까운 두 명이 쫓아갈 수 있는 데까지 간다
    touch ??= path.length * h - 2.2; const g = path[Math.min(path.length - 1, Math.round(touch * 60))]; res = { foul: true, t: touch, touch, seat: seat != null, net: bump[0]?.k == 'net' };
    if (touch > 1.7) res.ch = [8, 1, 4, 0, 2, 3, 5, 7].map(k => [k, Math.hypot(g.x - POS[k][1], g.z - POS[k][2]) - (k == 8 ? 2 : 0)]).sort((a, c) => a[1] - c[1]).slice(0, 2).map(x => x[0]);
  }
  res ??= { out: false, bases: 3, t: path.length * h - .1, k: 6, at: p.clone() }; res.bump = bump; if (res.k != null && !foul) res.lag = res.k > 4 && res.k < 8 ? MOVE.see : hit.bunt ? .28 : first == null ? MOVE.air : MOVE.gnd; if (wall == 2 && !res.out) res.wall = 1; if (est && !res.out && res.k > 4 && res.k < 8 && est.t < res.t) res.est = { t: est.t, at: est.at }; if (miss && !res.out && !res.hr && miss.t < res.t) res.miss = miss; res.path = path; res.first = first; res.dist = Math.round(Math.hypot(path[Math.min(path.length - 1, Math.round((first ?? res.t) * 60))].x, path[Math.min(path.length - 1, Math.round((first ?? res.t) * 60))].z));
  if (res.hr) res.dist = Math.max(res.dist, Math.round(landing(from, hit))); return res;
}
function landing(from, hit) { const l = hit.la * Math.PI / 180; let v = hit.ev / 3.6, x = 0, y = from.y, ux = Math.cos(l) * v, uy = Math.sin(l) * v; for (let i = 0; i < 900 && y > 0; i++) { const s = Math.hypot(ux, uy), k = DRAG * s; ux -= k * ux / 60; uy -= (9.8 - 3.3 * cl(s / 40, 0, 1) + k * uy) / 60; x += ux / 60; y += uy / 60; } return x; }
