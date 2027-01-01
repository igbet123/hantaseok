// 타구 이후: 포구 → 송구 → 중계 → 베이스 커버 → 주자. 결과를 먼저 정하고, 그 결과대로 모두가 움직인다
import * as T from 'three';
import { fenceAt, railAt, MOUND, RUBBER } from './world.js';
import { MOVE } from './phys.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), cl = T.MathUtils.clamp, lerp = T.MathUtils.lerp, sm = T.MathUtils.smoothstep;
export const BASE = [V(0, 0, 0), V(-19.4, 0, 19.4), V(0, 0, 38.8), V(19.4, 0, 19.4), V(0, 0, 0)];
export const LEAD = 2.2; const LEG = 27.44, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const groundY = p => { const d = Math.hypot(p.x, p.z - RUBBER + .3); return MOUND * (1 - sm(d, 1.55, 2.95)); };
/** 야수가 벽과 더그아웃을 뚫고 나가지 않게 */
const inPark = p => { const r = Math.hypot(p.x, p.z), g = Math.atan2(p.x, p.z) * 180 / Math.PI, m = (Math.abs(g) < 45 ? fenceAt(g) : railAt(g)) - .75; if (r > m) p.multiplyScalar(m / r); return p; };
export const WHO = ['투수', '1루수', '2루수', '유격수', '3루수', '좌익수', '중견수', '우익수', '포수'];
/** 한 베이스를 달리는 시간(초). 주력 60부터는 예전 그대로, 그 밑은 한 점마다 조금씩 더 느려진다. 눈에 보이는 차이는 작게 두고, 사는 확률이 크게 갈린다 */
export const per = s => { s = (s ?? 50) - 60; return cl(3.37 - s * (s < 0 ? .02 : .013), 2.95, 4.05); };
/** 홈에서 1루까지. 땅볼 승부와 같은 시계를 쓴다 */
export const toFirst = (s, bunt) => { s = cl((s ?? 50) - 60, -35, 35); return 4.1 - s * (s < 0 ? .016 : .01) - (bunt ? .2 : 0); };
const slideLen = k => k == 'head' ? 3.9 : k ? 3.3 : 0;

/** 한 바퀴(두 걸음)에 가는 거리(m). 발이 미끄러지지 않도록 달리는 자세는 시간이 아니라 간 거리로 돌린다 */
const STRIDE = v => { v = cl(v, 1, 8.5); return 1.55 + .2 * v + .1 * Math.max(0, v - 5); }; // 디딘 발이 땅에서 미끄러지지 않는 보폭(두 걸음, m)
/** 뻗은 정도 u(0 섬 ~ 1 크게 벌림 ~ 1.35 다리 찢기)에 따른 몸의 치수: 뒷발→골반, 골반→앞발, 옆 간격, 골반 높이, 숙임, 뒷발에서 글러브까지 */
const SPAN = u => { const a = cl(u, 0, 1), b = Math.max(0, u - 1); return { u, hb: lerp(.12, .64, a) + b * .3, ld: lerp(.14, .66, a) + b * .3, lat: lerp(.15, .05, a), h: lerp(.83, .55, a) - b * .52, lean: lerp(.12, .62, a) + b * .3, r: lerp(.72, 1.52, a) + b * .5, y: lerp(1.22, .92, a) - b * .45 }; };
/** 베이스에서 발 디딜 자리: 중심에서 공이 오는 쪽 d로. 마름모꼴로 놓인 베이스의 가장자리 안쪽을 밟는다 */
const RIM = (i, d) => i % 4 ? .304 / (Math.abs(d.x) + Math.abs(d.z)) * .72 : .13, TOP = i => i % 4 ? .085 : .02;
/** 공이 오는 쪽을 보고 서되, 앞 베이스에서 들어오는 주자의 길은 비켜 준다 */
function facing(i, from) {
  const c = BASE[i], d = V(from.x - c.x, 0, from.z - c.z).normalize(), q = BASE[i - 1], p = V(q.x - c.x, 0, q.z - c.z).normalize(), a = Math.atan2(d.x, d.z), b = Math.atan2(p.x, p.z); let w = Math.atan2(Math.sin(a - b), Math.cos(a - b)); const m = Math.atan2(-c.x, 19.4 - c.z), side = i == 2 ? Math.sign(w) || 1 : Math.sign(Math.atan2(Math.sin(m - b), Math.cos(m - b))) || 1; if (Math.abs(w) < .95) w = side * .95; return V(Math.sin(b + w), 0, Math.cos(b + w));
}

/** 대본을 짜는 도구들 */
function kit(P, F) {
  const by = k => F.find(f => f.k == k), endOf = f => f.mv.length ? f.mv[f.mv.length - 1] : { b: f.p0, t1: 0 };
  F.forEach(f => { f.mv = []; f.cat = []; f.thr = []; f.bag = []; f.tb = null; f.tag = f.dive = f.dv = f.lp = f.lg = f.em = null; f.p0 = f.p.clone(); });
  const go = (k, to, t0, spd = 6.2) => { const f = by(k), e = endOf(f), a = e.b, s = Math.max(t0, e.t1), t1 = s + Math.max(.05, dist(a, to) / spd); f.mv.push({ a: a.clone(), b: V(to.x, 0, to.z), t0: s, t1 }); return t1; };
  const runner = (from, to, t0, t1, o = {}) => { const r = { from, to, t0, t1, ...o }; P.runs.push(r); return r; };
  // 베이스를 밟고 받을 준비. 마지막 발걸음이 정확히 베이스 가장자리에 놓이게 자리를 고친다
  const foot = (f, i, from, t, u, o = {}) => { const e = endOf(f), d = facing(i, from), k = RIM(i, d), B = V(BASE[i].x + d.x * k - (i == 4 ? .13 : 0), TOP(i), BASE[i].z + d.z * k), yaw = Math.atan2(d.x, d.z), m = f.a?.mir ? -1 : 1, bg = { i, B, d, yaw, L: V(Math.cos(yaw) * m, 0, -Math.sin(yaw) * m), t0: e.t1 - .16, t, u, t2: 99, ...o }, q = SPAN(.05); if (f.mv.length) e.b.set(B.x + d.x * q.hb + bg.L.x * q.lat, 0, B.z + d.z * q.hb + bg.L.z * q.lat); f.bag.push(bg); return bg; };
  /** 잡은 뒤 던질 쪽으로 한 걸음 내디디며 몸을 돌린다. 외야수는 더 크게 */
  const gather = (f, to, t, lax) => { const c = f.cat[f.cat.length - 1], e = endOf(f); if (!c || t - c.t < .6 || !e.gl && e.t1 > c.t + .02) return; const s = Math.max(c.t + .16, e.t1), t1 = t - .4, d = V(to.x - e.b.x, 0, to.z - e.b.z), n = d.length(), L = lax ? Math.min(2, (t1 - s) * 1.85) : Math.min(f.k > 4 && f.k < 8 ? 1.2 : .7, (t1 - s) * 3); if (n < 8.5 || L < .2) return; f.mv.push({ a: e.b.clone(), b: e.b.clone().addScaledVector(d, L / n), t0: s, t1, st: lax ? 2 : 1 }); }; // lax: 여유가 있어 옆걸음을 더 밟는다
  // 송구: 받는 야수가 자리에 있도록 도착을 맞춘다. pv: 받아서 바로 1루로 돌아 던질 사람. 다리를 벌리지 않고 몸을 미리 반쯤 열어 둔다. min이 있으면 그 전에는 닿지 않는다. due: 주자가 닿는 시각. 접전일수록 더 길게 뻗는다
  const toss = (k, base, t0, spd = 32, o = {}) => {
    const f = by(k); gather(f, o.at || BASE[base], t0, o.lax); const from = endOf(f).b, recv = o.to, g = by(recv), d = dist(from, o.at || BASE[base]), on = base && (!o.at || o.bag) && g.mv.length && dist(endOf(g).b, BASE[base]) < 1.7; let t1 = t0 + Math.max(.18, d / spd); const late = Math.max(0, endOf(g).t1 + (on ? .1 : .05) - t1, (o.min || 0) - t1); t0 += late; t1 += late; let at, tgt = o.at || BASE[base];
    if (on) { const u = o.tag ? .1 : cl(1.22 - ((o.due ?? t1 + .8) - t1) * 1.7, .12, o.pv ? .3 : 1.05 + cl((g.fv || 0) * .006, 0, .3)), b = foot(g, base, from, t1, u, o.pv ? { pv: 1 } : {}), q = SPAN(u), sd = (Math.random() - .35) * .2; at = V(b.B.x + b.d.x * q.r + b.L.x * (q.lat + sd), q.y + (Math.random() - .5) * .22, b.B.z + b.d.z * q.r + b.L.z * (q.lat + sd)); tgt = at; }
    else { const c = endOf(g).b, u = V(from.x - c.x, 0, from.z - c.z).normalize(); at = V(c.x + u.x * .5 + u.z * .14, base ? .85 + Math.random() * .3 : 1.45, c.z + u.z * .5 - u.x * .14); } // 던진 쪽으로 글러브를 내밀어 받는다
    const bg = f.bag[f.bag.length - 1]; if (bg && bg.t2 > t0) bg.t2 = Math.min(bg.t2, Math.max(bg.t + .14, Math.min(t0 - .42, bg.t + .2)));
    f.thr.push({ t: t0, at: tgt.clone(), m: k < 5 && k > 0 && base && t1 - t0 < .62 && d < 8.5 ? 'flip' : k > 0 && k < 5 && base && !o.arc && d < 34 && f.cat.length && t0 - f.cat[f.cat.length - 1].t < 1 && Math.random() < (k == 1 ? .15 : .35) ? 'side' : null }); g.cat.push({ t: t1, at, st: on ? 1 : 0 }); P.throws.push({ k, recv, t0, t1, base, at, arc: .35 + d * (o.arc ?? .026) }); P.seq.push(recv); return t1; };
  return { by, go, runner, toss, endOf, foot };
}
const blank = h => ({ t: 0, throws: [], runs: [], outs: 0, score: 0, bases: [0, 0, 0], calls: [], h, seq: [h.k], shots: [], sub: '' });
/** 접전이면 미끄러지는 방식을 고른다. gap: 공과 주자의 시간 차(작을수록 접전) */
const pickSlide = (s, gap, home, tag, r) => gap > 1.15 ? null : home && gap > .75 ? null : tag && gap < .32 ? (r < .5 ? 'feet' : 'head') : (s > 64 ? r < .42 : r < .14) ? 'head' : 'feet';
/** 외야수의 어깨: 수비 50을 0으로 본 차이 v. sp 송구 빠르기(m/s), far 한 번에 던질 수 있는 거리(m), rel 잡아서 놓기까지(초) */
const ARM = v => { v = cl(v || 0, -20, 55); return { sp: 31.4 + v * .095, far: 60 + v * .5, rel: 1.02 - v * .002 }; }, AVG = ARM(8);
/** d미터를 던져 닿는 시간. 멀면 한 번 끊어 간다 */
const carry = (a, d) => d <= a.far ? d / a.sp : d * .55 / a.sp + .74 + d * .45 / 36;
const seqTxt = P => P.seq.map(k => WHO[k]).join(' → ');

/** h: 타구 결과(phys.flight), st: {o, bases, go, rnd}, F: 야수 9명 → 플레이 대본 */
/** 플레이가 끝난 뒤의 감정과 걸음. 판정과 시간에는 손대지 않는다: 이미 할 일이 끝난 야수에게만 붙인다 */
function feel(P, st, F) {
  const h = P.h; if (h.foul && !h.out || h.hr && st.o == null) return P; const D = P.dec, big = P.outs > 1 || h.sup || P.outs && (st.o || 0) + P.outs > 2, by = k => F.find(f => f.k == k); let L = null, lt = -1; for (const f of F) { f.em = null; for (const c of f.cat || []) if (c.t > lt && c.t < D + .08) { lt = c.t; L = f; } }
  if (P.outs) {
    for (const f of F) if (f == L) f.em = { k: big ? 'pump' : f.k > 4 ? 'glove' : 'one', t: D + .2 }; else if (!f.k) f.em = { k: h.sup ? 'point' : big ? 'pump' : 'glove', t: D + .38, p: L ? { x: L.p0.x, y: 1.6, z: L.p0.z } : null }; else if ((f.k == 2 || f.k == 3) && f.k != L?.k) f.em = { k: big ? 'pump' : 'one', t: D + .42 + f.k * .07 };
  } else if (h.hr || P.score || h.bases > 1) by(0) && (by(0).em = { k: 'slump', t: D + (h.hr ? 1.2 : .25) });
  const r = P.runs.find(r => r.bat); if (r && !r.out && !h.hr && r.to != r.from && (r.to > 1 || P.score || h.bases)) r.em = 'clap';
  // 할 일이 끝난 야수는 마네킹처럼 서 있지 않고 제자리나 마운드 쪽으로 천천히 걷는다
  for (const f of F) if (f.k != 8 && !f.dv && !f.lp) { const m = f.mv?.[f.mv.length - 1], e = Math.max(D + .4 + (f.k % 3) * .12, m ? m.t1 + .4 : 0, ...(f.cat || []).map(c => c.t + .5), ...(f.thr || []).map(x => x.t + .65)); if (e > P.end + .5 || !m && !f.cat?.length && f.k) continue; const a = (m ? m.b : f.p0).clone(), to = f.k > 4 ? V(f.p0.x, 0, f.p0.z).lerp(V(0, 0, 17), .15) : V(0, 0, 17).lerp(f.p0, .35), d = dist(a, to); if (d > .6) f.mv.push({ a, b: a.clone().lerp(to, Math.min(1, 1.5 / d)), t0: e, t1: e + 1.7, walk: 1 }); }
  return P;
}
/** 걸음의 빠르기를 남은 시간에 맞춘다. 두어 걸음 거리를 전력으로 튀어 갔다가 얼어붙지 않고, 공이 오기 조금 전에 닿도록 여유 있게 간다. 대본이 끝난 뒤에 늘리는 것이라 판정과 송구 시각은 그대로다 */
function pace(P, F) {
  for (const f of F) { // 강습 타구에 몸을 옮기는 것도 사람 빠르기로: 잡는 순간까지 남은 시간을 다 쓴다
    const m = f.mv[0], c = f.cat[0]; if (m && c && !m.gl && !f.dv && !f.lp && c.t < .9 && dist(m.a, m.b) / (m.t1 - m.t0) > 6.5) { m.t0 = Math.max(.06, m.t0 - .06); m.t1 = Math.max(m.t1, Math.min(c.t - .02, f.mv[1]?.t0 ?? 99, f.lg ? f.lg.t0 : 99, m.t0 + dist(m.a, m.b) / 5.5)); }
    const n = f.lg && f.mv.find(q => q.t0 > f.lg.t); if (n) f.lg.t2 = Math.min(f.lg.t2, Math.max(f.lg.t + .08, n.t0)); // 다시 뛰기 시작하면 붙이고 있던 발을 뗀다
  }
  const h = P.h; for (const f of F) for (let i = 0; i < f.mv.length; i++) {
    const m = f.mv[i], n = f.mv[i + 1], d = dist(m.a, m.b), D = m.t1 - m.t0; if (m.hot || m.gl || m.walk || m.st || d < .15 || n?.hot || n?.gl) continue; const c = f.cat.find(c => c.t > m.t1 - .02), th = f.thr.find(x => x.t > m.t1 - .02), T = c ? c.t - m.t0 : 0, set = c ? c.main ? h.first == null ? cl(T * .22, .15, .9) : (c.at.y < .7 ? .24 : .16) : .36 : 0;
    let e = Math.min(c ? c.t - set : 99, th ? th.t - .45 : 99, n ? n.t0 : 99, f.tag ? f.tag.t - .3 : 99, ...f.bag.filter(b => b.t > m.t1 - .02 && b.t < 90).map(b => b.t - .36)); if (e <= m.t1 + .02) continue;
    const v = lerp(2.1, 5.7, sm(d, .8, 9)), w = c?.main ? 0 : Math.min(.24, (e - m.t1) * .4) * (f.k * .37 % 1), t0 = m.t0 + w, t1 = Math.min(e, Math.max(m.t1, t0 + d / v)); for (const b of f.bag) if (Math.abs(b.t0 - (m.t1 - .16)) < .01) b.t0 = t1 - .16; m.t0 = t0; m.t1 = t1;
  }
  return P;
}
export function plan(h, st, F) { const P = feel(pace(script(h, st, F), F), st, F), s = P.runs.filter(r => r.to != r.from && !r.out && !r.bat).map(r => r.t1); if (!h.hr && !h.foul && s.length) { P.end = Math.max(P.end, ...s.map(x => x + .45)); const c = P.runs.filter(r => r.to == 4 && !r.out && !r.bat).map(r => r.t1); if (c.length && P.score) P.dec = Math.min(P.end - .3, Math.max(P.dec, Math.max(...c) + .03)); } if (h.sup && h.first != null) P.sub = `${WHO[h.k]}가 몸을 날려 막았다`; return P; }
function script(h, st, F) {
  const P = blank(h), { by, go, runner, toss, endOf, foot } = kit(P, F), rnd = st.rnd || Math.random, g = () => (rnd() + rnd() + rnd() - 1.5) * 1.15;
  const bunt = h.r.bunt, b = st.bases, two = st.o == 2, bs = h.r.spd ?? 50, sp = i => b[i]?.spd ?? 50, hs = i => st.go?.i == i ? st.go.t : 0; // hs: 미리 뛴 주자가 벌어 둔 시간
  const pi = i => per(sp(i)), legT = (i, n) => .12 + n * pi(i) - (n > 1 ? .1 * n : 0) - hs(i), land = h.at || h.path[h.path.length - 1];
  const run = (i, to, t1, o) => runner(i + 1, to, .12 - hs(i), t1, { s: sp(i), ...o }), stay = (i, o = {}) => runner(i + 1, i + 1, 0, 0, { s: sp(i), ...o }), bat = (to, t1, o) => runner(0, to, bunt ? .25 : .36, t1, { bat: 1, s: bs, ...o });
  // 파울: 뜬공이면 가까운 야수가 끝까지 쫓아간다. 땅이나 관중석에 닿은 뒤 2초쯤 두고 다음 공으로
  const chase = (k, to, t0, spd, tEnd, u = 1) => { const f = by(k), a = f.p0, g = inPark(V(to.x, 0, to.z)), d = dist(a, g) * u, m = Math.min(d, Math.max(0, tEnd - t0) * spd); if (m < .3) return; f.mv.push({ a: a.clone(), b: a.clone().lerp(g, m / dist(a, g)), t0, t1: t0 + m / spd }); };
  if (h.foul) { P.back = Math.abs(h.r.ang) > 96; P.bases = b.map(x => x ? 1 : 0); b.forEach((x, i) => x && stay(i)); }
  if (h.foul && !h.out) { const g = h.path[Math.min(h.path.length - 1, Math.round(h.touch * 60))]; P.ch = h.ch; h.ch?.forEach((k, i) => chase(k, g, k == 8 ? .5 : .4 + i * .15, k == 8 ? 5.4 : 5.9, h.touch + .25, i ? .72 : 1)); P.dec = Math.max(.9, h.touch + .1); P.end = Math.max(h.touch + 2, 2.4); return P; }
  // 담장 밖 / 인정 2루타
  if (h.hr || h.k == null) {
    const deg = Math.atan2(land.x, land.z), k = land.x > 22 ? 5 : land.x < -22 ? 7 : 6, r = fenceAt(deg * 180 / Math.PI) - 2.2; go(k, V(Math.sin(deg) * r, 0, Math.cos(deg) * r), .4, 6.4); by(k).watch = 1;
    const n = h.bases; b.forEach((x, i) => { if (x) { runner(i + 1, Math.min(4, i + 1 + n), .4, .4 + Math.min(n, 3 - i) * (h.hr ? 4.6 : 3.8), { s: sp(i) }); if (i + n > 2) P.score++; else P.bases[i + n] = 1; } });
    runner(0, n, .55, .55 + n * (h.hr ? 5 : 3.9), { bat: 1, s: bs }); if (n >= 4) P.score++; else P.bases[n - 1] = 1; P.dec = h.t + (h.hr ? .25 : .4); P.end = P.dec + (h.hr ? 4.4 : 3); P.trot = h.hr ? P.dec + 1.5 : null;
    if (h.hr && h.t > 3.2 && rnd() < .5) P.shots.push({ a: h.t - 1.7, b: P.dec + 1.1, k: 'stand' }); return P;
  }
  // 주 야수가 공으로. 여유가 있으면 먼저 가서 발을 붙이고 기다린다. 모자라면 다리를 벌려 뻗고, 그래도 모자라면 몸을 날리거나 뛰어오른다
  const k = h.k, f = by(k), away = V(land.x, 0, land.z), deep = Math.hypot(land.x, land.z); away.multiplyScalar((deep + .4) / (deep || 1));
  /** 몸을 날린다. 닿지 않는 공이면(miss) 엎드렸다 일어난 뒤 제 할 일로 간다 */
  const fly = (f, q, t, short = 0) => { const u = V(q.x - f.p0.x, 0, q.z - f.p0.z), D = u.length(); u.normalize(); const b = f.p0.clone().addScaledVector(u, Math.max(.25, D - 1.2 - short)), t0 = Math.min(.28, t * .3), v = dist(f.p0, b) / Math.max(.1, t - .02 - t0), e = inPark(b.clone().addScaledVector(u, cl(v * .2, .35, 1.3))); f.dive = 1; f.dv = { t, at: q.clone(), miss: short }; f.mv.push({ a: f.p0.clone(), b, t0, t1: t - .02, hot: 1 }, { a: b, b: e, t0: t - .02, t1: t + .4, gl: 1 }); };
  {
    const d = dist(f.p0, away), t0 = h.foul ? k == 8 ? .5 : Math.min(.28, h.t * .3) : Math.min((h.lag ?? .3) * .92, h.t * .4), need = d / Math.max(.1, h.t - t0), air = h.first == null, low = land.y < .7 ? .2 : .05, v = Math.max(5.9, d / Math.max(.1, h.t - low - t0)), b = away.clone(), u = V(land.x - f.p0.x, 0, land.z - f.p0.z).normalize(); f.cat.push({ t: h.t, main: 1, at: land.clone() });
    if (h.sup ? h.sup == 'dive' : need > (bunt && !air ? 8 : k < 5 ? air ? 5.4 : 8.4 : 5.9) && d > 4 && land.y < 1.15 && (air || k < 5) && k != 8) fly(f, land, h.t);
    else if (!h.foul && !air && k < 5 && land.y < .9 && (h.rush || need > 3.4 && d > 2)) { // 옆으로 빠지는 땅볼: 달려가면서 글러브로 떠 올리고, 두어 걸음에 멈춰 선다
      const o = V(land.x, 0, land.z), q = o.clone().normalize(), s0 = Math.min(t0, .28), T_ = .4; b.copy(o).addScaledVector(u, -.4).addScaledVector(q, .22); const w = dist(f.p0, b) / Math.max(.1, h.t - s0); f.mv.push({ a: f.p0.clone(), b, t0: s0, t1: h.t, hot: 1 }, { a: b, b: inPark(b.clone().addScaledVector(u, Math.min(1.25, w * T_ * .45))), t0: h.t, t1: h.t + T_, gl: 1 });
    } else if (!h.foul && !air && k < 5 && need > 3.4 && d > 1.4 && land.y < .9) { // 한두 걸음 옆은 발 하나를 붙이고 낮게 뻗어 잡는다
      const U = cl(.28 + (need - 3.4) * .12, .28, .5), q = SPAN(U), q0 = SPAN(.15), yaw = Math.atan2(u.x, u.z), m = f.a?.mir ? -1 : 1, L = V(Math.cos(yaw) * m, 0, -Math.sin(yaw) * m), B = V(land.x, 0, land.z).addScaledVector(u, -q.r).addScaledVector(L, -q.lat - .06); b.copy(B).addScaledVector(u, q0.hb).addScaledVector(L, q0.lat); if (dist(f.p0, b) > .5) { f.mv.push({ a: f.p0.clone(), b, t0, t1: Math.max(t0 + .05, h.t - .2) }); f.lg = { t: h.t, t0: h.t - .3, t2: h.t + .4, B, yaw, L, d: u, u: U }; } else f.mv.push({ a: f.p0.clone(), b: away.clone(), t0, t1: Math.max(t0 + .05, Math.min(h.t - low, t0 + d / v)) }); }
    else {
      const jump = h.sup == 'leap' || air && land.y > 2.02, hot = d > 2.5 && need > 5 || jump && d > 1.6 && need > 3.2; if (hot) b.set(land.x, 0, land.z).addScaledVector(u, jump ? -.3 : -.45); // 달려가 잡는 공은 몸 앞에서 글러브로
      if (h.foul) inPark(b); const t1 = hot ? h.t : Math.max(t0 + .05, Math.min(h.t - low, t0 + d / v * 1.12)); if (!hot && !h.foul && land.y < .7 && h.first != null) b.addScaledVector(V(land.x, 0, land.z).normalize(), .2); /* 땅볼은 몸 앞에서 */ f.mv.push({ a: f.p0.clone(), b, t0, t1, hot: hot ? 1 : 0 });
      if (jump) f.lp = { t: h.t, hop: cl(land.y - 1.93, .14, .82), run: hot };
      if (hot && !h.foul) { const w = dist(f.p0, b) / Math.max(.1, t1 - t0), T_ = k < 5 ? .32 : .46; f.mv.push({ a: b, b: inPark(b.clone().addScaledVector(u, Math.min(1.6, w * T_ * .45))), t0: t1, t1: t1 + T_, gl: 1 }); } // 달리던 힘을 두어 걸음에 나눠 죽인다
    }
    if (h.first != null && k >= 5 && k < 8 && !f.dv) { const m = f.mv[0], g = h.path[Math.min(h.path.length - 1, Math.round(h.first * 60))]; for (let i = 0; i < 12 && m && dist(along(f, h.first).p, g) < 2.8 && dist(m.a, m.b) / (m.t1 - m.t0 - .06) < 7.7; i++) m.t0 += .06; } // 못 잡은 공이 발밑에 떨어지지 않게: 한 걸음 늦게 스타트한 것으로
    // 뒤로 빠진 공에 몸을 날렸다가 놓친 내야수
    if (h.miss && k >= 5 && k < 8 && h.miss.k < 5 && !h.r.bunt) { const g = by(h.miss.k), t = h.miss.t; if (h.miss.kind == 'dive') { fly(g, h.miss.at, t, .55); const e = endOf(g).b; g.mv.push({ a: e, b: e.clone(), t0: t + .4, t1: t + .94 }); } else { const q = V(h.miss.at.x, 0, h.miss.at.z), m = Math.min(dist(g.p0, q), Math.max(0, t - .3) * 5); g.lp = { t, hop: .5, at: h.miss.at.clone(), miss: 1, run: 0 }; if (m > .3) g.mv.push({ a: g.p0.clone(), b: g.p0.clone().lerp(q, m / dist(g.p0, q)), t0: .28, t1: t - .04 }); else g.mv.push({ a: g.p0.clone(), b: g.p0.clone(), t0: t - .1, t1: t }); g.mv.push({ a: endOf(g).b, b: endOf(g).b.clone(), t0: t, t1: t + .42 }); } }
  }
  if (h.foul) { const o = [8, 1, 4, 0, 2, 3].filter(x => x != k).sort((x, y) => dist(by(x).p0, away) - dist(by(y).p0, away))[0]; chase(o, away, .5, 5.6, h.t - .3, .66); P.outs = 1; P.how = '파울 플라이'; P.sub = `${WHO[k]}가 잡았다`; P.dec = h.t; P.calls.push([h.t, '아웃']); P.end = h.t + 1.8; return P; }
  const slow = f.dive ? MOVE.dive : h.rush ? MOVE.run : 0; // 넘어졌다 일어나는 시간. 달려가며 집었으면 멈춰 서는 시간
  // 베이스 커버. 1루수가 앞으로 나와 잡으면 투수가 1루로 뛴다
  const right = land.x < 0, of = k >= 5, cut = land.x < -13 ? 2 : 3, second = of ? 5 - cut : k == 2 ? 3 : k == 3 ? 2 : right ? 3 : 2, c1 = k == 1 ? (bunt ? 2 : 0) : 1, c3 = k == 4 ? 3 : 4, sec = second == c1 ? 3 : second;
  const spot = (i, off = .5) => { const v = BASE[i].clone(), c = V(0, 0, 19.4).sub(v).setY(0).normalize(); v.addScaledVector(c, off); if (i == 2) v.x += (sec == 2 ? -1 : 1) * .3; return v; };
  if (!h.self) go(c1, spot(1), .12, 6.6); if (sec != c1 && sec != k) go(sec, spot(2), .15, 6.6); if (c3 != sec && c3 != k) go(c3, spot(3), .2, 6);
  const HM = V(-.5, 0, .72); if (k != 8) go(8, HM, .5, 3); if (of) { const o = [5, 6, 7].filter(x => x != k).sort((a, c) => dist(by(a).p0, land) - dist(by(c).p0, land))[0]; go(o, by(o).p0.clone().lerp(V(land.x * 1.05, 0, land.z * 1.05), .42), .35, 5.6); }
  // 컷오프: 공과 목표 사이 길목에 선다. 좌·중간은 유격수, 우측은 2루수
  const cutAt = (tgt, u) => { const p = V(land.x, 0, land.z).lerp(tgt, u); return p; }, relay = (tgt, u) => { const p = cutAt(tgt, u); go(cut, p, .3, 6.4); return p; };
  // 두 번에 나눠 던지는 중계. 여유가 있으면 스텝·공 속도·돌아서는 동작에 나눠 담아 멀뚱히 서 있지 않게 한다
  const relayTo = (p, base, to, e, at) => { const d1 = dist(away, p), d2 = dist(p, at || BASE[base]), n0 = h.t + 1, sk = cl(e - (n0 + d1 / 32 + .78 + d2 / 36), 0, 2.4), m1 = toss(k, 0, n0 + sk * .22, d1 / (d1 / 32 + sk * .33), { to: cut, at: p }); return [m1, toss(cut, base, m1 + .78 + sk * .15, d2 / (d2 / 36 + sk * .3), { to, at, min: e, tag: 1, bag: 1 })]; };
  const contest = (r, e, base, out, o = {}) => { P.close = { t: Math.min(e, r.t1), base, out }; if (!o.force && e - r.t1 < .45) by(o.by ?? (base == 4 ? 8 : base == 2 ? sec : c3)).tag = { t: e, r }; P.shots.push({ a: Math.min(e, r.t1) - .95, b: o.end ?? 99, k: base == 4 ? 'home' : 'bag', base }); };

  if (h.out && h.thr) { // 땅볼
    const t0 = h.t + (bunt ? .9 : MOVE.rel) + slow, forced = i => b.slice(0, i + 1).every(Boolean), ba = toFirst(bs, bunt), full = b.every(Boolean);
    // 번트와 3루 주자가 뛰는 땅볼: 공을 잡은 야수가 홈 → 3루 → 2루 순으로 잡을 수 있는지 재 보고 던진다. 못 잡겠으면 1루
    const hop = i => legT(i, 1) - (hs(i) ? 0 : bunt ? [.14, .29, .39][i] : i == 2 ? .25 : 0), cover = q => q == 4 ? (k == 8 ? 0 : 8) : q == 3 ? c3 : sec; let hold3 = 0; const rel_ = bunt ? .8 : .82, vt = bunt ? 31 : 36;
    const reach = q => { const w = by(cover(q)), a = q == 4 ? HM : BASE[q], came = q == 4 && k == 8 ? .15 + dist(w.p0, HM) / 6.8 : endOf(w).t1 + .05; return Math.max(h.t + rel_ + Math.max(.18, dist(away, a) / vt), came); };
    if (!two && !slow && b.some(Boolean)) for (const q of [4, 3, 2]) {
      const i = q - 2, r_ = b[i]; if (!r_ || cover(q) == k || q == 3 && hold3 && !forced(1)) continue; const fc = forced(i), est = hop(i) - reach(q) - (fc ? .04 : .2);
      if (!bunt) { if (q < 4 || fc || b[0]) break; const side = k == 2 || k == 3, run_ = rnd() < (side ? cl(.8 + (sp(2) - 50) * .012, .5, 1) : [1, 4].includes(k) ? cl(.25 + (sp(2) - 50) * .02, .05, .7) : cl((sp(2) - 55) * .02, 0, .3)); if (!run_) { hold3 = 1; break; } if (est < -.35 || rnd() > (side ? .6 : .95)) break; }
      else if (q == 4 && !fc && est + g() * .2 > .34) { hold3 = 1; continue; } // 뛰면 죽는 번트에는 3루 주자가 멈춘다
      else if (est + g() * .25 < .08) continue;
      const out = est + g() * .32 > 0, rc = cover(q), rt0 = hop(i); if (rc == 0) go(0, HM, .15, 6.8);
      const a = toss(k, q, h.t + rel_, vt, { to: rc, due: rt0, min: out ? 0 : rt0 + .08, ...(fc ? { pv: 1 } : { tag: 1, bag: 1, ...(q == 4 ? { at: HM } : {}) }) }), rt = out ? Math.max(rt0, a + (fc ? .12 : .17)) : Math.min(rt0, a - .07), gap = Math.abs(a - rt);
      const e0 = a + .76, n1 = Math.max(e0 + dist(BASE[q], BASE[1]) / 35, endOf(by(c1)).t1 + .05), dp = out && fc && n1 < ba - .03, thr1 = out && fc && n1 < ba + .45 && c1 != rc, r = run(i, q, rt, { out: out ? a : 0, sl: fc || gap > .75 ? 'feet' : sp(i) > 64 && rnd() < .5 ? 'head' : 'feet' });
      contest(r, a, q, out, { force: fc, by: rc, end: thr1 ? a + .62 : 99 }); P.calls.push([a, out ? '아웃' : '세이프']); P.outs = out ? 1 : 0; if (!out) q == 4 ? P.score++ : P.bases[q - 1] = 1;
      let ez = a; if (thr1) { const w = by(rc), n = endOf(w).b, d_ = V(BASE[1].x - n.x, 0, BASE[1].z - n.z).normalize(); go(rc, n.clone().addScaledVector(d_, .5).addScaledVector(V(-d_.z, 0, d_.x), q == 4 ? -.3 : .9), a + .13, 3); ez = toss(rc, 1, e0, 36, { to: c1, min: dp ? 0 : ba + .1, due: ba }); P.calls.push([ez, dp ? '아웃' : '세이프']); }
      bat(1, dp ? Math.max(ba, ez + .13) : ba, dp ? { out: ez } : {}); if (dp) P.outs = 2; else P.bases[0] = 1;
      for (let j = 2; j >= 0; j--) if (b[j] && j != i) { if (j == 2 && hold3 && !forced(2)) { stay(j, { peek: .9 }); P.bases[2] = 1; continue; } const free = j == 2 || j + 1 != 3 || !P.bases[2]; if (bunt || forced(j) || q == 4 && j < 2) { if (free) { run(j, j + 2, hop(j)); if (j == 2) { if (st.o + P.outs < 3) P.score++; } else P.bases[j + 1] = 1; } else { stay(j); P.bases[j] = 1; } } else { stay(j, { peek: .9 }); P.bases[j] = 1; } }
      P.how = dp ? (q == 4 ? '홈 병살타' : '번트 병살') : out ? (bunt ? '번트 실패' : '야수선택') : q == 4 ? (bunt ? '스퀴즈 성공' : '홈 세이프') : '야수선택'; P.sub = dp ? seqTxt(P) : q == 4 ? out ? fc ? '홈에서 포스아웃' : '홈에서 태그아웃' : '' : out ? `${q}루에서 앞 주자 아웃` : `${q}루 세이프`; P.duel = q;
      P.dec = Math.max(a, thr1 && !dp ? 0 : ez, out ? 0 : rt) + .03; P.end = Math.max(a, ez, rt, ba) + 1.1; return P;
    }
    // 베이스가 코앞이면 넘겨주지 않고 직접 밟는다. 건네주고 받아 던지는 것보다 빠를 때만. 투아웃이면 1루까지 던지는 것보다 빠를 때
    if (!bunt && !slow && b[0] && k < 5) {
      const step = q => h.t + .14 + Math.max(.12, dist(away, BASE[q]) - .35) / 6.1, q = [k == 4 || k == 3 ? 3 : 0, k == 1 || k == 0 ? 0 : 2].filter(q => q && forced(q - 2) && step(q) < legT(q - 2, 1) - .12 && dist(away, BASE[q]) < 9).sort((x, y) => step(x) - step(y))[0];
      const c = q ? step(q) : 0, thr1 = q ? Math.max(c + .62 + dist(BASE[q], BASE[1]) / 36, endOf(by(c1)).t1 + .05) : 0, tossT = q ? Math.max(t0 + dist(away, BASE[2]) / 33, k == 2 || k == 3 ? endOf(by(sec)).t1 + .05 : 0) + MOVE.piv + dist(BASE[2], BASE[1]) / 35 : 0, i = q - 2;
      if (q && (two ? c < t0 + dist(away, BASE[1]) / 35 : thr1 < tossT + .04)) {
        const n = endOf(f).b.clone(), o = q == 2 ? sec : c3; if (o != k && by(o).mv.length) { const m = by(o).mv[by(o).mv.length - 1], u = spot(q, -2.6).sub(m.a), v = dist(m.a, m.b) / (m.t1 - m.t0); m.b.copy(m.a).add(u); m.t1 = m.t0 + Math.max(.05, u.length() / v); } /* 베이스는 비워 준다 */ go(k, BASE[q], h.t + .14, 6.1); const x = endOf(f), bg = foot(f, q, n, x.t1, .05); bg.t0 = x.t1 - .2; bg.t2 = x.t1 + .12; const a = x.t1, rt = Math.max(legT(i, 1), a + .13), dp = !two && thr1 < ba - .04; P.calls.push([a, '아웃']); P.solo = q; P.seq.push(k);
        run(i, q, rt, { out: a, sl: rt - a < .9 ? 'feet' : null }); let e = a; if (!two) { const d_ = V(BASE[1].x - BASE[q].x, 0, BASE[1].z - BASE[q].z).normalize(); go(k, endOf(f).b.clone().addScaledVector(d_, .9).addScaledVector(V(-d_.z, 0, d_.x), q == 2 ? .5 : -.4), a + .06, 4); e = toss(k, 1, a + .62, 36, { to: c1, min: dp ? 0 : ba + .1, due: ba }); P.calls.push([e, dp ? '아웃' : '세이프']); }
        bat(1, dp ? Math.max(ba, e + .13) : ba, dp ? { out: e } : {}); P.outs = dp ? 2 : 1; if (!dp && !two) P.bases[0] = 1; for (let j = 2; j >= 0; j--) if (b[j] && j != i) { const to = forced(j) || j > i || q == 2 ? j + 2 : j + 1; run(j, to, legT(j, 1)); if (to == 4) { if (st.o + P.outs < 3) P.score++; } else if (st.o + P.outs < 3) P.bases[to - 1] = 1; }
        P.how = dp ? '병살타' : two ? '땅볼' : '야수선택'; P.sub = dp ? `${WHO[k]}가 ${q}루를 밟고 1루로` : `${WHO[k]}가 직접 ${q}루를 밟았다`; P.dec = e; P.end = e + 1.1; return P;
      }
    }
    // 앞선 주자를 잡을 수 있으면 먼저 잡고, 시간이 남으면 1루까지: 병살 / 야수선택
    const lead = !bunt && !two && b[0] ? (full && [0, 1, 4, 8].includes(k) && away.z < 27 ? 4 : [0, 1, 2, 3, 4].includes(k) ? 2 : 0) : 0;
    if (lead) {
      // 1루수가 잡아 다른 베이스로 던지면 1루가 빈다. 베이스 가까이서 잡았으면 던지고 스스로 돌아가 밟고, 아니면 투수가 뛰어와 밟는다
      const own = k == 1 && h.self && t0 + .24 + dist(away, spot(1)) / 6 < .12 + dist(by(0).p0, spot(1)) / 6.6;
      const i = lead == 4 ? 2 : 0, rc = lead == 4 ? 8 : sec, c1b = k == 1 && !own ? 0 : 1, tap = lead == 2 && dist(away, BASE[2]) < 7, flip = tap ? .24 : MOVE.dp, ar = Math.max(t0 - flip + dist(away, BASE[lead]) / (tap ? 15 : 34), endOf(by(rc)).t1 + .05), rt = legT(i, 1); // flip: 가까우면 밑으로 톡 건넨다
      if (rc != k && ar < rt - .08 && !hs(i)) {
        const a = toss(k, lead, t0 - flip, tap ? 15 : 34, { to: rc, due: rt, pv: 1 }); if (own) go(1, spot(1), f.thr[f.thr.length - 1].t + .24, 6); else if (h.self) go(0, spot(1), .12, 6.6); const e0 = a + (lead == 4 ? .76 : MOVE.piv), dst = BASE[1], natural = Math.max(e0 + dist(BASE[lead], dst) / 35, endOf(by(c1b)).t1 + .05), dp = natural < ba - .04;
        run(i, lead, Math.max(rt, a + .13), { out: a, sl: lead == 2 ? 'feet' : 'feet' }); P.calls.push([a, '아웃']);
        { const g = by(rc), n = endOf(g).b, d_ = V(BASE[1].x - n.x, 0, BASE[1].z - n.z).normalize(); go(rc, n.clone().addScaledVector(d_, lead == 4 ? .5 : .1).addScaledVector(lead == 4 ? V(0, 0, 1) : V(.707, 0, -.707), lead == 4 ? .28 : 1), a + .13, 3); } // 베이스를 차고 주자가 들어오는 길에서 비켜나며 던진다
        const e = toss(rc, 1, e0, 36, { to: c1b, min: dp ? 0 : ba + .1, due: ba });
        bat(1, dp ? Math.max(ba, e + .13) : ba, dp ? { out: e } : {}); P.outs = dp ? 2 : 1; P.calls.push([e, dp ? '아웃' : '세이프']); P.how = dp ? (lead == 4 ? '홈 병살타' : '병살타') : '야수선택'; P.sub = dp ? seqTxt(P) : lead == 4 ? '홈에서 3루 주자 아웃' : '2루에서 1루 주자 아웃'; if (!dp) P.bases[0] = 1;
        if (lead == 4) { run(1, 3, legT(1, 1)); run(0, 2, legT(0, 1)); P.bases[2] = P.bases[1] = 1; } else { if (b[1]) { run(1, 3, legT(1, 1)); P.bases[2] = 1; } if (b[2]) { run(2, 4, legT(2, 1)); if (st.o + P.outs < 3) P.score++; } }
        P.dec = e; P.end = e + 1.1; return P;
      }
    }
    const e = h.self ? (() => { const g = by(1), n = endOf(g).b.clone(); go(1, BASE[1], h.t + .28 + slow, 6.2); const x = endOf(g), b_ = foot(g, 1, n, x.t1, .05); b_.t0 = x.t1 - .2; return x.t1; })() : (() => { // 여유가 있으면 급하게 던지지 않는다: 1루 쪽으로 스텝을 밟으며 자세를 잡고, 조금 부드럽게 정확히
      const d = dist(endOf(f).b, BASE[1]), ez = bunt || slow || two || d < 12 ? 0 : cl(ba - t0 - d / MOVE.arm - .42, 0, .85); P.lax = ez > .22 ? ez : 0; return toss(k, 1, t0 + P.lax * .86, P.lax ? d / (d / MOVE.arm + P.lax * .14) : MOVE.arm, { to: c1, min: 0, due: ba, lax: P.lax }); })(), ea = e; P.outs = 1; P.how = h.how; P.dec = e; P.calls.push([e, '아웃']); bat(1, Math.max(ba, ea + .1), { out: e, ...(ba - ea < .12 && bs > 72 && rnd() < .35 ? { sl: 'head' } : {}) }); if (h.self) P.self = 1;
    let next = 9, adv = 0; for (let i = 2; i >= 0; i--) if (b[i]) { const f_ = forced(i), ok = two || f_ || hs(i) || (i == 2 && hold3 ? false : bunt) || (i == 1 ? right : i == 2 ? [2, 3].includes(k) && !hold3 : true), to = ok && (i + 1 < next || i == 2) ? i + 2 : i + 1; to > i + 1 ? run(i, to, hop(i)) : stay(i, { peek: .9 }); if (to > i + 1) adv = Math.max(adv, to); if (to == 4) { if (!two) P.score++; } else { P.bases[to - 1] = 1; next = to - 1; } }
    if (!two && adv) { if (bunt) P.how = '희생번트'; else { P.how = '진루타'; P.sub = adv == 4 ? '' : `주자 ${adv}루로`; P.adv = 1; } } if (!P.sub && P.seq.length > 1 && P.how != '진루타') P.sub = k == 1 && c1 == 0 ? '투수가 1루 커버' : `${WHO[k]} 땅볼`; P.end = e + 1; return P;
  }
  if (h.out) { // 뜬공, 직선타
    P.outs = 1; P.how = h.how; P.dec = h.t; P.calls.push([h.t, '아웃']); bat(1, Math.max(5.2, h.t + 1.6), { out: h.t }); P.bases = b.map(x => x ? 1 : 0);
    if (f.dive) P.sub = `${WHO[k]}가 몸을 날렸다`; else if (h.sup) P.sub = `${WHO[k]}가 뛰어올랐다`; else P.sub = `${WHO[k]} ${of ? (h.how == '직선타' ? '직선타' : '뜬공') : ''}`.trim();
    if (k < 5 && h.how != '직선타' && !bunt && !two && b[0] && b[1] && k != 8) { P.how = '인필드플라이'; P.sub = '주자는 그대로'; b.forEach((x, i) => x && stay(i)); P.end = h.t + 1.4; return P; }
    // 직선타에 튀어 나간 주자는 돌아가다 잡히기도 한다
    if ((k < 5 || bunt) && (h.how == '직선타' || bunt) && !two) { const i = hs(0) || b[0] && !b[1] && k != 0 ? 0 : b[1] ? 1 : -1; if (i >= 0 && b[i] && k != (i ? sec : c1) && rnd() < (hs(i) ? .85 : bunt ? .3 : .2)) { const to = i ? sec : c1 == 0 ? 1 : c1, bk = i + 1; if (to != k) { const e = toss(k, bk, h.t + .74 + slow, 33, { to, tag: 1 }); b.forEach((x, j) => x && j != i && stay(j, { peek: h.t })); stay(i, { back: e + .12, out: e, sl: 'head' }); by(to).tag = { t: e, r: P.runs[P.runs.length - 1] }; P.outs = 2; P.bases[i] = 0; P.how = '직선타 병살'; P.sub = `${bk}루 주자 귀루 실패`; P.dec = e; P.calls.push([e, '아웃']); P.end = e + 1.1; return P; } } }
    // 희생플라이: 주자 발, 거리, 어깨로 홈 승부가 갈린다
    const A = ARM(f.fv), dHm = dist(away, HM), go3 = b[2] && of && !two && deep > 56, ra = h.t + .1 + pi(2) - .02, na_ = X => h.t + X.rel + slow + carry({ ...X, far: 99 }, dHm) * 1.03, na = na_(A);
    if (go3 && na_(AVG) - ra > lerp(-.02, .22, rnd())) {
      const mr = na - ra + g() * .3, out = mr < 0 /* 공이 글러브에 먼저 닿으면 아웃, 주자가 먼저 닿으면 세이프 */, e = out ? ra - cl(-mr, .12, .3) : Math.max(na, ra + cl(mr, .1, 1.4)); const r = runner(3, 4, h.t + .1, ra, { s: sp(2), out: out ? e : 0 });
      const t = toss(k, 4, h.t + A.rel + slow, dHm / Math.max(.5, e - h.t - A.rel - slow), { to: 8, at: HM, min: e, arc: .045, tag: 1, bag: 1 }); r.sl = out || t - ra < .75 ? (sp(2) > 66 && rnd() < .5 ? 'head' : 'feet') : null; P.bases[2] = 0; go(0, V(2.4, 0, -4.6), .6, 4.6);
      for (const i of [1, 0]) if (b[i]) { const ok = i == 1 && deep > 84 && land.x < 14; if (ok) { runner(2, 3, h.t + .1, h.t + .1 + pi(1), { s: sp(1) }); P.bases[1] = 0; P.bases[2] = 1; } else stay(i, { peek: Math.min(h.t, 2.2) }); }
      P.shots.push({ a: Math.max(.9, h.t - 1.9), b: h.t + .92 + slow, k: 'of', f: k }, { a: h.t + .92 + slow, b: Math.min(t, ra) - .85, k: 'top' }); contest(r, t, 4, out);
      if (out) { P.outs = 2; P.how = '홈 보살'; P.sub = `${WHO[k]} → 포수, 태그아웃`; P.dec = t + .05; } else { P.score = 1; P.how = '희생플라이'; P.sub = ''; P.dec = Math.max(ra + .05, Math.min(t, ra + .5)); } P.calls.push([t, out ? '아웃' : '세이프']); P.end = Math.max(t, ra) + 1.25; return P;
    }
    let tag3 = null; if (of && b[1] && !b[2] && !two && deep > 74) { const ta = h.t + .1 + pi(1), d3 = dist(away, BASE[3]), arr3 = X => h.t + X.rel + slow + carry(X, d3) + .1; if (arr3(AVG) - ta > lerp(.02, .4, rnd())) { const mr = arr3(A) - ta + g() * .26, out = mr < 0; tag3 = { ta, out, e: out ? ta - cl(-mr, .12, .3) : ta + cl(mr, .1, 1.4), d3, r: runner(2, 3, h.t + .1, ta, { s: sp(1), sl: 'feet' }) }; if (out) { tag3.r.out = tag3.e; P.outs = 2; } P.bases[1] = 0; P.bases[2] = out ? 0 : 1; P.how = out ? '3루 보살' : '진루타'; P.sub = out ? `${WHO[k]} → 3루수, 태그아웃` : '태그업, 2루 주자 3루로'; P.adv = out ? 0 : 1; } }
    b.forEach((x, i) => { if (x && !(i == 1 && tag3)) stay(i, hs(i) ? { back: Math.max(h.t + 1.4, hs(i) + 1.6) } : { peek: Math.min(h.t, 2.2) }); });
    if (of) {
      if (deep > 82 && h.t > 3 && (b[2] || rnd() < .4)) P.shots.push({ a: Math.max(.9, h.t - 1.9), b: h.t + .55, k: 'of', f: k }); const n0 = h.t + A.rel + slow;
      if (tag3) { const q = tag3; let t; if (q.d3 <= A.far) t = toss(k, 3, n0, q.d3 / Math.max(.4, q.e - n0), { to: c3, min: q.e, arc: .04, tag: 1, bag: 1 }); else { const p = relay(BASE[3], .5); t = relayTo(p, 3, c3, q.e)[1]; } contest(q.r, t, 3, q.out); P.calls.push([t, q.out ? '아웃' : '세이프']); P.dec = q.out ? t + .05 : Math.max(q.ta, h.t); P.end = Math.max(t, q.ta) + (q.out ? 1.2 : .9); }
      else { const d2 = dist(away, BASE[2]), dir = d2 <= A.far && sec != k; if (!dir) relay(BASE[2], .56); const e = dir ? toss(k, 2, n0 + .1, Math.min(A.sp, 27), { to: sec }) : toss(k, 0, n0, 29, { to: cut, at: endOf(by(cut)).b }); P.end = Math.min(e, h.t + 2.2) + .5; }
    } else P.end = h.t + 1.3; return P;
  }
  // 안타. 외야로 빠진 공은 어깨와 거리로 공이 각 베이스에 닿는 때를 재고 주자의 발과 견준다. 주자는 보통 어깨로 짐작하고 뛰고, 결과는 진짜 어깨로 갈린다
  const OF = of && k != 8, A = ARM(f.fv), wl = h.wall ? .3 : 0, nat = h.t + A.rel + slow + wl, E = OF && h.est, eT = E ? E.t : h.t, eP = E ? V(E.at.x, 0, E.at.z) : away, reachB = (X, q) => eT + X.rel + slow + wl + carry(X, dist(eP, q == 4 ? HM : BASE[q])) + .1, batT = n => n == 1 ? toFirst(bs, bunt) : [0, 0, .95, .85][n] + n * per(bs); let n = h.bases, stretch = 0;
  if (OF) { const w2 = reachB(AVG, 2) - batT(2), w3 = reachB(AVG, 3) - batT(3); n = w3 > lerp(-.1, .35, rnd()) ? 3 : w2 > lerp(-.06, .34, rnd()) ? 2 : 1; if (h.wall && n < 2 && w2 > -.5) n = 2; h.bases = n; stretch = n > 1; }
  const arr = batT(n); P.bases[n - 1] = 1; P.how = ['', '안타', '2루타', '3루타'][n];
  if (k < 5 || k == 8) {
    const d = dist(away, BASE[1]), natural = h.t + (bunt ? .85 : MOVE.rel + .06) + slow, e = k == 1 ? h.t + .9 : toss(k, 1, natural, 35, { to: c1, min: arr + .06, due: arr }), sl = e - arr < .16 && k != 1 && rnd() < .3 ? 'head' : null; bat(1, k == 1 ? Math.min(arr, 4.2) : Math.min(arr, e - .06), sl ? { sl } : {}); let next = 9;
    for (let i = 2; i >= 0; i--) if (b[i]) { const fc = b.slice(0, i + 1).every(Boolean), to = fc || bunt || right && i == 1 && next > 3 ? i + 2 : i + 1; to > i + 1 ? run(i, to, legT(i, 1)) : stay(i, { peek: 1 }); if (to == 4) P.score++; else { P.bases[to - 1] = 1; next = to; } }
    P.how = bunt ? '번트 안타' : '내야안타'; P.dec = Math.max(arr, e); P.calls.push([P.dec, '세이프']); P.end = P.dec + 1; return P;
  }
  const cand = []; let next = 9;
  for (let i = 2; i >= 0; i--) if (b[i]) {
    let to = Math.min(4, i + 1 + n), ex = 0; const more = to + 1;
    if (to < 4 && (more == 4 || more < next)) { const w = reachB(AVG, more) - legT(i, more - i - 1); if (w > (more == 4 ? two ? lerp(-.22, .12, rnd()) : lerp(-.05, .3, rnd()) : two ? lerp(.1, .5, rnd()) : lerp(0, .4, rnd()))) { to = more; ex = 1; } }
    if (to < 4 && to >= next) { to = next - 1; ex = 0; } const t1 = legT(i, to - i - 1), r = run(i, to, t1); if (to == 4) P.score++; else { P.bases[to - 1] = 1; next = to; } if (ex) cand.push({ i, r, q: to, m: reachB(A, to) - t1 });
  }
  const rb = bat(n, arr); if (stretch) cand.push({ i: -1, r: rb, q: n, m: reachB(A, n) - arr });
  // 어디로 던질까: 잡을 만한 주자 가운데 가장 앞선 베이스. 홈은 조금 늦어도 던져 본다
  cand.sort((x, y) => y.q - x.q); const hit = cand.find(c => c.m < .4) || cand.find(c => c.q == 4 && c.m < 1.1), cover = q => q == 4 ? 8 : q == 3 ? c3 : sec, dTo = q => dist(away, q == 4 ? HM : BASE[q]);
  if (hit && cover(hit.q) != k) {
    const { q, r } = hit, mr = hit.m + g() * .28; let out = mr < 0; const e = out ? r.t1 - cl(-mr, .12, .3) : r.t1 + cl(mr, .1, .8), D = dTo(q), dir = D <= A.far, at = q == 4 ? HM : undefined; let t; if (q == 4) go(0, V(2.4, 0, -4.6), .8, 4.6);
    if (!dir) { const p = relay(q == 4 ? HM : BASE[q], .55), R2 = relayTo(p, q, cover(q), e, at); t = R2[1]; if (q == 4) P.shots.push({ a: R2[0] - .5, b: r.t1 - .85, k: 'top' }); }
    else { const t0 = nat + cl(e - nat - D / (A.sp - 1), 0, 2) * .35; t = toss(k, q, t0, D / Math.max(.4, e - t0), { to: cover(q), at, min: e, arc: .04, tag: 1, bag: 1 }); P.shots.push({ a: t0 + .12, b: r.t1 - .85, k: 'top' }); }
    if (out && t > r.t1 - .06) { out = false; r.t1 = Math.min(r.t1, t - .08); } // 받는 사람이 늦게 닿으면 살았다
    // 홈으로 던지는 사이 타자가 2루까지
    if (q == 4 && n == 1 && !P.bases[1] && bs > 56) { rb.to = 2; rb.t1 = Math.max(arr + per(bs) - .1, t + .4); P.bases[0] = 0; P.bases[1] = 1; P.more = 1; }
    r.sl = Math.abs(t - r.t1) < .72 ? (r.s > 66 && rnd() < .5 ? 'head' : 'feet') : null; const by_ = dir ? `${WHO[k]} ${q == 4 ? '홈' : q + '루'} 송구` : '중계 플레이';
    if (out) { r.out = t; P.outs = 1; P.kill = q; if (q == 4) P.score--; else { P.bases[q - 1] = 0; if (r == rb) h.bases = q - 1; } if (st.o == 2) for (const x of P.runs) if (x != r && x.to == 4 && x.t1 > t) P.score = Math.max(0, P.score - 1); P.how = q == 4 ? P.how : r == rb ? ['', '안타', '안타', '2루타'][q] : P.how; P.sub = `${by_} · ${q == 4 ? '홈' : q + '루'}에서 태그아웃`; } else P.sub = P.more ? '송구 사이 타자는 2루까지' : dir ? '' : q == 4 ? '중계 플레이' : ''; if (h.wall && !out) P.sub = '담장 직격';
    if (r != rb) rb.round = 1; contest(r, t, q, out); P.calls.push([t, out ? '아웃' : '세이프']); P.dec = Math.max(t, r.t1) + .05; P.end = Math.max(t, arr, r.t1, rb.t1) + 1.1; return P;
  }
  // 승부가 없으면 주자 앞 베이스로 바로. 3루에 멈춘 주자가 있으면 홈 쪽 길목에서 끊는다. 너무 멀면 중계
  const tq = n == 3 ? 3 : 2, hold = P.bases[2] && n < 3, dir = !hold && dTo(tq) <= A.far && cover(tq) != k; if (h.wall) P.sub = '담장 직격'; if (n == 1) rb.round = 1;
  if (dir) { const e = toss(k, tq, nat, A.sp, { to: cover(tq), min: n > 1 ? arr + .1 : 0, tag: n > 1 ? 1 : 0, bag: 1 }); if (n > 1) { const gap = e - arr; rb.sl = pickSlide(bs, gap, 0, 1, rnd()); if (rb.sl && gap < .8) contest(rb, e, tq, 0); P.calls.push([e, '세이프']); } P.dec = Math.max(h.t + .3, n > 1 ? arr - .1 : 3.4); P.end = Math.max(e + .7, arr + .9); return P; }
  const p = relay(hold ? HM : BASE[tq], hold ? .5 : .56), m1 = toss(k, 0, nat, A.sp + 1, { to: cut, at: p }); if (!hold) go(cut, p.clone().lerp(BASE[2], .4), m1 + .5, 3.4); if (n > 1) { rb.sl = m1 - arr < .3 ? 'feet' : null; P.calls.push([arr, '세이프']); } P.dec = Math.max(h.t + .3, n > 1 ? arr - .1 : 3.4); P.end = Math.max(m1 + .7, arr + .9); return P;
}

/** 도루: o {i 주자 자리(0=1루), ok, gain 이미 달린 거리(m), bases, left 좌타석} */
export function steal(o, F, h) {
  h = { sp: 'steal', k: 8, t: 0, first: 0, foul: false, r: { solid: 0 }, bases: 0, path: [V(0, .9, -1.5)], at: V(0, .9, -1.5), ...h }; const P = blank(h), { by, go, runner, toss } = kit(P, F), b = o.bases, s = b[o.i].spd ?? 50, base = o.i + 2, cv = base == 3 ? 4 : o.left ? 3 : 2, q = BASE[base].clone().lerp(V(0, 0, 19.4), .035); if (base == 2) q.x += .35;
  const f = by(8); f.p.set(0, 0, -1.55); f.p0.copy(f.p); f.cat.push({ t: -1, main: 1 }); f.mv.push({ a: f.p0.clone(), b: V(.1, 0, -.7), t0: .02, t1: .4 }); go(cv, q, -.75, 7.2); if (base == 2) go(5 - cv, V(cv == 2 ? 8 : -8, 0, 46), 0, 6); go(6, V(0, 0, 66), .1, 6);
  const e = toss(8, base, .62, base == 2 ? 36 : 33, { to: cv, at: q, arc: .02, bag: 1, tag: 1 }), mg = o.ok ? .1 + Math.random() * .22 : .12 + Math.random() * .16, t1 = o.ok ? e - mg : e + mg, eff = LEG + 1.7, t0 = -o.gain * t1 / Math.max(6, eff - o.gain); b.forEach((x, i) => { if (x && i != o.i) runner(i + 1, i + 1, 0, 0, { s: x.spd }); });
  const r = runner(o.i + 1, base, t0, t1, { s, sl: s > 62 && Math.random() < .55 ? 'head' : 'feet', out: o.ok ? 0 : e }); by(cv).tag = { t: e, r }; P.outs = o.ok ? 0 : 1; P.bases = b.map(x => x ? 1 : 0); P.bases[o.i] = 0; if (o.ok) P.bases[o.i + 1] = 1; P.how = o.ok ? '도루 성공' : '도루 실패'; P.sub = o.ok ? `${base}루 훔쳤다` : `포수 → ${WHO[cv]}, 태그아웃`; P.calls.push([e, o.ok ? '세이프' : '아웃']);
  P.shots.push({ a: -1, b: Math.min(e, t1) - .72, k: 'steal', base }, { a: Math.min(e, t1) - .72, b: 99, k: 'bag', base }); P.dec = Math.max(e, t1) + .05; P.end = P.dec + 1.15; return P;
}
/** 1루 견제 */
export function pickoff(o, F) {
  const h = { sp: 'pick', k: 0, t: 0, first: 0, foul: false, r: { solid: 0 }, bases: 0, path: [V(0, 1.2, 17.5)], at: V(0, 1.2, 17.5) }, P = blank(h), { by, go, runner, toss } = kit(P, F), b = o.bases; const f = by(0); f.p.set(0, 0, RUBBER - .5); f.p0.copy(f.p); f.cat.push({ t: -1, main: 1 }); const q = BASE[1].clone().lerp(V(0, 0, 19.4), .04); go(1, q, -1.2, 7);
  const e = toss(0, 1, .55, 32, { to: 1, at: q, arc: .015, bag: 1, tag: 1 }), bk = o.out ? e + .2 : e - .14; b.forEach((x, i) => x && runner(i + 1, i + 1, 0, 0, { s: x.spd, ...(i ? {} : { back: bk, sl: 'head', out: o.out ? e : 0, far: 3.6 }) })); by(1).tag = { t: e, r: P.runs.find(r => r.from == 1) }; P.bases = b.map(x => x ? 1 : 0); if (o.out) { P.bases[0] = 0; P.outs = 1; } P.how = o.out ? '견제사' : '견제'; P.sub = o.out ? '1루 주자 아웃' : '주자 귀루'; P.shots.push({ a: -1, b: 99, k: 'pick' }); P.calls.push([e, o.out ? '아웃' : '세이프']); P.dec = Math.max(e, bk) + .05; P.end = P.dec + .8; return P;
}
/** 폭투: 뒤로 빠진 공을 포수가 쫓는 사이 주자가 한 베이스씩 */
export function wild(o, F, from) {
  const x = (from.x || .1) > 0 ? 2.4 : -2.4, path = []; for (let i = 0; i <= 150; i++) { const u = i / 60, k = 1 - Math.exp(-u * 1.5); path.push(V(lerp(from.x, x, k), Math.max(.04, .5 * Math.abs(Math.sin(u * 6)) * Math.exp(-u * 2.6)), lerp(-.8, -9.6, k))); }
  const h = { sp: 'wild', k: 8, t: 2.05, first: .1, foul: false, r: { solid: 0 }, bases: 0, path, at: path[123] }, P = blank(h), { by, go, runner } = kit(P, F), b = o.bases, f = by(8); f.p.set(0, 0, -1.6); f.p0.copy(f.p); f.mv.push({ a: f.p0.clone(), b: V(h.at.x, 0, h.at.z + .3), t0: .35, t1: 2 }); f.cat.push({ t: h.t, main: 1 }); go(0, V(.8, 0, .9), .3, 6.4);
  b.forEach((q, i) => { if (!q) return; runner(i + 1, i + 2, .25, .25 + per(q.spd) - .25, { s: q.spd, sl: i == 2 ? 'feet' : null }); if (i == 2) P.score++; else P.bases[i + 1] = 1; }); P.how = '폭투'; P.sub = P.score ? '3루 주자 홈인' : '주자 한 베이스씩'; P.shots.push({ a: -1, b: 99, k: 'wild' }); P.dec = Math.max(...P.runs.map(r => r.t1)) + .05; P.end = P.dec + 1; return P;
}
/** 낫아웃: 놓친 세 번째 스트라이크. 포수가 1루로 던진다 */
export function dropped(o, F) {
  const h = { sp: 'drop', k: 8, t: 0, first: 0, foul: false, r: { solid: 0 }, bases: 0, path: [V(.2, .1, -1.1)], at: V(.2, .1, -1.1) }, P = blank(h), { by, go, runner, toss } = kit(P, F), b = o.bases, f = by(8); f.p.set(0, 0, -1.55); f.p0.copy(f.p); f.cat.push({ t: .55, main: 1 }); f.mv.push({ a: f.p0.clone(), b: V(-.7, 0, -.4), t0: .05, t1: .7 }); go(1, V(-18.8, 0, 20.3), .1, 6);
  const run = toFirst(o.spd) + .35, e = toss(8, 1, 1.35, 30, { to: 1, min: o.ok ? run + .12 : 0, due: run }); b.forEach((x, i) => x && runner(i + 1, i + 1, 0, 0, { s: x.spd })); runner(0, 1, .45, o.ok ? run : Math.max(run, e + .15), { bat: 1, s: o.spd, out: o.ok ? 0 : e }); P.bases = b.map(x => x ? 1 : 0); if (o.ok) P.bases[0] = 1; P.how = '낫아웃'; P.sub = o.ok ? '타자 1루에서 살았다' : '포수가 1루로 던져 아웃'; P.dec = e + .03; P.end = e + 1; return P;
}

/** 주자가 시각 t까지 달린 거리(m)와 미끄러지는 정도 */
function travel(r, t) {
  const D = (r.to - r.from) * LEG - (r.sl ? BACK(r) : 0), sl = Math.min(slideLen(r.sl), D * .4), T_ = Math.max(.1, r.t1 - r.t0), a = Math.min(r.bat ? .85 : .5, T_ * .3), v = ((D - sl) + sl / .66) / (T_ - a / 2), ts = r.t1 - sl / (.66 * v), x = t - r.t0; if (x <= 0) return { d: 0, v, ts, D, sl }; if (t >= r.t1) return { d: D, v, ts, D, sl }; if (t < ts || !sl) return { d: Math.min(D, x < a ? v * x * x / a / 2 : v * (x - a / 2)), v, ts, D, sl }; const u = (t - ts) / (r.t1 - ts); return { d: D - sl + sl * (1.515 * u - .515 * u * u), v, ts, D, sl }; // 서서히 빨라진 뒤 제 속도로
}
export const gained = (r, t) => travel(r, t).d;
/** 미끄러져 멈춘 몸(골반)이 베이스 중심에서 뒤로, 옆으로 떨어진 거리 */
const BACK = r => r.sl == 'head' ? 1.22 : r.sl == 'hook' ? .82 : r.to == 4 ? .78 : .98, LAT = r => r.sl == 'hook' ? .5 : r.sl == 'head' ? .22 : r.to == 4 ? .34 : .14;
/** 미끄러지는 주자의 손이나 발이 닿을 베이스 위의 점 */
function touchAt(r, yaw, sl, t) {
  const i = r.back ? r.from : r.to, B = BASE[i], d = V(Math.sin(yaw), 0, Math.cos(yaw)), out = V(B.x - 0, 0, B.z - 19.4), n = V(d.z, 0, -d.x); if (n.dot(out) < 0) n.negate(); const hand = r.sl == 'head', edge = v => i % 4 ? RIM(i, v) / .72 : .19, e = r.sl == 'hook' ? d.clone().negate().addScaledVector(n, .9).normalize() : d.clone().negate(), p = B.clone().addScaledVector(e, hand ? edge(e) * .62 : i % 4 ? edge(e) : .1).setY(hand ? TOP(i) : i % 4 ? 0 : .02);
  return { p, d, n, lat: LAT(r), flat: i % 4 ? 0 : 1, w: sm(t, sl.e - Math.min(.34, sl.t + sl.e - t), sl.e), in: (hand ? .06 : .045) * (1 - Math.exp(-Math.max(0, t - sl.e) / .11)) };
}
/** 주자의 시각 t 위치. 두 베이스 이상이면 모서리를 돌아서 */
export function runPos(r, t) {
  const legs = r.to - r.from, q = legs ? travel(r, t) : null, u = legs ? q.d / LEG : 0, i = Math.min(Math.max(legs - 1, 0), Math.floor(u)), a = BASE[r.from + i], c = BASE[Math.min(4, r.from + i + (legs ? 1 : 0))]; const p = a.clone().lerp(c, u - i);
  let yaw = legs ? yawTo(a, c) : yawTo(BASE[r.from], BASE[(r.from + 1) % 5] || BASE[4]), moving = legs && t > r.t0 && t < r.t1, sl = null;
  if (!legs || t <= r.t0) {
    const n = BASE[Math.min(4, r.from + 1)], dir = n.clone().sub(BASE[r.from]).normalize(); let l = r.from && !r.bat ? lerp(r.ld ?? LEAD, LEAD, legs ? 0 : sm(t, .5, 1.6)) : 0; if (r.mv) { moving = true; if (r.mv < 0) yaw += Math.PI; }
    if (r.peek) { l += 4 * sm(t, .2, 1) * (1 - sm(t, r.peek, r.peek + 1.2)) - 2 * sm(t, r.peek, r.peek + 1.2); if (t > .2 && t < r.peek + 1.2 && Math.abs(l - 2.2) > .05) moving = t < 1 || t > r.peek; }
    if (r.back) { const far = r.far || 5.4, t0 = r.far ? .28 : .75; if (t < t0) { l = r.far ? far : lerp(2.2, far, sm(t, .1, .7)); moving = !r.far && t > .1; } else { l = lerp(far, r.sl ? BACK(r) : .22, cl((t - t0) / (r.back - t0), 0, 1)); yaw += Math.PI; moving = t < r.back; if (r.sl && t > r.back - .34) sl = { k: r.sl, t: t - r.back + .34, e: r.back }; } }
    p.addScaledVector(dir, l);
  }
  if (r.box) { const d = q?.d || 0, u = cl(d / 11, 0, 1), k = 1 - sm(u, 0, 1), s = 6 * u * (1 - u) / 11; p.x += r.box.x * k; p.z += r.box.z * k; if (u < 1 && legs) yaw = Math.atan2(Math.sin(yaw) - r.box.x * s, Math.cos(yaw) - r.box.z * s); } // 타석에 선 자리에서 바로 1루로 뛴다
  if (legs) { const l0 = r.from && !r.bat ? (r.ld ?? LEAD) * (1 - cl(u, 0, 1)) : 0; if (t > r.t0) p.addScaledVector(V(Math.sin(yaw), 0, Math.cos(yaw)), l0); }
  if (legs) { // 파울 쪽 주로로 부풀려 달려서 베이스에 선 야수와 겹치지 않는다. 마지막 구간은 휘어 들어오는 길 그대로 몸을 돌린다
    const f = u - i, last = i == legs - 1, n = a.clone().lerp(c, .5).sub(V(0, 0, 19.4)).setY(0).normalize(), end = last && (r.sl ? LAT(r) : r.to == 1 ? .8 : r.to == 4 ? .6 : 0), off = g => Math.sin(Math.PI * g) * (legs > 1 ? 1.5 : .7) + end * sm(g, .15, .7);
    if (r.sl && last && t > q.ts) { // 미끄러지기 시작한 자리에서 베이스까지 한 줄로. 손끝·발끝이 베이스에 닿도록 몸은 그만큼 뒤에서 멈추고, 일어나면 베이스로 올라선다
      const S = r.S0?.k == r.t1 + r.sl + r.to ? r.S0.p : (r.S0 = { k: r.t1 + r.sl + r.to, p: runPos(r, q.ts).p }).p, d = c.clone().addScaledVector(n, LAT(r)).sub(S).setY(0), L = d.length() - BACK(r); d.normalize(); yaw = Math.atan2(d.x, d.z);
      p.copy(S).addScaledVector(d, L * cl(1 - (q.D - q.d) / q.sl, 0, 1)).lerp(c.clone().addScaledVector(d, -.3), sm(t, r.t1 + .5, r.t1 + 1.1)); sl = { k: r.sl, t: t - q.ts, e: r.t1 };
    } else { p.addScaledVector(n, off(f)); if (last && f > .5 && t < r.t1) { const k = (off(f + .01) - off(f - .01)) / .02 / LEG * sm(f, .5, .74); yaw = Math.atan2(Math.sin(yaw) + n.x * k, Math.cos(yaw) + n.z * k); } }
  }
  if (legs && t >= r.t1 && !r.sl && (r.to == 1 || r.to == 4)) { const w = t - r.t1; if (r.round) { const w2 = cl(w, 0, 2.2), o = 4.6 * Math.sin(Math.PI * cl(w2 / 2, 0, 1)); yaw += -.9 * sm(w, 0, .4); p.addScaledVector(V(Math.sin(yaw), 0, Math.cos(yaw)), o); if (w > 1) yaw += Math.PI; moving = w < 1.9; } else { const z = w * 6 - w * w * 1.6, o = w < 1.8 && z > 0 ? Math.min(5, z) : 5; p.addScaledVector(V(Math.sin(yaw), 0, Math.cos(yaw)), o); moving = w < 1.7; } }
  if (legs && t >= r.t1 && !r.sl && (r.to == 2 || r.to == 3)) { const w = (t - r.t1) / .62; if (w < 1) { p.addScaledVector(V(Math.sin(yaw), 0, Math.cos(yaw)), Math.min(q.v, 9) * .62 * w * (1 - w) ** 2); moving = w < .3; } } // 서서 들어온 주자는 달리던 힘에 한 발 더 나갔다가 베이스로 돌아온다
  return { p, yaw, moving, sl, sp: legs ? q.v : 6, gone: r.to == 4 && legs && t > r.t1 + 2 };
}
export function runnerPose(a, r, t, i = 0) {
  const s = runPos(r, t); a.root.visible = !s.gone; const w = s.moving || s.sl && t < s.sl.e + .5 ? s.yaw : yawTo(s.p, V(0, 0, r.to != r.from && t > r.t1 ? 18 : 10)); if (r.a_ != a || t < r.pt) { r.a_ = a; r.yaw = w; } const dt = cl(t - (r.pt ?? t), 0, .05), d = r.pp ? Math.min(dist(s.p, r.pp), 9.5 * dt) : 0; r.yaw = turn(r.yaw, w, dt * (r.back || r.round ? 16 : 9)); r.pt = t; r.at = s.p; r.pp = s.p.clone(); r.v = dt ? lerp(r.v ?? 0, d / dt, 1 - Math.exp(-dt * 14)) : r.v ?? 0; r.ph = (r.ph ?? i * .3) + d / STRIDE(r.v); r.run = s.moving && !s.sl ? r.ph : null;
  if (s.sl && t < s.sl.e + .55) a.slideAt(s.p.x, s.p.z, r.yaw, s.sl.k, s.sl.t, t, 0, null, 0, touchAt(r, s.yaw, s.sl, t)); else if (s.sl?.k == 'head' && !s.moving && t < s.sl.e + .9) a.kneelAt(s.p.x, s.p.z, r.yaw, sm(t, s.sl.e + .62, s.sl.e + .9), t); else if (s.moving) a.runAt(s.p.x, s.p.z, r.yaw, r.ph, 0, t, null, 0, r.v); else { a.em = r.em && t > r.t1 + .55 ? { k: r.em, u: t - r.t1 - .55 } : null; a.standAt(s.p.x, s.p.z, r.yaw, r.to != r.from && t > r.t1 ? .9 : .35, null, 0, 0, 0, t); } return s;
}

/** 공의 위치. 포구 전에는 물리 궤적, 이후에는 글러브 → 던지는 손 → 송구 */
export function ballAt(P, t, F, out) {
  const h = P.h, i = Math.min(h.path.length - 1, Math.floor(t * 60)); if (h.hr || h.k == null) return out.copy(h.path[i]);
  if (t < h.t) { out.copy(h.path[i]); return t > h.t - .07 ? out.lerp(F.find(f => f.k == h.k).a.palm('Left'), sm(t, h.t - .07, h.t)) : out; }
  let k = h.k; for (const th of P.throws) {
    if (t >= th.t1) { k = th.recv; continue; }
    if (t >= th.t0) { const f = F.find(f => f.k == th.k), g = F.find(f => f.k == th.recv); th.from ??= f.a.palm('Right'); const u = (t - th.t0) / (th.t1 - th.t0), q = th.at.clone().lerp(g.a.palm('Left'), sm(t, th.t1 - .08, th.t1)); return out.copy(th.from).lerp(q, u).setY(lerp(th.from.y, q.y, u) + Math.sin(u * Math.PI) * th.arc); }
    if (t > th.t0 - .45) { const a = F.find(f => f.k == th.k).a; return out.copy(a.palm('Left')).lerp(a.palm('Right'), sm(t, th.t0 - .45, th.t0 - .3)); } break; // 글러브에서 빼서 던지는 손으로
  }
  return out.copy(F.find(f => f.k == k).a.palm('Left'));
}
/** 각도를 가장 짧은 쪽으로, 한 번에 max만큼만 돌린다 */
export const turn = (from, to, max) => { const d = Math.atan2(Math.sin(to - from), Math.cos(to - from)); return from + cl(d, -max, max); };
/** f가 시각 t에 공을 쥐고 있으면 잡은 시각을 돌려준다 */
const holding = (f, t) => { let c = null; for (const x of f.cat) if (t >= x.t - .02) c = x.t; if (c == null) return null; return f.thr.some(x => x.t > c && t >= x.t) ? null : c; };
/** 각도를 부드럽게: 멀면 빠르게, 가까워지면 천천히 */
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (from, to, dt, r = 9, max = 11) => { const d = Math.atan2(Math.sin(to - from), Math.cos(to - from)); return from + cl(d * (1 - Math.exp(-dt * r)), -dt * max, dt * max); };
/** 야수가 시각 t에 있는 자리와 속도. 서서히 빨라지고 서서히 멈춘다. hot은 멈추지 않고 잡는 걸음, gl은 잡은 뒤 힘을 죽이는 걸음 */
function along(f, t) {
  let m = f.mv[0]; if (!m) return { p: f.p0.clone(), v: 0, d: 0, m: null }; for (const x of f.mv) if (t >= x.t0) m = x; const d = dist(m.a, m.b), D = Math.max(.01, m.t1 - m.t0), x = cl(t - m.t0, 0, D), go = t > m.t0 && t < m.t1; let u, v;
  if (m.gl) { const q = 1 - x / D; u = 1 - q * q; v = 2 * d / D * q; }
  else { const a = Math.min(.34, D * .36), z = m.hot ? 0 : Math.min(.36, D * .36), top = 1 / (D - a / 2 - z / 2); u = x < a ? top * x * x / a / 2 : x <= D - z || !z ? top * (x - a / 2) : 1 - top * (D - x) ** 2 / z / 2; v = top * d * (x < a ? x / a : x > D - z && z ? (D - x) / z : 1); }
  return { u: cl(u, 0, 1), p: m.a.clone().lerp(m.b, cl(u, 0, 1)), v: go ? v : 0, d, m, go, left: m.t1 - t };
}
/** 야수가 시각 t에 있는 자리 */
export const posAt = (f, t) => along(f, t).p;
/** 던지면서 나간 거리는 다음에 뛰어가는 동안 조금씩 되돌린다. 움직이는 구간이 바뀌면 그때까지 지운 만큼을 굳힌다(안 그러면 다음 구간 첫 프레임에 지운 거리가 되살아나 순간이동한다) */
const fade = (f, m, t) => { const a = Math.max(m?.t0 ?? 0, f.offT + .5); return m && m.t1 > a + .05 ? 1 - cl((t - a) / (m.t1 - a), 0, 1) : 1; };
const drift = (f, m, t) => { if (f.fm !== m || f.fT !== f.offT) { if (f.fm !== undefined) f.off.multiplyScalar(f.fv / Math.max(.05, fade(f, m, t))); f.fm = m; f.fT = f.offT; } return f.fv = fade(f, m, t); };
const shift = (f, v, T_) => { f.off = v; f.offT = T_; f.fm = undefined; };
/** 투수는 공을 던진 그 자리, 그 방향에서 그대로 수비로 이어 간다 */
export function handOver(f, P, t) { const a = f.a, k = a.mir ? -1 : 1, p = along(f, t).p; f.plan = P; f.pt = t; f.yaw = a.g.rotation.y * k; f.ph ??= 0; f.of2 = null; shift(f, a.sv ? V(a.sv.hx * k - p.x, 0, a.sv.hz - p.z) : null, t - .5); }
/** 잡은 뒤의 글러브 자리: 잡은 곳에 붙잡혀 있지 않고 몸을 따라오면서 가슴 앞으로 */
function hug(f, c, t, y) {
  const k = f.a.mir ? -1 : 1, s = Math.sin(f.yaw), o = Math.cos(f.yaw); if (!c.rel) { const x = c.at.x - f.p.x, z = c.at.z - f.p.z; c.rel = V(x * o - z * s, Math.max(.11, c.at.y - y), x * s + z * o); }
  const u = c.st ? sm(t, c.t + .07, c.t + .5) : sm(t, c.t + .05, c.t + .38), q = c.rel.clone().lerp(V(.14 * k, 1.16, .36), u); return V(f.p.x + q.x * o + q.z * s, y + q.y, f.p.z - q.x * s + q.z * o);
}
/** 야수 한 명의 시각 t 자세. 공을 쥔 동안에는 공을 바라보지 않는다: 공이 내 손에 있어서 몸을 따라 돌고, 그걸 또 쫓아 끝없이 돌게 된다 */
export function fielderPose(f, t, ball, P) {
  if (f.plan != P) f.off = f.of2 = null; const s = along(f, t), a = f.a, m = s.m; const raw = s.p.clone(); if (f.off) s.p.addScaledVector(f.off, drift(f, m, t)); { const c = f.cat[0]; if (c?.main && P.h.first == null && !s.go && m && t < c.t) { const e = sm(t, m.t1, m.t1 + .4) * (1 - sm(t, c.t - .75, c.t - .3)); s.p.x += Math.sin(t * 2.1 + f.k) * .17 * e; s.p.z += Math.sin(t * 1.5 + f.k * 2) * .15 * e; } } f.p.copy(s.p); /* 뜬공 밑에서는 잔걸음으로 자리를 맞춘다 */ let y = groundY(f.p); // 던지면서 앞으로 나간 만큼은 거기서 이어 간다
  if (f.plan != P) { f.plan = P; f.pt = t; f.yaw ??= yawTo(f.p, V()); f.ph ??= f.k * .17; } const dt = cl(t - f.pt, 0, .05), rate = (w, r) => (f.yaw = ease(f.yaw, w, dt, r)); f.pt = t; f.run = null;
  const got = holding(f, t), next = got != null && f.thr.find(x => x.t > t), th = f.thr.find(x => t > x.t - Math.min(.5, Math.max(.3, x.t - (got ?? -9) - .36)) && t < x.t + .5);
  const c = f.cat.find(x => t > x.t - (x.main ? .95 : .6) && t < (next && x.t == got ? next.t : x.t + .5)), up_ = c?.main && P.h.first == null && c.at.y > 1.3 ? .74 : .46, w = c ? sm(t, c.t - up_, c.t - .06) * (next && got == c.t ? 1 : 1 - sm(t, c.t + .16, c.t + .5)) : 0, mt = c && t > c.t && c.at ? hug(f, c, t, y) : c?.at ? c.gm ??= c.at.clone().setY(Math.max(c.at.y, y + .11)) : null; // 공이 올 자리로 글러브를 미리 뻗고, 잡으면 가슴으로 끌어안는다
  a.em = f.em && t > f.em.t ? { k: f.em.k, u: t - f.em.t, p: f.em.p } : null;
  a.lk = got == null || next && t < got + .1 ? (f.lk ??= V()).copy(ball) : next ? (f.lk ??= V()).set(next.at.x, 1.4, next.at.z) : null;
  const bg = f.bag.find(q => t >= q.t0 && t < Math.min(q.t2, q.t + 1.6) && (!s.go || !m.walk && dist(s.p, m.b) < .42)) || (f.lg && t >= f.lg.t0 && t < f.lg.t2 ? f.lg : null);
  const tg = f.tag && t > f.tag.t - .04 && t < f.tag.t + .75; if (f.bt != null && (t < f.bt || t - f.bt > .1 || th || tg || !bg)) { if (t >= f.bt && t - f.bt < .1 && !f.dv) { f.p.copy(f.bq); shift(f, f.bq.clone().sub(raw).setY(0), t - .5); y = groundY(f.p); } f.bt = null; } // 베이스에서 발을 떼면 뻗고 있던 그 자리에서 이어 간다
  if (f.dv) { // 몸을 날린다 → 배로 미끄러진다 → 무릎을 짚고 일어난다
    const q = f.dv, A = q.t - .3, ny = next ? next.t - .5 : 99, e = Math.min(q.t + .94, ny, s.go && m.t0 > q.t + .5 ? m.t0 : 99); if (t > A && t < q.t + .36) { const yw = yawTo(f.mv[0].a, f.mv[0].b), w = q.miss ? 0 : sm(t, q.t, q.t + .16), at = w ? q.at.clone().lerp(V(f.p.x + Math.sin(yw) * 1.2 + Math.cos(yw) * .22, y + .16, f.p.z + Math.cos(yw) * 1.2 - Math.sin(yw) * .22), w) : q.at; return a.slideAt(f.p.x, f.p.z, rate(yw), 'dive', t - A, t, y + (q.at.y < .5 ? .2 : .55) * Math.sin(Math.PI * cl((t - A) / .42, 0, 1)), at, t < q.t ? sm(t, A, q.t - .06) : q.miss ? 1 - sm(t, q.t + .05, q.t + .3) : 1); } // 잡은 뒤에는 글러브도 몸과 함께 땅으로 내려간다
    if (t > A && t < e) return a.kneelAt(f.p.x, f.p.z, next ? rate(yawTo(f.p, next.at)) : f.yaw, sm(t, q.t + .62, q.t + .92), t, y);
  }
  if (th && f.sq) f.yaw -= f.sq; f.sq = 0; // 옆으로 돌려 세운 몸이 그대로 던지는 동작의 첫 자세가 된다
  if (th) { a.throwAt(f.p.x, f.p.z, rate(yawTo(f.p, th.at), 14), .65 + t - th.t, y, t, th.m, cl(.3 + dist(f.p, th.at) / 42, .4, 1.15)); if (t > th.t) { f.of2 = V(a.sv.hx * (a.mir ? -1 : 1) - f.p.x, 0, a.sv.hz - f.p.z); f.offT = th.t; } return; }
  if (f.of2) { f.p.add(f.of2); shift(f, f.p.clone().sub(raw).setY(0), f.offT); f.of2 = null; y = groundY(f.p); }
  if (tg) { const s = runPos(f.tag.r, Math.min(t, f.tag.r.t1 || t)), q = s.p.addScaledVector(V(Math.sin(s.yaw), 0, Math.cos(s.yaw)), .55), w = sm(t, f.tag.t, f.tag.t + .12); q.lerp(f.p, cl(1 - 1.05 / Math.max(.1, dist(q, f.p)), 0, 1)); rate(yawTo(f.p, q)); f.h = lerp(f.h ?? 0, -.1, 1 - Math.exp(-dt * 16)); a.lk = q; return a.standAt(f.p.x, f.p.z, f.yaw, f.h, V(q.x, .3, q.z).lerp(mt || q, mt ? 1 - w : 0), 1 - .5 * sm(t, f.tag.t + .5, f.tag.t + .75), y, 0, t); } // 받자마자 낮게 쓸어 태그
  // 베이스를 밟고 받기 / 발 하나를 붙이고 옆으로 뻗어 잡기. 뒷발은 그 자리에 붙어 있고 몸만 늘어난다
  if (bg) {
    const lg = bg == f.lg, hold = lg ? .08 : bg.u > .7 ? .24 : .13, base = lg ? .15 : .05, q = SPAN(lerp(base, bg.u, sm(t, bg.t - (lg ? .28 : .38), bg.t + .03) * (1 - sm(t, bg.t + hold, bg.t + hold + (lg ? .3 : .5))))); f.yaw = ease(f.yaw, bg.yaw + (bg.pv ? cl(wrap(yawTo(bg.B, BASE[1]) + (a.mir ? 1.5 : -1.5) - bg.yaw), -.6, .6) * sm(t, bg.t - .7, bg.t - .1) : 0), dt, 16, 14); const L = V(Math.cos(f.yaw), 0, -Math.sin(f.yaw)).multiplyScalar(a.mir ? -1 : 1), D = V(Math.sin(f.yaw), 0, Math.cos(f.yaw));
    f.p.copy(bg.B).setY(0).addScaledVector(D, q.hb).addScaledVector(L, q.lat); (f.bq ??= V()).copy(f.p); f.bt = t; f.h = .7; return a.stretchAt(lg ? V(bg.B.x, y, bg.B.z) : bg.B, f.yaw, q, t, y, mt, w);
  }
  if (f.lp && t > f.lp.t - .27 && t < f.lp.t + .3) { const q = f.lp, u = (t - q.t) / .3, W = q.miss ? sm(t, q.t - .24, q.t - .04) * (1 - sm(t, q.t + .1, q.t + .28)) : w; if (s.d > 1) rate(yawTo(m.a, m.b)); else rate(yawTo(f.p, ball)); return a.leapAt(f.p.x, f.p.z, f.yaw, (t - q.t + .3) / .6, t, y + q.hop * Math.max(0, 1 - u * u), q.at || mt, W); }
  const jog = s.go && !m.walk && m.st != 2 && (m.gl ? s.v > 1.6 : s.d > 1.3 && s.v > .7 && (s.v > 2.7 || s.d > 4.2 && s.left > .3 && t - m.t0 < 9)); a.cw = 0; if (jog) { f.ph += s.v * dt / STRIDE(s.v); if (c?.main && (got == null || m.gl) && P.h.first == null && t < c.t + .3) { // 등 뒤로 넘어오는 뜬공: 마지막 순간에 골반과 가슴을 옆으로 열어 공을 보면서 받는다
      const w0 = yawTo(m.a, m.b), b = yawTo(f.p0, V(P.h.path[0].x, 0, P.h.path[0].z)), d = Math.atan2(Math.sin(b - w0), Math.cos(b - w0)); if (Math.abs(d) > 1.5) { f.tb ??= Math.sign((a.sv?.tw || 0) * (a.mir ? -1 : 1)) || Math.sign(d); a.cw = sm(t, c.t - .62, c.t - .2); f.run = f.ph; f.yaw = ease(f.yaw, w0 + f.tb * .4 * a.cw, dt, 9); return a.runAt(f.p.x, f.p.z, f.yaw, f.ph, y, t, mt, w, s.v); } } f.run = f.ph; if (!m.gl) rate(!m.hot && s.left < .2 && got == null ? yawTo(f.p, ball) : yawTo(m.a, m.b)); return a.runAt(f.p.x, f.p.z, f.yaw, f.ph, y, t, mt, w, s.v); }
  // 쥐고 있으면: 던질 곳이 있으면 그쪽, 없으면 잡은 자세로 잠깐 멈췄다가 마운드 쪽으로 천천히
  const far = dist(f.p, ball) > 1.1, st = got == null && m && t < m.t0 + .25 && s.d > 3 && !m.walk ? sm(t, m.t0 - .3, m.t0 + .08) : 0; if (st > .02) rate(yawTo(m.a, m.b), 4 + 9 * st); /* 뛰기 직전에 골반부터 가는 쪽으로 돌려 놓는다 */ else if (got == null) { if (far) rate(yawTo(f.p, ball), 7); } else if (next) { f.sq = next.m == 'flip' ? 0 : a.mir ? 1.5 : -1.5; if (t > got + .06) f.yaw = ease(f.yaw, yawTo(f.p, next.at) + f.sq, dt, 9, lerp(1.5, 8.5, sm(t, got + .06, got + .24))); else f.sq = 0; } /* 잡고 나서 → 앞어깨가 던질 쪽을 향하게 몸을 돌린다 */ else if (t > got + .45) f.yaw = turn(f.yaw, yawTo(f.p, V(0, 0, 17)), dt * 3.2);
  const base = f.cat.length && !f.cat[0].main ? .8 : 0, scoop = c?.main && P.h.at.y < .7, sink = scoop ? sm(t, c.t - .92, c.t - .24) : 0, coil = f.lp && t > f.lp.t - .62 && t <= f.lp.t - .27, low = coil ? 0 : scoop ? lerp(.62, -.55, sink) : c ? c.at?.y > 1.7 ? 1 : .75 : base;
  f.h = lerp(f.h ?? 0, f.watch ? 1 : got != null && !(c && t < c.t + .16) ? next ? .78 : 1 : f.mv.length && !s.go && t > m.t0 ? low || .5 : low, 1 - Math.exp(-dt * (scoop || coil ? 14 : 8)));
  a.standAt(f.p.x, f.p.z, f.yaw, f.h, mt, w, y, Math.sin(t * 2 + f.x) * .008, t);
}
/** 지금 쓸 특별한 카메라. 없으면 중계 카메라(focus) */
export function shot(P, t, F, ball) {
  if (P.back) { // 뒤로 가는 파울은 마운드 쪽에서 홈을 마주 보고, 뜬공이면 쫓아가는 야수까지 한 화면에
    const h = P.h, s = P.bk ??= h.r.ang < 0 ? 1 : -1, q = F.find(f => f.k == (h.k ?? P.ch?.[0] ?? 8)), hi = Math.max(0, ball.y - 2.4), k = sm(t, h.t - 1.7, h.t - .2), run = h.out || P.ch, u = run ? sm(t, .45, 1.15) * (1 - (h.seat ? .92 : .35) * k) : 0, c = ball.clone().lerp(q.p.clone().setY(1.2), run ? lerp(.1, .96, u) : .1), w = run ? lerp(13 + Math.min(20, hi), lerp(17, h.out ? 9 : 15, k), u) : 12.5 + Math.min(20, hi * 1.5), at = V(s * 4.6, lerp(4.4, 6.2, u), 12.6), D = at.distanceTo(c); return { key: 'back', at, to: c, fov: cl(Math.atan(w / 3.5 / D) * 114.6, 16, 66), k: 9 };
  }
  const s = P.shots.filter(s => t >= s.a && t < s.b).pop(); if (!s) return null; const o = { key: s.k + (s.base || '') + s.a };
  if (s.k == 'of') { // 외야수 어깨 너머로 떨어지는 공을 함께 본다
    const f = F.find(q => q.k == s.f), l = Math.hypot(f.p.x, f.p.z), d = V(f.p.x / l, 0, f.p.z / l), sd = V(d.z, 0, -d.x), r = Math.min(l + 4.6, fenceAt(Math.atan2(d.x, d.z) * 57.3) - 1.1), k = sm(t, P.h.t, P.h.t + .5), at = d.clone().multiplyScalar(r).addScaledVector(sd, 1.1).setY(1.75), lk = f.p.clone().setY(1.7).lerp(ball, t < P.h.t ? .5 : .3); if (t > P.h.t) lk.lerp(V(0, 1, 0), .1 * k); const u = lk.sub(at), hz = Math.hypot(u.x, u.z), e = cl(Math.atan2(u.y, hz), -.1, .33); u.y = Math.tan(e) * hz; return { ...o, at, to: u.normalize().multiplyScalar(12).add(at), fov: 60, k: 14 };
  }
  if (s.k == 'top') { const c = V(ball.x, 0, ball.z); return { ...o, at: V(c.x, 40, c.z - 12), to: c, fov: 50, k: 30 }; }
  if (s.k == 'home') return { ...o, at: V(-4.9, 1.45, -3.1), to: V(.75, .62, 1.0), fov: 37 };
  if (s.k == 'bag') return s.base == 2 ? { ...o, at: V(3.7, 1.35, 44.2), to: V(-.75, .6, 38.4), fov: 34 } : { ...o, at: V(24.6, 1.35, 15.6), to: V(18.9, .6, 19.9), fov: 36 };
  if (s.k == 'steal') return s.base == 2 ? { ...o, at: V(3.4, 3.3, -8.4), to: V(-1.6, .9, 30), fov: 27 } : { ...o, at: V(-7.5, 3.4, -7), to: V(12, .9, 17), fov: 34 };
  if (s.k == 'pick') return { ...o, at: V(-25.5, 2.1, 14.6), to: V(-14.5, .8, 19.4), fov: 38 };
  if (s.k == 'wild') return { ...o, at: V(6.5, 5.2, 11), to: V(.9, .4, -3), fov: 34 };
  if (s.k == 'stand') { const e = P.h.path[Math.min(P.h.path.length - 1, Math.round(P.h.t * 60))], l = Math.hypot(e.x, e.z), d = V(e.x / l, 0, e.z / l), sd = V(d.z, 0, -d.x); return { ...o, at: d.multiplyScalar(l - 7).addScaledVector(sd, 9).setY(4.2), to: (() => { const u = ball.clone().sub(d), hz = Math.hypot(u.x, u.z) || 1; u.y = Math.min(u.y, hz * .48); return u.normalize().multiplyScalar(20).add(d); })(), fov: 60, k: 24 }; }
  return null;
}
/** 중계 카메라가 볼 지점과 담을 폭(m) */
export function focus(P, t, F, ball, runs) {
  const h = P.h, c = ball.clone(); let w = 15; const f = F.find(f => f.k == h.k);
  if (h.foul && !h.out) { const q = P.ch && F.find(f => f.k == P.ch[0]), hi = Math.max(0, ball.y - 3); if (!q) return { c, w: 15 + Math.min(20, hi * 1.2) }; const k = sm(t, h.t - 1.4, h.t - .2), u = sm(t, .6, 1.4) * (1 - (h.seat ? .85 : .4) * k); return { c: c.lerp(q.p.clone().setY(1.1), u * .92), w: lerp(15 + Math.min(16, hi), 17, u) }; }
  if (P.trot && t > P.trot) { const r = P.runs.find(r => r.bat), s = runPos(r, t); return { c: s.p.setY(1.1), w: 6.5, cut: 1 }; }
  if (f && t < h.t) { const k = sm(t, h.t - 1.3, h.t - .15), hi = Math.max(0, ball.y - 3); c.lerp(f.p.clone().setY(1.1), lerp(cl(hi * .03, 0, .4), .75, k)); w = lerp(16 + Math.min(20, hi * 1.3), Math.hypot(ball.x, ball.z) > 45 ? 8 : 6.8, k); }
  else if (!f) { const d = Math.hypot(ball.x, ball.z); w = 16 + Math.min(h.hr ? 44 : 24, d * (h.hr ? .42 : .26)); if (h.hr) { c.y = Math.max(5, ball.y * .7); if (d > 112) c.y = Math.max(8, c.y); } } // 홈런은 관중석이 함께 보이게 넓게
  else if (f) {
    w = 7; if (h.sup) c.lerp(f.p.clone().setY(1.1), .7 * (1 - sm(t, h.t + .7, h.t + 1.2))); const th = P.throws.find(x => t > x.t0 - .3 && t < x.t1 + .12); // 송구는 받는 야수까지 한 화면에
    if (th) { const r = F.find(q => q.k == th.recv), u = cl((t - th.t0) / (th.t1 - th.t0), 0, 1), to = r ? r.p.clone().setY(1.2) : ball, dx = Math.hypot(to.x - ball.x, (to.z - ball.z) * .8); c.lerp(to, .45 + .4 * u); w = Math.min(34, Math.max(7.5, dx * 1.35 + 3)); }
  }
  return { c, w };
}
