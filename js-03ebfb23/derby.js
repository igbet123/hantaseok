// 홈런더비: 2분 배팅볼 뒤에 3아웃 보너스 타임. 규칙, 점수, 내 기록만 계산한다(그리기는 derbyui.js)
import * as D from './data.js';
import * as P from './phys.js';
import * as AC from './acct.js'; import { st as CLD } from './cloud.js';
const cl = (v, a, b) => Math.min(b, Math.max(a, v)), rnd = (a, b) => a + Math.random() * (b - a);
/** 정해진 값에서 늘 같은 난수를 만든다. 날짜가 같으면 투수도 같다 */
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const seq = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---- 규칙
export const TIME = 120, OUTS = 3;
/** 공이 오는 높이 셋. 낮으면 어퍼, 가운데면 컨택, 높으면 다운이 궤적에 맞는 스윙이다 */
export const LANE = { upper: { y: [.49, .59], n: '어퍼', d: 1, c: '#5fb4ff' }, contact: { y: [.73, .82], n: '컨택', d: 4, c: '#ffffff' }, down: { y: [.95, 1.04], n: '다운', d: 7, c: '#ff8a5c' } };
const KIND = Object.keys(LANE);
/** 다음 공의 도착점. 같은 높이가 세 번 이어지지는 않는다 */
export function aim(dz) {
  let k = KIND[(Math.random() * 3) | 0]; if (dz.last?.[0] == k && dz.last[1] == k) k = KIND.filter(q => q != k)[(Math.random() * 2) | 0]; dz.last = [k, dz.last?.[0]];
  return { k, x: rnd(-.12, .12), y: rnd(...LANE[k].y), z: P.ZONE.z };
}
/** 공 빠르기(m/s). 보너스 타임에는 하나 넘길 때마다 조금씩 빨라져 끝이 난다 */
export const pace = dz => 31 + rnd(-1.5, 1.5) + (dz.bonus ? Math.min(12, dz.bn * .8) : 0), tight = dz => dz.bonus ? 1 / (1 + dz.bn * .08) : 1;
export const fresh = id => ({ id, t: TIME, bonus: 0, o: 0, sc: 0, bn: 0, hr: 0, cb: 0, mx: 0, far: 0, pure: 0, fit: 0, n: 0, sw: 0, last: null, cd: 0, over: 0 });
/** 오늘의 투수: 강화 안 된 1★ 가운데 하루 한 명. 한 바퀴를 다 돌 때까지 겹치지 않는다 */
export function pitcher(d = kst()) {
  const l = D.POOL.filter(p => p.k == 'p' && p.r == 0).map(p => p.id), day = Math.round(Date.parse(d + 'T00:00:00Z') / 864e5), n = l.length, mix = b => { const r = seq(hash('투수' + b)), a = [...l]; for (let i = n - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const b = Math.floor(day / n), a = mix(b); if (a[0] == mix(b - 1)[n - 1]) a.push(a.shift()); return D.base(a[day - b * n]);
}
/** 스윙 판정. 궤적에 맞는 스윙이면 다운이라도 뜬공이 되고, 타이밍이 맞을수록 멀리 간다 */
export function swing(b, s, dt, pi, lane, side, k = 1) {
  const fit = s.type == lane, r = P.resolveSwing({ type: s.type, acc: s.acc, dt, at: pi.cross, con: b.con, pow: b.pow - 1, lv: b.sw[s.type].lv, mul: 1.2 * k * .088 / D.SWING[s.type].win, pq: .45, side, bf: fit ? .3 : .8 });
  r.fit = 0; if (r.kind == 'miss' || r.back) return r; const q = r.tq = cl(1 - Math.abs(dt) / r.win, 0, 1); r.pure = q >= .74 ? 1 : 0; if (!fit) return r;
  r.fit = 1; r.solid = Math.max(r.solid, .34 + .62 * q); r.ang = r.ang * .84 + rnd(-22, 22) * q; r.la = { upper: 31, contact: 28, down: 25.5 }[s.type] + P.gauss() * 1.8 + (1 - q) * (r.early ? -4 : 5); r.ev = 147.5 + b.pow * 1.2 + 30 * q + P.gauss() * 3.4; if (r.pure) r.ev = Math.max(r.ev, 173 + b.pow * .5 + P.gauss() * 1.5); r.kind = Math.abs(r.ang) > 45 ? 'foul' : 'hit'; return r;
}
/** 홈런 하나의 점수. 비거리가 바탕이고, 정확한 타이밍은 1.25배, 궤적 맞춤과 연속 홈런은 더한다 */
export const FIT = 300, COMBO = [100, 1000];
export function score(dist, pure, fit, cb) {
  const base = Math.round((dist * 10 + Math.max(0, dist - 120) * 20) / 10) * 10, mul = pure ? Math.round(base * .25 / 10) * 10 : 0, f = fit ? FIT : 0, c = Math.min(COMBO[1], Math.max(0, cb - 1) * COMBO[0]); return { base, mul, fit: f, cb: c, all: base + mul + f + c };
}
export const BIG = 137, SIZE = d => d >= 145 ? '괴물 홈런' : d >= BIG ? '초대형 홈런' : d >= 129 ? '대형 홈런' : '홈런';

// ---- 기록과 보상
/** 하루에 한 번씩 받는 점수 보상 */
export const STEP = [[5000, { coin: 100 }], [10000, { stone: 2 }], [20000, { coin: 200 }], [35000, { tix: 1 }], [50000, { coin: 300, stone: 3 }], [80000, { tix: 2 }]];
const S_ = () => D.S.der;
/** 더비의 하루는 한국 시간 자정에 바뀐다. 순위를 다 같이 정산해야 하니까 */
export const kst = (t = Date.now()) => new Date(t + 324e5).toISOString().slice(0, 10), left = () => 864e5 - (Date.now() + 324e5) % 864e5;
/** 날이 바뀌었으면 오늘 기록과 점수 보상을 새로 시작한다 */
export function daily() { const q = S_(), d = kst(); if (q.d == d) return; q.d = d; q.s = 0; q.got = 0; q.t = null; q.up = 0; D.save(); }
/** 오늘 아직 못 받은 가장 가까운 점수 보상 [점수, 보상]. 다 받았으면 없다 */
export const goal = () => STEP.find((_, i) => !(S_().got >> i & 1));
/** 한 판을 끝낸다. 최고 기록만 남고, 처음 넘은 점수 구간의 보상을 바로 준다 */
export function report(z) {
  daily(); const q = S_(), was = q.b, out = { z, was, nb: z.sc > was, day: z.sc > q.s, got: [], r: {} }; q.n++; q.id = z.id; if (z.far > q.bf) q.bf = z.far; if (z.hr > q.hr) q.hr = z.hr; if (z.mx > q.mx) q.mx = z.mx; if (out.nb) { q.b = z.sc; q.bi = z.id; } if (out.day) { q.s = z.sc; q.t = [z.hr, z.far, z.id]; }
  STEP.forEach(([p, r], i) => { if (z.sc >= p && !(q.got >> i & 1)) { q.got |= 1 << i; out.got.push(i); for (const k in r) out.r[k] = (out.r[k] || 0) + r[k]; } }); D.give(out.r); D.save(); return out;
}

// ---- 순위: 로그인한 진짜 사람들끼리. 자정이 지나면 서버가 그날 기록을 더 받지 않고, 다음에 들어온 사람부터 굳은 순위로 보상을 받는다
/** 순위 보상 [몇 위까지, 보상] */
export const PRIZE = [[1, { gt: 2, tix: 3, coin: 1000 }], [3, { gt: 1, tix: 2, coin: 700 }], [10, { tix: 3, coin: 400 }], [50, { tix: 1, coin: 200 }], [Infinity, { coin: 100 }]], PN = ['1위', '2~3위', '4~10위', '11~50위', '참가'];
export const prize = k => PRIZE.find(p => k <= p[0])[1];
/** l 오늘 순위표, k 내 순위, n 참가한 사람, at 받은 때, err 못 받음, res 받을 정산 [{ d, k, n, s }] */
export const R = { l: [], k: 0, n: 0, d: '', at: 0, err: 0, busy: 0, res: [] };
export const ranked = () => AC.has(), can = () => AC.A.ready && AC.A.uid && CLD.mode == 'account' && !CLD.conf && D.S.nk;
/** 순위표를 새로 받는다. 30초 안에 또 부르면 받아 둔 것을 쓴다 */
export async function pull(force) {
  if (!AC.A.ready || R.busy || !force && R.d == AC.day() && Date.now() - R.at < 3e4) return; R.busy = 1; const d = AC.day();
  try { const [l, n] = await Promise.all([AC.top(d, 50), AC.count(d)]), up = d == S_().d.replaceAll('-', '') && AC.A.uid ? S_().up : 0; let k = 0; l.forEach((r, i) => { r.k = i && l[i - 1].sc == r.sc ? l[i - 1].k : i + 1; if (r.me) k = r.k; }); if (!k && up) k = await AC.count(d, up) + 1; Object.assign(R, { l, n, k, d, err: 0 }); } catch { R.err = 1; } R.at = Date.now(); R.busy = 0;
}
/** 오늘 최고 기록이 아직 안 올라갔으면 올린다 */
let sending = 0, sAt = 0; export async function send() {
  daily(); const q = S_(), t = q.t, d = AC.day(); if (sending || Date.now() < sAt || !can() || !t || !t[0] || q.s <= q.up || q.d.replaceAll('-', '') != d) return; sending = 1; const s = q.s;
  try { await AC.putScore(d, { n: D.S.nk, sc: s, hr: t[0], far: t[1], id: t[2] }); if (S_().d == q.d) S_().up = s; if (!S_().due.includes(d)) S_().due = [...S_().due, d].slice(-7); D.save(); sending = 0; await pull(1); } catch { sending = 0; sAt = Date.now() + 2e4; try { const m = await AC.myScore(d); if (m && m.sc >= s) { S_().up = m.sc; if (!S_().due.includes(d)) S_().due.push(d); D.save(); } } catch { } } // 다른 기기에서 더 높은 기록을 올려 둔 날
}
/** 지난 날의 순위를 정산한다. 받을 것이 생기면 res에 쌓인다 */
let settling = 0, tAt = 0; export async function settle() {
  const now = AC.day(), l = S_().due.filter(d => d < now && !R.res.some(r => r.d == d)); if (settling || !l.length || Date.now() < tAt || !can()) return; settling = 1; const uid = AC.A.uid;
  try { for (const d of l) { const m = await AC.myScore(d), [n, a] = m ? await Promise.all([AC.count(d), AC.count(d, m.sc)]) : []; if (AC.A.uid != uid) break; if (m) R.res.push({ d, k: a + 1, n, s: m.sc }); else { S_().due = S_().due.filter(x => x != d); D.save(); } } } catch { tAt = Date.now() + 2e4; } settling = 0;
}
/** 정산 보상 받기 */
export function take() { const q = R.res[0]; if (!q || !S_().due.includes(q.d)) { R.res.shift(); return null; } R.res.shift(); const r = prize(q.k); S_().due = S_().due.filter(x => x != q.d); D.give(r); D.save(); return r; }
export const quit = () => { Object.assign(R, { l: [], k: 0, n: 0, d: '', at: 0, err: 0, res: [] }); };
