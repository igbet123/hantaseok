// 별도 주소에서 두 사람을 잇는 길. 가입이 필요 없는 공개 MQTT 서버 여러 곳에 한꺼번에 붙어 만나고, 만난 뒤에는 되도록 서버를 거치지 않는 직통 길로 옮긴다.
// 같은 꾸러미가 여러 길로 와도 위층(Link)이 번호를 보고 한 번만 쓰므로, 늘 가장 빠른 길의 것이 쓰인다.
const HOSTS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt', 'wss://mqtt.eclipseprojects.io:443/mqtt'], STUN = ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'];
const enc = new TextEncoder(), dec = new TextDecoder(), now = () => performance.now(), b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))), raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const len = n => { const o = []; do { let b = n % 128; n = Math.floor(n / 128); if (n) b |= 128; o.push(b); } while (n); return o; }, str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; }, pack = (h, body) => Uint8Array.from([h, ...len(body.length), ...body]);
/** 검사할 때만: 내 컴퓨터에서 열었으면 ?mq=주소,주소 로 서버를 바꾸고 ?p2p=0 으로 직통을 끈다 */
const dev = k => ['127.0.0.1', 'localhost'].includes(location.hostname) ? new URLSearchParams(location.search).get(k) : null;

/** 서버 한 곳과의 연결. 끊기면 알아서 다시 붙는다 */
class Line {
  constructor(url, sub, on, up) { Object.assign(this, { url, sub, on, up, ok: 0, off: 0, n: 0, lag: 900, wait: 0, skip: 0, buf: new Uint8Array(0) }); this.dial(); }
  drop() { const w = this.ws; this.ws = null; this.ok = 0; try { w?.close(); } catch { } }
  dial() {
    if (this.off) return; clearTimeout(this.re); this.drop(); this.buf = new Uint8Array(0); this.skip = this.wait = 0; let w; try { w = new WebSocket(this.url, ['mqtt']); } catch { return this.later(); } this.ws = w; w.binaryType = 'arraybuffer'; this.seen = now(); const mine = f => e => { if (this.ws == w) f(e); };
    w.onopen = mine(() => w.send(pack(16, [...str('MQTT'), 4, 2, 0, 40, ...str('ht' + Math.random().toString(36).slice(2, 14))]))); w.onmessage = mine(e => { this.seen = now(); this.read(new Uint8Array(e.data)); }); w.onclose = w.onerror = mine(() => { this.drop(); this.later(); });
    clearInterval(this.hb); this.hb = setInterval(() => { if (this.ws != w) return; if (now() - this.seen > (this.ok ? 26000 : 8000)) { this.drop(); return this.later(); } if (this.ok && w.readyState == 1) w.send(Uint8Array.of(192, 0)); }, 9000);
  }
  later() { if (this.off) return; clearTimeout(this.re); this.re = setTimeout(() => this.dial(), Math.min(15000, 900 * 1.7 ** this.n++)); }
  /** 화면이 다시 켜졌거나 인터넷이 바뀌었다: 기다리지 않고 바로 붙어 본다 */
  wake(all) { if (!this.ws || all || now() - this.seen > 10000) { this.n = 0; this.dial(); } }
  read(a) {
    if (this.skip) { const k = Math.min(this.skip, a.length); this.skip -= k; a = a.subarray(k); } const b = new Uint8Array(this.buf.length + a.length); b.set(this.buf); b.set(a, this.buf.length); let i = 0;
    for (; ;) {
      let n = 0, m = 1, j = i + 1, c = 128; while (c & 128 && j < b.length && j - i < 5) { c = b[j++]; n += (c & 127) * m; m *= 128; } if (c & 128) break; if (n > 20000) { this.skip = Math.max(0, j + n - b.length); i = Math.min(b.length, j + n); if (this.skip) break; continue; } if (j + n > b.length) break;
      const t = b[i] >> 4; if (t == 2 && b[j + 1] == 0) this.ws.send(pack(130, [0, 1, ...str(this.sub), 0])); else if (t == 9 && b[j + 2] != 128) { this.ok = 1; this.n = 0; this.up(); } else if (t == 3) { const k = b[j] << 8 | b[j + 1]; let o = null; try { o = JSON.parse(dec.decode(b.subarray(j + 2 + k + (b[i] >> 1 & 3 ? 2 : 0), j + n))); } catch { } if (o && typeof o == 'object') this.on(o, this); } i = j + n;
    } this.buf = b.slice(i);
  }
  send(u8) { if (!this.ok || this.ws?.readyState != 1 || this.ws.bufferedAmount > 60000) return; if (this.wait && now() - this.wait > 7000) { this.n = 0; return this.dial(); } this.wait ||= now(); this.ws.send(u8); }
  close() { this.off = 1; clearTimeout(this.re); clearInterval(this.hb); this.drop(); }
}

/** 두 기기를 바로 잇는 길(WebRTC). 만나는 데 필요한 주소는 둘만 아는 열쇠로 잠가서 주고받는다. 안 되는 인터넷이면 조용히 포기하고 서버로 계속한다 */
class Direct {
  constructor(boss, put, on) { Object.assign(this, { boss, put, on, g: 0, n: 0, tries: 0, in: 0, relay: 0 }); this.boot().catch(() => { }); }
  async boot() { this.kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveKey']); this.pub = b64(await crypto.subtle.exportKey('raw', this.kp.publicKey)); if (this.off) return; this.tm = setInterval(() => this.tick(), 1100); this.tick(); }
  get up() { return this.ch?.readyState == 'open'; }
  tick() {
    if (this.up) { if (this.relay - this.in > 4000) this.reset(); return; }
    if (this.pc && now() - this.at > 13000) this.reset(); if (this.boss && this.key && !this.pc && this.tries < 4) { this.tries++; this.make(this.g + 1).catch(() => this.reset()); }
    if (this.n++ < 70) this.put({ k: this.pub, g: this.g, x: this.x });
  }
  reset() { const p = this.pc; this.pc = this.ch = this.x = null; try { p?.close(); } catch { } }
  async make(g, offer) {
    this.reset(); this.g = g; this.at = now(); const pc = this.pc = new RTCPeerConnection({ iceServers: [{ urls: STUN }] }), use = c => { this.ch = c; c.onopen = () => { this.in = now(); this.n = 0; }; c.onmessage = e => { this.in = now(); let m = null; try { m = JSON.parse(e.data); } catch { } if (m && typeof m == 'object') this.on(m); }; c.onclose = () => { if (this.ch == c) this.reset(); }; };
    pc.onconnectionstatechange = () => { if (this.pc == pc && ['failed', 'closed'].includes(pc.connectionState)) this.reset(); }; if (offer) { pc.ondatachannel = e => use(e.channel); await pc.setRemoteDescription(offer); } else use(pc.createDataChannel('d', { ordered: false, maxRetransmits: 0 }));
    await pc.setLocalDescription(); if (pc.iceGatheringState != 'complete') await new Promise(f => { pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState == 'complete') f(); }); setTimeout(f, 1800); }); if (this.pc != pc) return;
    const iv = crypto.getRandomValues(new Uint8Array(12)), d = pc.localDescription, x = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, enc.encode(JSON.stringify({ type: d.type, sdp: d.sdp }))); if (this.pc == pc) { this.x = [b64(iv), b64(x)]; this.put({ k: this.pub, g, x: this.x }); }
  }
  async recv(m) {
    if (!this.kp || this.off) return; if (!this.key) { if (typeof m.k != 'string' || m.k.length > 120) return; const k = await crypto.subtle.importKey('raw', raw(m.k), { name: 'ECDH', namedCurve: 'P-256' }, false, []); this.key ||= await crypto.subtle.deriveKey({ name: 'ECDH', public: k }, this.kp.privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); if (this.boss && !this.pc) this.tick(); }
    if (!Array.isArray(m.x) || !Number.isInteger(m.g) || (this.boss ? m.g != this.g || this.pc?.signalingState != 'have-local-offer' : m.g <= this.g) || this.busy) return; this.busy = 1;
    try { const d = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw(m.x[0]) }, this.key, raw(m.x[1])))); if (this.boss) { if (d.type == 'answer') await this.pc.setRemoteDescription(d); } else if (d.type == 'offer') await this.make(m.g, d); } finally { this.busy = 0; }
  }
  send(s) { if (!this.up || this.ch.bufferedAmount > 60000) return false; try { this.ch.send(s); return true; } catch { return false; } }
  close() { this.off = 1; clearInterval(this.tm); this.reset(); }
}

/** 방 번호로 붙는다. 한 곳이라도 이어지면 바로 쓸 수 있다 */
export function relay(code, on) {
  return new Promise((ok, no) => {
    const topic = `hantaseok/live1/${code}`, L = [], at = new Map(), p2p = dev('p2p') != '0' && typeof RTCPeerConnection == 'function' && !!self.crypto?.subtle; let done = 0, me = '', to = '', cnt = 0, first = 0, rep = 0, dir = null, hid = Date.now();
    const got = (m, l) => {
      if (m.i === me) { const t = at.get(m.n); if (t && !m.s) { const d = now() - t; l.lag = l.lag == 900 ? d : l.lag * .6 + d * .4; } l.wait = 0; return; } // 내가 보낸 것이 돌아왔다: 이 서버가 살아 있고 얼마나 먼지 알 수 있다
      if (m.s) { if (m.v === 1 && m.i === to && m.to === me) dir?.recv(m).catch(() => { }); return; } if (dir && m.i === to) dir.relay = now(); on(m, 'relay');
    }, pub = (o, all) => { const u8 = pack(48, [...str(topic), ...enc.encode(o)]); L.filter(x => x.ok).sort((a, b) => a.lag - b.lag).forEach((x, i) => { if (all || i < 2) x.send(u8); }); };
    const send = m => { // 이어진 뒤에는 직통, 안 되면 빠른 서버 두 곳. 나머지에는 가끔 보내 살아 있는지 본다
      me = m.i; if (m.to != to) { to = m.to; dir?.close(); dir = to && p2p ? new Direct(m.h, o => pub(JSON.stringify({ v: 1, c: code, s: 1, i: me, to, ...o }), 1), o => { if (o.i === to) on(o, 'relay'); }) : null; }
      at.set(m.n, now()); if (at.size > 60) at.delete(at.keys().next().value); const q = m.q?.[0]?.[0] || 0; rep = q && q == first ? rep + 1 : 0; first = q; const s = JSON.stringify(m), all = !to || cnt++ % 6 == 0; if (dir?.send(s) && !all && rep < 2) return; pub(s, all);
    }, vis = () => { if (document.hidden) { hid = Date.now(); return; } const all = Date.now() - hid > 5000; L.forEach(x => x.wake(all)); }, net = () => L.forEach(x => x.wake(1)), close = () => { document.removeEventListener('visibilitychange', vis); removeEventListener('online', net); dir?.close(); L.forEach(x => x.close()); };
    document.addEventListener('visibilitychange', vis); addEventListener('online', net); const wire = { send, close, up: () => !!dir?.up || L.some(x => x.ok), info: () => ({ direct: !!dir?.up, tries: dir?.tries, lines: L.map(x => [x.url, x.ok, Math.round(x.lag)]) }) }; for (const u of dev('mq')?.split(',') || HOSTS) L.push(new Line(u, topic, got, () => { if (!done) { done = 1; ok(wire); } }));
    setTimeout(() => { if (!done) { done = 1; close(); no(Error('relay')); } }, 16000);
  });
}
