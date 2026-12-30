// 팀 코드: 오늘의 선발과 타순 아홉 명을 짧은 글자로 줄인다. 받은 사람은 그 팀과 친선 경기를 한다
import * as D from './data.js';
const cl = (v, a, b) => Math.min(b, Math.max(a, v)), h14 = s => { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return (x ^ x >>> 14 ^ x >>> 28) & 16383; };
const BYH = new Map(D.POOL.map(p => [h14(p.id), p])), BYP = new Map(D.POOL.map(p => [p.pic, p])); export const clash = D.POOL.length * 2 - BYH.size - BYP.size; // 0이어야 한다
const crc = b => { let c = 0xffff; for (const v of b) { c ^= v << 8; for (let i = 0; i < 8; i++) c = (c & 32768 ? c << 1 ^ 0x1021 : c << 1) & 65535; } return c; }, un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const COL = ['#24508a', '#2f7a55', '#5b4a9c', '#c26a16', '#1f8a70', '#26262c', '#a5702a', '#7a3327'], AB = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', B = BigInt;
const up = id => D.ovr(id) - D.ovrOf(D.base(id).st), avg = l => l.reduce((a, b) => a + b, 0) / l.length;
/** 상대 팀 한 벌. a 선발, l 타순 [{p, pos, add}] */
function team(n, a, l, code) {
  const o = x => D.ovrOf(x.p.st) + x.add, ovr = Math.round((o(a) * 3 + l.reduce((s, x) => s + o(x) + D.fit(x.p.id, x.pos) / 5, 0)) / 12), h = h14(n), tier = D.tierOf(ovr), adds = Object.fromEntries([a, ...l].map(x => [x.p.id, x.add]));
  return { n, en: /^[A-Za-z0-9 ]{2,8}$/.test(n) ? n.toUpperCase() : 'RIVAL', c: COL[h % COL.length], tier, idx: h % 6, ace: a.p, nine: l.map(x => ({ p: x.p, pos: x.pos })), adds, L: cl((ovr - 47.5) / 2, 0, 8), ovr, add: a.add, fr: code };
}
const good = (a, l) => a?.k == 'p' && l.length == 9 && l.every(x => x.p?.k == 'b' && D.POSN.includes(x.pos)) && new Set(l.map(x => x.pos)).size == 9 && new Set(l.map(x => x.p.id)).size == 9;
/** 글자 하나를 1~11267로: 한글 음절, 그다음 아스키 */
const ch = c => { const v = c.codePointAt(0); return v >= 0xac00 && v <= 0xd7a3 ? v - 0xac00 + 1 : v >= 32 && v < 127 ? 11173 + v - 32 : 0; }, unch = v => String.fromCharCode(v > 11172 ? v - 11173 + 32 : v - 1 + 0xac00), NR = 11268n;
const sum = v => { let h = 7n; for (; v > 0n; v /= 65521n) h = (h * 131n + v % 65521n) % 1009n; return h; };
/** 내 팀을 코드로: 여러 칸을 큰 수 하나에 차곡차곡 넣고 62진수로 적는다. 확인 값에 500을 더해 두면 성장 폭이 넓은 새 코드라는 표시다 */
export function encode() {
  let v = 0n, m = 1n; const put = (x, r) => { v += B(x) * m; m *= B(r); }, N = D.S.nine, own = N.filter(([id, pos]) => pos != 'DH' && D.base(id).pos == pos).length == 8;
  put(D.base(D.starter()).pic, 128); N.forEach(([id]) => put(D.base(id).pic, 128)); put(cl(Math.round(up(D.starter())), 0, 31), 32); put(cl(Math.round(avg(N.map(([id]) => up(id)))), 0, 31), 32); put(own ? 1 : 0, 2);
  if (own) put(N.findIndex(x => x[1] == 'DH'), 9); else { const l = [...D.POSN]; N.forEach(([, pos], i) => { const k = l.indexOf(pos); put(k, 9 - i); l.splice(k, 1); }); }
  for (const c of [...(D.S.tn || '블레이즈')].map(ch).filter(Boolean)) put(c, 11268); v = v * 1009n + (sum(v) + 500n) % 1009n; let s = ''; for (; v > 0n; v /= 62n) s = AB[Number(v % 62n)] + s; return s;
}
function dec2(t) {
  let v = 0n; for (const c of t) v = v * 62n + B(AB.indexOf(c)); const c = v % 1009n; v /= 1009n; const nw = (sum(v) + 500n) % 1009n == c, G_ = nw ? 32 : 16; if (!nw && sum(v) != c) return null; const get = r => { const x = Number(v % B(r)); v /= B(r); return x; };
  const a = BYP.get(get(128)), l = Array.from({ length: 9 }, () => ({ p: BYP.get(get(128)) })), ga = get(G_), gb = get(G_); if (l.some(x => !x.p)) return null; if (get(2)) { const k = get(9); l.forEach((x, i) => { x.pos = i == k ? 'DH' : x.p.pos; }); } else { const q = [...D.POSN]; l.forEach((x, i) => { x.pos = q.splice(get(9 - i), 1)[0]; }); }
  let n = ''; while (v > 0n && n.length < 10) { const x = Number(v % NR); v /= NR; if (!x) return null; n += unch(x); } if (v > 0n || !good(a, l)) return null; l.forEach(x => { x.add = gb; }); return team(D.cleanTn(n) || '친구 팀', { p: a, add: ga }, l, t);
}
/** 예전 긴 코드. 그때의 성장 폭은 지금 폭으로 줄여 읽는다 */
function dec1(m) {
  const a = [...un64(m[1])], c = a.splice(-2), b = a; if (crc(b) != (c[0] << 8 | c[1]) || b[0] != 1 || b[32] != b.length - 33 || b[32] > 30) return null;
  const un = i => { const v = b[i] << 16 | b[i + 1] << 8 | b[i + 2]; return { p: BYH.get(v >> 10), pos: D.POSN[v >> 6 & 15], add: cl(Math.round((v & 63) * .3), 0, 10) }; }, A = un(1), l = Array.from({ length: 9 }, (_, i) => un(4 + i * 3)); if (!good(A.p, l)) return null;
  return team(D.cleanTn(new TextDecoder().decode(Uint8Array.from(b.slice(33)))) || '친구 팀', A, l, m[0]);
}
/** 붙여 넣은 글에서 코드를 찾아 상대 팀으로. 틀리면 null */
export function decode(t) { try { const s = String(t).slice(0, 4000), m = /HT1-([A-Za-z0-9_-]{44,100})/.exec(s); if (m) return dec1(m); for (const q of s.match(/[0-9A-Za-z]{16,60}/g) || []) { const o = dec2(q); if (o) return o; } } catch { } return null; }
/** 상대를 목록에 올린다. 최근 여섯 팀 */
export function keep(o) { const l = D.S.fr, i = l.findIndex(x => x.c == o.fr), x = i < 0 ? { c: o.fr, w: 0, l: 0 } : l.splice(i, 1)[0]; l.unshift(x); l.length = Math.min(6, l.length); D.save(); return x; }
