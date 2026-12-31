// 커맨드 입력: 키보드·터치 → 숫자패드 방향 기록 → 격투게임식 판독
import { FAST, PITCH, SWING } from './data.js';
export const hist = []; // {d, t, e}: 방향, 시작, 끝
export let dir = 5;
const held = new Set(); let touch = 5; const on = { down: [], up: [], dir: [] };
export const btn = {}, mode = { play: false, show: 0 }; // show: 메뉴에서도 자판 그림에 불을 켠다
export const now = () => performance.now() / 1000;
export const listen = (k, f) => on[k].push(f);
export const MAP = { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r' }, BTN = { KeyA: 'A', KeyS: 'S', KeyD: 'D', Enter: 'A', Space: 'A' };
function upd() {
  let x = (held.has('r') ? 1 : 0) - (held.has('l') ? 1 : 0), y = (held.has('u') ? 1 : 0) - (held.has('d') ? 1 : 0), d = 5 + x + y * 3; if (d == 5) d = touch;
  if (d == dir) return; const t = now(); if (hist.length) hist[hist.length - 1].e ??= t;
  dir = d; hist.push({ d, t }); if (hist.length > 40) hist.shift(); on.dir.forEach(f => f(d));
}
export function setTouch(d) { touch = d; upd(); }
export function press(b) { if (btn[b]) return; btn[b] = now(); on.down.forEach(f => f(b)); }
export function release(b) { if (!btn[b]) return; const h = now() - btn[b]; btn[b] = 0; on.up.forEach(f => f(b, h)); }
export function clear() { hist.length = 0; if (dir != 5) hist.push({ d: dir, t: now() }); }
const typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
addEventListener('keydown', e => { if (typing(e)) return; const m = MAP[e.code], b = BTN[e.code]; if (e.repeat) { if (m && mode.play) e.preventDefault(); return; } if (!mode.play && !mode.show) return; if (m) { held.add(m); upd(); e.preventDefault(); } if (b) { press(b); e.preventDefault(); } });
addEventListener('keyup', e => { const m = MAP[e.code], b = BTN[e.code]; if (m) { held.delete(m); upd(); } if (b) release(b); });
addEventListener('blur', () => { held.clear(); touch = 5; upd(); for (const b in btn) release(b); });

const DIAG = new Set([1, 3, 7, 9]);
/** 투구 커맨드 판독 → {id, acc} */
export function readPitch(known, t = now(), fb = 'four') {
  const h = hist.filter(x => x.d != 5 && t - (x.e ?? t) < 1.15), best = [];
  if (!h.length || t - (h[h.length - 1].e ?? t) > .4) return null;
  const list = [['fast', FAST[fb]], ...known.map(k => [k, PITCH[k]])];
  for (const [id, p] of list) {
    const c = p.cmd; if (p.hold) continue; let i = h.length - 1, j = c.length - 1, hit = 0, miss = 0, extra = 0, first = null;
    if (h[i].d != c[j]) continue;
    while (i >= 0 && j >= 0) {
      if (h[i].d == c[j]) { hit++; first = h[i]; i--; j--; }
      else if (DIAG.has(c[j]) && j > 0 && h[i].d == c[j - 1]) { miss++; j--; }
      else { extra++; i--; if (extra > 1) break; }
    }
    if (j >= 0) continue;
    const dur = t - (p.charge ? (first.e ?? t) : first.t), ch = p.charge ? (first.e ?? t) - first.t : 1;
    if (p.charge && ch < .35) continue;
    const acc = Math.max(.2, 1 - miss * .17 - extra * .12 - Math.max(0, dur - (.42 + c.length * .11)) * .55 - (p.charge && ch < .6 ? .15 : 0));
    best.push({ id, acc, len: hit, dur });
  }
  best.sort((a, b) => b.len - a.len || b.acc - a.acc); return best[0] || null;
}
/** 타격 준비 상태(지금 유지 중인 방향) */
export function prepNow() { const x = hist[hist.length - 1]; return x && !x.e && x.d != 5 ? { d: x.d, t: now() - x.t } : null; }
/** 이번 공이 시작된 뒤로 준비 방향을 눌렀는가. 톡 치고 뗀 것도 친다 */
export const tapped = l => hist.some(x => l.includes(x.d) && (x.e || now() - x.t > .15));
/** 스윙 커맨드 판독 → {type, acc} */
export function readSwing(t = now()) {
  const h = hist.filter(x => x.d != 5 && t - (x.e ?? t) < .9); let best = { type: 'contact', acc: .25, bare: true };
  for (const k in SWING) {
    const s = SWING[k]; for (let i = h.length - 1; i >= 0; i--) {
      const len = (h[i].e ?? t) - h[i].t; if (h[i].d != s.prep || len < .12) continue;
      const r = h.slice(i + 1).map(x => x.d), last = r[r.length - 1], f = s.fin; if (!r.length) break;
      let a = 0; if (f.length == 1) a = last == 6 ? 1 : r.includes(6) ? .8 : [3, 9].includes(last) ? .65 : 0;
      else a = last == f[1] ? (r.includes(6) ? 1 : .86) : last == 6 ? .62 : 0;
      if (!a) break; a -= Math.max(0, r.length - f.length) * .08; if (len < .28) a -= .12; if (len > 7) a -= .12; // 너무 오래 힘주면 굳는다
      if (a > best.acc) best = { type: k, acc: Math.max(.3, a), load: len }; break;
    }
  }
  return best;
}
export function readBunt(t = now()) { const h = hist.filter(x => x.d != 5 && t - (x.e ?? t) < 1), l = h[h.length - 1]; return l?.d == 4 ? (h.slice(0, -1).some(x => x.d == 6 && (x.e - x.t) > .1) ? 1 : .55) : 0; }
