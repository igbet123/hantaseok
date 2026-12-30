// 소리: 녹음·합성 샘플 + 짧은 합성음. 음악과 효과음은 따로 켜고 끈다
let c, fx, mus, amb, bed, on = 1, mon = 1, cur = null, want = null, vo = null; const B = {}, raw = {};
const SFX = ['bat_j', 'bat_m0', 'bat_m1', 'bat_s0', 'bat_s1', 'bat_h',  'mitt', 'roar', 'reveal', 'flip', 'up', 'fail', 'coin', 'ui', 'win', 'lose', 'amb'], MORE = ['step', 'grass', 'slide', 'bdirt', 'bgrass', 'wall', 'throw', 'whiff', 'tip', 'batdrop', 'cloth', 'perfect', 'heart', 'ooh', 'gasp', 'claps', 'applause', 'organ', 'firework', 'tab', 'open', 'close', 'wipe', 'pick', 'swap', 'on', 'off', 'count', 'lock', 'stamp', 'rip', 'drum', 'lv', 'shimmer', 'paper', 'deny', 'pk_grab', 'pk_tear1', 'pk_tear2', 'pk_pop', 'cd_out', 'cd_deal1', 'cd_deal2', 'cd_deal3', 'cd_deal4', 'cd_flip1', 'cd_flip2', 'cd_flip3', 'cd_rise', 'cd_hit3', 'cd_hit4', 'cd_hit0', 'cd_star'], VO = ['strike', 'so', 'ball', 'walk', 'out', 'safe', 'foul', 'hit', 'double', 'hr', 'dp', 'play', 'win', 'legend', 'promo'].map(v => 'v_' + v), HC = ['op1', 'op2', 'op3', 'far', 'ln2', 'go4', 'go5', 'walk2', 'pu1', 'pu2', 'mid', 'ln', 'go1', 'go2', 'go3', 'big', 'walk', 'slam', 'rev', 'tie', 'pu3', 'op4', 'mid2', 'far2', 'ln3', 'go6', 'go7', 'go8', 'go9', 'big2', 'n2', 'n3', 'slam2', 'rev2', 'tie2', 'walk3', 'ws', 'gl', 'gr', 'dl', 'dr', 'ov', 'fw', 'ps', 't2', 't3', 'r1', 'r2', 'r3', 'al', 'bb', 'rob', 'gap', 'lf', 'cf', 'rf', 'lf2', 'cf2', 'rf2', 'up', 'fc', 'ff'].map(v => 'h_' + v).concat(['p', 'c', '1b', '2b', '3b', 'ss', 'gp', 'gc', 'g1', 'g2', 'g3', 'gs', 'glf', 'gcf', 'grf', 'in1', 'in2', 'b1', 'b12', 'dp', 'ld', 'ld2', 'dv', 'jp', 's3', 's2', 's32', 's1'].map(v => 'x_' + v));
// 타자 이름(n_)과 수비·주루 멘트(x_)는 한 파일에 묶여 있어 필요한 만큼만 잘라 쓴다
let pack = null; const cut = n => (pack ??= Promise.all([fetch('assets-fa97936c/snd/call.json').then(r => r.json()), fetch('assets-fa97936c/snd/call.mp3').then(r => r.arrayBuffer())]).catch(() => (pack = null))).then(p => { const q = p?.[0][n]; return q ? p[1].slice(q[0], q[0] + q[1]) : null; });
const get = n => /^[nx]_/.test(n) ? cut(n) : raw[n] ??= fetch(`assets-fa97936c/snd/${n}.mp3`).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null);
export const preload = () => [...SFX, 'menu', ...MORE].forEach(get);
const buf = async n => { if (B[n]) return B[n]; const a = await get(n); if (!a || !c) return null; try { return B[n] = await c.decodeAudioData(a.slice(0)); } catch { return null; } };
/** 곧 부를 소리를 미리 받아 둔다 */
export const need = l => l.forEach(n => c ? buf(n) : get(n));
export function init() {
  if (c) { if (c.state == 'suspended') c.resume(); return; } try { c = new AudioContext(); } catch { return; } const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 6; lim.connect(c.destination); lim_ = lim; fx = c.createGain(); mus = c.createGain(); amb = c.createGain(); fx.gain.value = on ? .85 : 0; mus.gain.value = mon ? .30 : 0; amb.gain.value = 0; fx.connect(lim); mus.connect(lim); bed = c.createGain(); bed.connect(fx); amb.connect(bed);
  SFX.forEach(buf); MORE.forEach(buf); buf('amb').then(b => { if (!b) return; const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.connect(amb); s.start(); }); if (want) { const w = want; want = null; music(w); } setTimeout(() => [...VO, ...HC].forEach(buf), 1500);
}
export function setOn(v, m = mon) { on = v; mon = m; if (!c) return; fx.gain.setTargetAtTime(v ? .85 : 0, c.currentTime, .05); mus.gain.setTargetAtTime(m ? .30 : 0, c.currentTime, .1); }
/** v 크기, r 빠르기, d 늦춤(초), pan 좌우 -1~1 */
export function play(n, v = 1, r = 1, d = 0, pan = 0) { const b = B[n]; if (!c || !b) return null; const s = c.createBufferSource(), a = c.createGain(); s.buffer = b; s.playbackRate.value = r; a.gain.value = v; s.connect(a); if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); a.connect(p).connect(fx); } else a.connect(fx); s.start(c.currentTime + d); return s; }
const lastAt = {}; /** 같은 소리가 겹쳐 뭉개지지 않게 간격을 두고, 매번 조금씩 다르게 */
export function hit(n, v = 1, pan = 0, gap = .04, spread = .1) { if (!c || v < .015) return; const t = c.currentTime; if (t - (lastAt[n] || -9) < gap) return; lastAt[n] = t; return play(n, v, 1 + (Math.random() - .5) * 2 * spread, 0, pan); }
export async function music(n) { if (want == n) return; want = n; if (!c) return; if (cur) { const o = cur; cur = null; o.g.gain.setTargetAtTime(0, c.currentTime, .25); setTimeout(() => o.s.stop(), 1400); } if (!n) return; const b = await buf(n); if (!b || want != n || cur) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; if (n == 'menu') { s.loopStart = .0; s.loopEnd = 36.92; } if (n == 'derby') { s.loopStart = .3; s.loopEnd = 36.3; } g.gain.value = 0; g.gain.setTargetAtTime(1, c.currentTime, .15); s.connect(g).connect(mus); s.start(0, n == 'derby' ? .29 : 0); cur = { s, g }; }
/** 지금 흐르는 음악의 빠르기 */
export const tempo = v => { if (cur && c) cur.s.playbackRate.setTargetAtTime(v, c.currentTime, .3); };
let ln_ = 0, lim_ = null; const hush = (f = .06) => { if (!vo) return; try { vo.stop(c.currentTime + f); } catch { } vo = null; };
/** 중계 멘트를 잇는다. l: [이름, 시작하고 싶은 때(초)]. 앞 멘트가 끝나야 다음이 나오고, 새 목소리가 나오면 남은 줄은 버린다 */
/** 중계 멘트를 차례로 잇는다: [이름, 시각, { opt: 다음 멘트를 이만큼보다 더 늦추면 뺀다, alt: 끝이 너무 늦으면 대신 부를 짧은 멘트, late: 이만큼보다 늦어지면 뺀다 }] */
export async function call(l, till = 99) {
  if (!c) return; const id = ++ln_, t0 = c.currentTime, bs = await Promise.all(l.map(q => buf(q[0]))), as = await Promise.all(l.map(q => q[2]?.alt ? buf(q[2].alt) : null)); let end = 0; hush();
  l.forEach(([n, at, o = {}], i) => {
    let b = bs[i], k = n; if (!b) return; const s = Math.max(end && end + .06, at, c.currentTime - t0), nx = l.slice(i + 1).find((_, j) => bs[i + 1 + j]);
    if (s - at > (o.late ?? 99) || nx && s + b.duration + .06 - nx[1] > (o.opt ?? 99)) return;
    if (s + b.duration > till && (o.alt || o.late)) { if (!o.alt) return; b = as[i] || b; k = as[i] ? o.alt : n; }
    end = s + b.duration; setTimeout(() => { if (ln_ != id) return; vo = play(k, .86); duck(.55, b.duration); }, (t0 + s - c.currentTime) * 1000);
  });
}
export const calling = () => !!vo && ln_ > 0;
/** 목소리나 타격음이 나오는 동안 관중 소리를 살짝 눌러 준다 */
function duck(k, d) { if (!bed) return; const q = bed.gain, n = c.currentTime; q.cancelScheduledValues(n); q.setTargetAtTime(k, n, .015); q.setTargetAtTime(1, n + d, .18); }
export function voice(n, d = 0) { if (!c) return; ln_++; buf(n).then(b => { if (!b) return; try { vo?.stop(); } catch { } vo = play(n, 1, 1, d); }); }
/** 텔레비전 스피커에서 나는 소리처럼 얇고 멀게 */
let far_ = null; export const tv = v => { if (!c || !fx || !!far_ == !!v) return; fx.disconnect(); if (!v) { far_.b.disconnect(); far_ = null; fx.connect(lim_); return; } const a = c.createBiquadFilter(), b = c.createBiquadFilter(), n = c.currentTime; a.type = 'lowpass'; b.type = 'highpass'; a.frequency.setValueAtTime(14000, n); a.frequency.exponentialRampToValueAtTime(2600, n + 2.4); b.frequency.setValueAtTime(20, n); b.frequency.exponentialRampToValueAtTime(260, n + 2.4); const g = c.createGain(); g.gain.setValueAtTime(1, n); g.gain.linearRampToValueAtTime(.42, n + 2.6); fx.connect(a).connect(b); b.connect(g); g.connect(lim_); far_ = { b: { disconnect() { a.disconnect(); b.disconnect(); g.disconnect(); } } }; };
export const field = v => amb?.gain.setTargetAtTime(v ? .32 : 0, c.currentTime, .6);
function noise(t, dur, freq, q, g, type = 'bandpass') { if (!c) return; const b = c.createBuffer(1, c.sampleRate * dur, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(i / d.length * Math.PI); const s = c.createBufferSource(); s.buffer = b; const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const a = c.createGain(); a.gain.value = g; s.connect(f).connect(a).connect(fx); s.start(c.currentTime + t); }
function tone(t, f0, f1, dur, g, type = 'sine') { if (!c) return; const o = c.createOscillator(), a = c.createGain(), n = c.currentTime + t; o.type = type; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(f1, n + dur); a.gain.setValueAtTime(g, n); a.gain.exponentialRampToValueAtTime(.001, n + dur); o.connect(a).connect(fx); o.start(n); o.stop(n + dur); }
let bk = 0; /** 타격음. 공격이든 수비든 같은 소리, 같은 크기다. p 정타 정도, hr 홈런이 될 타구 */
export const crack = (p, hr) => { duck(.12, .16); bk ^= 1; const r = .985 + Math.random() * .03; if (hr) { play('bat_h', 1.25, r); } else if (p > .82) { play('bat_s' + bk, 1.2, r * .97); play('bat_h', .35, r); } else if (p > .6) play('bat_s' + bk, 1.1, r); else if (p > .34) play('bat_m' + bk, 1.05, r); else play('bat_j', .95, .95 + Math.random() * .1); }, mitt = p => play('mitt', .5 + p * .5, .92 + Math.random() * .14), whoosh = (big = 0) => { if (B.whiff) play(big ? 'whiff' : 'throw', big ? .8 : .55, .95 + Math.random() * .1); else noise(0, .2, 900, .7, .3); }, tick = (f = 880) => tone(0, f, f, .05, .06, 'square');
export const good = () => { tone(0, 660, 660, .09, .1, 'triangle'); tone(.08, 990, 990, .14, .1, 'triangle'); }, bad = () => tone(0, 220, 130, .18, .1, 'sawtooth');
const roar = (v, r) => { const b = play('roar', v, r, .18); return b; };
export function cheer(v = 1, dur = 2.5) { if (!c) return; if (v >= .5) roar( .35 + .55 * v, .95 + Math.random() * .1); const g = amb.gain, n = c.currentTime; g.cancelScheduledValues(n); g.setTargetAtTime(.32 + .6 * v, n, .12); g.setTargetAtTime(.32, n + dur * .6, dur * .3); }
/** 메뉴 소리. 이름만 주면 정해 둔 크기로, 뒤 값을 주면 크기·빠르기·늦춤·좌우를 정한다 */
export function ui(n, v, r, d, pan) { if (n == 'none') return; if (v != null) return play(n, v, r ?? 1, d ?? 0, pan ?? 0); if (n == 'tick') return tick(1250); if (n == 'tk') return hit('coin', .22, 0, .05, .18); if (n == 'back') return play('close', .5); if (n == 'no') return play('deny', .5); if (n == 'charge') return tone(0, 160, 900, .9, .10, 'sawtooth'); play(n, UV[n] ?? .85); }
const UV = { ui: .5, tab: .55, pick: .45, open: .5, close: .5, wipe: .42, on: .4, off: .4, count: .16, swap: .7, lock: .6, stamp: .9, rip: .7, drum: .6, lv: .8, shimmer: .55, paper: .4 };
