// 실시간 대전 연결. 아래층(wire)은 꾸러미를 있는 대로 실어 나르기만 하고, 위층(Link)이 순서대로 빠짐없이 맞춘다.
// 꾸러미는 '아직 못 받았다는 것 전부'를 매번 담는 절대 상태라서, 중간에 몇 개가 사라져도 다음 것 하나로 따라잡는다.
const now = () => performance.now(), ABC = 'abcdefghjkmnpqrstuvwxyz23456789', rid = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), v => ABC[v % 31]).join('');
/** 방 번호는 다섯 자리 숫자 */
export const newCode = () => String(10000 + crypto.getRandomValues(new Uint32Array(1))[0] % 90000), isCode = s => /^[1-9]\d{4}$/.test(s);
const BEAT = 600, AGAIN = 260, FULL = 2600;

/** st: dial 연결 중 · wait 상대 기다림 · on 이어짐 · none 여기서는 안 됨 · full 이미 둘이 있는 방 · dup 같은 번호의 방이 있음 · off 닫음 */
export class Link {
  constructor(code, host) {
    Object.assign(this, { code, host, me: rid(), st: 'dial', peer: '', from: null, out: [], seq: 0, got: 0, inq: [], seen: 0, sent: 0, pn: 0, rn: 0, rt: [], echo: null, wire: null });
    this.tm = setInterval(() => this.tick(), 90);
    open(code, host, (p, from) => this.recv(p, from), () => { if (this.st != 'off') this.st = 'none'; }).then(w => { if (this.st == 'off') return w.close(); this.wire = w; if (this.st == 'dial') this.st = 'wait'; this.flush(); }, e => { if (this.st != 'off') { this.st = 'none'; this.why = String(e?.message || e); } });
  }
  /** 상대에게 간다는 것만은 보장되는 한 마디 */
  send(m) { if (this.st == 'off') return; this.out.push([++this.seq, m]); this.flush(); }
  /** 상대가 보낸 다음 말. 없으면 undefined */
  take() { return this.inq.shift(); }
  /** 왕복 시간(초) */
  get rtt() { const l = [...this.rt].sort((a, b) => a - b); return l.length ? l[l.length >> 1] / 1000 : .12; }
  /** 상대 소식이 끊긴 지 몇 초 */
  gone() { return this.peer ? (now() - this.seen) / 1000 : 0; }
  up() { return !!this.wire?.up(); }
  /** 내 화면이 잠들었다 깬 뒤에는 그동안 못 들은 것을 상대 탓으로 세지 않는다 */
  wake() { if (this.peer) this.seen = Math.max(this.seen, now() - 1500); this.flush(); }
  /** 상대가 나간 뒤 다른 사람을 받는다 */
  free() { Object.assign(this, { peer: '', from: null, out: [], seq: 0, got: 0, inq: [], echo: null, rt: [], me: rid(), st: this.wire ? 'wait' : this.st }); this.flush(); }
  tick() { const t = now() - this.sent; if (this.st == 'none' || this.st == 'off') return; if (t > BEAT || this.out.length && t > AGAIN) this.flush(); }
  flush() {
    if (!this.wire || this.st == 'off') return; const q = []; let n = 0; for (const x of this.out) { n += JSON.stringify(x).length; if (q.length && n > FULL) break; q.push(x); }
    this.sent = now(); this.wire.send({ v: 1, c: this.code, h: this.host ? 1 : 0, i: this.me, to: this.peer, a: this.got, q, n: ++this.pn, t: Math.round(now()), e: this.echo && [this.echo[0], Math.round(now() - this.echo[1])] });
  }
  recv(p, from = null) {
    if (this.st == 'off' || !p || p.v !== 1 || p.c !== this.code || typeof p.i != 'string' || p.i == this.me || !Array.isArray(p.q)) return;
    if (!p.h == !this.host) { if (this.host && !this.peer && this.st == 'wait' && p.i < this.me) this.st = 'dup'; return; }
    if (this.peer ? p.i != this.peer || from != this.from : p.to && p.to != this.me) { if (!this.host && !this.peer) this.st = 'full'; return; }
    if (!this.peer) { this.peer = p.i; this.from = from; this.st = 'on'; this.sent = 0; this.rn = 0; }
    if (!(p.n > this.rn)) return; // 이미 본 꾸러미가 다시 왔다
    if (p.a > 0) while (this.out.length && this.out[0][0] <= p.a) this.out.shift();
    const g0 = this.got; for (const x of p.q) if (Array.isArray(x) && x[0] === this.got + 1 && this.inq.length < 400) { this.got = x[0]; this.inq.push(x[1]); }
    this.rn = p.n; this.seen = now(); this.echo = [p.t, now()]; if (Array.isArray(p.e) && p.to == this.me) { const r = now() - p.e[0] - p.e[1]; if (r >= 0 && r < 6000) { this.rt.push(r); if (this.rt.length > 9) this.rt.shift(); } }
    if (this.got > g0 || p.q.length && now() - this.sent > 120) this.flush(); // 새로 받았거나, 받았다는 답이 사라진 것 같을 때만 답한다
  }
  close() { if (this.st == 'off') return; this.st = 'off'; clearInterval(this.tm); const w = this.wire; this.wire = null; setTimeout(() => w?.close(), 50); }
}

// ---- 실어 나르는 길. open()은 이 화면에서 쓸 수 있는 길을 골라 {send, up, close}를 돌려준다
async function open(code, host, on, dead) {
  if (new URLSearchParams(location.search).has('tab')) return tab(code, on);
  if (self.claude?.use) return room(code, on, dead); return (await import('./relay.js')).relay(code, on);
}
/** 클로드 페이지: 지금 이 페이지를 열어 둔 사람끼리 이어 주는 방. 로그인했고 초대받은 사람만 들어온다 */
async function room(code, on, dead) {
  const r = await Promise.race([self.claude.use('room'), new Promise(f => setTimeout(f, 20000))]); if (!r) throw Error('room'); const old = new Map(), stop = [];
  stop.push(r.onPeers(({ peers }) => { for (const p of peers) { const m = p.presence?.duel; if (p.sameTab || p.kind != 'viewer' || !m || old.get(p.peer) === m) continue; old.set(p.peer, m); on(m, p.peer); } }, dead));
  return { send: m => { r.presence({ duel: m }).catch(e => { if (['not_granted', 'revoked', 'capability_disabled', 'capability_removed'].includes(e?.code)) dead(); }); }, up: () => r.connected(), close: () => { stop.forEach(f => f()); r.presence({ duel: null }).catch(() => { }); } };
}
/** 같은 브라우저의 다른 탭. 검사할 때만 쓴다. ?tab=지연ms */
async function tab(code, on) {
  const q = new URLSearchParams(location.search), lag = +q.get('tab') || 0, loss = +q.get('loss') || 0, b = new BroadcastChannel('duel' + code), w = { cut: 0 }; b.onmessage = e => { if (!w.cut) on(e.data, 'tab'); }; self.__wire = w;
  return { send: m => { if (w.cut || Math.random() < loss) return; const s = JSON.parse(JSON.stringify(m)); setTimeout(() => { try { b.postMessage(s); } catch { } }, lag * (.8 + Math.random() * .5)); }, up: () => !w.cut, close: () => b.close() };
}

// ---- 한 경기 동안의 주고받기
/** 공마다 번호를 매긴다. 상대가 먼저 앞서 가며 보낸 것은 내가 그 번호에 닿을 때까지 쌓아 둔다 */
export class Talk {
  constructor(link) { Object.assign(this, { link, n: 0, m: new Map(), ev: [], bye: 0, z: 0, ck: 0, bad: 0, lost: 0, menu: 0 }); }
  pump() { for (let m; m = this.link.take();) { if (!m || typeof m != 'object') continue; if (m.k == 'hi') { this.link.inq.unshift(m); break; } if (m.k == 'bye') { this.bye = m.x ? 2 : 1; this.link.over = 1; } else if (m.k == 'z') this.z = this.link.over = 1; else if (typeof m.k == 'string' && Number.isInteger(m.n)) 'mkx'.includes(m.k) ? this.ev.push(m) : this.m.set(m.k + ':' + m.n, m); } }
  next() { this.n++; this.ck = 0; for (const k of this.m.keys()) if (+k.split(':')[1] < this.n) this.m.delete(k); }
  /** 이번 공에 상대가 보낸 k */
  has(k) { return this.m.get(k + ':' + this.n); }
  /** 상대가 벌써 다음 공을 시작했는가. 도착했다는 말(i)은 세지 않는다 */
  ahead() { for (const k of this.m.keys()) if (k[0] != 'i' && +k.split(':')[1] > this.n) return true; return this.ev.some(e => e.n > this.n); }
  say(k, o) { this.link.send({ k, n: this.n, ...o }); }
}
/** 받은 값은 믿지 않는다: 숫자가 아니거나 범위를 벗어나면 고친다 */
export const num = (v, a, b, d = a) => typeof v == 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
export const r3 = v => Math.round(v * 1000) / 1000, seed = () => crypto.getRandomValues(new Uint32Array(1))[0];
/** f가 도는 동안 무작위를 정해진 수열로 바꾼다. 같은 씨앗이면 두 화면에서 같은 결과가 나온다 */
export function seeded(s, f) {
  if (s == null) return f(); const o = Math.random; let a = s >>> 0; Math.random = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; try { return f(); } finally { Math.random = o; }
}
