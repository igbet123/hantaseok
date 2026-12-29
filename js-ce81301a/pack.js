// 카드팩: 손으로 찢는 포장지, 그 안에서 올라오는 카드, 하나씩 박히는 별
import { U, H, C, IMG, g, star, burst, crest, nine, text, back, ease, clamp, snd } from './ui.js';
const R = Math.random, HX = 500, CUT = .128, N = 22, Z = Array.from({ length: N + 1 }, (_, i) => (i % 2 ? 1 : -1) * (2.5 + ((i * 7919) % 5)) + Math.sin(i * 1.7) * 2);
/** 찢는 상태. k 찢은 만큼(0~1), go 손을 떼도 끝까지, out 카드가 나오는 중(초) */
export const fresh = () => ({ k: 0, v: 0, go: 0, out: 0, s: 0, lk: 0, x0: 0, k0: 0, grab: 0, done: 0 });
const W_ = im => HX * im.width / im.height;
/** 카드 뒷면 한 장. c 테두리 색 */
export function cardBack(w, h, c) { nine('red', -w / 2, -h / 2, w, h, .8); g.lineWidth = 4; g.strokeStyle = c; g.beginPath(); g.roundRect(-w / 2 + 12, -h / 2 + 12, w - 24, h - 24, 8); g.stroke(); crest('me', 0, -h * .06, w * .56); text('BLAZE', 0, h * .33, w * .17, { f: 'd', a: 'center', c, sh: 1 }); }
const zig = (W, a, b, y) => { const n0 = clamp(Math.floor(a * N), 0, N), n1 = clamp(Math.ceil(b * N), 0, N), l = []; for (let i = n0; i <= n1; i++) l.push([-W / 2 + W * clamp(i / N, a, b), y + Z[i]]); return l; };
/** 위쪽 띠 한 조각 [a,b]만 그린다 */
const strip = (im, W, y, a, b) => { g.save(); g.beginPath(); g.moveTo(-W / 2 + W * a, -HX / 2 - 30); g.lineTo(-W / 2 + W * b, -HX / 2 - 30); for (const p of zig(W, a, b, y).reverse()) g.lineTo(...p); g.closePath(); g.clip(); g.drawImage(im, -W / 2, -HX / 2, W, HX); g.restore(); };
const body = (im, W, y, a) => { g.save(); g.beginPath(); g.moveTo(-W / 2 - 20, HX / 2 + 20); for (const p of zig(W, 0, a, y)) g.lineTo(...p); if (a < 1) { g.lineTo(-W / 2 + W * a, -HX / 2 - 30); g.lineTo(W / 2 + 20, -HX / 2 - 30); } g.lineTo(W / 2 + 20, HX / 2 + 20); g.closePath(); g.clip(); g.drawImage(im, -W / 2, -HX / 2, W, HX); g.restore(); };
/** 한 프레임. top 가장 높은 등급, n 장수. 다 나오면 true */
export function draw(p, cx, cy, top, n, z = 1, im = IMG.pack) {
  if (!im) return true; const W = W_(im), y = -HX / 2 + HX * CUT, dt = U.dt, was = p.k; p.t = (p.t || 0) + dt;
  if (p.go && !p.out) p.k = Math.min(1, p.k + dt * (1.1 + p.k * 1.9)); const d = p.k - was + (p.mv || 0); p.mv = 0; p.v += (d / Math.max(dt, .004) - p.v) * Math.min(1, dt * 14);
  if (d > 0) { if (!p.tr || U.t - p.tr > .5) { p.tr = U.t; snd.f(R() < .5 ? 'pk_tear1' : 'pk_tear2', .5 + clamp(p.v * .4, 0, .5), .92 + clamp(p.v * .12, 0, .3)); } for (let i = 0; i < 2; i++) burst(cx + (-W / 2 + W * p.k) * z, cy + y * z, 1, ['#f1c531', '#ffe9a0', '#d92d33', '#fff'], { v: 260, r: 4.5, k: 1, l: .7 }); }
  if (p.k >= 1 && !p.out) { p.out = .001; snd.f('pk_pop', 1); snd.f('cd_out', .9, 1, .16); burst(cx, cy + y * z, 40, ['#d92d33', '#f1c531', '#f4efe4'], { v: 720, r: 9, k: 1, l: 1.2 }); } if (p.out) p.out += dt;
  const o = p.out, up = o ? ease((o - .14) / .42) : 0, dn = o ? clamp((o - .46) / .34, 0, 1) : 0, glow = Math.max(p.k * .75, o ? 1 - dn * .6 : 0), hue = p.k > .62 || o ? ['255,240,200', '255,214,120', '255,190,60', '255,190,60', '255,255,255'][top] : '255,240,200', shake = (p.k > 0 && !o ? 3 + p.v * 5 : 0) + (o ? 12 * Math.exp(-o * 9) : 0);
  g.save(); g.translate(cx + (R() - .5) * shake, cy + (R() - .5) * shake); g.scale(z, z); if (!p.k) g.rotate(Math.sin(p.t * 1.1) * .018);
  if (glow > 0) { g.save(); g.globalCompositeOperation = 'lighter'; const L = g.createLinearGradient(0, y, 0, y - 420 * glow); L.addColorStop(0, `rgba(${hue},${.6 * glow})`); L.addColorStop(1, `rgba(${hue},0)`); g.fillStyle = L; g.beginPath(); g.moveTo(-W / 2 + 26, y + 6); g.lineTo(-W / 2 + W * p.k - 14, y + 6); g.lineTo(-W / 2 + W * p.k + 90 * glow, y - 420); g.lineTo(-W / 2 - 110 * glow, y - 420); g.fill(); g.restore(); }
  // 속: 어두운 안쪽과 카드 묶음
  if (p.k > 0) { g.save(); g.fillStyle = '#1a0508'; g.beginPath(); g.moveTo(-W / 2 + 18, y - 3); g.lineTo(-W / 2 + Math.max(20, W * p.k - 16), y - 3); g.lineTo(W / 2 - 24, y + 60); g.lineTo(-W / 2 + 20, y + 60); if (!o) g.fill(); const cw = W * .78, ch = cw * 1.38, m = Math.min(n, 5); if (!o) { g.beginPath(); g.rect(-W / 2, y - 120, Math.max(0, W * p.k - 10), HX); g.clip(); } for (let i = m - 1; i >= 0; i--) { g.save(); g.translate(i * 1.6 - m * .8, y + ch / 2 + 6 - i * 2.4 - p.k * 9 - up * 205 + dn * 120); g.rotate((i - m / 2) * .006); const s = 1 - dn * .06; g.scale(s, s); cardBack(cw, ch, '#c9b98a'); g.restore(); } g.restore(); }
  g.save(); if (dn) { g.translate(0, dn * dn * 620); g.rotate(dn * .1); g.globalAlpha *= 1 - dn * .5; } body(im, W, y, p.k); g.restore();
  if (o) { if (o < .9) { g.save(); g.translate(o * 620, y - o * 520 + o * o * 700); g.rotate(.5 + o * 6); g.globalAlpha *= clamp(1.6 - o * 1.9, 0, 1); g.translate(0, -y); strip(im, W, y, 0, 1); g.restore(); } }
  else if (p.k > 0) { const X = -W / 2 + W * p.k; g.save(); g.translate(X, y); g.rotate(.10 + p.k * .52 + Math.sin(U.t * 40) * .012 * Math.min(1, p.v)); g.translate(-X, -y); strip(im, W, y, 0, p.k); g.restore(); }
  if (!p.k && !p.grab) { const u = (p.t * .62) % 1.5, X = -W / 2 + 20 + (W - 40) * clamp(u, 0, 1), a = clamp(Math.min(u * 6, (1.15 - u) * 6), 0, 1); g.globalAlpha *= a; const q = g.createLinearGradient(X - 130, 0, X, 0); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(255,255,255,.95)'); g.lineWidth = 7; g.lineCap = 'round'; g.strokeStyle = q; g.beginPath(); g.moveTo(Math.max(-W / 2 + 14, X - 130), y); g.lineTo(X, y); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(X, y, 11, 0, 7); g.fill(); g.globalAlpha /= a || 1; }
  g.restore(); if (glow > .02) { g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(${hue},${.10 * glow})`; g.fillRect(0, 0, U.W, H); g.restore(); }
  return o > .92;
}
/** 손가락: 누르고 옆으로 밀면 민 만큼 찢어진다. 톡 누르면 알아서 찢어진다 */
export const ptr = (p, z = 1, im = IMG.pack) => ({ dn: x => { if (p.out) { p.out = 2; return; } p.x0 = x; p.k0 = p.k; if (!p.grab) { p.grab = 1; snd.f('pk_grab', .9); } p.held = 1; }, mv: x => { if (p.go || p.out || !p.held) return; const k = clamp(p.k0 + Math.abs(x - p.x0) / (W_(im) * z * .92), 0, 1); if (k > p.k) { p.mv = k - p.k; p.k = k; } }, up: () => { p.held = 0; if (p.k > .32 || p.k - p.k0 < .02) p.go = 1; } });
/** 별이 박히는 칸. n 채운 별 수(소수면 떨어지는 중), slots 칸 수, sh 마지막 칸의 떨림, col 색 */
export function stars(cx, cy, r, n, slots, sh, col = C.gold) { const gap = r * 2.25; for (let i = 0; i < slots; i++) { const x = cx + (i - (slots - 1) / 2) * gap, u = clamp(n - i, 0, 1), last = i == slots - 1 && sh > 0, dx = last ? (R() - .5) * sh * 16 : 0, dy = last ? (R() - .5) * sh * 16 : 0; star(x + dx, cy + r * .1 + dy, r * 1.1, 'rgba(0,0,0,.55)', .46); star(x + dx, cy + dy, r, last ? `rgba(255,255,255,${.10 + sh * .32})` : 'rgba(255,255,255,.10)', .46); if (u > 0) { const z = 1 + 2.6 * (1 - ease(u)); g.save(); g.globalAlpha *= clamp(u * 3, 0, 1); star(x, cy, r * z, col, .46); star(x, cy - r * .1 * z, r * .55 * z, '#fff3c4', .46); g.restore(); } } }
