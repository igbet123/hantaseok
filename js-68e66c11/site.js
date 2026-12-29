// 공개용 설정과, 게임이 어디에서 열렸는지
/** test: 시작 안내와 '의견 보내기'를 보여 준다. insta: 의견을 받을 인스타 아이디(비우면 복사만). home: 로그인 없이 되는 별도 주소 */
export const SITE = { test: 1, insta: '', home: 'https://koondin2010.github.io/hantaseok/' };
const ua = navigator.userAgent;
export const ios = /iPhone|iPad|iPod/.test(ua) || /Macintosh/.test(ua) && navigator.maxTouchPoints > 1, droid = /Android/.test(ua);
/** 앱 안에 딸린 브라우저면 그 앱 이름. 사파리·크롬과 저장 공간이 따로라 시작 전에 알려야 한다 */
export const app = /Instagram/.test(ua) ? '인스타' : /Barcelona/.test(ua) ? '스레드' : /KAKAOTALK/i.test(ua) ? '카톡' : /FBAN|FBAV/.test(ua) ? '페이스북' : /NAVER\(inapp/.test(ua) ? '네이버' : /\bLine\//.test(ua) ? '라인' : /musical_ly|TikTok/i.test(ua) ? '틱톡' : '';
export const real = ios ? '사파리' : droid ? '크롬' : '브라우저';
/** 게임이 자기 주소로 바로 열렸으면 그 주소. 다른 페이지 안에 끼워져 있으면 빈 값 */
export const url = (() => { try { return self.top === self && !self.claude ? location.origin + location.pathname : ''; } catch { return ''; } })();
/** 로그인 서버(Firebase) 설정. 화면에 공개되는 값이고 비밀 키가 아니다. 비어 있으면 로그인 없이 돌아간다. 내 컴퓨터에서 ?emu를 붙이면 시험용 서버를 쓴다 */
// goog: 콘솔에서 구글 로그인을 켜고 주소를 승인하면 1로 바꾼다. ?real은 내 컴퓨터에서 진짜 서버를 쓴다
const CFG = { apiKey: 'AIzaSyCtA6vzhG9IYhKN2jjG-Mh0avn7tARqx6E', authDomain: 'hantaseok.firebaseapp.com', projectId: 'hantaseok', appId: '1:49312053314:web:cd89e833e77b61163255db', goog: 0 };
export const fire = /^(127\.0\.0\.1|localhost)$/.test(location.hostname) ? new URLSearchParams(location.search).has('emu') ? { apiKey: 'demo', projectId: 'demo-hantaseok', authDomain: 'demo-hantaseok.firebaseapp.com', emu: 1, goog: 1 } : new URLSearchParams(location.search).has('real') ? CFG : null : CFG;
/** 초대 링크에 적힌 방 번호. 주소 끝의 ?r=12345 */
export const invite = () => { if (!url) return ''; const c = new URLSearchParams(location.search).get('r') || ''; return /^[1-9]\d{4}$/.test(c) ? c : ''; }, inviteUrl = c => url + '?r=' + c;
/** 한 번 들어간 초대는 주소에서 지운다. 새로고침해도 지나간 방을 다시 찾지 않게 */
export const used = () => { if (!url || !location.search.includes('r=')) return; const q = new URLSearchParams(location.search); q.delete('r'); try { history.replaceState(null, '', location.pathname + (q.size ? '?' + q : '')); } catch { } };
/** 내가 열어 둔 방. 링크를 보내러 나갔다 온 사이 화면이 새로 열려도 같은 방을 다시 연다 */
export const room = v => { try { if (v === undefined) { const [c, t] = (sessionStorage.getItem('han-taseok-room') || '').split(' '); return Date.now() - t < 18e5 ? c : ''; } v ? sessionStorage.setItem('han-taseok-room', v + ' ' + Date.now()) : sessionStorage.removeItem('han-taseok-room'); } catch { } return ''; };
const where = app || (/SamsungBrowser/.test(ua) ? '삼성 인터넷' : /Edg/.test(ua) ? '엣지' : /Whale/.test(ua) ? '웨일' : /Firefox|FxiOS/.test(ua) ? '파이어폭스' : /CriOS|Chrome/.test(ua) ? '크롬' : /Safari/.test(ua) ? '사파리' : '브라우저');
export const device = `${ios ? '아이폰·아이패드' : droid ? '안드로이드' : 'PC'}, ${where}`;
const get = k => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch { } };
let seen = 0;
/** 시작 안내를 본 적이 있는가 */
export const told = v => { if (v) { seen = 1; put('han-taseok-test', 1); } return seen || !!get('han-taseok-test'); };
/** 의견 화면: 0 아직, 1 한 번 권함, 2 열어 봄 */
let fb = +get('han-taseok-fb') || 0; export const fbSt = v => { if (v > fb) put('han-taseok-fb', fb = v); return fb; };
