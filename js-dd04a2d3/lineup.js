// 경기 전 소개: 대진 → 원정 타순 → 홈 타순 → 선발 투수 둘. 누르면 다음 쪽, 건너뛰기는 바로 경기
import * as D from './data.js';
import { H, C, g, text, tw, rect, nine, crest, button, hit, ease, back, clamp, mix, starRow } from './ui.js';
import { face } from './screens.js';
export const LEN = { vs: 3.2, aw: 3.6, hm: 3.6, pa: 1.9, ph: 2.1 };
const ROW = i => .34 + i * .12, TILE = i => .8 + i * .07;
/** 이 경기의 소개 순서. 처음 하는 사람에게는 타순 두 쪽을 빼고 짧게 */
export function plan(G, short) {
  const f = G.foe, me = { me: 1, n: D.S.tn || '블레이즈', c: C.red, id: 'me', men: G.nine, sp: G.pit }, op = { me: 0, n: f.n, c: f.c, id: [f.tier, f.idx ?? 0], men: f.men, sp: f.acep }, T = G.vis ? [me, op] : [op, me];
  const named = !f.fr && !G.net && !(D.S.tn && D.S.tn != '블레이즈') && D.CLUB[f.tier]?.[f.idx]?.n == f.n; // 음성은 실제 리그 팀 이름만 있다
  return { l: short ? ['vs', 'pa', 'ph'] : ['vs', 'aw', 'hm', 'pa', 'ph'], i: 0, t: 0, aw: T[0], hm: T[1], f: null, sw: 0, go: 0, say: { vs: named ? [[`t_${f.tier}${f.idx}`, .25], ['l_go', .25]] : [], aw: [['l_aw', .1]], hm: [['l_hm', .1]], pa: [['l_sp', .05]], ph: [['l_st', .35]] } };
}
/** 줄이 하나씩 들어올 때의 소리 */
export function ticks(k, t, dt, snd) {
  const at = q => t >= q && t - dt < q;
  if (k == 'vs') { if (at(.36)) snd.play('stamp', .7, .9); for (let i = 0; i < 9; i++) if (at(TILE(i))) snd.play('tab', .32, .9 + i * .05); }
  if (k == 'aw' || k == 'hm') for (let i = 0; i < 9; i++) if (at(ROW(i))) snd.play('tab', .4, .88 + i * .045);
  if ((k == 'pa' || k == 'ph') && at(.1)) snd.play('stamp', .5, 1.1);
}
const shade = (x, y, w, h, l, r) => { const q = g.createLinearGradient(x, 0, x + w, 0); q.addColorStop(0, l); q.addColorStop(1, r); rect(x, y, w, h, q); };
/** 기운 판. s는 기운 쪽 */
const lean = (x, y, w, h, c, d = h * .2) => { g.beginPath(); g.moveTo(x + d, y); g.lineTo(x + w + d, y); g.lineTo(x + w - d, y + h); g.lineTo(x - d, y + h); g.closePath(); g.fillStyle = c; g.fill(); };
const fade = (c, a) => { const n = parseInt(c.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
function tile(b, x, y, s, c) { rect(x - s / 2 - 2, y - s / 2 - 2, s + 4, s + 4, 'rgba(5,9,15,.9)'); rect(x - s / 2, y - s / 2, s, s, '#25354f'); face(D.base(b.id), x, y, s); rect(x - s / 2, y + s / 2 - 4, s, 4, c); }
function versus(M, w, q, t, out) {
  const { G } = M, a = ease(t / .36), Y = 262, h = 168, cs = Math.min(150, w * .125), gap = Math.min(88, w * .072), nx = gap + cs + 40, bar = 62 * a;
  rect(0, 0, w, bar, '#070b12'); rect(0, H - bar, w, bar + 1, '#070b12'); { const s = g.createLinearGradient(0, 130, 0, 640); s.addColorStop(0, 'rgba(6,10,17,0)'); s.addColorStop(.25, `rgba(6,10,17,${.66 * a})`); s.addColorStop(.75, `rgba(6,10,17,${.66 * a})`); s.addColorStop(1, 'rgba(6,10,17,0)'); rect(0, 130, w, 510, s); }
  const s0 = G.net ? `실시간 대전 · ${G.len}이닝` : G.foe.fr ? `친선 경기 · ${G.len}이닝` : `${D.TIER[G.foe.tier].n} · ${G.gn}`; text(s0, w / 2, 226, 30, { a: 'center', f: 'd', c: C.gold, o: 'rgba(6,10,17,.8)', ow: 6, max: w - 80 });
  [q.aw, q.hm].forEach((e, k) => {
    const s = k ? 1 : -1, off = (1 - a) * (w / 2 + 60) * s, X = d => w / 2 + s * d + off; g.save(); g.beginPath(); g.rect(k ? w / 2 : 0, 0, w / 2, H); if (a >= 1) g.clip();
    const x0 = k ? w / 2 + off : -40 + off, ww = w / 2 + 40; g.save(); g.beginPath(); g.rect(x0, Y, ww, h); g.clip(); rect(x0, Y, ww, h, e.c); shade(x0, Y, ww, h, k ? 'rgba(0,0,0,.5)' : 'rgba(0,0,0,.06)', k ? 'rgba(0,0,0,.06)' : 'rgba(0,0,0,.5)'); g.globalAlpha *= .10; crest(e.id, X(w * .36), Y + h / 2, 330, e.me ? undefined : e.c); g.restore();
    rect(x0, Y, ww, 4, 'rgba(255,255,255,.35)'); rect(x0, Y + h - 4, ww, 4, 'rgba(0,0,0,.35)');
    crest(e.id, X(gap + cs / 2), Y + h / 2, cs, e.me ? undefined : e.c); text(e.n, X(nx), Y + h / 2 - 14, 60, { f: 'd', a: k ? 'left' : 'right', sh: 1, max: w / 2 - nx - 34 }); text(k ? '홈' : '원정', X(nx), Y + h / 2 + 38, 24, { a: k ? 'left' : 'right', c: 'rgba(255,255,255,.78)' }); g.restore();
    const sz = Math.min(66, (w / 2 - 52) / 9 - 8), st = sz + 8; e.men.forEach((b, i) => { const u = back(clamp((t - TILE(i)) / .22, 0, 1)); if (t < TILE(i)) return; const x = w / 2 + s * (30 + st * (i + .5)), y = 488; g.save(); g.translate(x, y); g.scale(u, u); tile(b, 0, 0, sz, e.c); g.restore(); text(i + 1, x, y + sz / 2 + 18, 21, { f: 'n', a: 'center', c: '#dfe6f0', o: 'rgba(5,9,15,.85)', ow: 5 }); });
  });
  if (t > .34) { const u = back(clamp((t - .34) / .24, 0, 1)); g.save(); g.translate(w / 2, Y + h / 2); g.scale(u, u); lean(-44, -38, 88, 76, '#0b1018', 12); lean(-39, -33, 78, 66, C.gold, 10); text('대', 0, 2, 46, { f: 'd', a: 'center', c: '#241503' }); g.restore(); }
}
function board(M, w, q, t, k) {
  const e = q[k], x = w * .415, bw = Math.min(930, w - x - 30), y = 20, a = ease(t / .3), wide = bw > 720, sub = M.introWho(), X = x + (1 - a) * 120; shade(w * .28, 0, w * .2, H, 'rgba(6,10,17,0)', 'rgba(6,10,17,.45)'); rect(w * .48, 0, w * .52, H, 'rgba(6,10,17,.45)');
  g.save(); g.globalAlpha *= a; nine('dark', X - 8, y - 6, bw + 16, 642); rect(X, y, bw, 70, e.c); shade(X, y, bw, 70, 'rgba(0,0,0,0)', 'rgba(0,0,0,.45)'); rect(X, y + 66, bw, 4, C.gold); crest(e.id, X + 44, y + 35, 58, e.me ? undefined : e.c); text(e.n, X + 84, y + 35, 40, { f: 'd', sh: 1, max: bw - 300 }); text('선발 라인업', X + bw - 20, y + 36, 27, { f: 'd', a: 'right', c: '#ffe9b0', sh: 1 }); g.restore();
  e.men.forEach((m, i) => {
    const u = ease(clamp((t - ROW(i)) / .24, 0, 1)); if (t < ROW(i)) return; const b = D.base(m.id), yy = y + 78 + i * 61, h = 57, cy = yy + h / 2, on = sub && (sub.id == m.id || sub.sn == b.sn || sub.name == b.sn), o = D.ovrOf(m.raw), R = X + bw - 22; g.save(); g.globalAlpha *= u; g.translate((1 - u) * 90, 0);
    rect(X + 4, yy, bw - 8, h, on ? 'rgba(243,192,51,.20)' : i & 1 ? 'rgba(255,255,255,.045)' : 'rgba(255,255,255,.085)'); rect(X + 4, yy, 54, h, e.c); rect(X + 4, yy, 54, h, 'rgba(0,0,0,.18)'); text(i + 1, X + 31, cy + 1, 38, { f: 'i', a: 'center' });
    g.save(); g.beginPath(); g.rect(X + 62, yy, h, h); g.clip(); rect(X + 62, yy, h, h, '#2a3b57'); face(b, X + 62 + h / 2, cy, h); g.restore();
    const nx = X + 62 + h + 16; text(m.pos, nx, cy + 1, 27, { f: 'i', c: C.gold }); text(b.n || b.sn, nx + 56, cy, 31, { f: 'd', max: wide ? bw - 530 : bw - 290 }); if (wide) { text(D.strOf(b), R - 250, cy + 1, 24, { c: C.dim, a: 'center' }); b.r == 4 ? text('ZERO', R - 128, cy + 1, 25, { f: 'i', a: 'center', c: '#ffb3a6' }) : starRow(R - 128 - b.r * 8.8, cy, 9, b.r + 1); } text(o, R, cy + 1, 38, { f: 'i', a: 'right', c: on ? C.gold : C.chalk });
    const fl = 1 - (t - ROW(i)) / .3; if (fl > 0) rect(X + 4, yy, bw - 8, h, `rgba(255,255,255,${.35 * fl})`); g.restore();
  });
  const i = sub ? e.men.findIndex(m => D.base(m.id).sn == (sub.sn || sub.name)) : -1; if (i >= 0) { const b = D.base(e.men[i].id), u = ease((t - .4) / .28), pw = Math.min(470, x - 70); if (u > 0) { g.save(); g.globalAlpha *= u; g.translate((u - 1) * 70, 0); lean(34, 560, pw, 84, 'rgba(9,14,22,.9)', 12); lean(34, 560, 92, 84, e.c, 12); text(b.num, 80, 603, 50, { f: 'n', a: 'center' }); text(b.sn || b.n, 148, 590, 38, { f: 'd', max: pw - 140 }); text(`${i + 1}번 타자 · ${e.men[i].pos}`, 148, 625, 24, { c: C.dim, max: pw - 140 }); g.restore(); } }
}
function starter(M, w, q, t, k) {
  const e = k == 'pa' ? q.aw : q.hm, p = e.sp, b = D.base(p.id), u = ease(t / .28), bw = Math.min(820, w * .64), x = 52, y = 446, o = D.ovrOf(p.raw); shade(0, 0, w * .62, H, 'rgba(6,10,17,.62)', 'rgba(6,10,17,0)');
  g.save(); g.globalAlpha *= u; g.translate((u - 1) * 110, 0); lean(x, y, 250, 46, e.c, 7); crest(e.id, x + 30, y + 23, 52, e.me ? undefined : e.c); text(`${k == 'pa' ? '원정' : '홈'} 선발 투수`, x + 64, y + 24, 27, { f: 'd', sh: 1 });
  lean(x, y + 52, bw, 92, 'rgba(9,14,22,.93)', 13); lean(x, y + 52, 110, 92, e.c, 13); text(b.num, x + 55, y + 99, 58, { f: 'n', a: 'center' }); text(b.n || b.sn, x + 136, y + 99, 50, { f: 'd', max: bw - 260 }); text(o, x + bw - 26, y + 100, 58, { f: 'i', a: 'right', c: C.gold });
  lean(x - 8, y + 150, bw, 66, 'rgba(9,14,22,.86)', 9); const cw = bw / 4; D.STN.p.forEach((s, i) => { const v = Math.round(mix(0, p.raw[i], ease(clamp((t - .2 - i * .07) / .4, 0, 1)))), X = x + 12 + cw * i; text(s, X + 10, y + 184, 24, { c: C.dim }); text(v, X + cw - 36, y + 185, 38, { f: 'i', a: 'right', c: v >= 75 ? '#8fe0a8' : C.chalk }); });
  const u2 = ease((t - .35) / .3); g.globalAlpha *= u2; text(`${b.left ? '좌완' : '우완'} · ${['fast', ...b.br].map(z => z == 'fast' ? D.FAST[b.fb].n : D.PITCH[z].n).join(' · ')}`, x + 4, y + 242, 25, { c: '#e6ebf3', o: 'rgba(5,9,15,.75)', ow: 5, max: bw - 160 }); g.restore();
}
export function draw(M, w) {
  const q = M.G.ip; if (!q) return; const k = q.l[q.i], t = q.t, out = clamp((LEN[k] - t) / .16, 0, 1);
  hit('sk', 0, 0, w, H, { on: () => M.nextIntro(), def: 1, snd: 'none' }); g.save(); g.globalAlpha *= k == 'ph' ? 1 : out; (k == 'vs' ? versus : k == 'aw' || k == 'hm' ? board : starter)(M, w, q, t, k); g.restore();
  button('ska', '건너뛰기', w - 186, H - 54, 160, 42, () => M.skipIntro(), { kind: 'dark', z: 23, snd: 'none' });
}
