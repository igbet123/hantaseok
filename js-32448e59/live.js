// 실시간 대전 대기실: 방 만들기, 번호로 들어가기, 서로의 팀 확인, 한 판 더
import { check } from './up.js'; import * as D from './data.js';
import * as TC from './code.js';
import * as NET from './net.js';
import * as ST from './site.js';
import { U, H, C, g, text, tw, pane, nine, rect, ribbon, crest, glass, cardArt, backdrop, hit, button, tabs, note, go, say, ease, back, clamp, snd, arrow } from './ui.js';
import { SCR, X, open, head, thumb, game } from './screens.js';
const W = () => U.W, S = new Proxy({}, { get: (_, k) => D.S[k], set: (_, k, v) => { D.S[k] = v; return true; } }), VER = 5;
let link = null, tail = null, talk = null, foe = null, mine = 0, his = null, t0 = 0, num = '', vs = 0, old = 0, came = 0;
const up = id => Math.round(D.ovr(id) - D.ovrOf(D.base(id).st)), box = (l, n, a, b) => Array.from({ length: n }, (_, i) => Math.round(NET.num(l?.[i], a, b, 50)));
/** 내 팀 소개. 수비와 발은 스킬까지 더한 진짜 값이라야 두 화면의 타구 결과가 같다 */
const hello = () => ({ k: 'hi', v: VER, c: TC.encode(), n: S.inn, ad: [D.starter(), ...S.nine.map(q => q[0])].map(up), sp: S.nine.map(([id]) => Math.round(D.mine(id).spd)), fv: D.POSN.slice(0, 8).map(pos => { const [id] = S.nine.find(q => q[1] == pos); return Math.round(D.stats(id)[4] + D.fit(id, pos) + D.fldSk(id, pos)); }) });
/** 상대 소개를 풀어 상대 팀으로. 못 읽으면 null */
function meet(m) {
  const o = typeof m.c == 'string' ? TC.decode(m.c) : null; if (!o) return null; const ad = box(m.ad, 10, 0, 40), ids = [o.ace.id, ...o.nine.map(q => q.p.id)]; ids.forEach((id, i) => { o.adds[id] = ad[i]; }); o.add = ad[0];
  o.ovr = Math.round(((D.ovrOf(o.ace.st) + ad[0]) * 3 + o.nine.reduce((s, q, i) => s + D.ovrOf(q.p.st) + ad[i + 1] + D.fit(q.p.id, q.pos) / 5, 0)) / 12); return { o, len: D.LEN.includes(m.n) ? m.n : 1, peer: { sp: box(m.sp, 9, 0, 200), fv: box(m.fv, 8, -60, 220) } };
}
const reset = () => { foe = his = null; mine = vs = 0; talk = null; };
/** 방을 나간다. 상대에게 알린 뒤 조금 있다가 끊는다 */
export function hang() { if (!link) return; const l = link; link = null; if (l.st == 'on' && !l.won) l.send({ k: 'bye' }); if (l.st == 'on') { tail = l; setTimeout(() => l.close(), l.won ? 90000 : 1500); } else l.close(); reset(); old = 0; if (l.host) ST.room(''); }
export const wake = () => link?.wake(); export const cur = () => link;
function dial(code, host) { hang(); if (tail) { tail.close(); tail = null; } num = code; t0 = performance.now(); link = new NET.Link(code, host); if (host && ST.url) ST.room(code); say(host ? `방 번호 ${[...code].join(' ')}` : '방을 찾는 중'); }
/** 초대 링크로 열렸으면 게임을 불러오는 동안 먼저 그 방에 붙어 둔다. 링크를 보내고 돌아왔는데 화면이 새로 열렸으면 내 방을 다시 연다 */
export function early() { if (link) return; const c = ST.invite(), r = !c && ST.url && ST.room(); if (c) { came = 1; dial(c, false); } else if (r) dial(r, true); }
/** 첫 화면을 누른 순간. 갈 방이 있으면 다른 안내 없이 바로 간다 */
export function enter() { if (!link) early(); if (!link) return false; t0 = performance.now(); open('live'); return true; }
const invite = async () => { const u = ST.inviteUrl(num); if (U.coarse && navigator.share) { try { await navigator.share({ title: '한 타석', text: '한 타석 한판 하자', url: u }); return; } catch (e) { if (e?.name == 'AbortError') return; } } game().copyText(u, '초대 링크', '초대 링크 복사 완료'); };
const key = k => { if (link) return; if (k == 'x') num = num.slice(0, -1); else if (num.length < 5 && (num || k != '0')) num += k; if (NET.isCode(num) && k != 'x') { came = 0; dial(num, false); } };
addEventListener('keydown', e => { if (X.cur != 'live' || link || e.target?.id == 'code') return; const m = /^(?:Digit|Numpad)(\d)$/.exec(e.code); if (m) key(m[1]); else if (e.code == 'Backspace') { key('x'); e.preventDefault(); } });
addEventListener('pagehide', () => { if (link?.st == 'on') link.send({ k: 'bye' }); });
// 다른 화면으로 나가면 방도 닫는다
setInterval(() => { if (link && X.cur && !['live', 'result', 'load'].includes(X.cur) && !game()?.G) hang(); }, 400);

function poll() {
  if (!link) return; const st = link.st; if (st == 'dup') return dial(NET.newCode(), true); if (st != 'on') return;
  // 시작하기 전에 상대가 사라졌으면 방장은 같은 방에서 다시 기다리고, 손님은 다시 들어간다
  if (!old && link.gone() > 10) { if (link.host) { link.free(); reset(); } else dial(num, false); return; }
  if (link.gone() > 40) { hang(); note('연결이 끊겼다'); return; }
  if (!mine && !old) { mine = 1; link.send(hello()); }
  while (link.inq.length && (!his || link.inq[0]?.k == 'bye')) { const m = link.take(); if (!m) continue; if (m.k == 'bye') { if (link.host && !old) { link.free(); reset(); } else hang(); note('상대가 나갔다'); return; } if (m.k == 'hi') { if (m.v !== VER) { hang(); check(1); note('서로 버전이 다르다. 업데이트하고 다시.'); return; } his = m; } }
  if (his && !foe) { foe = meet(his); if (!foe) { hang(); note('상대 팀을 읽지 못했다'); return; } if (mine) snd.f('stamp'); }
  if (foe && mine) { if (!vs) { vs = performance.now(); snd.f('reveal'); } else if (vs > 0 && performance.now() - vs > 2600) { vs = -1; old = 1; came = 0; ST.used(); ST.room(''); const f = foe, host = link.host; talk = new NET.Talk(link); go(() => { X.cur = null; const o = { opp: f.o, net: talk, peer: f.peer, vis: host ? 0 : 1, len: host ? S.inn : f.len }; reset(); game().start('match', o); }); } }
}
/** 상대가 조용하거나 연결이 느릴 때만 알린다 */
export function over(M, w) {
  const q = M.G.net; if (!q || M.ph == 'over') return; const s = q.lost ? `상대를 기다리는 중 ${Math.max(1, Math.ceil(45 - q.lost))}` : q.link.rtt > .45 ? '연결이 느리다' : ''; if (!s) return; const z = q.lost ? 30 : 22, b = tw(s, z, 'd') + 48; g.fillStyle = 'rgba(10,15,24,.86)'; g.beginPath(); g.roundRect(w / 2 - b / 2, q.lost ? 150 : 134, b, z + 26, 8); g.fill(); text(s, w / 2, (q.lost ? 150 : 134) + z / 2 + 14, z, { f: 'd', a: 'center', c: q.lost ? C.gold : '#c5cfdc' });
}
const wait = (s, x, y, z, c) => { const n = Math.floor(U.t * 2.4) % 4, q = tw(s, z, 'd'); text(s, x - q / 2, y, z, { f: 'd', c }); text('.'.repeat(n), x + q / 2 + 4, y, z, { f: 'd', c }); };
SCR.live = {
  in() { game().music('menu'); if (link?.over) hang(); if (!link) { num = ''; reset(); old = 0; } },
  draw() {
    poll(); backdrop('bg_stage', .42); head('실시간 대전', 'duel', { b: 'play' }); const w = W(), st = link?.st; if (foe && mine && vs) return this.vs(w); if (link && st == 'on') return this.again(w); if (link) return this.wait(w, st);
    const pw = Math.min(560, (w - 54) / 2), xl = w / 2 - pw - 9, xr = w / 2 + 9, y = 100, h = 596;
    pane(xl, y, pw, h); ribbon(xl + 18, y + 18, pw - 36, 48); text('방 만들기', xl + 38, y + 43, 28, { f: 'd', sh: 1 }); text('보상·미션 없음', xl + pw - 36, y + 43, 21, { a: 'right', c: '#ffe3e0' }); crest('me', xl + 74, y + 150, 100); text(S.tn || '블레이즈', xl + 142, y + 130, 38, { f: 'd', max: pw - 170 }); text(`전력 ${D.teamOvr()} · 선발 ${D.base(D.starter()).sn}`, xl + 142, y + 172, 23, { c: C.dim, max: pw - 170 });
    { const N = S.nine, z = (pw - 48) / 9; N.forEach(([id], i) => { const s = z - 8; thumb(D.base(id), xl + 24 + z * (i + .5), y + 258, s); }); } text('이닝', xl + 26, y + 332, 24, { f: 'd', c: C.dim }); tabs('ln', D.LEN.map(n => `${n}이닝`), D.LEN.indexOf(S.inn), xl + 22, y + 356, pw - 44, 66, i => { S.inn = D.LEN[i]; D.save(); }); button('mk', '방 만들기', xl + 22, y + h - 128, pw - 44, 104, () => dial(NET.newCode(), true), { kind: 'go', z: 42, def: 1 });
    pane(xr, y, pw, h); ribbon(xr + 18, y + 18, pw - 36, 48); text('방 번호 넣기', xr + 38, y + 43, 28, { f: 'd', sh: 1 }); { const z = (pw - 44) / 5; for (let i = 0; i < 5; i++) { nine('slot', xr + 22 + i * z + 3, y + 84, z - 6, 96); const on = i == num.length; if (num[i]) text(num[i], xr + 22 + (i + .5) * z, y + 134, 66, { f: 'i', a: 'center', c: C.gold }); else if (on && U.t % 1 < .6) rect(xr + 22 + (i + .5) * z - 14, y + 158, 28, 4, C.gold); } }
    const bw = (pw - 44) / 3, bh = 92; ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'x'].forEach((k, i) => { if (!k) return; const x = xr + 22 + (i % 3) * bw, Y = y + 198 + Math.floor(i / 3) * (bh + 2); button('nk' + k, k == 'x' ? '' : k, x + 4, Y, bw - 8, bh - 6, () => key(k), { kind: k == 'x' ? 'sub' : 'cream', z: 44, snd: 'tab' }); if (k == 'x') text('지우기', x + bw / 2, Y + (bh - 6) / 2, 26, { f: 'd', a: 'center' }); });
  },
  /** 방을 만들었거나 찾는 중 */
  wait(w, st) {
    const pw = Math.min(820, w - 40), x = w / 2 - pw / 2, y = 130, el = (performance.now() - t0) / 1000, host = link.host, own = !!ST.url; pane(x, y, pw, 500);
    if (st == 'none') { text(own ? '연결되지 않는다' : '여기서는 이어지지 않는다', w / 2, y + 170, 44, { f: 'd', a: 'center', max: pw - 60 }); text(own ? '와이파이나 데이터를 바꿔서 다시' : ST.SITE.home ? '로그인 없이 되는 주소에서 열면 된다' : '클로드에 로그인하고, 직접 초대받은 사람끼리만 된다', w / 2, y + 232, 26, { a: 'center', c: C.dim, max: pw - 60 }); }
    else {
      text(host ? '방 번호' : '들어갈 방', w / 2, y + 62, 30, { f: 'd', a: 'center', c: C.dim }); const z = Math.min(128, (pw - 80) / 5); [...num].forEach((k, i) => { const X_ = w / 2 + (i - 2) * z; nine('slot', X_ - z / 2 + 5, y + 96, z - 10, 150); text(k, X_, y + 174, 108, { f: 'i', a: 'center', c: C.gold }); });
      if (st == 'full') text('이미 둘이 있는 방', w / 2, y + 306, 36, { f: 'd', a: 'center', c: '#ff9a8a' }); else wait(st == 'dial' ? '연결하는 중' : host ? '상대를 기다리는 중' : el > 9 ? came ? '친구가 게임 화면을 켜면 시작' : '아직 없는 방. 번호 확인' : came ? '들어가는 중' : '방을 찾는 중', w / 2, y + 306, 36, C.chalk); if (host && st == 'wait') text(`${S.inn}이닝 · ${own ? '친구가 링크를 누르면 바로 시작' : '친구도 클로드 링크로 열고 이 번호를 넣으면 시작'}`, w / 2, y + 350, 24, { a: 'center', c: C.dim, max: pw - 60 });
      else if (!host && st == 'wait' && el > 9 && !came) text(own ? '클로드에서 만든 방은 여기서 안 열린다' : '친구도 클로드 링크로 열어야 만난다', w / 2, y + 350, 24, { a: 'center', c: C.dim, max: pw - 60 });
    }
    const again = st == 'none' ? own ? ['다시', () => dial(num, host)] : ST.SITE.home ? ['주소 복사', () => game().copyText(ST.SITE.home, '게임 주소', '주소 복사 완료')] : null : !host ? null : own ? ['초대 링크 보내기', invite] : ['번호 복사', () => game().copyText(num, '방 번호', '방 번호 복사 완료')], two = !!again, bw = two ? 300 : 340; if (two) button('cp', again[0], w / 2 - bw - 10, y + 392, bw, 84, again[1], { kind: 'go', z: 34, def: 1 }); button('cx', '취소', two ? w / 2 + 10 : w / 2 - bw / 2, y + 392, bw, 84, () => { hang(); num = ''; came = 0; ST.used(); }, { kind: 'cream', z: 34, def: !two, snd: 'back' });
  },
  /** 서로의 팀을 보여 주고 곧바로 시작 */
  vs(w) {
    const o = foe.o, t = (performance.now() - Math.abs(vs)) / 1000, a = ease(Math.min(1, (vs < 0 ? 1 : t / .4))), cw = 250, dx = Math.min(330, w * .27), len = link.host ? S.inn : foe.len; [[-1, D.starter(), S.tn || '블레이즈', D.teamOvr(), 'me', C.red, link.host ? '말 공격' : '초 공격'], [1, o.ace.id, o.n, o.ovr, [o.tier, o.idx], o.c, link.host ? '초 공격' : '말 공격']].forEach(([s, id, n, v, k, c, l]) => {
      const x = w / 2 + s * (dx + (1 - a) * w * .6); cardArt(id, x - cw / 2, 108, cw, s > 0 ? { foe: 1, add: o.add } : undefined); nine('dark', x - 178, 478, 356, 100); crest(k, x - 130, 528, 74, c); text(n, x - 84, 512, 32, { f: 'd', max: 244 }); text(`전력 ${v} · ${l}`, x - 84, 550, 23, { c: C.dim, max: 244 });
    }); { const s = back(clamp((t - .3) / .35, 0, 1)); if (t > .3 || vs < 0) { g.save(); g.translate(w / 2, 290); g.scale(s, s); text('VS', 0, 0, 132, { f: 'i', a: 'center', c: C.gold, o: '#2a0a08', ow: 22 }); g.restore(); } } text(`${len}이닝`, w / 2, 396, 32, { f: 'd', a: 'center' }); wait('곧 시작', w / 2, 648, 34, C.chalk);
  },
  /** 한 판 끝난 뒤 */
  again(w) {
    const pw = Math.min(760, w - 40), x = w / 2 - pw / 2, y = 170; pane(x, y, pw, 400); text(!old ? link.host ? '친구가 들어오는 중' : '들어가는 중' : mine ? '상대를 기다리는 중' : '한 판 더 할까', w / 2, y + 96, 46, { f: 'd', a: 'center' }); text(his ? '상대는 준비됐다' : `${link.host ? S.inn + '이닝 · ' : ''}방 ${num}`, w / 2, y + 152, 26, { a: 'center', c: his ? C.gold : C.dim }); const b = 300; if (!mine) button('ag', '한 판 더', w / 2 - b - 10, y + 230, b, 104, () => { mine = 1; link.send(hello()); }, { kind: 'go', z: 40, def: 1 }); button('lv', '나가기', mine ? w / 2 - b / 2 : w / 2 + 10, y + 230, b, 104, () => { hang(); open('duel', { b: 'play' }); }, { kind: 'cream', z: 36, def: mine });
  }
};
