// 로그인과 서버: 별도 주소에서만 쓴다. 구글 계정, 또는 아이디와 비밀번호. 설정(site.js의 CFG)이 비어 있으면 아무것도 하지 않는다
import * as ST from './site.js';
/** uid 로그인한 사람, kind google·id, id 아이디. ready 서버를 부를 수 있는가 */
export const A = { uid: '', kind: '', id: '', ready: 0 };
const TAIL = '@id.hantaseok.invalid'; // 아이디 로그인은 메일을 받지 않는 가짜 주소로 바꿔 넣는다
let F, auth, db, onU = () => { }, mute = 0;
export const has = () => !!(ST.fire && ST.url);
const err = c => Object.assign(new Error(c), { code: c }), late = (p, ms = 15000) => Promise.race([p, new Promise((_, no) => setTimeout(no, ms, err('unavailable')))]);
const tell = u => { A.uid = u?.uid || ''; const p = (u?.providerData || []).map(x => x.providerId); A.kind = !u ? '' : p.includes('google.com') ? 'google' : 'id'; A.both = p.length > 1; const m = u?.email || ''; A.id = m.endsWith(TAIL) ? m.slice(0, -TAIL.length) : ''; };
/** 로그인한 사람이 바뀔 때마다 f(uid)를 부른다. 로그인하지 않았으면 빈 값 */
export async function start(f) {
  onU = f; F = await import('../lib/fb.js'); const { emu, goog, ...cfg } = ST.fire, app = F.initializeApp(cfg); F.setLogLevel('silent');
  auth = F.initializeAuth(app, { persistence: [F.indexedDBLocalPersistence, F.browserLocalPersistence], popupRedirectResolver: emu || !goog ? undefined : F.browserPopupRedirectResolver }); auth.languageCode = 'ko'; db = F.initializeFirestore(app, {});
  if (emu) { F.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); F.connectFirestoreEmulator(db, '127.0.0.1', 8085); A.dev = { F, auth, db }; }
  A.ready = 1; F.onAuthStateChanged(auth, u => { if (mute) return; const was = A.uid; tell(u); if (!u || was != A.uid) onU(A.uid); });
}
/** 사람에게 보여 줄 말. 스스로 창을 닫았으면 빈 말 */
export const say = e => ({ 'auth/popup-closed-by-user': '', 'auth/cancelled-popup-request': '', 'auth/user-cancelled': '', 'auth/email-already-in-use': '이미 있는 아이디다.', 'auth/invalid-credential': '아이디나 비밀번호가 다르다.', 'auth/invalid-login-credentials': '아이디나 비밀번호가 다르다.', 'auth/user-not-found': '아이디나 비밀번호가 다르다.', 'auth/wrong-password': '아이디나 비밀번호가 다르다.', 'auth/weak-password': '비밀번호가 너무 쉽다.', 'auth/too-many-requests': '너무 여러 번 틀렸다. 잠시 뒤에 다시.', 'auth/popup-blocked': '로그인 창이 막혔다. 한 번 더 눌러 보자.', 'auth/network-request-failed': '인터넷이 끊겼다.', 'auth/credential-already-in-use': '그 구글 계정은 이미 다른 팀이 쓰고 있다.', 'auth/user-disabled': '정지된 계정이다.', 'auth/operation-not-allowed': '이 로그인은 아직 꺼져 있다.', 'auth/unauthorized-domain': '이 주소에서는 구글 로그인이 아직 안 된다.', 'auth/requires-recent-login': '비밀번호를 다시 확인해야 한다.' }[e?.code] ?? `안 됐다. 잠시 뒤에 다시. (${String(e?.code || '오류').replace('auth/', '')})`);
const G = () => { const p = new F.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); return p; };
/** 눌린 바로 그 순간에 불러야 창이 막히지 않는다 */
export const google = () => F.signInWithPopup(auth, G());
export const okId = s => /^[a-z0-9_]{4,16}$/.test(s), okPw = s => s.length >= 8 && s.length <= 60;
export const signIn = (id, pw) => late(F.signInWithEmailAndPassword(auth, id + TAIL, pw)), signUp = (id, pw) => late(F.createUserWithEmailAndPassword(auth, id + TAIL, pw));
/** 아이디 계정에 구글을 이어 둔다. 비밀번호를 잊어도 구글로 들어올 수 있게 */
export const link = async () => { const c = await F.linkWithPopup(auth.currentUser, G()); tell(c.user); };
export const out = () => F.signOut(auth);
/** 계정과 서버에 있는 것을 모두 지운다. 되돌릴 수 없어서 본인인지 한 번 더 확인한다 */
export async function wipe(pw) {
  const u = auth.currentUser, uid = u.uid; if (A.id && pw != null) await late(F.reauthenticateWithCredential(u, F.EmailAuthProvider.credential(A.id + TAIL, pw))); else await F.reauthenticateWithPopup(u, G());
  const t = Date.now(); await late(Promise.all([F.deleteDoc(F.doc(db, 'saves', uid)), ...Array.from({ length: 31 }, (_, i) => F.deleteDoc(F.doc(db, 'derby', day(t - i * 864e5), 's', uid)))])); await late(F.deleteUser(u));
}

// ---- 게임 기록: cloud.js가 쓰는 문서 하나. 앞 저장 번호(p)가 맞을 때만 쓰여서 옛 기록이 새 기록을 덮지 못한다
const code = e => ['permission-denied', 'unauthenticated'].includes(e?.code) ? e.code : 'unavailable';
export function saveRef(uid) {
  const d = F.doc(db, 'saves', uid), get = async () => { let s; try { s = await late(F.getDoc(d)); } catch (e) { throw err(code(e)); } return { exists: s.exists(), data: () => s.data(), metadata: {} }; }; let vis = null;
  return {
    get, async set(v, p) { try { await late(F.setDoc(d, { ...v, p })); } catch (e) { if (code(e) == 'unavailable') throw err('unavailable'); const c = await get(); throw err((c.exists ? c.data().r : '') != p ? 'stale' : 'denied'); } },
    /** 켤 때와, 다른 앱에 갔다가 돌아올 때 계정 기록을 다시 본다 */
    onSnapshot(ok, no) { const go_ = () => { if (!document.hidden) get().then(ok, no); }; this.off(); vis = go_; document.addEventListener('visibilitychange', vis); go_(); }, off() { if (vis) document.removeEventListener('visibilitychange', vis); vis = null; }
  };
}

// ---- 홈런더비 하루 순위. 날짜는 한국 시간이고, 서버가 그날에만 받아 준다
export const day = (t = Date.now()) => new Date(t + 324e5).toISOString().slice(0, 10).replaceAll('-', '');
const col = d => F.collection(db, 'derby', d, 's');
export const putScore = (d, v) => late(F.setDoc(F.doc(col(d), A.uid), { ...v, at: F.serverTimestamp() }));
export const myScore = async d => { const s = await late(F.getDoc(F.doc(col(d), A.uid))); return s.exists() ? s.data() : null; };
export const top = async (d, n) => (await late(F.getDocs(F.query(col(d), F.orderBy('sc', 'desc'), F.limit(n))))).docs.map(x => ({ ...x.data(), me: x.id == A.uid ? 1 : 0 }));
/** sc보다 높은 사람 수(비우면 모두). 천 명까지만 센다 */
export const count = async (d, sc) => (await late(F.getCount(sc == null ? F.query(col(d), F.limit(1000)) : F.query(col(d), F.where('sc', '>', sc), F.limit(1000))))).data().count;
