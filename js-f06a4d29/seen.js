// 방문 기록: 별도 주소에서만 센다. 하루 무료 쓰기 한도를 게임 저장과 나눠 쓰므로 한 번 올 때 몇 번만 쓰고, 한도가 차면 바로 멈춘다. 하루에 브라우저마다 문서 하나. 누구인지 알 수 있는 것은 남기지 않고, 번호는 날마다 새로 뽑는다
import * as ST from './site.js';
const KEY = 'han-taseok-day', MAX = 36000, on = () => !!(ST.fire && ST.url), day = (t = Date.now()) => new Date(t + 324e5).toISOString().slice(0, 10).replaceAll('-', '');
/** s 본 시간(초), m 가장 멀리 간 단계(0 열기, 1 로딩 끝, 2 시작 누름, 3 경기 시작, 4 경기 끝), g 끝낸 경기, l 로그인, n 처음 온 브라우저, d 기기, a 인스타 같은 앱 안 */
let V = null, sent = '', at = 0, last = 0, timer = 0, off = 0;
const rid = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => 'abcdefghijklmnopqrstuvwxyz234567'[b & 31]).join(''), keep = () => { try { localStorage.setItem(KEY, JSON.stringify(V)); } catch { } };
const body = () => { const { s, m, g, l, n, d, a } = V; return { s: Math.min(MAX, Math.round(s)), m, g: Math.min(200, g), l, n, d, a }; };
function roll() { if (V?.day == day()) return; V = { ...V, day: day(), id: rid(), s: 0, m: V?.m ? 2 : 0, g: 0, n: V ? 0 : 1 }; keep(); }
function push(bye) {
  clearTimeout(timer); timer = 0; if (!V || off > 4) return; const b = body(), j = JSON.stringify(b); if (j == sent) return; sent = j; at = Date.now(); keep();
  const F = ST.fire, name = `projects/${F.projectId}/databases/(default)/documents/visits/${V.day}/v/${V.id}`, fields = Object.fromEntries(Object.entries(b).map(([k, v]) => [k, typeof v == 'string' ? { stringValue: v } : { integerValue: String(v) }]));
  fetch(`${F.emu ? 'http://127.0.0.1:8085' : 'https://firestore.googleapis.com'}/v1/projects/${F.projectId}/databases/(default)/documents:commit?key=${F.apiKey}`, { method: 'POST', keepalive: !!bye, headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ writes: [{ update: { name, fields } }] }) }).then(r => { off = r.ok ? 0 : r.status == 429 ? 9 : off + 1; }, () => { off++; });
}
const soon = ms => { if (!timer) timer = setTimeout(push, ms); };
/** 단계가 올라갔다. k 4는 경기 하나를 끝낸 것 */
export function step(k) { if (!V) return; roll(); if (k == 4) V.g++; if (k > V.m || k == 4) { V.m = Math.max(V.m, k); soon(4000); } }
export const login = v => { if (V && v && !V.l) { V.l = 1; soon(4000); } };
/** 세고 있을 때 화면에 적는 한 줄 */
export const say = () => on() ? '이름 없이 방문 수와 플레이 시간만 센다.' : '';
/** old: 전에 하던 기록이 이 브라우저에 있는가 */
export function start(old) {
  if (!on() || V) return; let p = null; try { p = JSON.parse(localStorage.getItem(KEY)); } catch { } const d = day();
  V = p?.day == d && /^[a-z2-7]{16}$/.test(p.id) ? { day: d, id: p.id, s: +p.s || 0, m: +p.m || 0, g: +p.g || 0, n: p.n ? 1 : 0 } : { day: d, id: rid(), s: 0, m: 0, g: 0, n: p || old ? 0 : 1 };
  V.l = p?.day == d && p.l ? 1 : 0; V.d = ST.ios ? 'i' : ST.droid ? 'a' : 'p'; V.a = ST.app ? 1 : 0; last = performance.now(); push();
  setInterval(() => { const n = performance.now(), dt = Math.min(5, (n - last) / 1000); last = n; if (document.hidden) return; roll(); V.s += dt; const gap = V.s < 90 ? 6e4 : 3e5; if (Date.now() - at > gap) push(); }, 1000);
  document.addEventListener('visibilitychange', () => { last = performance.now(); if (document.hidden) push(1); }); addEventListener('pagehide', () => push(1));
}
