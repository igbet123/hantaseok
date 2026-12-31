// 컴퓨터용: 화면 왼쪽 아래 방향판·자판 그림과, 처음 몇 번 지금 누를 키를 짚어 주는 안내
import * as D from './data.js';
import * as I from './input.js';
import { U, H, C, g, text, tw, pane, rect, arrow, ribbon, clamp, hit } from './ui.js';
const KEY = 'han-taseok-keys', load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, st = { p: 3, h: 3, saw: 0, ...load() }, put = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { } };
/** 자판 안내를 이미 본 기기인지 */
export const saw = v => { if (v) { st.saw = 1; put(); } return !!st.saw; };
/** 자판을 쓰는 화면인데 입력이 바깥 페이지로 가고 있다 */
export const lost = () => !U.coarse && !document.hasFocus();
const DIR = { l: 4, r: 6, u: 8, d: 2 }, PART = { 1: 'ld', 2: 'd', 3: 'rd', 4: 'l', 6: 'r', 7: 'lu', 8: 'u', 9: 'ru' }, NUM = Object.fromEntries(Object.entries(PART).map(([d, k]) => [k, +d])), SAY = { 1: [4, 2, '같이'], 7: [4, 8, '같이'], 4: [4], 6: [6] };
/** 자판 한 칸. 색은 쓰지 않는다. on 눌리면 하얗게, tip 지금 누를 키는 흰 테두리가 깜빡, off 지금은 쓸 데 없는 키 */
function cap(x, y, s, o) {
  const r = s * .2; g.save(); if (o.off) g.globalAlpha *= .32; g.beginPath(); g.roundRect(x, y, s, s, r); g.fillStyle = o.on ? '#fff' : 'rgba(10,15,24,.62)'; g.fill(); if (!o.on) { g.lineWidth = Math.max(1.4, s * .035); g.strokeStyle = 'rgba(255,255,255,.42)'; g.stroke(); }
  if (o.tip && !o.on) { const q = .5 + .5 * Math.sin(U.t * 9); g.fillStyle = `rgba(255,255,255,${.10 + .20 * q})`; g.fill(); g.lineWidth = s * .085; g.strokeStyle = `rgba(255,255,255,${.35 + .65 * q})`; g.stroke(); }
  const c = o.on ? '#10161f' : '#fff'; if (o.d) arrow(o.d, x + s / 2, y + s / 2, s * .42, c, null); else text(o.k, x + s / 2, y + s / 2 + 1, s * .54, { f: 'n', a: 'center', c }); g.restore();
}
/** 방향키 네 개를 진짜 자판 모양으로 */
function arrows(x, y, s, gp, tip = '') { const on = PART[I.dir] || ''; for (const [k, cx, cy] of [['u', 1, 0], ['l', 0, 1], ['d', 1, 1], ['r', 2, 1]]) cap(x + cx * (s + gp), y + cy * (s + gp), s, { d: DIR[k], on: on.includes(k), tip: tip.includes(k) }); }

const pd = { x: 0, y: 0, on: 0 }, AT = [[6, 0], [9, 1], [8, 2], [7, 3], [4, 4], [1, 5], [2, 6], [3, 7]];
/** 방향판. 폰에서는 엄지로, 컴퓨터에서는 마우스로 누른 채 돌린다. 자판 방향키를 눌러도 같은 칸에 불이 들어온다 */
export function dial(cx, cy, R, tip = '') {
  const e = R * 1.33, z = R / 128, set = (x, y) => { let dx = x - cx, dy = y - cy, m = Math.hypot(dx, dy), d = 5; if (m > R * .2) d = { 0: 6, 1: 9, 2: 8, 3: 7, 4: 4, '-4': 4, '-3': 1, '-2': 2, '-1': 3 }[Math.round(Math.atan2(-dy, dx) / (Math.PI / 4))]; I.setTouch(d); const k = Math.min(1, 62 * z / (m || 1)); pd.x = dx * k; pd.y = dy * k; pd.on = 1; };
  hit('pad', cx - (U.coarse ? 190 : e), cy - e, (U.coarse ? 190 : e) * 2, e * 2, { dn: set, mv: set, up: () => { I.setTouch(5); pd.x = pd.y = pd.on = 0; }, skipKey: 1 }); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fillStyle = 'rgba(10,15,24,.42)'; g.fill(); g.lineWidth = 3; g.strokeStyle = 'rgba(246,240,226,.35)'; g.stroke();
  // 상하좌우는 크게, 대각선은 작고 흐리게. 대각선도 누르면 또렷해진다
  g.save(); g.beginPath(); g.roundRect(cx - 38 * z, cy - R + 8, 76 * z, R * 2 - 16, 20); g.roundRect(cx - R + 8, cy - 38 * z, R * 2 - 16, 76 * z, 20); g.fillStyle = 'rgba(246,240,226,.09)'; g.fill(); g.restore(); const bl = .5 + .5 * Math.sin(U.t * 9);
  for (const [d, a] of AT) { const m = d % 2 == 0, on = I.dir == d, t = a * Math.PI / 4, r = R * (m ? .74 : .80), X = cx + Math.cos(t) * r, Y = cy - Math.sin(t) * r, tp = !on && tip == d; if (on || tp) { g.beginPath(); g.arc(X, Y, (m ? 36 : 21) * z, 0, 7); g.fillStyle = on ? 'rgba(243,192,51,.28)' : `rgba(255,255,255,${.10 + .28 * bl})`; g.fill(); } arrow(d, X, Y, (m ? 34 : on || tp ? 15 : 11) * z, on ? C.gold : m || tp ? 'rgba(246,240,226,.88)' : 'rgba(246,240,226,.30)', null); }
  if (!U.coarse && !pd.on) { const q = AT.find(v => v[0] == I.dir), t = q ? q[1] * Math.PI / 4 : 0, k = q ? 40 * z : 0, f = 1 - Math.exp(-U.dt * 24); pd.x += (Math.cos(t) * k - pd.x) * f; pd.y += (-Math.sin(t) * k - pd.y) * f; } // 자판으로 눌러도 가운데 공이 그쪽으로 기운다
  g.beginPath(); g.arc(cx + pd.x, cy + pd.y, 44 * z, 0, 7); g.fillStyle = 'rgba(246,240,226,.30)'; g.fill(); g.lineWidth = 3; g.strokeStyle = 'rgba(246,240,226,.7)'; g.stroke();
}

/** 글과 키 그림을 한 줄로. 숫자는 방향키, A는 버튼. 폭을 돌려준다 */
function line(l, x, y, z, c, dry) { let q = x; const s = z * 1.12; for (const v of l) { const d = typeof v == 'number', k = d || v == 'A', wd = k ? s : tw(v, z, 'd'); if (!dry) k ? cap(q, y - s / 2, s, d ? { d: v } : { k: v }) : text(v, q, y + 1, z, { f: 'd', c }); q += wd + z * (k ? .22 : .34); } return q - x; }

// ---- 경기 중
let cnt = null;
/** 지금 할 일 {s 문장, t 방향, b 버튼} */
function todo(M) {
  const { G, ph, N } = M, me = M.isP(), les = G.les; if (me) {
    if (st.p <= 0) return null; const id = les ? M.known()[0] : G.mode == 'trial' ? G.trial : 'fast', P = id == 'fast' ? null : D.PITCH[id]; if (P?.hold || P?.charge) return null;
    if (ph == 'wind') return G.rel ? null : { s: ['원이 겹치면', 'A'], b: M.tau() > -.16 ? 'A' : '' }; if (ph != 'sign') return null;
    const c = (P || D.FAST[G.pit.fb]).cmd, m = c.filter(d => d % 2 == 0), h = I.hist.filter(q => q.d != 5 && I.now() - (q.e ?? I.now()) < .9).map(q => q.d); let j = 0; for (const d of h) if (j < m.length && d == m[j]) j++;
    return { s: [...m, '이어서', 'A'], t: j < m.length ? PART[m[j]] : '', b: j < m.length ? '' : 'A' };
  }
  if (st.h <= 0 || les?.id == 'bunt' || les?.id == 'check' || G.sw || !['wait', 'wind', 'fly'].includes(ph)) return null;
  const k = G.tg?.k || (les && D.SWING[les.id] ? les.id : M.N.prep) || 'contact', s = D.SWING[k], last = s.fin.at(-1), up = PART[last], fin = { 6: [6], 9: [6, 8], 3: [6, 2] }[last], go = ph == 'fly' && G.pitch && M.pt > G.pitch.ta - .5;
  if (go) return { s: ['지금', ...fin, 'A'], t: up, b: 'A' }; if (I.dir != s.prep) return { s: [...SAY[s.prep], '누르고 있기'], t: PART[s.prep] };
  return { s: ['공이 오면', ...fin, ...(fin[1] ? ['같이'] : []), 'A'] };
}
/** 할 일을 짚어 주는 중이면 아래쪽 안내 문장은 쉰다 */
export let busy = 0;
export function panel(M, w) {
  const { G, ph } = M; busy = 0; if (U.coarse || !G || M.paused || M.N.pen || ['intro', 'ready', 'field', 'over'].includes(ph) || G.mode == 'derby' && G.dz.over || ph == 'res' && G.play) return;
  const me = M.isP(), R = 104, cx = 132, cy = 594, s = 32, gp = 4, x = cx + R + 22, y = 652, q = todo(M), b = q?.b || ''; busy = q ? 1 : 0;
  // 제대로 된 커맨드를 세 번 넣으면 안내는 사라지고 자판만 남는다
  { const t = me ? G.rel && G.cmd && !G.cmd.bad ? G.rel : null : G.sw && !G.sw.bare && !G.sw.ai && !G.sw.bunt ? G.sw : null; if (t && t != cnt) { cnt = t; const k = me ? 'p' : 'h'; if (st[k] > 0) { st[k]--; put(); } } }
  const stl = M.canSteal() >= 0, pk = M.canPick(), S_ = me ? pk ? '견제' : '' : stl ? G.stl ? '취소' : '도루' : G.mode == 'derby' || G.dm ? '' : '번트', F_ = !me && !G.dm && G.focus >= 100;
  [['A', me ? '던지기' : '스윙', 1], ['S', S_, S_], ['D', F_ ? '집중' : '', F_]].forEach(([k, l, on], i) => { const X = x + i * (s + gp); cap(X, y, s, { k, on: !!I.btn[k], tip: b == k, off: !on }); if (l) text(l, X + s / 2, y + s + 15, 16, { a: 'center', o: 'rgba(10,15,24,.75)', ow: 4, max: s + 14 }); });
  dial(cx, cy, R, q?.t ? NUM[q.t] : '');
  if (q) { const z = w < 1200 ? 25 : 28, W_ = line(q.s, 0, 0, z, '', 1) + 22, X = 20, Y = cy - R - 58; g.fillStyle = 'rgba(10,15,24,.72)'; g.beginPath(); g.roundRect(X, Y, W_, 46, 8); g.fill(); line(q.s, X + 14, Y + 23, z, '#fff'); }
}
/** 입력이 끊겼을 때 어느 화면에서나 */
export function lostNote(w) { if (!lost()) return; const s = '화면을 한 번 클릭하면 키가 작동한다', q = tw(s, 30, 'd') + 60, k = .75 + .25 * Math.sin(U.t * 5); g.save(); g.fillStyle = 'rgba(163,23,31,.96)'; g.beginPath(); g.roundRect(w / 2 - q / 2, 78, q, 56, 10); g.fill(); g.globalAlpha = k; text(s, w / 2, 107, 30, { f: 'd', a: 'center' }); g.restore(); }

// ---- 조작법 첫 장
export function page(w) {
  pane(28, 98, w - 56, 446); const s = 84, gp = 10, y = 288, x = Math.max(76, w / 2 - 500), X = Math.min(w - 76 - 3 * s - 2 * gp, w / 2 + 210);
  [['A', '던지기 · 스윙'], ['S', '번트 · 도루'], ['D', '집중']].forEach(([k, l], i) => { const q = x + i * (s + 78); cap(q, y, s, { k, on: !!I.btn[k] }); text(l, q + s / 2, y + s + 36, 25, { a: 'center', max: 138 }); });
  text('왼손', x, 168, 34, { f: 'd', c: C.gold }); text('오른손', X, 168, 34, { f: 'd', c: C.gold }); arrows(X, y - s - gp, s, gp); text('방향 커맨드', X + s * 1.5 + gp, y + s + 36, 25, { a: 'center' });
  rect(56, 446, w - 112, 1.5, 'rgba(255,255,255,.14)'); const c = [[[4, 2, '같이'], '대각선'], ['왼쪽 방향판', '마우스로 돌리기'], ['스페이스 · 엔터', 'A와 같다'], ['Esc', '멈춤']], cw = (w - 112) / 4; c.forEach(([a, b], i) => { if (Array.isArray(a)) line(a, 56 + cw * (i + .5) - line(a, 0, 0, 28, '', 1) / 2, 476, 28, '#fff'); else text(a, 56 + cw * (i + .5), 476, 28, { f: 'd', a: 'center' }); text(b, 56 + cw * (i + .5), 512, 24, { a: 'center', c: '#d5deea' }); });
  text('키를 눌러 보면 불이 들어온다', w / 2, 582, 25, { a: 'center', c: C.gold, sh: 1 });
}
