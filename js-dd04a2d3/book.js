// 기록원: 타석·주루·투수 교체를 적어 두었다가 경기가 끝나면 승·패·세이브·홀드·MVP를 정한다
// 팀은 m(우리) o(상대), 선수는 팀+id로 적는다. 같은 카드가 양 팀에 있어도 섞이지 않는다
const TM = h => h ? 'm' : 'o', B0 = () => ({ pa: 0, ab: 0, h: 0, d: 0, t: 0, hr: 0, rbi: 0, r: 0, bb: 0, so: 0, sb: 0, cs: 0 }), P0 = () => ({ o: 0, np: 0, bf: 0, h: 0, hr: 0, bb: 0, so: 0, r: 0, er: 0, d0: 0, on0: 0, i0: 1, lost: 0 });
export const BK = Object.keys(B0()), PK = Object.keys(P0());
/** b 타자별 · p 투수별 · pm/po 투수 나온 순서 · rp 주자를 내보낸 투수 · sc 점수 · o 아웃 · ld 마지막으로 앞서 나간 순간 · ev 득점 장면 */
export const fresh = () => ({ b: {}, p: {}, pm: [], po: [], rp: {}, sc: [0, 0], o: 0, ld: 0, ev: [] });
/** 지금 마운드의 투수 칸. 처음 보는 투수면 올라온 상황(점수 차, 주자)을 적는다. t 팀, s {pit, bases, inn} */
function P(k, t, s) { const q = t + s.id, l = k['p' + t]; if (!k.p[q]) { const i = t == 'm' ? 1 : 0; k.p[q] = { ...P0(), d0: k.sc[i] - k.sc[1 - i], on0: l.length ? s.bases.filter(Boolean).length : 0, i0: s.inn }; l.push(s.id); } return k.p[q]; }
const Bt = (k, q) => k.b[q] ??= B0();
/** c: {h 공격 쪽(1 우리), bat 타자 id, pit 지금 수비 쪽 투수 id, mate 공격 쪽 투수 id, bases 주자들, inn, o 아웃} */
const mound = (k, c) => P(k, TM(1 - c.h), { id: c.pit, bases: c.bases, inn: c.inn });
/** 공 하나 */
export function pitch(k, c) { mound(k, c).np++; }
/** 아웃카운트를 맞춘다. 회가 끝나면 end */
export function outs(k, c, end) { const n = Math.min(3, c.o); mound(k, c).o += n - k.o; k.o = end ? 0 : n; }
/** 점수. ids 홈을 밟은 주자들, how 무엇으로 */
export function runs(k, c, n, ids, how) {
  const t = TM(c.h), p = mound(k, c), cur = TM(1 - c.h) + c.pit; for (let i = 0; i < n; i++) {
    const id = ids?.[i], rp = id && k.rp[t + id] || cur, q = k.p[rp == 'x' ? cur : rp] || p; if (id) Bt(k, t + id).r++; q.r++; if (rp != 'x') q.er++;
    k.sc[c.h]++; const d = k.sc[c.h] - k.sc[1 - c.h]; if (d == 0) { k.ld = 0; p.lost = 1; } else if (d == 1) k.ld = { t, w: t + c.mate, l: rp == 'x' ? cur : rp, b: c.bat && !/밀어내기|폭투|낫아웃|도루/.test(how) ? t + c.bat : 0 };
  }
  if (k.ev.length < 80) k.ev.push([c.inn, c.h, c.bat || 0, n, k.sc[0], k.sc[1], how]);
}
/** 타석 하나. kind: so 삼진 · bb 볼넷 · hbp 몸에 맞는 공 · sac 희생타 · out 아웃 · fc 야수선택 · hit 안타(n 루타). rbi 타점, on 출루했는가, fo 대신 잡힌 주자 */
export function pa(k, c, kind, o = {}) {
  const t = TM(c.h), b = Bt(k, t + c.bat), p = mound(k, c); b.pa++; p.bf++; b.rbi += o.rbi || 0;
  if (kind == 'bb' || kind == 'hbp') { b.bb++; p.bb++; } else if (kind != 'sac') b.ab++; if (kind == 'so') { b.so++; p.so++; }
  if (kind == 'hit') { b.h++; p.h++; if (o.n == 2) b.d++; if (o.n == 3) b.t++; if (o.n > 3) { b.hr++; p.hr++; } }
  if (o.on || kind == 'hit') k.rp[t + c.bat] = o.fo && k.rp[t + o.fo] || TM(1 - c.h) + c.pit;
}
/** 낫아웃으로 살아 나간 타자 */
export const alive = (k, c) => { k.rp[TM(c.h) + c.bat] = TM(1 - c.h) + c.pit; };
/** 도루: ok 성공 */
export const steal = (k, c, id, ok) => { Bt(k, TM(c.h) + id)[ok ? 'sb' : 'cs']++; };
/** 연장에 그냥 2루에 놓는 주자는 아무도 내보내지 않았다(비자책) */
export const ghost = (k, h, id) => { k.rp[TM(h) + id] = 'x'; };
/** 예전에 저장한 경기는 기록지가 없다: 남은 것으로 채운다 */
export function patch(q) {
  const k = fresh(); for (const [i, v] of Object.entries(q.box || {})) { const b = Bt(k, i); b.ab = b.pa = v.ab || 0; b.h = v.h || 0; b.hr = v.hr || 0; } (q.pl || []).forEach((x, i, l) => { const on = i == l.length - 1, o = on ? 0 : x.o; k.pm.push(x.id); k.p['m' + x.id] = { ...P0(), o, so: on ? 0 : x.so || 0, r: on ? 0 : x.r || 0, er: on ? 0 : x.r || 0 }; }); k.sc = [...q.score]; k.o = q.o; return k;
}
const ip = o => o % 3 ? `${o > 2 ? (o / 3 | 0) + ' ' : ''}${o % 3}/3` : `${o / 3}`;
/** 아웃 수를 이닝으로: 20 → 6 2/3 */
export { ip };
/** 승리·패전·세이브·홀드·블론. len 정규 이닝, win 이긴 쪽(1 우리) */
export function decide(k, win, len) {
  const t = TM(win), L = k['p' + t], ot = TM(1 - win), D = { w: 0, l: 0, s: 0, h: [], b: [] }; if (k.sc[win] <= k.sc[1 - win] || !L.length) return D;
  const key = id => t + id, need = Math.ceil(len * 5 / 9) * 3, st = L[0]; let w = k.ld?.t == t ? k.ld.w : key(st); if (!k.p[w]) w = key(st);
  if (w == key(st) && k.p[w].o < need && L.length > 1) { const r = L.slice(1); w = key(r.reduce((a, b) => { const x = k.p[key(a)], y = k.p[key(b)]; return y.o - y.er * 3 > x.o - x.er * 3 ? b : a; })); } // 선발이 이닝을 못 채웠으면 가장 잘 던진 구원 투수
  D.w = w; D.l = k.ld?.t == t && k.p[k.ld.l] ? k.ld.l : ot + (k['p' + ot][0] ?? ''); if (!k.p[D.l]) D.l = 0;
  const sv = p => p.d0 > 0 && (p.d0 <= 3 || p.d0 <= p.on0 + 2); for (const [T, l] of [[t, L], [ot, k['p' + ot]]]) l.forEach((id, i) => {
    if (!i) return; const q = T + id, p = k.p[q], last = i == l.length - 1, now = sv(p); if (now && p.lost) { D.b.push(q); return; } if (p.o < 1 || p.lost || q == D.w || q == D.l) return;
    if (last && T == t) { if (p.d0 > 0 && (p.d0 <= 3 && p.o >= 3 || p.d0 <= p.on0 + 2 || p.o >= 9)) D.s = q; } else if (!last && now) D.h.push(q); });
  return D;
}
/** 활약 점수. MVP는 이긴 팀에서 뽑는다 */
const bs = (b, gw) => (b.h - b.d - b.t - b.hr) * 2 + b.d * 3 + b.t * 4.2 + b.hr * 5 + b.rbi * 1.5 + b.r + b.bb * .7 + b.sb * .8 - b.cs * .8 - (b.ab - b.h) * .35 + (gw ? 1.5 : 0), ps = (p, w, s) => p.o * .62 + p.so * .55 - p.h * .5 - p.bb * .5 - p.er * 2.4 - (p.r - p.er) * .8 + (w ? 1.5 : 0) + (s ? 2 : 0);
const batL = b => [`${b.ab}타수 ${b.h}안타`, b.hr && `${b.hr}홈런`, b.rbi && `${b.rbi}타점`, b.r && `${b.r}득점`, b.sb && `${b.sb}도루`, !b.h && b.bb && `${b.bb}볼넷`].filter(Boolean), pitL = p => [`${ip(p.o)}이닝`, `${p.so}K`, p.r ? `${p.r}실점` : '무실점'];
export { batL, pitL };
/** 결과 화면에 줄 한 장. nine {m, o}: 타순대로 [id, 수비 위치] */
export function sheet(k, win, len, nine) {
  const D = decide(k, win, len), gw = D.w && k.ld ? k.ld.b : 0, tag = q => q == D.w ? '승' : q == D.l ? '패' : q == D.s ? '세' : D.h.includes(q) ? '홀' : D.b.includes(q) ? '블론' : '';
  const bat = {}, pit = {}, all = []; for (const t of ['m', 'o']) {
    bat[t] = nine[t].map(([id, pos]) => { const b = { ...B0(), ...k.b[t + id] }, q = { id, pos, ...b, gw: gw == t + id ? 1 : 0, v: bs(b, gw == t + id) }; all.push({ T: t, k: 'b', ...q }); return q; });
    pit[t] = k['p' + t].map((id, i, l) => { const p = k.p[t + id], g = tag(t + id), full = l.length == 1 && p.o >= Math.max(3, (len - 1) * 3), h0 = full && !p.h, q = { id, ...p, g, qs: !i && p.o >= 18 && p.er <= 3 ? p.o >= 21 ? 2 : 1 : 0, cg: full && len > 3 ? p.r ? 1 : h0 ? p.bb ? 3 : 4 : 2 : 0, sp: i ? 0 : 1, v: ps(p, g == '승', g == '세') }; all.push({ T: t, k: 'p', ...q }); return q; }); }
  const best = t => all.filter(x => x.T == t).sort((a, b) => b.v - a.v)[0], mvp = best(TM(win)), own = best('m'), sum = (l, f) => l.reduce((s, x) => s + x[f], 0);
  return { bat, pit, D, mvp, own, gw, ev: k.ev, H: [sum(bat.o, 'h'), sum(bat.m, 'h')], B: [sum(bat.o, 'bb'), sum(bat.m, 'bb')], HR: [sum(bat.o, 'hr'), sum(bat.m, 'hr')] };
}
/** 선수 옆에 붙는 딱지 */
export const marks = x => x.k == 'p' || 'np' in x ? [{ 승: x.sp ? '선발승' : '구원승', 패: '패전', 세: '세이브', 홀: '홀드', 블론: '블론' }[x.g], ['', '완투', '완봉', '노히트', '퍼펙트'][x.cg], ['', 'QS', 'QS+'][x.qs]].filter(Boolean) : [x.gw && '결승타', x.hr > 1 && '멀티 홈런', !x.hr && x.h > 2 && '3안타', x.h && x.d && x.t && x.hr && x.h - x.d - x.t - x.hr && '사이클링 히트'].filter(Boolean);
