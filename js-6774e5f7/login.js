// 로그인 창: 글자를 치는 화면이라 그림판 대신 진짜 입력칸을 쓴다. 그래야 비밀번호 저장도 된다
import * as D from './data.js'; import * as AC from './acct.js'; import * as CL from './cloud.js'; import * as ST from './site.js'; import * as DB from './derby.js'; import { U } from './ui.js';
let box = null, card = null, busy = 0, cb = { done: () => { }, note: () => { }, copy: () => { } };
export const bind = o => { cb = { ...cb, ...o }; }, shown = () => !!box && !box.hidden, close = () => { if (!busy && box) { box.hidden = true; document.activeElement?.blur?.(); scrollTo(0, 0); } };
/** 창을 게임과 같은 방향으로 놓고, 키보드가 올라오면 남은 자리에 맞춘다. low 낮은 화면, tiny 가로 키보드가 올라와 입력칸만 남길 때 */
function fit() {
  if (!shown()) return; const v = visualViewport || { width: innerWidth, height: innerHeight, offsetLeft: 0, offsetTop: 0 }, r = U.rot, w = r ? v.height : v.width, h = r ? v.width : v.height, s = box.style;
  s.width = w + 'px'; s.height = h + 'px'; s.left = v.offsetLeft + (r ? v.width : 0) + 'px'; s.top = v.offsetTop + 'px'; s.transform = r ? 'rotate(90deg)' : ''; box.classList.toggle('rot', !!r); box.classList.toggle('low', h < 440); box.classList.toggle('tiny', h < 250);
}
const el = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(a)) n.startsWith('on') ? e.addEventListener(n.slice(2), v) : n in e && n != 'autocomplete' && n != 'list' ? e[n] = v : e.setAttribute(n, v); e.append(...k.filter(x => x != null && x !== false)); return e; };
const GSVG = '<svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
/** 오래 걸리는 일: 그동안 단추를 잠그고, 안 되면 이유를 한 줄로 */
async function run(f, ok) { if (busy) return; busy = 1; card.classList.add('busy'); tell(''); let e = null; try { await f(); } catch (x) { e = x; } busy = 0; card.classList.remove('busy'); if (e) { const s = AC.say(e); if (s) tell(s); } else ok?.(); }
const tell = s => { const p = card.querySelector('.err'); if (p) p.textContent = s; };
const field = (label, a) => el('label', {}, el('span', { textContent: label }), el('input', { required: true, spellcheck: false, autocapitalize: 'off', ...a }));
/** 비밀번호칸. 되찾을 길이 없으니 친 글자를 볼 수 있게 한다 */
const pass = a => { const l = field('비밀번호', { name: 'pw', type: 'password', autocapitalize: 'none', maxLength: 60, ...a }), i = l.lastChild, b = btn('보기', () => { const on = i.type == 'password'; i.type = on ? 'text' : 'password'; b.textContent = on ? '가리기' : '보기'; }, 'eye'); return el('div', { className: 'pw' }, l, b); };
const btn = (t, on, c = '') => el('button', { type: 'button', className: c, textContent: t, onclick: on }), val = n => card.querySelector(`[name=${n}]`).value;
const gbtn = (t, on) => { const b = btn('', on, 'g'); b.innerHTML = GSVG; b.append(el('span', { textContent: t })); return b; };
const goog = () => !!ST.fire?.goog;
const ok = () => { close(); cb.done('in'); };
const appNote = () => el('p', { className: 'tip' }, `구글 로그인은 ${ST.real}에서 된다. `, btn('주소 복사', () => cb.copy(), 'lk'));
const V = {
  in: () => ['로그인', el('p', { textContent: '어느 기기에서든 같은 팀으로 이어 한다.' }), !goog() ? null : ST.app ? appNote() : gbtn('구글로 계속하기', () => run(AC.google, ok)), goog() && el('div', { className: 'or', textContent: '또는 아이디로' }),
    form([field('아이디', { name: 'id', autocomplete: 'username', maxLength: 16 }), pass({ autocomplete: 'current-password' })], '로그인', () => run(() => AC.signIn(val('id').trim().toLowerCase(), val('pw')), ok)), foot(btn('새 계정 만들기', () => show('up'), 'lk'))],
  up: () => ['새 계정', form([field('아이디', { name: 'id', autocomplete: 'username', maxLength: 16, placeholder: '영문·숫자 4~16자' }), pass({ autocomplete: 'new-password', placeholder: '8자 이상' })], '만들기', () => {
    const id = val('id').trim().toLowerCase(), pw = val('pw'); if (!AC.okId(id)) return tell('아이디는 영문 소문자와 숫자로 4~16자.'); if (!AC.okPw(pw)) return tell('비밀번호는 8자 이상.'); run(() => AC.signUp(id, pw), ok);
  }), el('p', { className: 'tip', textContent: goog() ? '비밀번호를 잊으면 되찾을 수 없다. 나중에 계정에서 구글을 이어 두면 안전하다.' : '비밀번호를 잊으면 되찾을 수 없다. 꼭 적어 두자.' }), el('p', { className: 'tip', textContent: '아이디, 별명, 게임 기록만 저장한다. 계정을 지우면 모두 지워진다.' }), foot(btn('이미 계정이 있다', () => show('in'), 'lk'))],
  nick: () => ['별명', el('p', { textContent: '순위표에 이 이름이 보인다.' }), form([field('별명', { name: 'nk', maxLength: 10, value: D.S.nk || (D.okNk(D.S.tn) ? D.S.tn : ''), placeholder: '한글·영문·숫자 2~10자', autocomplete: 'off' })], '정하기', () => {
    const v = val('nk').normalize('NFC').trim(); if (!D.okNk(v)) return tell(/^[가-힣A-Za-z0-9]{2,10}$/.test(v) ? '쓸 수 없는 별명이다.' : '한글·영문·숫자로 2~10자. 띄어쓰기는 안 된다.'); D.S.nk = v; D.S.der.up = 0; D.save(); close(); cb.done('nick');
  })],
  me: () => ['계정', el('dl', {}, el('dt', { textContent: '별명' }), el('dd', {}, D.S.nk || '없음', btn('바꾸기', () => show('nick'), 'lk')), el('dt', { textContent: '로그인' }), el('dd', {}, AC.A.id ? `아이디 ${AC.A.id}${AC.A.both ? ' + 구글' : ''}` : '구글 계정')),
    goog() && AC.A.id && !AC.A.both ? ST.app ? appNote() : gbtn('구글 이어 두기', () => run(AC.link, () => { cb.note('구글을 이어 뒀다.'); show('me'); })) : null,
    btn('로그아웃', () => run(CL.logout, () => { DB.quit(); close(); cb.note('로그아웃했다.'); }), 'sub'), foot(btn('계정 지우기', () => show('del'), 'lk')), el('p', { className: 'err', role: 'alert' })],
  del: () => ['계정 지우기', el('p', { textContent: '게임 기록, 순위, 로그인 정보를 모두 지운다. 되돌릴 수 없다.' }), form(AC.A.id ? [pass({ autocomplete: 'current-password' })] : [], AC.A.id ? '모두 지우기' : '구글로 확인하고 모두 지우기', () => { const pw = AC.A.id ? val('pw') : null; run(() => AC.wipe(pw), () => { CL.gone(); DB.quit(); close(); cb.note('계정을 지웠다.'); }); }), foot(btn('그만두기', () => show('me'), 'lk'))]
};
const foot = (...k) => el('div', { className: 'foot' }, ...k);
function form(f, label, on) { return el('form', { noValidate: true, onsubmit: e => { e.preventDefault(); on(); } }, el('div', { className: 'row' }, ...f), el('p', { className: 'err', role: 'alert' }), el('button', { type: 'submit', textContent: label })); }
function show(v) { const [t, ...k] = V[v](); card.replaceChildren(el('header', {}, el('h2', { textContent: t, id: 'acctT' }), btn('닫기', close, 'x')), ...k.filter(Boolean)); card.scrollTop = 0; if (matchMedia('(pointer:fine)').matches || v == 'nick') card.querySelector('input')?.focus(); }
/** v: in 로그인, up 새 계정, me 내 계정, nick 별명 */
export function open(v = AC.A.uid ? 'me' : 'in') {
  if (!AC.A.ready) return cb.note('로그인 서버에 붙는 중이다. 잠시 뒤에 다시.');
  if (!box) { card = el('section', { className: 'card', role: 'dialog', ariaModal: 'true' }); card.setAttribute('aria-labelledby', 'acctT'); box = el('div', { id: 'acct', hidden: true, onpointerdown: e => { if (e.target == box) close(); } }, card); box.addEventListener('keydown', e => { if (e.key == 'Escape') close(); e.stopPropagation(); }); document.body.append(box); for (const n of ['resize', 'scroll']) visualViewport?.addEventListener(n, fit); addEventListener('resize', fit); }
  box.hidden = false; fit(); show(v);
}
