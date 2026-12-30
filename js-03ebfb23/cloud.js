// 계정 저장: 로그인한 사람의 기록은 계정에, 손님의 기록은 이 브라우저에 남는다. 클로드 페이지에서는 클로드 계정, 별도 주소에서는 우리 로그인(acct.js)을 쓴다
import * as D from './data.js'; import * as AC from './acct.js';
const META = 'han-taseok-sync', dev = Math.random().toString(36).slice(2), get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
/** mode: wait 확인 중 · account 계정 · local 이 브라우저 · none 저장 막힘. conf: 이 기기와 계정이 따로 진행된 때의 계정 기록 */
export const st = { mode: 'wait', at: 0, err: 0, conf: null, share: null };
/** 화면 쪽에서 채운다. free: 지금 기록을 갈아 끼워도 되는가, done: 갈아 끼운 뒤 할 일 */
export const ui = { free: () => true, done: () => { } };
// meta: 이 브라우저 기록이 누구 것이고(uid) 계정의 어느 저장들에서 이어졌는가(h, 오래된 것부터 '번호 진척도'). t는 올리던 중인 저장, sig는 마지막으로 맞춘 때의 진척도
const KEEP = 40; let shut = 0, gap = 0, sent = 0, uid = null, ref = null, meta = get(META) || {}, remote = null, seen = 0, busy = 0, came = 0, timer = 0, last = '', wait = 0, pend = 0;
const keep = m => { meta = m; D.store(); put(META, m); }, slot = id => META + '@' + id, now = () => D.sig(D.S), sigOf = c => { try { return D.sig(JSON.parse(c.s)); } catch { return ''; } };
const no = e => e?.split(' ')[0], got = e => e.split(' ')[1], hist = c => [...(Array.isArray(c.h) ? c.h.filter(e => typeof e == 'string') : []), c.r + ' ' + sigOf(c)];
/** 저장 형식이 바뀌어 지문만 달라졌으면 맞춰 둔 지문도 새 것으로 */
const same = m => m && m.sig && m.sig == D.was ? { ...m, sig: now() } : m;
function local() { st.mode = shut ? 'none' : 'local'; st.conf = null; pend = 0; ref?.off?.(); ref = null; clearTimeout(timer); }
function later(ms) { if (st.mode == 'account' && !st.conf && !pend) { clearTimeout(timer); timer = setTimeout(push, Math.max(ms, sent + gap - Date.now())); } }
/** 이 브라우저에 다른 계정의 기록이 들어 있으면 따로 치워 두고 내 것으로 바꾼다 */
function swapUser() {
  put(slot(meta.uid), { meta, s: D.raw() }); const o = get(slot(uid)); let ok = 0; try { if (o?.s) { D.adopt(o.s); keep(same(o.meta)); ok = 1; } } catch { }
  if (!ok) { D.reset(); keep({ uid, h: [], sig: now() }); } last = ''; ui.done('user');
}
/** 두 기록이 갈라진 자리를 찾아, 한쪽만 진행했으면 그쪽을 따르고 둘 다 진행했으면 사람에게 묻는다 */
function resolve() {
  if (!seen || st.conf || busy) return; const c = remote, other = meta.uid && meta.uid != uid, tip = () => no(meta.h?.at(-1));
  if (!other && c && meta.uid && (c.r == tip() || c.r == no(meta.t))) { st.mode = 'account'; pend = 0; if (c.r != tip()) keep({ uid, h: hist(c), sig: sigOf(c) }); st.at ||= c.at; if (D.raw() != c.s) later(1500); return; }
  if (!ui.free()) return void (pend = 1); pend = 0; if (other) swapUser(); st.mode = 'account';
  const me = now(), h = meta.h || [], H = meta.t ? [...h, meta.t] : h, C = c ? hist(c) : [], has = new Set(C.map(no)), i = H.findLastIndex(e => has.has(no(e))), com = i < 0 ? null : got(H[i]);
  const mine = !meta.uid ? D.touched() : !H.length || i >= 0 && i == h.length - 1 || i < 0 && C.length > KEEP ? me != meta.sig : me != com;
  if (!c) { if (mine || h.length) later(50); else keep({ uid, h: [], sig: me }); return; }
  if (c.r == tip()) return later(1500); const him = sigOf(c); if (him == me) { keep({ uid, h: C, sig: me }); st.at = c.at; return; }
  if (mine && him == com) { keep({ uid, h: C, sig: him }); last = ''; return later(50); }
  if (mine) { st.conf = c; clearTimeout(timer); } else take(c);
}
function take(c) { try { D.adopt(c.s); } catch { return local(); } keep({ uid, h: hist(c), sig: now() }); last = c.s; st.at = c.at; st.conf = null; ui.done('take'); }
/** 둘 중 하나를 골랐다 */
export function choose(k) { const c = st.conf; if (!c) return; if (k == 'cloud') return take(c); st.conf = null; keep({ uid, h: hist(c), sig: sigOf(c) }); last = ''; later(50); ui.done('keep'); }
async function push() {
  if (st.mode != 'account' || st.conf || pend || !ref) return; if (busy) return later(800); const s = D.raw(); if (s == last) return;
  busy = 1; const at = Date.now(), r = at.toString(36) + dev, sg = now(), h = (meta.h || []).slice(-KEEP), doc = { v: 1, r, at, dev, h, s }; keep({ ...meta, uid, t: r + ' ' + sg });
  const own = ref; try { await own.set(doc, remote?.r || ''); if (ref != own) { busy = 0; return; } sent = Date.now(); keep({ uid, h: [...h, r + ' ' + sg], sig: sg }); remote = doc; last = s; st.at = at; st.err = wait = 0; }
  catch (e) { busy = 0; if (ref != own) return; if (e?.code == 'stale') came = 1; else if (!['unavailable', 'resource_exhausted', 'denied'].includes(e?.code)) return local(); else { st.err = 1; wait = Math.min(120, (wait || 8) * 2); } } // 보기 권한만 있는 사람은 여기서 이 브라우저 저장으로 바뀐다
  busy = 0; if (came) { came = 0; try { const p = await ref.get(); if (!p.metadata.fromCache) { remote = p.exists ? p.data() : null; seen = 1; if (remote?.dev == dev && remote.r == no(meta.t)) keep({ uid, h: hist(remote), sig: sigOf(remote) }); } } catch { came = 1; later(8000); return; } if (remote?.dev != dev) resolve(); }
  if (st.err) later(wait * 1000); else if (D.raw() != last) later(2500);
}
/** 메뉴에 있을 때 불러, 경기 중에 미뤄 둔 정리를 한다 */
export const tick = () => { if (pend && ui.free()) resolve(); };
function listen(done) {
  ref.onSnapshot(p => {
    if (p.metadata.fromCache || p.metadata.hasPendingWrites) return; done(); const c = p.exists ? p.data() : null; if (c && (typeof c.s != 'string' || !c.r)) return local();
    if (c?.dev == dev) { remote = c; return; } if (busy) { came = 1; return; } remote = c; seen = 1; if (st.conf) { if (c) st.conf = c; return; } resolve();
  }, e => { done(); if (e?.code == 'unavailable' && ref) { st.err = 1; setTimeout(() => ref && listen(() => { }), 30000); if (st.mode == 'wait') st.mode = 'local'; } else local(); });
}
export async function boot() {
  meta = same(meta); if (!put(META + '-t', 1)) { shut = 1; st.mode = 'none'; } D.onSave.f = () => { put(META, meta); later(2500); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(timer); push(); } }); addEventListener('pagehide', () => push());
  const use = self.claude?.use; if (!use && AC.has()) return login(); if (!use) return local(); const slow = setTimeout(() => { if (st.mode == 'wait') st.mode = 'local'; }, 12000), done = () => clearTimeout(slow);
  use('ui').then(async u => { if (!u?.share) return; let h; const set = s => { st.share = s ? () => h?.set({ open: !s.open }) : null; }; h = await u.share({ at: document.getElementById('shareAt'), change: set }); }).catch(() => { });
  try { const [db, user] = await Promise.all([use('db'), use('user')]); uid = await user?.id(); if (!db || !uid) { done(); return local(); } ref = db.doc(`data/users/${uid}/save`); listen(done); } catch { done(); local(); }
}

// ---- 우리 로그인
/** 로그인 서버에 붙는다. 로그인한 사람이 바뀔 때마다 그 사람의 기록으로 옮겨 간다 */
async function login() {
  gap = 12000; const slow = setTimeout(() => { if (st.mode == 'wait') st.mode = shut ? 'none' : 'local'; }, 9000);
  try { await AC.start(id => { clearTimeout(slow); if (id) enter(id); else { uid = null; local(); } }); } catch { clearTimeout(slow); local(); }
}
function enter(id) {
  ref?.off?.(); clearTimeout(timer); uid = id; remote = null; seen = busy = came = pend = wait = st.at = st.err = sent = 0; st.conf = null; last = '';
  if (!meta.uid && !D.touched()) { const o = get(slot(uid)); try { if (o?.s && o.meta?.uid == uid) { D.adopt(o.s); keep(same(o.meta)); } } catch { } } // 이 기기에서 쓰다 로그아웃한 계정
  st.mode = 'wait'; ref = AC.saveRef(uid); listen(() => { });
}
/** 남은 저장을 올리고 나간다. 이 기기에는 새 손님 기록이 남고, 계정 기록은 따로 치워 둔다 */
export async function logout() {
  if (ref && st.mode == 'account') { for (let i = 0; i < 20 && busy; i++) await new Promise(r => setTimeout(r, 200)); clearTimeout(timer); await push().catch(() => { }); }
  if (uid) put(slot(uid), { meta, s: D.raw() }); uid = null; local(); await AC.out(); fresh();
}
/** 계정을 지운 뒤: 이 기기에 남은 것도 지운다 */
export function gone() { try { localStorage.removeItem(slot(uid)); } catch { } uid = null; local(); fresh(); }
/** 새 손님 기록. 화질과 소리 같은 기기 설정은 둔다 */
function fresh() { const { q, snd, mus, seen: s } = D.S; D.reset(); Object.assign(D.S, { q, snd, mus, seen: s }); keep({}); last = ''; ui.done('user'); }
