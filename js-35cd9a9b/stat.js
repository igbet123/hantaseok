// 기록실: 운영자가 폰에서 보는 화면. 계정 기록과 방문 기록을 읽기만 한다. 게임과 같은 로그인을 쓴다
import * as F from '../lib/fb.js'; import * as ST from './site.js'; import * as D from './data.js';
const $ = id => document.getElementById(id), app = $('app'), who = $('who'), tabs = $('tabs'), TAIL = '@id.hantaseok.invalid', C = ST.fire, KD = 324e5, DAY = 864e5;
/** 방문을 세기 시작한 날. 이보다 앞으로는 넘어가지 않는다 */
const START = '20261230', FROM = Date.parse('2026-12-30T07:40:00Z');
/** 전후를 견줄 업데이트. 새로 올릴 때마다 맨 앞에 한 줄 더한다 */
const UPS = [{ t: Date.parse('2026-12-30T13:45:00Z'), n: '준비 안 해도 투구 · 오프닝 다시보기' }, { t: Date.parse('2026-12-30T11:47:00Z'), n: '수비 개편 · 홈런 연출 · 첫 5판 도움' }, { t: Date.parse('2026-12-30T08:52:00Z'), n: '첫 리그 쉽게 · 입문자 패스' }];

const el = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [a, v] of Object.entries(p)) if (v == null) continue; else if (a == 'on') e.addEventListener('click', v); else if (a in e && a != 'list') e[a] = v; else e.setAttribute(a, v); e.append(...k.flat(3).filter(x => x != null && x !== false)); return e; };
const iso = t => new Date(t + KD).toISOString(), day = (t = Date.now()) => iso(t).slice(0, 10).replaceAll('-', ''), hm = t => iso(t).slice(5, 16).replace('-', '/').replace('T', ' ');
const at0 = d => Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6)) - KD, add = (d, n) => day(at0(d) + n * DAY + 36e5), gapD = (a, b) => Math.round((at0(b) - at0(a)) / DAY), md = d => `${+d.slice(4, 6)}/${+d.slice(6)}`, wk = d => '일월화수목금토'[new Date(at0(d) + KD).getUTCDay()];
const ago = t => { const m = (Date.now() - t) / 6e4; return m < 1 ? '방금' : m < 60 ? `${m | 0}분 전` : m < 1440 ? `${m / 60 | 0}시간 전` : `${m / 1440 | 0}일 전`; };
const dur = s => s < 60 ? `${Math.round(s)}초` : s < 3600 ? `${Math.round(s / 60)}분` : `${(s / 3600).toFixed(1)}시간`, mid = l => { const a = [...l].sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0; }, rate = (a, b) => b ? Math.round(a / b * 100) : 0, pct = (a, b) => b ? rate(a, b) + '%' : '-', sum = (l, f) => l.reduce((s, x) => s + f(x), 0), num = (v, d = 0) => Number.isFinite(+v) ? +v : d;
let auth, user, people = null, seen = {}, fail = new Set(), first = 1;
const s = { tab: '방문', span: 1, end: day(), sort: '많이 한 순', q: '', open: new Set(), more: 30, hour: null };

// ---- 읽기
/** 문서를 끝까지 받는다. 규칙이 막으면 403 */
async function list(path, mask = []) {
  const out = []; let tok = ''; const t = await user.getIdToken();
  do {
    const q = new URLSearchParams([['pageSize', '300'], ...mask.map(m => ['mask.fieldPaths', m]), ...tok ? [['pageToken', tok]] : []]), r = await fetch(`${C.emu ? 'http://127.0.0.1:8085' : 'https://firestore.googleapis.com'}/v1/projects/${C.projectId}/databases/(default)/documents/${path}?${q}`, { headers: { authorization: 'Bearer ' + t } });
    if (!r.ok) throw Object.assign(Error(r.status), { code: r.status }); const j = await r.json(); out.push(...j.documents || []); tok = j.nextPageToken || '';
  } while (tok && out.length < 20000); return out;
}
/** 저장 문서 하나 → 한 사람. 저장 번호의 앞 여덟 자리가 저장한 때라서, 가까이 붙은 저장 사이를 더해 논 시간을 어림한다 */
function person(d) {
  const f = d.fields || {}; let j; try { j = JSON.parse(f.s.stringValue); } catch { return null; } if (!j || typeof j != 'object') return null;
  const revs = [...(f.h?.arrayValue?.values || []).map(v => String(v.stringValue).split(' ')[0]), f.r?.stringValue || ''], ts = revs.map(r => parseInt(r.slice(0, 8), 36)).filter(t => t > 17e11 && t < Date.now() + DAY).sort((a, b) => a - b);
  let play = 0; for (let i = 1; i < ts.length; i++) { const g = (ts[i] - ts[i - 1]) / 1000; if (g < 900) play += g; }
  const born = Date.parse(d.createTime), at = ts.at(-1) || Date.parse(d.updateTime), w = Math.max(0, num(j.win)), l = Math.max(0, num(j.loss)), own = j.own && typeof j.own == 'object' ? Object.entries(j.own) : [], lg = j.lg || {}, ids = [...(Array.isArray(j.nine) ? j.nine.map(x => x?.[0]) : []), ...Array.isArray(j.sp) ? j.sp : [], ...Array.isArray(j.bp) ? j.bp : []].filter(x => typeof x == 'string' && D.base(x)), res = (Array.isArray(lg.res) ? lg.res : []).slice(0, 8).map(r => r > 0 ? 1 : 0), ti = Math.min(4, Math.max(0, num(lg.tier) | 0));
  return { nk: String(typeof j.nk == 'string' && j.nk || typeof j.tn == 'string' && j.tn || '별명 없음').slice(0, 12), lv: D.clLv(num(j.club?.xp))[0], w, l, n: w + l, ti, sea: num(lg.season, 1), res, one: ti == 0 && num(lg.season, 1) == 1 && res.length > 0, nb: j.nb && typeof j.nb == 'object' ? Math.min(10, Math.max(0, num(j.nb.i) | 0)) : -1, der: num(j.der?.n), derB: num(j.der?.b), pulls: num(j.pulls), own: own.length, hi: own.filter(([k]) => D.base(k)?.r >= 3).length, up: Math.max(0, ...own.map(([, o]) => num(o?.e))), les: Object.keys(j.les || {}).length, fr: Array.isArray(j.fr) ? j.fr.length : 0, ids, born, at, play, full: revs.length > 40, days: new Set([day(born), ...ts.map(day)]) };
}
const KEY = 'han-taseok-stat-', row = x => { const f = x.fields || {}, g = k => num(f[k]?.integerValue); return [Date.parse(x.createTime), Date.parse(x.updateTime), g('s'), g('m'), g('g'), g('l'), g('n'), g('a'), f.d?.stringValue || '']; }, unrow = a => ({ t: a[0], u: a[1], s: a[2], m: a[3], g: a[4], l: a[5], n: a[6], a: a[7], d: a[8] });
/** 하루치 방문. 지난 날은 다시 바뀌지 않으므로 이 기기에 남겨 두고 서버에서 또 읽지 않는다 */
async function one(d) {
  if (seen[d]) return; try { const c = JSON.parse(localStorage.getItem(KEY + d)); if (Array.isArray(c)) { seen[d] = c.map(unrow); return; } } catch { }
  const old = d < day(Date.now() - 2 * 36e5); try { const l = (await list(`visits/${d}/v`)).map(row); seen[d] = l.map(unrow); fail.delete(d); if (old) try { localStorage.setItem(KEY + d, JSON.stringify(l)); } catch { } } catch (e) { fail.add(d); if (e.code == 403) throw e; }
}
const wipe = () => { try { for (const k of Object.keys(localStorage)) if (k.startsWith(KEY)) localStorage.removeItem(k); } catch { } };
const range = (end, n) => Array.from({ length: n }, (_, i) => add(end, i - n + 1)).filter(d => d >= START && d <= day()), rows = l => l.flatMap(d => seen[d] || []);
/** 지금 화면에 필요한 날들을 받고 다시 그린다 */
async function need() {
  const w = new Set([...range(s.end, s.span * 2), ...range(s.end, 14), ...UPS.flatMap(u => range(add(day(u.t), 7), 15))]), l = [...w].filter(d => !seen[d]); if (!l.length) return; for (let i = 0; i < l.length; i += 6) await Promise.all(l.slice(i, i + 6).map(one)); draw();
}

// ---- 그리기 조각
const h2 = (t, sub) => el('h2', {}, t, sub ? el('small', {}, sub) : null), note = t => el('p', { className: 'note' }, t), card = (...k) => el('section', {}, ...k);
/** 가로 막대. [이름, 값, 오른쪽 글, 덧붙임] */
const bars = (l, top) => el('div', { className: 'st' }, l.map(([n, v, t, x]) => { const u = el('u'); u.style.width = top ? Math.min(100, v / top * 100) + '%' : 0; u.hidden = !v; return [el('span', {}, n), el('i', { title: `${n} ${t}` }, u), el('b', {}, t, x ? el('small', {}, x) : null)]; }));
const share = (l, n) => bars(l.map(([a, v]) => [a, v, `${v}명`, pct(v, n)]), Math.max(1, ...l.map(x => x[1])));
/** 숫자 칸. [값, 이름, 앞 기간과의 차이] */
const big = l => el('div', { className: 'big' }, l.filter(Boolean).map(([v, n, x]) => el('div', {}, el('b', {}, String(v)), el('span', {}, n), x ? el('em', {}, x) : null)));
const diff = (a, b, u = '') => { const x = Math.round((a - b) * 10) / 10; return x ? `${x > 0 ? '▲' : '▼'} ${Math.abs(x).toLocaleString()}${u}` : '그대로'; };
/** 세로 막대. l = [{ k 아래 글, a 아래쪽 값, b 위쪽 값, on 누르면, sel, t 설명 }] */
function cols(l, every = 1, names) {
  const top = Math.max(1, ...l.map(x => x.a + (x.b || 0))), hi = l.reduce((m, x, i) => x.a + (x.b || 0) > l[m].a + (l[m].b || 0) ? i : m, 0), tip = el('p', { className: 'tip' }), say = x => { tip.textContent = x.t; }, on = l.find(x => x.sel) || l[hi]; say(on);
  return [names ? el('div', { className: 'key' }, names.map((n, i) => el('span', { className: i ? 'k2' : 'k1' }, n))) : null, el('div', { className: 'cols' }, l.map((x, i) => { const n = x.a + (x.b || 0), b = el('button', { type: 'button', 'aria-label': x.t, 'aria-pressed': x.sel ? 'true' : null, on: () => { say(x); x.on?.(); } }, el('span', { className: 'n' }, n && (i == hi || x.sel) ? String(n) : ''), el('span', { className: 'c' }, x.b ? el('s', { style: `height:${x.b / top * 100}%` }) : null, x.a ? el('u', { style: `height:${x.a / top * 100}%` }) : null), el('small', {}, i % every ? '' : x.k)); b.addEventListener('pointerenter', () => say(x)); b.addEventListener('focus', () => say(x)); return b; })), tip].filter(Boolean);
}
const table = (head, l) => el('div', { className: 'tb' }, el('table', {}, el('thead', {}, el('tr', {}, head.map(t => el('th', {}, t)))), el('tbody', {}, l.map(r => el('tr', {}, r.map(c => el('td', {}, c)))))));
const seg = (l, cur, f, lab) => el('div', { className: 'seg', role: 'group', 'aria-label': lab }, l.map(([v, n]) => el('button', { type: 'button', 'aria-pressed': String(v == cur), on: () => f(v) }, n)));

// ---- 방문
const STEP = ['들어옴', '로딩 끝', '시작 누름', '플레이 시작', '한 판 끝냄'];
const sumV = V => { const c = f => V.filter(f).length, p = V.filter(v => v.g > 0); return { n: V.length, nw: c(v => v.n), log: c(v => v.l), quick: c(v => v.s < 15), start: c(v => v.m > 2), end: c(v => v.m > 3), two: c(v => v.g > 1), t: mid(V.map(v => v.s)), g: sum(V, v => v.g), pg: p.length ? sum(p, v => v.g) / p.length : 0, step: STEP.map((_, k) => c(v => v.m >= k)) }; };
const move = k => { const to = add(s.end, k * s.span), t = day(); s.end = to > t ? t : to < START ? START : to; draw(); need().catch(stop); };
function dates() {
  const l = range(s.end, s.span), t = day(), td = s.end == t, b = (k, txt, off, lab) => el('button', { type: 'button', className: 'ar', disabled: off, 'aria-label': lab, on: () => move(k) }, txt), name = s.span == 1 ? `${+s.end.slice(4, 6)}월 ${+s.end.slice(6)}일 ${wk(s.end)}요일` : `${md(l[0])} ~ ${md(s.end)}`;
  const e = el('div', { className: 'date' }, b(-1, '◀', l[0] <= START, '앞 기간'), el('button', { type: 'button', className: 'now', on: () => { s.end = t; draw(); need().catch(stop); } }, name, el('small', {}, td ? s.span == 1 ? '오늘' : '오늘까지' : '누르면 오늘로')), b(1, '▶', td, '다음 기간'));
  let x = null; e.addEventListener('touchstart', v => { x = v.touches[0].clientX; }, { passive: true }); e.addEventListener('touchend', v => { const d = v.changedTouches[0].clientX - x; if (Math.abs(d) > 50 && !(d > 0 ? l[0] <= START : td)) move(d > 0 ? -1 : 1); }); return e;
}
function visitTab() {
  const l = range(s.end, s.span), V = rows(l), t = day(), td = s.end == t, out = [seg([[1, '하루'], [7, '7일'], [30, '30일']], s.span, v => { s.span = v; draw(); need().catch(stop); }, '기간'), dates()];
  if (l.some(d => !seen[d])) { out.push(note(l.some(d => fail.has(d)) ? '못 받은 날이 있다. 위의 새로고침을 누르자.' : '불러오는 중')); if (!V.length) return out; }
  if (!V.length) return [...out, note('이 기간에는 방문 기록이 없다.')];
  // 앞 기간과 견준다. 오늘이 끼면 앞 기간도 같은 시각까지만 센다
  const pl = range(add(s.end, -s.span), s.span), cut = td ? Date.now() - s.span * DAY : 1 / 0, P = pl.length == s.span && pl.every(d => seen[d]) ? rows(pl).filter(v => v.t < cut) : [], a = sumV(V), b = P.length ? sumV(P) : null, D_ = (f, u) => b ? diff(f(a), f(b), u) : null, live = td ? V.filter(v => v.u > Date.now() - 36e4).length : 0;
  out.push(big([[a.n, '들어온 사람', D_(x => x.n)], [a.nw, '처음 온 사람', D_(x => x.nw)], [pct(a.end, a.n), '한 판 끝낸 비율', D_(x => rate(x.end, x.n), '%p')], [pct(a.quick, a.n), '15초 안에 나감', D_(x => rate(x.quick, x.n), '%p')], [dur(a.t), '보통 머문 시간', b ? a.t == b.t ? '그대로' : `${a.t > b.t ? '▲' : '▼'} ${dur(Math.abs(a.t - b.t))}` : null], [a.pg ? a.pg.toFixed(1) + '판' : '-', '한 사람이 끝낸 판', D_(x => x.pg, '판')], [a.g, '끝낸 경기 모두', D_(x => x.g)], [pct(a.log, a.n), '로그인한 비율', D_(x => rate(x.log, x.n), '%p')], td ? [live, '지금 하는 사람'] : [a.n ? Math.round(sum(V, v => v.s) / 3600) + '시간' : '-', '모두 더한 시간']]));
  if (b) out.push(note(`▲▼는 ${s.span == 1 ? td ? '어제 이 시각까지' : '하루 전' : `앞 ${s.span}일`}${s.span > 1 && td ? ' 같은 시각까지' : ''}와 견준 것.`));
  const dl = range(s.end, s.span == 1 ? 14 : s.span).filter(d => seen[d]); if (dl.length > 1) out.push(card(h2('날마다'), cols(dl.map(d => { const v = seen[d], e = v.filter(x => x.m > 3).length; return { k: md(d), a: e, b: v.length - e, sel: s.span == 1 && d == s.end, t: `${md(d)} ${wk(d)} · 들어온 사람 ${v.length} · 한 판 끝냄 ${e} (${pct(e, v.length)})`, on: () => { if (s.span > 1 || d != s.end) { s.span = 1; s.end = d; draw(); need().catch(stop); } } }; }), dl.length > 14 ? 5 : dl.length > 7 ? 2 : 1, ['한 판 끝낸 사람', '그 전에 나간 사람'])));
  const lost = a.step.map((v, i) => i ? a.step[i - 1] - v : 0), w = lost.indexOf(Math.max(...lost)); out.push(card(h2('어디까지 했나'), bars(STEP.map((n, i) => [n, a.step[i], `${a.step[i]}명`, pct(a.step[i], a.n)]), a.n), lost[w] > 0 ? el('p', { className: 'say' }, '제일 많이 빠진 곳은 ', el('strong', {}, `${STEP[w - 1]} → ${STEP[w]}`), `. ${lost[w]}명이 여기서 나갔다.`) : null));
  const T = (x, y) => V.filter(v => v.s >= x && v.s < y).length, G = (x, y) => V.filter(v => v.g >= x && v.g <= y).length;
  out.push(card(h2('얼마나 머물렀나'), share([['15초 안', T(0, 15)], ['1분 안', T(15, 60)], ['1~5분', T(60, 300)], ['5~15분', T(300, 900)], ['15~30분', T(900, 1800)], ['30분 넘게', T(1800, 1e9)]], a.n)), card(h2('몇 판 끝냈나'), share([['0판', G(0, 0)], ['1판', G(1, 1)], ['2판', G(2, 2)], ['3~5판', G(3, 5)], ['6~9판', G(6, 9)], ['10판 넘게', G(10, 1e9)]], a.n)));
  const H = Array(24).fill(0); V.forEach(v => { H[new Date(v.t + KD).getUTCHours()]++; }); out.push(card(h2('몇 시에 왔나'), cols(H.map((v, i) => ({ k: i + '시', a: v, t: `${i}시 ~ ${i + 1}시 · ${v}명 (${pct(v, a.n)})` })), 6)));
  const R = [['처음 온 사람', v => v.n], ['다시 온 사람', v => !v.n], ['아이폰·아이패드', v => v.d == 'i'], ['안드로이드', v => v.d == 'a'], ['컴퓨터', v => v.d == 'p'], ['인스타 등 앱 안', v => v.a], ['사파리·크롬', v => !v.a], ['로그인함', v => v.l], ['로그인 안 함', v => !v.l]].map(([n, f]) => [n, sumV(V.filter(f))]).filter(x => x[1].n); out.push(card(h2('누가 오래 하나'), table(['', '사람', '플레이', '한 판 끝', '머문 시간'], R.map(([n, x]) => [n, x.n, pct(x.start, x.n), pct(x.end, x.n), dur(x.t)]))));
  out.push(note(`하루에 브라우저마다 한 번 센다. 같은 사람도 날이 바뀌거나 브라우저가 다르면 따로 센다.${range(s.end, s.span * 2).includes(START) ? ' 12/30은 오후 4시 40분부터 세기 시작했다.' : ''}`)); return out;
}

// ---- 계정
const WINS = [['1번째 경기', 0, 1], ['2번째 경기', 1, 2], ['3번째 경기', 2, 3], ['4~8번째 경기', 3, 8]], winAt = (l, a, b) => { const r = l.filter(p => p.one).flatMap(p => p.res.slice(a, b)); return [sum(r, x => x), r.length]; };
function peopleTab() {
  const P = people, t = day(), N = P.length, now = Date.now(); if (!N) return [note('아직 저장이 있는 계정이 없다.')]; const W = sum(P, p => p.w), G = sum(P, p => p.n), on = k => P.filter(p => p.at > now - k * DAY).length, cnt = (f, a, b) => P.filter(p => f(p) >= a && f(p) <= b).length;
  const out = [big([[N, '저장이 있는 계정'], [P.filter(p => day(p.born) == t).length, '오늘 새로'], [on(1), '하루 안에 플레이'], [on(7), '7일 안에 플레이'], [pct(P.filter(p => p.days.size > 1).length, N), '다른 날 다시 옴'], [mid(P.map(p => p.n)) + '판', '보통 치른 경기'], [G.toLocaleString(), '모두 치른 경기'], [pct(W, G), '모두의 승률'], ['Lv.' + Math.max(...P.map(p => p.lv)), '가장 높은 레벨']])];
  const f0 = day(Math.min(...P.map(p => p.born))), dl = Array.from({ length: 14 }, (_, i) => add(t, i - 13)).filter(d => d >= f0); if (dl.length > 1) out.push(card(h2('날마다 플레이한 계정'), cols(dl.map(d => { const v = P.filter(p => p.days.has(d)), n = v.filter(p => day(p.born) == d).length; return { k: md(d), a: v.length - n, b: n, t: `${md(d)} ${wk(d)} · 플레이한 계정 ${v.length} · 그날 가입 ${n}` }; }), dl.length > 7 ? 2 : 1, ['돌아온 계정', '그날 가입한 계정'])));
  const back = [1, 3, 7].map(k => { const l = P.filter(p => gapD(day(p.born), t) >= k); return [`${k}일 뒤에도`, l.filter(p => gapD(day(p.born), day(p.at)) >= k).length, l.length]; }); out.push(card(h2('다시 오나'), bars(back.map(([n, a, b]) => [n, rate(a, b), pct(a, b), b ? `${a}/${b}명` : '아직']), 100)));
  out.push(card(h2('첫 시즌 승률'), bars(WINS.map(([n, a, b]) => { const [w, c] = winAt(P, a, b); return [n, rate(w, c), pct(w, c), `${c}판`]; }), 100), note('첫 시즌을 치르는 중인 계정만 센다.')));
  const I = P.filter(p => p.at < now - DAY), i = (a, b) => I.filter(p => p.n >= a && p.n <= b).length, L = I.filter(p => p.n && p.res.length), bad = L.filter(p => !p.res.at(-1)).length; if (I.length) out.push(card(h2('몇 판 하고 멈췄나', `하루 넘게 안 온 ${I.length}명`), share([['0판', i(0, 0)], ['1판', i(1, 1)], ['2판', i(2, 2)], ['3판', i(3, 3)], ['4~8판', i(4, 8)], ['9~20판', i(9, 20)], ['21판 넘게', i(21, 1e9)]], I.length), L.length ? el('p', { className: 'say' }, `${L.length}명 중 `, el('strong', {}, `${bad}명은 진 경기`), '를 마지막으로 멈췄다.') : null));
  const B = P.filter(p => p.nb >= 0); if (B.length) out.push(card(h2('입문자 패스', `${B.length}명`), bars(D.NB.map((q, k) => { const v = B.filter(p => p.nb > k).length; return [`${k + 1} ${q.n}`, v, `${v}명`, pct(v, B.length)]; }), B.length)));
  out.push(card(h2('몇 판 했나'), share([['0판', cnt(p => p.n, 0, 0)], ['1~2판', cnt(p => p.n, 1, 2)], ['3~9판', cnt(p => p.n, 3, 9)], ['10~29판', cnt(p => p.n, 10, 29)], ['30판 넘게', cnt(p => p.n, 30, 1e9)]], N)), card(h2('구단 레벨'), share([['1', cnt(p => p.lv, 1, 1)], ['2~4', cnt(p => p.lv, 2, 4)], ['5~9', cnt(p => p.lv, 5, 9)], ['10 이상', cnt(p => p.lv, 10, 99)]], N)), card(h2('어느 리그'), share(D.TIER.map((q, k) => [q.s, cnt(p => p.ti, k, k)]), N)));
  const has = f => P.filter(f).length; out.push(card(h2('해 본 것'), bars([['선수 영입', p => p.pulls], ['강화', p => p.up], ['홈런더비', p => p.der], ['수업', p => p.les], ['친구 등록', p => p.fr], ['4★ 보유', p => p.hi]].map(([n, f]) => { const v = has(f); return [n, v, `${v}명`, pct(v, N)]; }), N)));
  const K = {}; P.forEach(p => new Set(p.ids).forEach(x => { K[x] = (K[x] || 0) + 1; })); const st = new Set(D.START), top = Object.entries(K).filter(([x]) => !st.has(x)).sort((a, b) => b[1] - a[1]).slice(0, 8); if (top.length) out.push(card(h2('라인업에 많이 든 선수', '처음 주는 선수 빼고'), bars(top.map(([x, v]) => [D.base(x).n, v, `${v}명`, D.RAR[D.base(x).r].n]), top[0][1])));
  out.push(note('저장은 최근 40번까지만 남아서, 많이 한 사람의 오래된 날은 빠질 수 있다. 가입만 하고 한 번도 안 한 계정은 여기 없다.')); return out;
}

// ---- 명단
const SORT = { '많이 한 순': (a, b) => b.n - a.n || b.lv - a.lv, '최근 순': (a, b) => b.at - a.at, '레벨 순': (a, b) => b.lv - a.lv || b.n - a.n, '오래 한 순': (a, b) => b.play - a.play, '승률 순': (a, b) => (b.n > 4) - (a.n > 4) || b.w / (b.n || 1) - a.w / (a.n || 1), '새로 온 순': (a, b) => b.born - a.born };
function oneTab() {
  const box = el('div'), q = el('input', { type: 'search', placeholder: '별명 찾기', value: s.q, 'aria-label': '별명 찾기' }), so = el('select', { 'aria-label': '순서' }, Object.keys(SORT).map(k => el('option', { value: k, selected: k == s.sort }, k)));
  const fill = () => {
    const l = people.filter(p => p.nk.toLowerCase().includes(s.q.trim().toLowerCase())).sort(SORT[s.sort]), v = p => ({ '최근 순': ago(p.at), '레벨 순': 'Lv.' + p.lv, '오래 한 순': dur(p.play) + (p.full ? '+' : ''), '승률 순': pct(p.w, p.n), '새로 온 순': hm(p.born).slice(0, 5) })[s.sort] || p.n + '판';
    box.replaceChildren(...l.slice(0, s.more).map((p, i) => { const k = p.nk + p.born, more = el('dl', { hidden: !s.open.has(k) }), put = () => { if (!more.childNodes.length) more.append(...[['전적', `${p.w}승 ${p.l}패 · ${pct(p.w, p.n)}`], ['리그', `${p.ti >= 0 ? D.TIER[p.ti].n : ''} 시즌 ${p.sea}`], ['이번 시즌', p.res.length ? p.res.map(r => r ? '승' : '패').join(' ') : '아직'], ['입문자 패스', p.nb < 0 ? '업데이트 뒤로 안 옴' : `${p.nb} / 10`], ['카드', `${p.own}장 · 4★ 이상 ${p.hi}장`], ['영입', `${p.pulls}번 · 최고 강화 +${p.up}`], ['홈런더비', p.der ? `${p.der}번 · 최고 ${p.derB.toLocaleString()}점` : '아직'], ['논 시간', `${dur(p.play)}${p.full ? ' 넘게' : ''}`], ['온 날', [...p.days].sort().map(md).join(', ')], ['가입', hm(p.born)], ['마지막', `${hm(p.at)} · ${ago(p.at)}`]].flatMap(([a, b]) => [el('dt', {}, a), el('dd', {}, b)])); }; if (!more.hidden) put();
      const b = el('button', { type: 'button', className: 'who', 'aria-expanded': String(!more.hidden), on: () => { put(); more.hidden = !more.hidden; b.setAttribute('aria-expanded', String(!more.hidden)); more.hidden ? s.open.delete(k) : s.open.add(k); } }, el('i', {}, String(i + 1)), el('span', {}, p.nk, el('small', {}, `Lv.${p.lv} · ${p.w}승 ${p.l}패 · ${ago(p.at)}`)), el('b', {}, v(p))); return el('div', { className: 'pp' }, b, more); }), l.length ? '' : note('그런 별명이 없다.'), l.length > s.more ? el('button', { type: 'button', className: 'wide', on: () => { s.more = 1e9; fill(); } }, `${l.length}명 모두 보기`) : '');
  };
  q.addEventListener('input', () => { s.q = q.value; fill(); }); so.addEventListener('change', () => { s.sort = so.value; fill(); }); fill(); return [el('div', { className: 'find' }, q, so), box, note('시간은 저장된 때를 이어 어림한 값이다. +는 이보다 오래 했다는 뜻. 승률 순은 5판 넘게 한 사람부터.')];
}

// ---- 업데이트 앞뒤
function compare(u) {
  const dl = range(add(day(u.t), 7), 15), V = rows(dl).filter(v => v.n), span = 7 * DAY, a = sumV(V.filter(v => v.t < u.t && v.t > u.t - span)), b = sumV(V.filter(v => v.t >= u.t && v.t < u.t + span)), pa = people.filter(p => p.born < u.t && p.born > u.t - span), pb = people.filter(p => p.born >= u.t && p.born < u.t + span), wr = (l, x, y) => { const [w, n] = winAt(l, x, y); return n ? `${pct(w, n)} (${n}판)` : '-'; };
  return { a, b, l: [['처음 온 사람', a.n + '명', b.n + '명'], ['15초 안에 나감', pct(a.quick, a.n), pct(b.quick, b.n)], ['플레이 시작', pct(a.start, a.n), pct(b.start, b.n)], ['한 판 끝냄', pct(a.end, a.n), pct(b.end, b.n)], ['두 판 넘게 끝냄', pct(a.two, a.n), pct(b.two, b.n)], ['보통 머문 시간', a.n ? dur(a.t) : '-', b.n ? dur(b.t) : '-'], ['새 계정', pa.length + '개', pb.length + '개'], ['첫 경기 승률', wr(pa, 0, 1), wr(pb, 0, 1)], ['첫 세 경기 승률', wr(pa, 0, 3), wr(pb, 0, 3)]] };
}
const upTab = () => [...UPS.map(u => { const { a, b, l } = compare(u), few = Math.min(a.n, b.n) < 30; return card(h2(u.n, hm(u.t)), table(['', '전', '후'], l), note(`앞뒤 7일씩, 처음 온 사람만 견준다.${u.t - 7 * DAY < FROM ? ' 방문은 12/30 오후 4시 40분부터 셌다.' : ''}${few ? ' 아직 한쪽이 30명이 안 돼서 숫자가 크게 흔들린다.' : ''}`)); }), note('승률은 가입한 때로 나눈 것이다.')];

// ---- 화면
const TAB = { 방문: visitTab, 계정: peopleTab, 명단: oneTab, 업데이트: upTab };
function draw() {
  if (!people) return; tabs.hidden = false; tabs.replaceChildren(...Object.keys(TAB).map(k => el('button', { type: 'button', 'aria-pressed': String(k == s.tab), on: () => { s.tab = k; draw(); scrollTo(0, 0); } }, k)));
  who.replaceChildren(hm(Date.now()) + ' 기준'); app.replaceChildren(...TAB[s.tab]().flat(3).filter(Boolean), el('div', { className: 'row' }, el('button', { type: 'button', on: load }, '새로고침'), el('button', { type: 'button', on: e => copy(e.target) }, '글로 복사')));
}
/** 한 번에 붙여 넣을 수 있는 요약: 고른 기간의 방문, 계정, 업데이트 앞뒤, 사람 */
function text() {
  const l = range(s.end, s.span), V = rows(l), a = sumV(V), P = people, L = [...P].sort(SORT['많이 한 순']), H = Array(24).fill(0); V.forEach(v => { H[new Date(v.t + KD).getUTCHours()]++; }); const x = [`한 타석 기록 (${hm(Date.now())})`, '', `[방문 ${l.length > 1 ? md(l[0]) + '~' : ''}${md(s.end)}]`, `들어옴 ${a.n}, 처음 ${a.nw}, 로그인 ${a.log}, 15초 안에 나감 ${a.quick}, 보통 ${dur(a.t)}, 끝낸 경기 ${a.g}`, STEP.map((n, i) => `${n} ${a.step[i]}`).join(' → '), '시각별 ' + H.map((v, i) => v ? `${i}시 ${v}` : '').filter(Boolean).join(', ')];
  if (l.length > 1) x.push(...l.map(d => { const q = sumV(seen[d] || []); return `${md(d)}: ${q.n}명, 한 판 끝 ${q.end}, 보통 ${dur(q.t)}`; }));
  x.push('', '[계정]', `${P.length}개, 오늘 새로 ${P.filter(p => day(p.born) == day()).length}, 다시 옴 ${P.filter(p => p.days.size > 1).length}, 모두 ${sum(P, p => p.n)}판, 승률 ${pct(sum(P, p => p.w), sum(P, p => p.n))}`, '첫 시즌 승률 ' + WINS.map(([n, p, q]) => { const [w, c] = winAt(P, p, q); return `${n} ${pct(w, c)}(${c}판)`; }).join(', '), '입문자 패스 ' + D.NB.map((_, k) => `${k + 1}단계 ${P.filter(p => p.nb > k).length}`).join(', '));
  for (const u of UPS) x.push('', `[${u.n} · 전/후]`, ...compare(u).l.map(r => `${r[0]}: ${r[1]} → ${r[2]}`));
  return [...x, '', '[사람]', ...L.slice(0, 50).map((p, i) => `${i + 1}. ${p.nk} Lv.${p.lv} ${p.n}판(${p.w}승 ${p.l}패) ${dur(p.play)}${p.full ? '+' : ''} ${p.days.size}일 · ${ago(p.at)}`)].join('\n');
}
async function copy(b) { try { await navigator.clipboard.writeText(text()); b.textContent = '복사했다'; } catch { app.append(el('textarea', { value: text(), rows: 10, style: 'width:100%' })); } }
function stop(e) {
  tabs.hidden = true; who.textContent = ''; people = null; const no = e.code == 403; if (no) wipe(); app.replaceChildren(el('h2', {}, no ? '아직 볼 수 없다' : '연결이 안 된다'), el('p', {}, no ? '운영자 아이디가 아니거나, 파이어베이스 규칙을 아직 바꾸지 않았다.' : e.code == 429 ? '오늘 무료 사용량을 다 썼다. 오후 다섯 시쯤 다시 열린다.' : '인터넷을 확인하고 다시 누르자.'), el('div', { className: 'row' }, el('button', { type: 'button', on: load }, '다시'), el('button', { type: 'button', on: () => F.signOut(auth) }, '다른 아이디로')));
}
async function load() {
  who.textContent = '불러오는 중'; const t = day(); if (first || s.end > t) { s.end = t; first = 0; } seen = {}; fail.clear();
  try { const [l] = await Promise.all([list('saves', ['s', 'h', 'r']), ...range(s.end, s.span).map(one)]); people = l.map(person).filter(Boolean); draw(); await need(); } catch (e) { stop(e); }
}
function login() {
  who.textContent = ''; tabs.hidden = true; people = null; first = 1; const id = el('input', { name: 'id', autocomplete: 'username', autocapitalize: 'none', required: true }), pw = el('input', { name: 'pw', type: 'password', autocomplete: 'current-password', required: true }), err = el('p', { className: 'err', role: 'alert' }), go = el('button', { className: 'go' }, '들어가기');
  const f = el('form', {}, el('label', {}, '게임 아이디', id), el('label', {}, '비밀번호', pw), err, go); f.addEventListener('submit', async e => { e.preventDefault(); go.disabled = true; err.textContent = ''; try { await F.signInWithEmailAndPassword(auth, id.value.trim().toLowerCase() + TAIL, pw.value); } catch (x) { err.textContent = /credential|not-found|wrong/.test(x.code) ? '아이디나 비밀번호가 다르다.' : '지금은 안 된다. 잠시 뒤에 다시.'; } go.disabled = false; }); app.replaceChildren(f);
}
addEventListener('keydown', e => { if (!people || s.tab != '방문' || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; if (e.key == 'ArrowLeft' && range(s.end, s.span)[0] > START) move(-1); else if (e.key == 'ArrowRight' && s.end < day()) move(1); });
if (!C) app.textContent = '별도 주소에서만 열린다.'; else {
  const { emu, goog, ...cfg } = C, a = F.initializeApp(cfg); auth = F.initializeAuth(a, { persistence: [F.indexedDBLocalPersistence, F.browserLocalPersistence] }); if (emu) F.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  F.onAuthStateChanged(auth, u => { user = u; u ? load() : login(); });
}
