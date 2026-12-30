// 기록실: 운영자가 폰에서 보는 화면. 계정 기록과 방문 기록을 읽기만 한다. 게임과 같은 로그인을 쓴다
import * as F from '../lib/fb.js'; import * as ST from './site.js'; import * as D from './data.js';
const app = document.getElementById('app'), who = document.getElementById('who'), TAIL = '@id.hantaseok.invalid', C = ST.fire, KD = 324e5;
const el = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [a, v] of Object.entries(p)) a == 'on' ? e.addEventListener('click', v) : a in e && a != 'list' ? e[a] = v : e.setAttribute(a, v); e.append(...k.flat().filter(x => x != null)); return e; };
const day = t => new Date(t + KD).toISOString().slice(0, 10).replaceAll('-', ''), hm = t => new Date(t + KD).toISOString().slice(5, 16).replace('-', '/').replace('T', ' '), ago = t => { const m = (Date.now() - t) / 6e4; return m < 1 ? '방금' : m < 60 ? `${m | 0}분 전` : m < 1440 ? `${m / 60 | 0}시간 전` : `${m / 1440 | 0}일 전`; };
const dur = s => s < 60 ? `${Math.round(s)}초` : s < 3600 ? `${Math.round(s / 60)}분` : `${(s / 3600).toFixed(1)}시간`, mid = l => { const a = [...l].sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0; }, pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '-';
let auth, user, seen = {}, cur, people = null;

/** 문서를 끝까지 받는다. 규칙이 막으면 403 */
async function list(path, mask = []) {
  const out = []; let tok = ''; const t = await user.getIdToken();
  do {
    const q = new URLSearchParams([['pageSize', '300'], ...mask.map(m => ['mask.fieldPaths', m]), ...tok ? [['pageToken', tok]] : []]), r = await fetch(`${C.emu ? 'http://127.0.0.1:8085' : 'https://firestore.googleapis.com'}/v1/projects/${C.projectId}/databases/(default)/documents/${path}?${q}`, { headers: { authorization: 'Bearer ' + t } });
    if (!r.ok) throw Object.assign(Error(r.status), { code: r.status }); const j = await r.json(); out.push(...j.documents || []); tok = j.nextPageToken || '';
  } while (tok && out.length < 20000); return out;
}
const num = (v, d = 0) => Number.isFinite(+v) ? +v : d;
/** 저장 문서 하나 → 한 사람. 저장 번호의 앞 여덟 자리가 저장한 때라서, 가까이 붙은 저장 사이를 더해 논 시간을 어림한다 */
function person(d) {
  const f = d.fields || {}; let j; try { j = JSON.parse(f.s.stringValue); } catch { return null; } const revs = [...(f.h?.arrayValue?.values || []).map(v => String(v.stringValue).split(' ')[0]), f.r?.stringValue || ''], ts = revs.map(r => [parseInt(r.slice(0, 8), 36), r.slice(8)]).filter(([t]) => t > 17e11 && t < Date.now() + 864e5).sort((a, b) => a[0] - b[0]);
  let play = 0; for (let i = 1; i < ts.length; i++) { const g = (ts[i][0] - ts[i - 1][0]) / 1000; if (g < 900) play += g; } const first = Date.parse(d.createTime), at = ts.at(-1)?.[0] || Date.parse(d.updateTime);
  const w = num(j.win), l = num(j.loss), days = new Set([day(first), ...ts.map(t => day(t[0]))]); return { nk: typeof j.nk == 'string' && j.nk || (typeof j.tn == 'string' && j.tn) || '별명 없음', lv: D.clLv(num(j.club?.xp))[0], w, l, n: w + l, der: num(j.der?.n), pulls: num(j.pulls), own: Object.keys(j.own || {}).length, tier: D.TIER[num(j.lg?.tier)]?.s || '', first, at, play, full: revs.length > 40, days: days.size };
}
const bars = (rows, top) => el('div', { className: 'st' }, rows.flatMap(([n, v, t]) => { const u = el('u'); u.style.width = top ? v / top * 100 + '%' : 0; u.hidden = !v; return [el('span', {}, n), el('i', { title: `${n} ${t}` }, u), el('b', {}, t)]; }));
const big = l => el('div', { className: 'big' }, l.map(([v, n]) => el('div', {}, el('b', {}, String(v)), el('span', {}, n))));

function draw() {
  const P = people, V = seen[cur] || [], out = [], td = day(Date.now());
  const n = V.length, at = k => V.filter(v => v.m >= k).length, sec = V.map(v => v.s);
  out.push(el('h2', {}, '들어온 사람'), el('div', { className: 'days' }, Array.from({ length: 7 }, (_, i) => day(Date.now() - i * 864e5)).map((d, i) => el('button', { on: () => pick(d), 'aria-pressed': d == cur }, i ? i == 1 ? '어제' : `${+d.slice(4, 6)}/${+d.slice(6)}` : '오늘'))));
  if (!seen[cur]) out.push(el('p', { className: 'note' }, '불러오는 중')); else if (!n) out.push(el('p', { className: 'note' }, '이날은 방문 기록이 없다. 세기 시작한 날부터 쌓인다.'));
  else out.push(big([[n, '들어온 사람'], [V.filter(v => v.n).length, '처음 온 사람'], [V.filter(v => v.l).length, '로그인한 사람'], [V.filter(v => v.m < 3).length, '안 하고 나감'], [V.filter(v => v.s < 15).length, '15초 안에 나감'], [dur(mid(sec)), '보통 머문 시간']]), el('h2', {}, '어디까지 했나'), bars([['들어옴', n], ['로딩 끝', at(1)], ['시작 누름', at(2)], ['플레이 시작', at(3)], ['한 판 끝냄', at(4)]].map(([a, v]) => [a, v, `${v}명 ${pct(v, n)}`]), n), el('p', { className: 'note' }, `아이폰·아이패드 ${V.filter(v => v.d == 'i').length} · 안드로이드 ${V.filter(v => v.d == 'a').length} · 컴퓨터 ${V.filter(v => v.d == 'p').length} · 인스타 같은 앱 안에서 연 사람 ${V.filter(v => v.a).length}. 같은 사람도 브라우저가 다르면 따로 센다.`));
  const G = (a, b) => P.filter(p => p.n >= a && p.n <= b).length, lv = (a, b) => P.filter(p => p.lv >= a && p.lv <= b).length;
  out.push(el('h2', {}, '로그인한 사람'), big([[P.length, '저장이 있는 계정'], [P.filter(p => day(p.first) == td).length, '오늘 새로'], [P.filter(p => p.at > Date.now() - 864e5).length, '하루 안에 플레이'], [P.filter(p => p.days > 1).length, '다른 날 다시 옴'], [P.length ? Math.max(...P.map(p => p.lv)) : '-', '가장 높은 레벨'], [P.reduce((s, p) => s + p.n, 0), '모두 치른 경기']]));
  if (P.length) {
    out.push(el('h2', {}, '몇 판 했나'), bars([['0판', G(0, 0)], ['1~2판', G(1, 2)], ['3~9판', G(3, 9)], ['10~29판', G(10, 29)], ['30판 이상', G(30, 1e9)]].map(([a, v]) => [a, v, `${v}명 ${pct(v, P.length)}`]), P.length), el('h2', {}, '구단 레벨'), bars([['1', lv(1, 1)], ['2~4', lv(2, 4)], ['5~9', lv(5, 9)], ['10 이상', lv(10, 99)]].map(([a, v]) => [a, v, `${v}명 ${pct(v, P.length)}`]), P.length));
    const L = [...P].sort((a, b) => b.n - a.n || b.lv - a.lv || b.play - a.play), tb = k => L.slice(0, k).map(p => el('tr', {}, el('td', {}, p.nk, el('small', {}, `${p.tier} · 카드 ${p.own}장`)), el('td', {}, 'Lv.' + p.lv), el('td', {}, p.n + '판', el('small', {}, `${p.w}승 ${p.l}패`)), el('td', {}, dur(p.play) + (p.full ? '+' : ''), el('small', {}, `${p.days}일`)), el('td', {}, ago(p.at), el('small', {}, `가입 ${hm(p.first).slice(0, 5)}`)))), body = el('tbody', {}, tb(30));
    out.push(el('h2', {}, '많이 한 순서'), el('table', {}, el('thead', {}, el('tr', {}, ['별명', '레벨', '경기', '시간', '마지막'].map(t => el('th', {}, t)))), body), L.length > 30 ? el('button', { on: e => { body.replaceChildren(...tb(1e9)); e.target.remove(); } }, `${L.length}명 모두 보기`) : null, el('p', { className: 'note' }, '시간은 저장된 때를 이어 어림한 값이다. 최근 저장 40번까지만 남아서, +가 붙은 사람은 이보다 오래 했다. 가입만 하고 한 번도 안 한 계정은 여기 없다.'));
  }
  out.push(el('div', { className: 'row' }, el('button', { on: load }, '새로고침'), el('button', { on: e => copy(e.target) }, '글로 복사')));
  who.textContent = hm(Date.now()) + ' 기준'; app.replaceChildren(...out.filter(Boolean));
}
/** 한 번에 붙여 넣을 수 있는 요약 */
function text() {
  const P = people, V = seen[cur] || [], c = f => V.filter(f).length, L = [...P].sort((a, b) => b.n - a.n || b.lv - a.lv);
  return [`한 타석 기록 (${hm(Date.now())})`, `들어온 사람 ${cur}: ${V.length}명, 처음 ${c(v => v.n)}, 로딩 끝 ${c(v => v.m > 0)}, 시작 ${c(v => v.m > 1)}, 플레이 ${c(v => v.m > 2)}, 한 판 끝 ${c(v => v.m > 3)}, 15초 안에 나감 ${c(v => v.s < 15)}, 보통 ${dur(mid(V.map(v => v.s)))}, 앱 안 ${c(v => v.a)}`, `계정 ${P.length}명, 오늘 새로 ${P.filter(p => day(p.first) == day(Date.now())).length}, 다시 옴 ${P.filter(p => p.days > 1).length}`, ...L.slice(0, 50).map((p, i) => `${i + 1}. ${p.nk} Lv.${p.lv} ${p.n}판(${p.w}승 ${p.l}패) ${dur(p.play)}${p.full ? '+' : ''} ${p.days}일 · ${ago(p.at)}`)].join('\n');
}
async function copy(b) { try { await navigator.clipboard.writeText(text()); b.textContent = '복사했다'; } catch { app.append(el('textarea', { value: text(), rows: 10, style: 'width:100%' })); } }
const visits = async d => { seen[d] = (await list(`visits/${d}/v`)).map(x => { const f = x.fields || {}, g = k => num(f[k]?.integerValue); return { s: g('s'), m: g('m'), g: g('g'), l: g('l'), n: g('n'), a: g('a'), d: f.d?.stringValue || '' }; }); };
async function pick(d) { cur = d; draw(); if (!seen[d]) { try { await visits(d); } catch { seen[d] = []; } if (cur == d) draw(); } }
async function load() {
  who.textContent = '불러오는 중'; cur ||= day(Date.now()); seen = {};
  try { const [s] = await Promise.all([list('saves', ['s', 'h', 'r']), visits(cur)]); people = s.map(person).filter(Boolean); draw(); }
  catch (e) { who.textContent = ''; const no = e.code == 403; app.replaceChildren(el('h2', {}, no ? '아직 볼 수 없다' : '연결이 안 된다'), el('p', {}, no ? '운영자 아이디가 아니거나, 파이어베이스 규칙을 아직 바꾸지 않았다.' : e.code == 429 ? '오늘 무료 사용량을 다 썼다. 오후 다섯 시쯤 다시 열린다.' : '인터넷을 확인하고 다시 누르자.'), el('div', { className: 'row' }, el('button', { on: load }, '다시'), el('button', { on: () => F.signOut(auth) }, '다른 아이디로'))); }
}
function login() {
  who.textContent = ''; const id = el('input', { name: 'id', autocomplete: 'username', autocapitalize: 'none', required: true }), pw = el('input', { name: 'pw', type: 'password', autocomplete: 'current-password', required: true }), err = el('p', { className: 'err', role: 'alert' }), go = el('button', { className: 'go' }, '들어가기');
  const f = el('form', {}, el('label', {}, '게임 아이디', id), el('label', {}, '비밀번호', pw), err, go); f.addEventListener('submit', async e => { e.preventDefault(); go.disabled = true; err.textContent = ''; try { await F.signInWithEmailAndPassword(auth, id.value.trim().toLowerCase() + TAIL, pw.value); } catch (x) { err.textContent = /credential|not-found|wrong/.test(x.code) ? '아이디나 비밀번호가 다르다.' : '지금은 안 된다. 잠시 뒤에 다시.'; } go.disabled = false; }); app.replaceChildren(f);
}
if (!C) app.textContent = '별도 주소에서만 열린다.'; else {
  const { emu, goog, ...cfg } = C, a = F.initializeApp(cfg); auth = F.initializeAuth(a, { persistence: [F.indexedDBLocalPersistence, F.browserLocalPersistence] }); if (emu) F.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  F.onAuthStateChanged(auth, u => { user = u; u ? load() : login(); });
}
