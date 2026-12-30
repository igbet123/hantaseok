// 새 버전 알림: 별도 주소에서만 돈다. 새로 올라온 게 있어도 하던 경기는 절대 건드리지 않고, 메뉴에 나왔을 때 누르면 새로 연다
import * as ST from './site.js'; import * as D from './data.js'; import * as UI from './ui.js';
const { U, C } = UI, H = UI.H, mine = (/\/js-([0-9a-f]{8})\//.exec(import.meta.url) || [])[1], GAP = 24e4;
/** on 새 버전이 올라와 있다 */
export const st = { on: 0 }; let at = Date.now(), busy = 0, tG = 0, a = 0, go = 0;
/** 지금 주소에 올라와 있는 첫 화면이 가리키는 코드 폴더가 내 것과 다르면 새 버전이다 */
export async function check(force) {
  if (!mine || !ST.url || st.on || busy || !force && Date.now() - at < GAP) return st.on; busy = 1; at = Date.now();
  try { const r = await fetch(ST.url, { cache: 'no-store', credentials: 'omit' }), m = r.ok && /src="js-([0-9a-f]{8})\/main\.js"/.exec(await r.text()); if (m && m[1] != mine) st.on = 1; } catch { } busy = 0; return st.on;
}
if (mine && ST.url) { setInterval(() => { if (!document.hidden) check(); }, 3e4); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - at > 6e4) check(1); }); }
const load = () => { if (go) return; go = 1; D.save(); UI.go(() => location.reload()); };
/** 화면 맨 위에 그린다. game: 경기 중(잠깐 글자만, 누를 것 없음), free: 홈 화면 */
export function draw(game, free) {
  if (!st.on) return; if (!game) tG = 0; else tG += U.dt;
  const show = game ? tG < 5 : free; a += ((show ? 1 : 0) - a) * Math.min(1, U.dt * 8); if (a < .02) return;
  const y = H - 46 * a; UI.g.save(); UI.g.globalAlpha = a;
  if (game) { const w = 268; UI.glass(U.W / 2 - w / 2, y, w, 38); UI.text('업데이트가 있습니다', U.W / 2, y + 20, 20, { a: 'center', c: C.chalk }); }
  else { const y = 534, x = 20 - 40 * (1 - a), w = 396; UI.glass(x, y, w, 62, { a: .8 }); UI.rect(x, y + 12, 5, 38, C.gold); UI.text('업데이트가 있습니다', x + 20, y + 32, 23, { f: 'd' }); UI.button('upgo', '업데이트', x + w - 142, y + 8, 132, 44, load, { kind: 'cream', z: 23 }); }
  UI.g.restore();
}
