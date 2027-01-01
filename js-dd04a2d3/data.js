// 구종·스윙·선수·구단·경제 데이터와 저장
import { POOL } from "./roster.js"; import { BK, PK } from "./book.js";
export { POOL };
export const FAST = {
  four: { n: '포심', full: '포심 패스트볼', cmd: [2, 3, 6], v: 148, lift: 6.6, run: .6, tip: '떠오르듯 빠르다. 높은 코스에서 위력적' },
  two: { n: '투심', full: '투심 패스트볼', cmd: [2, 1, 4], v: 145, lift: 2.6, run: 6.2, tip: '오른손 타자 몸쪽으로 파고들며 가라앉는다' },
  cut: { n: '커터', full: '커터', cmd: [4, 1, 2], v: 143, lift: 4.6, run: -3.4, tip: '직구처럼 오다 바깥으로 짧게 꺾인다' }
};
// 커맨드는 숫자패드 방향 (5=중립). hold = 버튼 길게
export const PITCH = {
  change: { n: '체인지업', cmd: [2, 3, 6], hold: true, v: 128, lift: 1.6, run: 4.0, kind: 'off', tun: 1, tip: '내 직구와 같은 커맨드, 버튼만 길게. 타이밍을 뺏는다' },
  slider: { n: '슬라이더', cmd: [2, 3, 6, 3], v: 134, lift: .8, run: -4.4, kind: 'brk', tun: 1, tip: '직구처럼 시작해 끝에서 바깥으로 꺾인다' },
  curve: { n: '커브', cmd: [8, 9, 6, 3, 2], v: 116, lift: -6.6, run: -2.0, kind: 'brk', tip: '크게 솟았다 뚝 떨어진다. 완급의 핵심' },
  fork: { n: '포크볼', cmd: [2, 8], charge: true, v: 135, lift: -3.4, run: .8, kind: 'off', tun: 1, tip: '↓를 모았다가 ↑. 헛스윙 유도, 실패하면 실투' },
  sweeper: { n: '스위퍼', cmd: [4, 1, 2, 3, 6], v: 129, lift: 1.4, run: -8.4, kind: 'brk', tip: '반 바퀴. 옆으로 휩쓸듯 휘어나간다' },
  screw: { n: '스크루볼', cmd: [6, 3, 2, 1, 4], v: 125, lift: -1.4, run: 7.4, kind: 'off', tip: '역 반 바퀴. 몸쪽으로 말려 들어온다' },
  knuckle: { n: '너클볼', cmd: [4, 6, 4, 6], v: 106, lift: -.5, run: 0, kind: 'brk', wob: 1, tip: '좌우 흔들기. 제구가 어렵고, 안 흔들리면 장타를 맞는다' }
};
export const SWING = {
  contact: { n: '컨택', prep: 4, fin: [6], yi: .78, yr: .56, win: .088, ev: 154, la: 12, sw: .15, tip: '← 유지 후 → + A. 안정적이지만 장타가 적다' },
  upper: { n: '어퍼', prep: 1, fin: [6, 9], yi: .62, yr: .40, win: .068, ev: 169, la: 28.5, sw: .161, tip: '↙ 유지 후 →↗ + A. 낮은 공을 담장 밖으로' },
  down: { n: '다운', prep: 7, fin: [6, 3], yi: .95, yr: .40, win: .076, ev: 163, la: 4.5, sw: .139, tip: '↖ 유지 후 →↘ + A. 높은 공을 강하게 깔아친다' }
};
// ---- 연습장: 구종 체험과 타격 수업
export const LPITCH = ['four', 'two', 'cut', 'change', 'slider', 'curve', 'fork', 'sweeper', 'screw', 'knuckle'];
export const lp = id => FAST[id] ? { ...FAST[id], id: 'fast', fb: id } : { ...PITCH[id], id };
export const LSEE = { four: '가장 빠르고 곧다. 회전 고리가 빨강이면 바로 나가라.', two: '빨간 고리인데 몸쪽으로 가라앉는다. 조금 아래를 본다.', cut: '직구로 보이다 끝에서 살짝 바깥. 방망이 끝에 걸리기 쉽다.', change: '직구처럼 오다 늦게 도착한다. 초록 고리면 한 박자 참아라.', slider: '파란 고리. 가운데로 보이면 바깥으로 빠진다.', curve: '위로 솟으면 커브다. 떨어질 때까지 기다린다.', fork: '무릎 높이 직구처럼 보이면 땅으로 간다. 참는 게 반이다.', sweeper: '옆으로 가장 크게 휜다. 몸쪽에서 시작해야 스트라이크다.', screw: '커브와 반대로 휜다. 몸쪽으로 말려 들어온다.', knuckle: '느리지만 흔들린다. 최대한 뒤에 두고 친다.' };
export const LHIT = {
  contact: { n: '컨택 스윙', g: 3, c: ['4!', 6, 'A'], what: '타구를 페어로 3번', tip: '← 를 누른 채 기다리다, 공이 다가오면 → 와 A. 제일 넓게 맞는 스윙이야.', serve: '가운데 직구만 온다' },
  upper: { n: '어퍼 스윙', g: 3, c: ['1!', 6, 9, 'A'], what: '낮은 공을 띄워서 3번', tip: '↙ 를 누른 채 기다리다 → ↗ 와 A. 무릎 높이 공을 퍼 올린다.', serve: '낮은 공만 온다' },
  down: { n: '다운 스윙', g: 3, c: ['7!', 6, 3, 'A'], what: '높은 공을 페어로 3번', tip: '↖ 를 누른 채 기다리다 → ↘ 와 A. 높은 공을 위에서 찍어 낸다.', serve: '높은 공만 온다' },
  bunt: { n: '번트', g: 2, c: ['6!', 4, 'S'], what: '번트를 페어로 2번', tip: '→ 를 누르다 ← 와 함께 S. 방망이를 대기만 하면 된다.', serve: '가운데 직구만 온다' },
  check: { n: '볼 고르기', g: 4, c: ['A', 4], what: '볼을 참거나, 멈추기 4번', tip: '빠지는 공은 치지 않는다. 이미 돌렸다면 A 직후 ← 로 멈춘다.', serve: '스트라이크와 볼이 섞여 온다' },
  mix: { n: '실전 타석', g: 3, c: ['4!', 6, 'A'], what: '정타 3번', tip: '모든 구종이 섞인다. 고리 색을 보고 준비한 스윙으로 답해라.', serve: '모든 구종이 섞여 온다' }
};

export const ARROW = { 1: '↙', 2: '↓', 3: '↘', 4: '←', 6: '→', 7: '↖', 8: '↑', 9: '↗' };
export const GRADE = a => a >= .95 ? 'S' : a >= .82 ? 'A' : a >= .66 ? 'B' : a >= .45 ? 'C' : 'D';

export const MAXLV = 12;
export const need = lv => Math.round(14 * Math.pow(1.42, lv));
const PWALL = { 3: ['이 구종으로 한 경기 삼진 2개', m => m.k >= 2], 6: ['한 경기에서 이 구종 커맨드 S 8번', m => m.s >= 8], 9: ['이 구종으로 한 경기 삼진 4개, 피안타 0', m => m.k >= 4 && !m.h] };
const BWALL = { 3: ['이 스윙으로 한 경기 안타 2개', m => m.h >= 2], 6: ['이 스윙으로 한 경기 장타 2개', m => m.x >= 2], 9: ['이 스윙으로 한 경기 홈런 2개', m => m.hr >= 2] };
export const wall = (kind, lv) => (kind == 'p' ? PWALL : BWALL)[lv];

// ---- 등급, 포지션, 능력치
export const RAR = [{ n: '1★', c: '#a9a294', st: 1 }, { n: '2★', c: '#a9c4d6', st: 2 }, { n: '3★', c: '#f1c531', st: 3 }, { n: '4★', c: '#6fe0ff', st: 4 }, { n: 'ZERO', c: '#ffffff', st: 4 }];
export const POSN = ['1B', '2B', 'SS', '3B', 'LF', 'CF', 'RF', 'C', 'DH'];
export const STN = { p: ['구속', '제구', '변화', '체력'], b: ['컨택', '파워', '선구', '주력', '수비'] };
export const STD = { p: ['직구와 변화구의 속도', '공이 노린 곳으로 가는 정도', '변화구가 꺾이는 폭', '지치기 전까지 던지는 공'], b: ['맞히는 타이밍의 여유', '타구 속도와 비거리', '회전을 읽는 시점', '내야안타와 2루타 확률', '맡은 자리의 수비 범위'] };
const DESC = { hani: '우완 하이킥', dodam: '우완 투심 땅볼형', sion: '좌완 낙차 큰 커브', jun: '우완 정통파', tae: '우완 사이드암', ryu: '우완 슬라이드 스텝', choi: '우완 힘 뺀 투구', baek: '좌완 키킹 정지', khan: '우완 스리쿼터', moon: '우완 언더핸드', dom: '좌완 하이킥 오버핸드', jin: '좌완 사이드암',
  gochan: '좌완 체인지업', baram: '우완 강속구 유망주', gil: '우완 커브볼러', ok: '우완 이닝이터', muk: '좌완 커터', ethan: '우완 스위퍼', jegal: '우완 언더핸드 제구형', pyeon: '좌완 사이드암 네 구종', santi: '우완 파이어볼러', eunho: '우완 포크볼 정통파', sagong: '좌완 하이킥 스위퍼', noah: '우완 너클볼', mugyeol: '우완 강속구 정통파', bingha: '좌완 얼음 변화구' };
export const TYPE = { contact: '컨택형', upper: '거포형', down: '라인드라이브형' };
/** 초상 사진 속 얼굴 위치(가로, 세로 비율, 크기) */
export const FACE = [[0.5,0.3,0.212],[0.5,0.3,0.212],[0.5,0.3,0.204],[0.5,0.3,0.204],[0.5,0.3,0.208],[0.5,0.3,0.204],[0.5,0.3,0.212],[0.5,0.3,0.224],[0.5,0.3,0.193],[0.5,0.3,0.208],[0.5,0.3,0.204],[0.5,0.3,0.212],[0.5,0.3,0.212],[0.5,0.3,0.19],[0.5,0.3,0.2],[0.5,0.3,0.204],[0.5,0.3,0.204],[0.5,0.3,0.196],[0.5,0.3,0.196],[0.5,0.3,0.212],[0.5,0.3,0.19],[0.5,0.3,0.22],[0.5,0.3,0.204],[0.5,0.3,0.196],[0.5,0.3,0.19],[0.5,0.3,0.2],[0.5,0.3,0.193],[0.5,0.3,0.2],[0.5,0.3,0.22],[0.5,0.3,0.212],[0.5,0.3,0.196],[0.5,0.3,0.204],[0.5,0.3,0.212],[0.5,0.3,0.19],[0.5,0.3,0.22],[0.5,0.3,0.19],[0.5,0.3,0.216],[0.5,0.3,0.204],[0.5,0.3,0.208],[0.5,0.3,0.2],[0.5,0.3,0.212],[0.5,0.3,0.2],[0.5,0.3,0.22],[0.5,0.3,0.212],[0.5,0.3,0.196],[0.5,0.3,0.216],[0.5,0.3,0.204],[0.5,0.3,0.196],[0.5,0.3,0.212],[0.5,0.3,0.216],[0.5,0.3,0.19],[0.5,0.3,0.193],[0.5,0.3,0.216],[0.5,0.3,0.216],[0.5,0.3,0.2],[0.5,0.3,0.19],[0.5,0.3,0.193],[0.5,0.3,0.208],[0.5,0.3,0.204],[0.5,0.3,0.204],[0.5,0.3,0.193],[0.5,0.3,0.212],[0.5,0.3,0.2],[0.5,0.3,0.204],[0.5,0.3,0.19],[0.5,0.3,0.22],[0.5,0.3,0.216],[0.5,0.3,0.193],[0.5,0.3,0.19],[0.5,0.3,0.22],[0.5,0.3,0.19],[0.5,0.3,0.212],[0.5,0.3,0.19],[0.5,0.3,0.216],[0.5,0.3,0.212],[0.5,0.3,0.196],[0.5,0.3,0.216],[0.5,0.3,0.196],[0.5,0.3,0.208],[0.5,0.3,0.212],[0.5,0.3,0.196],[0.5,0.3,0.212],[0.5,0.3,0.204],[0.5,0.3,0.208],[0.5,0.3,0.19],[0.5,0.3,0.208],[0.5,0.3,0.204],[0.5,0.3,0.212],[0.5,0.3,0.208],[0.5,0.3,0.204],[0.5,0.3,0.204]];
export const base = id => BY[id]; const BY = Object.fromEntries(POOL.map(p => [p.id, p]));
/** 한 줄 소개: 손 | 가장 높은 능력치. 1등과 2등 차이가 3이 안 되면 밸런스형 (야수는 경기에서 모두 오른손으로 던진다) */
export const strOf = p => { const st = BY[p.id].st, q = [...st].sort((a, b) => b - a); return q[0] - q[1] < 3 ? '밸런스형' : STN[p.k][st.indexOf(q[0])] + '형'; };
export const descOf = p => `${p.k == 'p' ? p.left ? '좌완' : '우완' : p.left ? '우투좌타' : '우투우타'} | ${strOf(p)}`;

// ---- 스킬. k: 타자 b, 투수 p. r: 0 일반, 1 초희귀, 2 영웅. 누구에게나 어떤 스킬이든 붙는다(포수 스킬이 외야수에게 붙기도 한다)
// fx: 능력치 키는 점수, win 타이밍 여유 %, ev 타구 속도 km/h, foc 집중, bunt %, kmh 구속, sc 흩어짐 %, bk 꺾임 %, tm 상대 타이밍 %, dev 맞은 타구 km/h, gb 타구 각도, feel 릴리스 폭 %, iron 구 수, mix 콤보 %
// 세기: 일반 3~5, 초희귀 4~7, 영웅 6~10. 조건이 까다로울수록 크다
export const SKR = [{ n: '일반', c: '#c3ccd8', w: 60 }, { n: '초희귀', c: '#7fc4ff', w: 30 }, { n: '영웅', c: '#ffd45c', w: 10 }];
/** 각성: 단계마다 새로 모아야 하는 같은 카드 수, 단계마다 모든 능력치에 붙는 값(제로는 더 크다), 그 단계까지의 합 */
export const WAKE = [2, 4, 8, 20, 40], wadd = r => r == 4 ? [2, 2, 3, 3, 3] : [1, 1, 2, 2, 3], wup = (r, a) => wadd(r).slice(0, a).reduce((x, y) => x + y, 0);
export const STK = { p: ['vel', 'ctl', 'brk', 'sta'], b: ['con', 'pow', 'eye', 'spd', 'fld'] };
const FXN = { con: '컨택', pow: '파워', eye: '선구', spd: '주력', fld: '수비', vel: '구속', ctl: '제구', brk: '변화', sta: '체력' };
const FXT = { win: ['타이밍 여유', '+', '%'], ev: ['타구 속도', '+', 'km/h'], foc: ['집중', '+', ''], bunt: ['번트 성공', '+', '%'], kmh: ['구속', '+', 'km/h'], sc: ['공 흩어짐', '-', '%'], bk: ['꺾임', '+', '%'], tm: ['상대 타이밍', '-', '%'], dev: ['맞은 타구', '-', 'km/h'], gb: ['타구 각도', '-', '°'], feel: ['릴리스 폭', '+', '%'], iron: ['지치는 시점', '+', '구'], mix: ['콤보 효과', '+', '%'] };
/** 설명 조각: { c 조건, l [[이름, 값], ...], x 꼬리말 }. 값은 화면에서 초록으로 쓴다 */
export const tip = k => { const q = SKILL[k], g = {}, l = []; for (const f in q.fx) if (FXN[f]) (g[q.fx[f]] ??= []).push(FXN[f]); for (const v in g) l.push([g[v].length > 3 ? '전 능력치' : g[v].join('·'), '+' + v]); for (const f in q.fx) if (!FXN[f]) l.push([FXT[f][0], FXT[f][1] + q.fx[f] + FXT[f][2]]); return { c: q.c, l, x: q.max ? `최대 ${q.max}번` : '' }; };
export const tipText = k => { const t = tip(k); return [t.c, ...t.l.map(q => q.join(' ')), t.x].filter(Boolean).join(' · '); };
const K = k => (r, n, ic, c, fx, w, x) => ({ k, r, n, ic, c, fx, w, ...x }), B_ = K('b'), P_ = K('p');
/** 할 때마다 쌓이는 효과: cnt(상황)번, max에서 멈춘다 */
const per = (cnt, max) => [q => cnt(q) > 0, { cnt, max }];
const IN_ = ['1B', '2B', 'SS', '3B'], OUT_ = ['LF', 'CF', 'RF'];
export const SKILL = {
  // 타자 일반
  bcon: B_(0, '교타 본능', 'baseball', '', { con: 3 }), bpow: B_(0, '타고난 힘', 'barbell', '', { pow: 3 }), beye: B_(0, '매의 눈', 'eye', '', { eye: 3 }), run: B_(0, '발야구', 'person-simple-run', '', { spd: 4 }), bfld: B_(0, '황금 장갑', 'hand-grabbing', '', { fld: 4 }),
  order1: B_(0, '돌격대장', 'flag-banner', '1·2번 타순', { con: 3, spd: 4 }, c => c.ord < 2), order3: B_(0, '중심 타선', 'number-three', '3~5번 타순', { pow: 4 }, c => c.ord > 1 && c.ord < 5), order7: B_(0, '하위 타선의 반란', 'arrow-bend-right-up', '7~9번 타순', { con: 3, pow: 3 }, c => c.ord > 5),
  spot: B_(0, '제자리', 'map-pin', '원래 포지션', { fld: 4, con: 2 }, c => c.fit), inf: B_(0, '내야 사령관', 'diamond', '내야수 출전', { fld: 6 }, c => IN_.includes(c.pos)), outf: B_(0, '넓은 외야', 'arrows-out', '외야수 출전', { fld: 6 }, c => OUT_.includes(c.pos)), cross: B_(0, '반대손 사냥', 'arrows-left-right', '반대손 투수 상대', { con: 3 }, c => c.opp),
  first: B_(0, '초구 사냥', 'number-one', '초구', { win: 4 }, c => !c.b && !c.s && c.kind), inside: B_(0, '몸쪽 장인', 'arrow-line-right', '몸쪽 공', { ev: 2 }, c => c.in > .07), away: B_(0, '밀어치기', 'arrow-bend-up-right', '바깥쪽 공', { ev: 2 }, c => c.in < -.07),
  low: B_(0, '저공 비행', 'arrow-down', '낮은 공', { ev: 2 }, c => c.y < .68), high: B_(0, '높은 공 사냥', 'arrow-up', '높은 공', { ev: 2 }, c => c.y > .86), eye: B_(0, '눈야구', 'eyeglasses', '볼을 고를 때', { foc: 5 }, c => c.take), bunt: B_(0, '번트 장인', 'feather', '번트', { bunt: 6 }, c => c.bunt),
  fastk: B_(0, '직구 킬러', 'fast-forward', '직구', { win: 3 }, c => c.kind == 'fast'), brkk: B_(0, '변화구 킬러', 'spiral', '변화구', { win: 3 }, c => c.kind && c.kind != 'fast'), empty: B_(0, '개척자', 'compass', '주자 없음', { win: 3 }, c => !c.run && c.kind),
  // 타자 초희귀
  ball: B_(1, '만능 선수', 'star', '', { con: 2, pow: 2, eye: 2, spd: 2, fld: 2 }), trail: B_(1, '추격자', 'trend-up', '지고 있을 때', { con: 4, pow: 4 }, c => c.diff < 0), late: B_(1, '마지막 이닝', 'hourglass-medium', '마지막 이닝부터', { con: 5, eye: 4 }, c => c.last), big: B_(1, '큰 경기 체질', 'trophy', '가을야구', { con: 5, pow: 5, eye: 5, spd: 5 }, c => c.boss),
  under: B_(1, '언더독', 'dog', '상대 전력이 높을 때', { con: 4, pow: 4 }, c => c.under), night: B_(1, '야행성', 'moon-stars', '야간 경기', { con: 4, eye: 5 }, c => c.night), clutch: B_(1, '득점권 집중', 'crosshair-simple', '득점권', { con: 4, pow: 4 }, c => c.on), two: B_(1, '2스트라이크 근성', 'hand-fist', '2스트라이크', { win: 5 }, c => c.s == 2),
  one: B_(1, '한 방', 'bomb', '어퍼 스윙', { ev: 2.5 }, c => c.type == 'upper'), line: B_(1, '직선 타구', 'paper-plane-right', '다운 스윙', { ev: 2.5 }, c => c.type == 'down'), full: B_(1, '풀카운트의 왕', 'crown-simple', '풀카운트', { win: 7, ev: 2 }, c => c.b == 3 && c.s == 2), hot: B_(1, '몰아치기', 'fire-simple', '안타 칠 때마다', { con: 2, pow: 2 }, ...per(c => c.hits, 4)),
  sight: B_(1, '눈에 익은 공', 'magnifying-glass', '공을 볼 때마다', { win: 1.5 }, ...per(c => c.kind ? c.seen : 0, 5)), catch: B_(1, '안방마님', 'house-simple', '포수 출전', { con: 4, fld: 6 }, c => c.pos == 'C'), frame: B_(1, '프레이밍', 'corners-in', '포수 출전 · 우리 투수', { ctl: 3, sc: 3 }, () => 0, { team: 'pit' }),
  // 타자 영웅
  weightless: B_(2, '무중력', 'balloon', '', { ev: 1.5, spd: 6, fld: 5 }, c => c.y != null), slam: B_(2, '만루의 주인', 'crown', '만루', { pow: 12, ev: 5 }, c => c.full), avalanche: B_(2, '눈사태', 'mountains', '정타마다', { pow: 2.5, ev: .7 }, ...per(c => c.av, 5)), moonwalk: B_(2, '월면 보행', 'planet', '누상에 있을 때 · 뒤 타자', { win: 6, ev: 1.5 }, () => 0, { team: 'bat' }),
  zerozone: B_(2, '제로 존', 'shield-check', '포수 출전 · 우리 투수', { ctl: 5, sc: 6 }, () => 0, { team: 'pit' }), meteor: B_(2, '유성우', 'meteor', '초구', { ev: 4, win: 6 }, c => !c.b && !c.s && c.kind), echo: B_(2, '메아리', 'waveform', '앞 타자 안타', { con: 9, pow: 9 }, c => c.prevHit), midnight: B_(2, '자정', 'clock', '투아웃', { pow: 6, win: 6 }, c => c.o == 2), whiteout: B_(2, '화이트아웃', 'cloud-fog', '3볼', { win: 10, ev: 5 }, c => c.b == 3 && c.kind),
  frostbite: B_(2, '빙점', 'thermometer-cold', '볼을 고른 다음 공', { win: 6, ev: 3 }, c => c.afterBall && c.kind), heartbeat: B_(2, '심장 박동', 'heartbeat', '파울 칠 때마다', { win: 5, ev: 1.5 }, ...per(c => c.fouls, 4)), supernova: B_(2, '초신성', 'shooting-star', '집중 사용', { pow: 8, ev: 5 }, c => c.focus),
  // 투수 일반
  pvel: P_(0, '불타는 어깨', 'speedometer', '', { vel: 3 }), pctl: P_(0, '정밀 조준', 'target', '', { ctl: 3 }), pbrk: P_(0, '손끝 감각', 'hand-pointing', '', { brk: 3 }), psta: P_(0, '철완', 'battery-full', '', { sta: 4 }),
  open1: P_(0, '선발 체질', 'sun-horizon', '1회', { vel: 3, ctl: 3 }, c => c.inn == 1), guard: P_(0, '리드 지키기', 'shield', '이기고 있을 때', { ctl: 4 }, c => c.diff > 0), bear: P_(0, '버티기', 'wall', '지고 있을 때', { vel: 3, ctl: 3 }, c => c.diff < 0), same: P_(0, '같은 손 천적', 'equals', '같은 손 타자', { brk: 4 }, c => c.same),
  lead: P_(0, '첫 타자 제압', 'gavel', '이닝 첫 타자', { tm: 4 }, c => c.lead), crisis: P_(0, '위기 관리', 'lifebuoy', '득점권', { ctl: 4 }, c => c.on), iron: P_(0, '강철 어깨', 'anchor', '', { iron: 3 }), sharp: P_(0, '칼제구', 'sword', '', { sc: 3 }), heavy: P_(0, '묵직한 공', 'bowling-ball', '', { dev: 1.5 }), feel: P_(0, '릴리스 감각', 'timer', '', { feel: 4 }),
  fst: P_(0, '초구 장악', 'play', '초구', { sc: 5, kmh: 1 }, c => !c.b && !c.s), sink: P_(0, '땅볼 유도', 'arrow-line-down', '낮은 공', { gb: 2, dev: 1.5 }, c => c.y < .66), behind: P_(0, '벼랑 끝 승부', 'warning', '3볼', { ctl: 6 }, c => c.b == 3), jam: P_(0, '몸쪽 승부', 'arrow-line-left', '몸쪽 공', { tm: 3, dev: 1.5 }, c => c.in > .07),
  // 투수 초희귀
  pall: P_(1, '완성형 투수', 'star-four', '', { vel: 2, ctl: 2, brk: 2, sta: 2 }), close: P_(1, '마무리 본능', 'lock-simple', '마지막 이닝부터', { vel: 5, brk: 3 }, c => c.last), bigp: P_(1, '큰 무대', 'medal', '가을야구', { vel: 5, ctl: 5, brk: 5, sta: 5 }, c => c.boss), pen: P_(1, '불펜 에이스', 'phone-call', '구원 등판', { vel: 4, ctl: 4 }, c => c.pen),
  nightp: P_(1, '밤의 지배자', 'moon', '야간 경기', { vel: 3, brk: 5 }, c => c.night), finish: P_(1, '결정구', 'check-fat', '2스트라이크', { bk: 6 }, c => c.s == 2), pace: P_(1, '완급 마스터', 'metronome', '콤보', { mix: 5 }, c => c.mix > 0), ahead: P_(1, '유리한 카운트', 'caret-double-up', '스트라이크가 많을 때', { bk: 4, sc: 4 }, c => c.s > c.b),
  tunnel: P_(1, '터널링', 'intersect', '직구 다음 변화구', { bk: 6 }, c => c.kind && c.kind != 'fast' && c.last1 == 'fast'), chain: P_(1, '연속 삼진', 'link', '연속 삼진마다', { kmh: 1, tm: 2 }, ...per(c => c.kRow, 3)), calm: P_(1, '무안타 행진', 'waves', '안타 없이 넘길 때마다', { ctl: 1.5, brk: 1.5 }, ...per(c => c.clean, 5)),
  // 투수 영웅
  absolute: P_(2, '절대영도', 'snowflake', '2스트라이크', { bk: 14, tm: 8, dev: 2 }, c => c.s == 2), whitenight: P_(2, '백야', 'sun', '삼진 뒤 이닝 끝까지', { kmh: 3, tm: 6, dev: 3 }, c => c.wn), eclipse: P_(2, '월식', 'circle-half', '다른 공을 이을 때마다', { bk: 3, sc: 2 }, ...per(c => c.vary, 4)), blackhole: P_(2, '블랙홀', 'hurricane', '득점권', { gb: 2, dev: 3 }, c => c.on),
  firstsnow: P_(2, '첫눈', 'footprints', '초구 · 이닝 첫 타자', { ctl: 8, kmh: 3 }, c => c.lead || !c.b && !c.s), lastpage: P_(2, '마지막 장', 'book-open', '마지막 이닝 · 2점 차 이내', { vel: 7, ctl: 7, brk: 7 }, c => c.last && Math.abs(c.diff) < 3), bolt: P_(2, '낙뢰', 'lightning', '직구', { kmh: 2, tm: 5, dev: 1.5 }, c => c.kind == 'fast'), mirage: P_(2, '신기루', 'ghost', '변화구', { bk: 8, tm: 5 }, c => c.kind && c.kind != 'fast'),
  zeroin: P_(2, '영점 조준', 'crosshair', '완벽한 릴리스', { bk: 5, kmh: 1.5, dev: 2 }, c => c.relS), freefall: P_(2, '자유낙하', 'arrow-fat-lines-down', '낮은 변화구', { gb: 1.5, bk: 8 }, c => c.y < .66 && c.kind && c.kind != 'fast'), hush: P_(2, '정적', 'bell-slash', '주자 없음', { tm: 8, ctl: 5, kmh: 1.5 }, c => !c.run)
};
/** 조건 없이 능력치만 올리는 스킬은 카드 능력치에 바로 더한다 */
const flat = q => !q.w && Object.keys(q.fx).every(f => FXN[f]);
/** 제로 카드가 처음 얻을 때 첫 칸에 지니고 나오는 스킬 */
export const epOf = id => BY[id].ep || null;
export const hasSk = (id, k) => !!S.own[id]?.sk.includes(k);
/** 지금 상황 c에서 켜지는 스킬과 효과의 합 */
export function act(o, c) { const r = {}, on = []; for (const k in o.sk || {}) { const q = SKILL[k]; if (!q || flat(q) || q.w && !q.w(c)) continue; const n = q.cnt ? Math.min(q.max, q.cnt(c)) : 1; for (const x in q.fx) r[x] = (r[x] || 0) + q.fx[x] * n; if (q.c || q.r == 2) on.push(k); } return { r, on }; }
/** 경기에 나간 자리와 타순으로 정해지는 수비 보너스 */
export const fldSk = (id, pos) => (S.own[id]?.sk || []).reduce((a, k) => { const q = SKILL[k]; return a + (q?.fx.fld && !flat(q) && (k == 'weightless' || q.w({ pos, fit: pos == BY[id].pos })) ? q.fx.fld : 0); }, 0);

// ---- 리그와 구단
export const TIER = [{ n: '사회인 리그', s: '사회인' }, { n: '독립 리그', s: '독립' }, { n: '퓨처스 리그', s: '퓨처스' }, { n: '프로 리그', s: '프로' }, { n: '월드 리그', s: '월드' }];
const C = (n, en, c, ace) => ({ n, en, c, ace });
export const CLUB = [
  [C('새벽시장 얼리버즈', 'EARLY', '#2f7a55', 'gochan'), C('철공소 해머스', 'HAMMER', '#6b4c3a', 'hani'), C('우체국 포스트맨', 'POST', '#a5702a', 'gil'), C('항만 크레인스', 'CRANES', '#1f5f80', 'baram'), C('시청 서류철', 'CITY', '#5a5a78', 'dodam'), C('소방서 사이렌', 'SIREN', '#b0561c', 'sion')],
  [C('모래톱 더스트', 'DUST', '#a08044', 'ok'), C('산등성 고츠', 'GOATS', '#4e6f4a', 'muk'), C('강변 래프트', 'RAFT', '#2c7f94', 'ethan'), C('탄광 콜즈', 'COALS', '#3b3f46', 'ryu'), C('들판 하베스트', 'HARVEST', '#b08a24', 'tae'), C('등대 비컨스', 'BEACON', '#24508a', 'choi')],
  [C('안개 미스트', 'MIST', '#6d8894', 'choi'), C('번개 볼츠', 'BOLTS', '#c79a12', 'khan'), C('파도 타이즈', 'TIDES', '#1b7f8c', 'jegal'), C('화산 애쉬', 'ASH', '#7a3327', 'santi'), C('철새 플록', 'FLOCK', '#55704f', 'pyeon'), C('유성 코메츠', 'COMETS', '#4a3f94', 'khan')],
  [C('북두 폴라리스', 'POLAR', '#28467e', 'santi'), C('은하 오빗', 'ORBIT', '#5b4a9c', 'pyeon'), C('백호 팽스', 'FANGS', '#7f8a90', 'jegal'), C('흑룡 스케일즈', 'SCALES', '#26262c', 'baek'), C('태양 플레어', 'FLARE', '#c26a16', 'moon'), C('왕관 크라운즈', 'CROWNS', '#8a6a1c', 'eunho')],
  [C('강철 타이탄즈', 'TITANS', '#566470', 'noah'), C('극광 오로라', 'AURORA', '#1f8a70', 'sagong'), C('사막 사하라', 'SAHARA', '#b5822e', 'eunho'), C('심해 어비스', 'ABYSS', '#123f66', 'jin'), C('폭풍 템페스트', 'STORM', '#3d5f8e', 'dom'), C('정상 서밋', 'SUMMIT', '#1d1d24', 'noah')]
];
/** 리그와 구단 번호로 정해지는 전력 */
export const ovrT = (tier, idx) => 47.5 + tier * 3 + idx * .5, tierOf = o => Math.min(4, Math.max(0, Math.round((o - 48.7) / 3)));
/** 첫 리그는 더 약한 팀들이다. o 전력에서 빼는 만큼, L 실력(구속·완성도·선구·수비)에서 빼는 만큼. 앞의 셋은 태어나서 처음 치르는 세 경기 */
export const EASE = { first: [[9, 8], [8, 7], [7, 5.5]], rest: [4, 3.5], gap: 1, sw: .0065 };
/** 처음 다섯 경기 동안 내 타자에게만 주는 도움. h 판마다의 세기(첫 판이 가장 크다), win 타이밍이 맞는 폭, acc 커맨드 정확도. 상대를 약하게 하는 EASE와는 따로 */
export const HELP = { h: [1, .8, .6, .4, .2], win: .5, acc: .7 }, helpNow = () => HELP.h[S.win + S.loss] || 0;
const ease0 = tier => tier ? [0, 0] : EASE.first[S.win + S.loss] || EASE.rest;
/** 상대 팀: 구단마다 고정된 타선. 위 리그일수록 좋은 카드가 많다. fin: 챔피언십에서는 조금 더 강하게 나온다 */
export function oppTeam(tier, idx, fin = 0, gm = 0) {
  const c = CLUB[tier][idx]; let s = tier * 97 + idx * 31 + 7; const rnd = () => (s = (s * 16807 + 11) % 2147483647) / 2147483647; rnd(); rnd();
  const w = [[7, 2, 0, 0], [4, 5, 1, 0], [2, 5, 3, 0], [0, 4, 5, 1], [0, 2, 5, 4]][tier], used = new Set(), mine = new Set(S.nine.map(x => x[0])), get = pos => { const l = POOL.filter(p => p.r < 4 && p.k == 'b' && !used.has(p.id) && (pos == 'DH' || p.pos == pos)); const ws = l.map(p => (w[p.r] || .03) * (mine.has(p.id) ? .15 : 1)); let r = rnd() * ws.reduce((a, b) => a + b, 0), i = 0; while (i < l.length - 1 && (r -= ws[i]) > 0) i++; const p = l[i] || POOL.find(p => p.k == 'b' && !used.has(p.id)); used.add(p.id); return p; };
  const nine = POSN.map(pos => ({ p: get(pos), pos })); nine.sort((a, b) => (b.p.st[0] + b.p.st[3] * .8) - (a.p.st[0] + a.p.st[3] * .8));
  let ace = c.ace; if (gm || starter() == ace) { const r = BY[ace].r, a = POOL.filter(p => p.k == 'p' && p.id != ace && p.r == r && p.id != starter()); ace = (a[(idx + gm) % a.length] || BY.ryu).id; } // 시리즈에서는 상대 선발도 경기마다 바뀐다
  const [eo, eL] = ease0(tier), ovr = Math.round(ovrT(tier, idx) + fin - eo), all = [BY[ace].st, ...nine.map(x => x.p.st)], add = Math.round(ovr - all.reduce((a, st) => a + st.reduce((x, y) => x + y) / st.length, 0) / 10); return { ...c, tier, idx, ace: BY[ace], nine, L: Math.min(8.2, tier * 1.5 + idx * .24 + fin * .3) - eL, ovr, add };
}
const h01 = (a, b, c, d) => { let x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7 + d * 19.3) * 43758.5453; return x - Math.floor(x); };
/** 9이닝에서 상대가 쓰는 계투 셋과 마무리. 그 팀 전력에 가까운 투수로 채운다. 내 투수진과 겹치지 않게 고른다 */
export function foePen(o) {
  const me = new Set(staff()), l = POOL.filter(p => p.k == 'p' && p.r < 4 && p.id != o.ace.id), k = p => Math.abs(ovrOf(p.st) - (o.ovr - 4)) + h01(o.tier, o.idx, p.pic, 90) * 6 + (me.has(p.id) ? 40 : 0), q = l.sort((a, b) => k(a) - k(b)).slice(0, 4);
  return q.sort((a, b) => a.st[0] + a.st[2] - b.st[0] - b.st[2]).map((p, i) => [p.id, Math.min(14, Math.max(-14, Math.round(o.ovr - ovrOf(p.st) - 1 + (i == 3 ? 2 : 0))))]);
}
/** 정규 시즌: 여섯 구단과 한 번씩, 그중 두 팀과 한 번 더. 4위 안이면 가을야구 */
export const LGN = 8, CUT = 4, PSN = ['준플레이오프', '플레이오프', '챔피언십'], PNEED = [1, 1, 2];
export function sched(t = S.lg.tier, n = S.lg.season) { const mk = k => [0, 1, 2, 3, 4, 5].sort((a, b) => h01(n, t, a, k) - h01(n, t, b, k)), a = mk(50); return [...a, ...mk(51).filter(i => i != a[5]).slice(0, LGN - 6)]; }
/** 순위표: 내가 치른 경기 수만큼 다른 구단도 경기를 치렀다 */
export function standings() {
  const g = S.lg.res.length, t = S.lg.tier, q = sched(), me = S.lg.res.filter(r => r > 0).length, rows = CLUB[t].map((c, i) => { let w = 0; for (let k = 0; k < g; k++) w += q[k] == i ? (S.lg.res[k] < 0 ? 1 : 0) : h01(S.lg.season, t, i, k) < .34 + i * .07 ? 1 : 0; return { n: c.n, c: c.c, w, l: g - w, i }; });
  rows.push({ n: S.tn || '블레이즈', c: '#b3202c', w: me, l: g - me, me: 1, i: 9 }); rows.sort((a, b) => b.w - a.w || (b.me ? 1 : 0) - (a.me ? 1 : 0) || b.i - a.i); for (const r of rows) r.gb = rows[0].w - r.w; return rows;
}
export const myRank = () => standings().findIndex(r => r.me) + 1;
/** 가을야구 대진: 4위는 3위부터, 3위는 4위부터, 2위는 플레이오프부터, 1위는 챔피언십에서 기다린다 */
function psMake(rank) { const t = S.lg.tier, o = standings().filter(r => !r.me).map(r => r.i), win = (a, b, k) => h01(S.lg.season, t, a, b + k) < .5 + (a - b) * .07 ? a : b, f = rank == 4 ? [o[2], o[1], o[0]] : rank == 3 ? [o[2], o[1], o[0]] : rank == 2 ? [null, win(o[1], o[2], 70), o[0]] : [null, null, win(o[0], win(o[1], o[2], 70), 71)]; return { r: rank > 2 ? 0 : 2 - (rank == 2 ? 1 : 0), w: 0, l: 0, rank, f }; }

// ---- 저장
/** 고를 수 있는 이닝 수. 9이닝은 리그 보상의 기본 몫이 커진다 */
const ROLE = ['sp', 'rp', 'cp', 'ex'];
export const LEN = [1, 3, 9], BONUS = { 9: { coin: 2.5, stone: 2, tix: 3 } };
const KEY = 'han-taseok-v3', z0 = () => ({ lv: 0, xp: 0, open: 0 });
export const card = id => { const b = BY[id]; return { e: 0, a: 0, w: 0, f: 0, sk: [], lk: b.ep ? 1 : 0, m: b.k == 'p' ? Object.fromEntries(['fast', ...b.br].map(k => [k, z0()])) : { contact: z0(), upper: z0(), down: z0() }, x: 0, hr: 0, h: 0, so: 0, o: 0 }; };
export const START = ['jun', 'tae', 'hani', 'dodam', 'gil', 'ha', 'mu', 'seo', 'soji', 'ideun', 'noeul', 'hajin', 'daon', 'maru'];
/** 보관함의 카드팩. c 고르는 팩, r 무작위 팩, 뒤 글자는 별 수(z 제로) */
export const BAG = ['cz', 'rz', 'c4', 'r4', 'c3', 'r3'], bag0 = () => Object.fromEntries(BAG.map(k => [k, 0])), pkR = k => k[1] == 'z' ? 4 : +k[1] - 1;
/** 홈런더비 기록. b 통산 최고(bi 그 타자, bf 최장 비거리, hr 한 판 최다 홈런, mx 최고 콤보), d·s 오늘 날짜와 오늘 최고, got 오늘 받은 점수 보상, id 마지막에 고른 타자, t 오늘 최고 때의 [홈런, 비거리, 타자], up 순위에 올린 점수, due 순위 정산을 기다리는 날들 */
const der0 = () => ({ b: 0, bi: '', bf: 0, hr: 0, mx: 0, n: 0, d: '', s: 0, got: 0, id: '', t: null, up: 0, due: [] });
const fresh = () => ({ tn: '', nk: '', fr: [],
  v: 3, coin: 1200, tix: 0, stone: 12, swap: 2, les: {}, inn: 1, q: 1, snd: 1, mus: 1, seen: 0, free10: 1, pity: 0, gp: 0, pp: 0, safe: 0, pulls: 0, win: 0, loss: 0, new: [],
  zero: { xp: 0, got: 0, n: 0, m: [] }, bag: bag0(), club: { xp: 0, got: 1 }, cx: {}, cdx: {}, sks: {}, seq: START.length, sort: 0, rev: 0, hold: 0, own: Object.fromEntries(START.map((id, i) => [id, { ...card(id), sk: [roll1(id, [])], o: i + 1 }])), ri: 0, sp: ['jun', 'hani', 'dodam', 'gil', null, null], bp: [null, null, null, null, null, 'tae'], br: [0, 0, 0, 0, 0, 1], fat: {}, nine: [['ha', 'CF'], ['seo', '3B'], ['mu', '1B'], ['daon', 'RF'], ['noeul', 'LF'], ['maru', 'DH'], ['ideun', 'C'], ['soji', '2B'], ['hajin', 'SS']],
  lg: { tier: 0, season: 1, res: [], ps: null, champ: 0, best: 0 }, sus: [null, null], day: null, gt: 1, gfree: 0, rk: { xp: 0, got: 0, d: '' }, nb: { i: 0, n: 0, got: 0 }, der: der0()
});
/** 등급 확률은 모든 카드가 같다: 일반 60, 초희귀 30, 영웅 10 */
export function roll1(id, have) { let r = Math.random() * 100, g = 0; while (g < 2 && (r -= SKR[g].w) >= 0) g++; const l = Object.keys(SKILL).filter(k => SKILL[k].k == BY[id].k && SKILL[k].r == g && !have.includes(k)); return l[(Math.random() * l.length) | 0]; }
export let S = fresh();
/** 구단 이름: 줄바꿈·제어 문자를 빼고 열 글자까지 */
/** 순위표에 보이는 별명: 한글·영문·숫자 두 글자에서 열 글자 */
export const okNk = s => typeof s == 'string' && /^[가-힣A-Za-z0-9]{2,10}$/.test(s) && !/시발|씨발|시팔|씨팔|병신|븅신|좆|존나|졸라|새끼|섹스|보지|자지|창녀|걸레|느금|니애미|엠창|fuck|shit|bitch|dick|pussy|sex|nigg|porn/i.test(s);
export const cleanTn = s => typeof s == 'string' ? [...s.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 10).join('') : '';
const sane = j => { // 저장값이 깨졌거나 손으로 고친 코드여도 게임이 멈추지 않게
  const f = fresh(), num = (v, a, b, d) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d, int = (...a) => Math.floor(num(...a)); if (j?.v != 3 || typeof j.own != 'object') throw 0;
  for (const k of ['coin', 'tix', 'gt', 'stone', 'swap', 'safe', 'pulls', 'win', 'loss']) f[k] = int(j[k], 0, 1e7, f[k]); f.swap += int(j.book, 0, 1e5, 0); // 스킬북은 변경권으로 합쳤다
  for (const [k, m] of [['q', 2], ['snd', 1], ['mus', 1], ['seen', 1], ['free10', 1], ['pity', 39], ['gp', 59], ['pp', 59], ['sort', 2], ['rev', 1], ['hold', 1]]) f[k] = int(j[k], 0, m, f[k]); f.inn = LEN.includes(j.inn) ? j.inn : 1; f.tn = cleanTn(j.tn); f.nk = okNk(j.nk) ? j.nk : ''; f.fr = (Array.isArray(j.fr) ? j.fr : []).filter(x => typeof x?.c == 'string' && x.c.length < 110 && /^[\w-]+$/.test(x.c)).slice(0, 6).map(x => ({ c: x.c, w: int(x.w, 0, 9999, 0), l: int(x.l, 0, 9999, 0) }));
  for (const id in j.own) if (BY[id]) { const o = j.own[id], c = card(id), kind = BY[id].k; c.e = int(o.e, 0, emax(id), 0); c.pk = Math.max(c.e, int(o.pk, 0, emax(id), 0)); c.a = int(o.a, 0, 5, 0); c.w = c.a < 5 ? int(o.w, 0, WAKE[c.a] - 1, 0) : 0; c.f = num(o.f, 0, 1, 0); for (const k of ['hr', 'h', 'so', 'x', 'o']) c[k] = int(o[k], 0, 1e6, 0); const old = Array.isArray(o.sk) && o.sk.some(Array.isArray) || BY[id].ep && o.lk == null, l = (Array.isArray(o.sk) ? o.sk : []).map(q => { if (Array.isArray(q) && q[1] == 2) f.swap++; return Array.isArray(q) ? q[0] : q; }); if (old && BY[id].ep) l.unshift(SKILL[o.ep]?.k == kind ? o.ep : BY[id].ep); // 옛 저장: 금 등급이던 스킬과 칸이 모자라 빠지는 스킬은 변경권으로 돌려준다
    const q = l.filter((k, i) => SKILL[k]?.k == kind && l.indexOf(k) == i), n = slots(c); if (old) f.swap += Math.max(0, q.length - n); c.sk = q.slice(0, n); c.lk = BY[id].ep ? int(o.lk, 0, 1, 1) : 0; fill(id, c, f); for (const k in o.m || {}) if (c.m[k] || kind == 'p' && PITCH[k] && Object.keys(c.m).length < 5) c.m[k] = { lv: int(o.m[k].lv, 0, MAXLV, 0), xp: num(o.m[k].xp, 0, 1e5, 0), open: int(o.m[k].open, 0, 99, 0) }; f.own[id] = c; }
  for (const id in f.own) if (!f.own[id].o) f.own[id].o = START.indexOf(id) + 1; f.seq = Math.max(START.length, ...Object.values(f.own).map(o => o.o)); for (const id in j.own) if (f.own[id] && !f.own[id].o) f.own[id].o = ++f.seq; // 예전 저장에는 영입 순서가 없어서 저장된 순서로 채운다
  const has = (id, k) => f.own[id] && BY[id].k == k, seenP = new Set(), one = id => has(id, 'p') && !seenP.has(id) ? (seenP.add(id), id) : null; f.ri = int(j.ri, 0, 1e6, 0);
  f.br = [0, 1, 2, 3, 4, 5].map(i => Array.isArray(j.br) ? j.br[i] ? 1 : 0 : i == 5 ? 1 : 0); f.fat = {};
  if (Array.isArray(j.sp)) { const old = !Array.isArray(j.bp), b = old ? [...[0, 1, 2, 3].map(i => j.rp?.[i]), null, j.cp] : j.bp; f.sp = [0, 1, 2, 3, 4, 5].map(i => { const id = j.sp[i]; return id && f.own[id] && BY[id].k == 'p' && (seenP.add(id), id) || null; }); f.bp = [0, 1, 2, 3, 4, 5].map(i => one(b[i])); if (!f.sp.some(Boolean)) f.sp[0] = one(Object.keys(f.own).find(i => BY[i].k == 'p' && !seenP.has(i))) || (i => { const q = f.bp[i]; f.bp[i] = null; return q; })(f.bp.findIndex(Boolean)); } // 옛 저장: 계투 네 자리와 마무리 한 자리를 불펜 여섯 칸으로 옮긴다
  else { const l = [j.p1, j.p2, ...Object.keys(f.own).filter(i => BY[i].k == 'p').sort((a, b) => BY[b].st.reduce((x, y) => x + y) + f.own[b].e * 9 - BY[a].st.reduce((x, y) => x + y) - f.own[a].e * 9)], a = one(l[0]), b = one(l[1]), q = l.map(one).filter(Boolean); f.sp = [a || q.shift(), null, null, null, null, null]; const cp = b || q.shift() || null; for (let i = 1; i < 4; i++) f.sp[i] = q.shift() || null; f.bp = [...[0, 1, 2, 3].map(() => q.shift() || null), null, cp]; } // 더 옛 저장: 선발·불펜 두 명뿐이던 투수진
  if (j.fat && typeof j.fat == 'object') for (const [id, v] of Object.entries(j.fat)) if (f.own[id] && BY[id].k == 'p' && Array.isArray(v) && v[0] > 0 && v[0] <= 1 && Number.isInteger(v[1]) && v[1] > 0 && v[1] < REST.length - 1) f.fat[id] = [v[0], v[1]];
  if (Array.isArray(j.nine) && j.nine.length == 9 && new Set(j.nine.map(x => x[0])).size == 9 && new Set(j.nine.map(x => x[1])).size == 9 && j.nine.every(x => has(x[0], 'b') && POSN.includes(x[1]))) f.nine = j.nine.map(x => [x[0], x[1]]);
  const l = j.lg || {}; f.lg = { tier: int(l.tier, 0, 4, 0), season: int(l.season, 1, 9999, 1), res: (Array.isArray(l.res) ? l.res : []).slice(0, LGN).map(r => r > 0 ? 1 : -1), ps: null, champ: int(l.champ, 0, 999, 0), best: int(l.best, 0, 4, 0) }; { const p = l.ps, ix = v => Number.isInteger(v) && v >= 0 && v < 6; if (p && [0, 1, 2].includes(p.r) && Array.isArray(p.f) && p.f.slice(p.r, 3).length == 3 - p.r && p.f.slice(p.r, 3).every(ix)) f.lg.ps = { r: p.r, w: int(p.w, 0, PNEED[p.r] - 1, 0), l: int(p.l, 0, PNEED[p.r] - 1, 0), rank: int(p.rank, 1, 4, 1), f: p.f.slice(0, 3).map(v => ix(v) ? v : null) }; else if (l.boss) f.lg.ps = { r: 2, w: 0, l: 0, rank: 1, f: [null, null, 5] }; else if (f.lg.res.length >= LGN) f.lg.res.pop(); } // 옛 저장: 승격전을 앞두고 있었으면 챔피언십으로 이어진다
  { const q = j.der || {}, day = v => typeof v == 'string' && /^\d{4}-\d\d-\d\d$/.test(v) ? v : '', z = f.der; for (const [k, m] of [['b', 1e6], ['bf', 250], ['hr', 200], ['mx', 200], ['n', 1e6], ['s', 1e6], ['got', 255]]) z[k] = int(q[k], 0, m, 0); z.d = day(q.d); z.up = int(q.up, 0, 1e6, 0); z.t = Array.isArray(q.t) && z.s ? [int(q.t[0], 0, 200, 0), int(q.t[1], 0, 250, 0), BY[q.t[2]]?.k == 'b' ? q.t[2] : ''] : null; z.due = (Array.isArray(q.due) ? q.due : []).filter(v => /^\d{8}$/.test(v)).slice(-7); for (const k of ['bi', 'id']) z[k] = BY[q[k]]?.k == 'b' ? q[k] : ''; }
  f.gfree = num(j.gfree, 0, Date.now(), 0); { const q = j.rk || {}; f.rk = { xp: int(q.xp, 0, 1e6, 0), got: 0, d: typeof q.d == 'string' ? q.d.slice(0, 10) : '' }; f.rk.got = int(q.got, 0, rkLv(f.rk.xp), 0); }
  { const q = j.nb || {}, z = f.nb; z.i = int(q.i, 0, NB.length, 0); z.n = z.i < NB.length ? int(q.n, 0, NB[z.i].g - 1, 0) : 0; z.got = int(q.got, 0, z.i, 0); }
  if (j.les && typeof j.les == 'object') for (const k of [...LPITCH.flatMap(i => ['p_' + i, 's_' + i]), ...Object.keys(LHIT).map(i => 'h_' + i)]) if (j.les[k]) f.les[k] = 1;
  const z = j.zero || {}; f.zero.n = int(z.n, 0, 999, 0);
  if (z.p && !Array.isArray(z.m)) { const G_ = { mugyeol: [18, 40, 30, 3], bingha: [14, 24, 36, 7], seoltae: [6, 24, 14, 1], baegya: [26, 24, 14, 7], gongyu: [3, 28, 30, 14], yeongdo: [24, 22, 24, 1] }; let b = 0; for (const id in G_) if (Array.isArray(z.p[id])) b = Math.max(b, G_[id].reduce((a, g, i) => a + Math.min(1, num(z.p[id][i], 0, g, 0) / g), 0) / 4); f.zero.xp = Math.round(b * ZP.n * ZP.need * .6); f.zero.n = 0; } // 예전 흰 별 진행은 패스 점수로 바꿔 준다
  else { f.zero.xp = int(z.xp, 0, ZP.n * ZP.need, 0); f.zero.got = int(z.got, 0, Math.floor(f.zero.xp / ZP.need), 0); f.zero.m = (Array.isArray(z.m) ? z.m : []).filter((m, i, l) => ZM[m?.k] && l.findIndex(q => q?.k == m.k) == i).slice(0, 3).map(m => ({ k: m.k, n: int(m.n, 0, ZM[m.k][1] - 1, 0) })); }
  { const b = j.bag || { rz: z.pack, r3: j.rk?.p3, r4: j.rk?.p4 }; for (const k of BAG) f.bag[k] = int(b[k], 0, 9999, 0); } // 옛 저장: 패스마다 따로 있던 팩을 보관함으로 옮긴다
  if (j.club) { f.club.xp = int(j.club.xp, 0, 1e7, 0); f.club.got = int(j.club.got, 1, clLv(f.club.xp)[0], 1); } else f.club.xp = Math.min(2e4, (f.win + f.loss) * 55); // 구단 레벨이 없던 때의 경기도 쳐 준다
  for (const k in j.cx || {}) if (BY[k]) f.cx[k] = 1;
  for (const k of ['r0', 'r1', 'r2', 'r3', 'r4', 'sk0', 'sk1', 'sk2']) if (j.cdx?.[k]) f.cdx[k] = 1; for (const k in j.sks || {}) if (SKILL[k]) f.sks[k] = 1;
  f.new = (Array.isArray(j.new) ? j.new : []).filter(i => f.own[i]); f.sus = [0, 1].map(i => susOk(j.sus?.[i], f)); if (j.day && typeof j.day.d == 'string' && Array.isArray(j.day.m)) f.day = { d: j.day.d.slice(0, 10), m: j.day.m.filter(m => MISSION[m?.k]).slice(0, MISN).map(m => ({ k: m.k, n: int(m.n, 0, 999, 0), got: m.got ? 1 : 0 })), all: j.day.all ? 1 : 0 }; return f;
};
/** 도중 저장된 경기가 이어 갈 수 있는 모양인지 본다. 하나라도 어긋나면 버린다 */
/** 기록지: 모양이 안 맞으면 버린다(main.js가 남은 기록으로 다시 만든다) */
function bkOk(k, mp, pk) {
  try {
    const who = i => /^[mo]/.test(i) && !!BY[i.slice(1)], ids = l => l.filter(i => BY[i]?.k == 'p').slice(0, 14), n = v => Number.isFinite(v) ? Math.max(0, Math.min(999, v | 0)) : 0; if (!k?.b || !k.p || !Array.isArray(k.pm) || !Array.isArray(k.po)) return 0; const p = mp(k.p, who, v => pk(v, PK)), pm = ids(k.pm), po = ids(k.po); if (!pm.every(i => p['m' + i]) || !po.every(i => p['o' + i])) return 0;
    const ld = k.ld && /^[mo]$/.test(k.ld.t) && who(k.ld.w) && who(k.ld.l) ? { t: k.ld.t, w: k.ld.w, l: k.ld.l, b: who(String(k.ld.b)) ? k.ld.b : 0 } : 0;
    return { b: mp(k.b, who, v => pk(v, BK)), p, pm, po, rp: mp(k.rp, who, v => v == 'x' || who(String(v)) ? v : 0), sc: [n(k.sc?.[0]), n(k.sc?.[1])], o: Math.min(3, n(k.o)), ld, ev: (Array.isArray(k.ev) ? k.ev : []).slice(0, 80).filter(e => Array.isArray(e) && BY[e[2]]).map(e => [n(e[0]), e[1] ? 1 : 0, e[2], n(e[3]), n(e[4]), n(e[5]), String(e[6] ?? '').slice(0, 20)]) };
  } catch { return 0; }
}
function susOk(q, f) {
  try {
    const has = (id, k) => f.own[id] && BY[id].k == k, n = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, o = q.foe, up = new Set();
    if (q.v != 1 || !LEN.includes(q.len) || !n(q.inn, 1, 99) || !n(q.half, 0, 1) || !n(q.o, 0, 2) || !q.score.every(v => n(v, 0, 999)) || !n(q.bi, 0, 1e4) || !n(q.ai, 0, 1e4)) return null;
    if (q.nine.length != 9 || new Set(q.nine.map(x => x[1])).size != 9 || !q.nine.every(x => has(x[0], 'b') && POSN.includes(x[1])) || !has(q.pit[0], 'p') || !q.pen.every(x => has(x[0], 'p'))) return null;
    if (o.nine.length != 9 || new Set(o.nine.map(x => x[1])).size != 9 || !o.nine.every(x => BY[x[0]]?.k == 'b' && POSN.includes(x[1])) || !o.pl.length || !o.pl.every(x => BY[x[0]]?.k == 'p') || !n(q.fq.i, 0, o.pl.length - 1) || !n(o.tier, 0, 4) || !n(o.idx, 0, 5) || ![o.add, o.ovr, o.L].every(Number.isFinite)) return null;
    (q.half ? q.nine : o.nine).forEach(x => up.add(x[0])); if (q.bases.length != 3 || !q.bases.every(b => !b || up.has(b)) || q.line.length != 2) return null;
    if (![o.n, o.en, q.gn].every(s => typeof s == 'string' && s.length < 41) || !/^#[0-9a-f]{6}$/i.test(o.c) || o.fr && typeof o.fr != 'string') return null;
    const full = v => Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1, z = (v, b = 1e5) => Number.isFinite(v) ? Math.min(b, Math.max(-b, v)) : 0, pk = (m, ks) => Object.fromEntries(ks.map(k => [k, z(m?.[k])])), mp = (m, ok, f_) => Object.fromEntries(Object.entries(m || {}).filter(([k]) => ok(k)).map(([k, v]) => [k, f_(v)]));
    return { v: 1, len: q.len, inn: q.inn, half: q.half, o: q.o, score: q.score.slice(0, 2), line: q.line.map(l => l.slice(0, 99).map(v => v == null ? null : z(v))), bases: q.bases, bi: q.bi, ai: q.ai, lead: q.lead ? 1 : 0, focus: Math.max(0, z(q.focus, 100)), gn: q.gn, boss: !!q.boss, nine: q.nine.map(x => [x[0], x[1]]), pit: [q.pit[0], ROLE.includes(q.pit[1]) ? q.pit[1] : 'sp'], pen: q.pen.slice(0, 12).map(x => [x[0], ROLE.includes(x[1]) ? x[1] : 'rp', x[2] ? 1 : 0, full(x[3])]), n: z(q.n, 999), used: ROLE.includes(q.used) ? q.used : 0,
      ep: { ...pk(q.ep, ['wn', 'kr', 'cl', 'ph']), av: mp(q.ep?.av, k => BY[k], z) }, tot: pk(q.tot, ['so', 'h', 'hr', 's']), pts: mp(q.pts, k => BY[k], z), grow: (Array.isArray(q.grow) ? q.grow : []).filter(s => typeof s == 'string').slice(0, 30).map(s => s.slice(0, 60)), box: mp(q.box, k => BY[k.slice(1)], v => pk(v, ['ab', 'h', 'hr'])),
      ms: { p: mp(q.ms?.p, k => k == 'fast' || PITCH[k], v => pk(v, ['n', 's', 'k', 'h', 'xp'])), b: Array.from({ length: 9 }, (_, i) => mp(q.ms?.b?.[i], k => SWING[k], v => pk(v, ['h', 'x', 'hr', 'xp']))), pk: 0 }, pl: (Array.isArray(q.pl) ? q.pl : []).filter(x => has(x?.id, 'p')).slice(0, 12).map(x => ({ id: x.id, ...pk(x, ['o0', 's0', 'r0', 'o', 'so', 'r']), g: full(x.g), e: full(x.e) })), fq: { i: q.fq.i, ...pk(q.fq, ['n', 'r', 'ri', 'o0']) }, bk: bkOk(q.bk, mp, pk),
      foe: { tier: o.tier, idx: o.idx, fr: o.fr || 0, n: o.n, en: o.en, c: o.c, add: z(o.add, 60), ovr: z(o.ovr, 200), L: z(o.L, 9), ace: o.pl[0][0], nine: o.nine.map(x => [x[0], x[1]]), adds: o.adds ? mp(o.adds, k => BY[k], v => z(v, 60)) : 0, pl: o.pl.slice(0, 6).map(x => [x[0], z(x[1], 60)]) } };
  } catch { return null; }
}
/** 저장 형식이 바뀌어도 '그대로인 기록'임을 알아보게, 읽은 그대로의 지문을 남겨 둔다 */
export let was = ''; 
export function loadSave() { try { const j = localStorage.getItem(KEY); if (j) { const o = JSON.parse(j); S = sane(o); was = sig(o); } } catch { } for (const id in S.own) fill(id); today(); return S; }
/** 저장할 때마다 불린다. 계정 저장(cloud.js)이 여기에 붙는다 */
export const onSave = { f: null };
export const store = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { } };
export function save() { store(); onSave.f?.(); }
/** 계정 저장이 쓰는 것들: 원본, 갈아 끼우기, 처음으로, 한 번이라도 놀았는지, 진척도 지문(소리·정렬·오늘의 미션 목록 같은 건 뺀다) */
export const raw = () => JSON.stringify(S);
export function adopt(j) { const o = JSON.parse(j); S = sane(o); was = sig(o); for (const id in S.own) fill(id); store(); today(); }
export function reset() { S = fresh(); for (const id in S.own) fill(id); today(); }
/** 첫 타자도 안 끝난 경기는 진행한 걸로 치지 않는다 */
const live = q => q && (q.inn > 1 || q.half || q.o || q.bi || q.ai) ? q : null;
export const touched = () => S.win + S.loss + S.pulls + S.der.n > 0 || S.zero.xp > 0 || S.rk.xp > 0 || Object.keys(S.les).length > 0 || Object.keys(S.own).length > START.length || S.sus.some(live);
export const sig = j => { const { q, snd, mus, seen, sort, rev, hold, inn, day, new: _n, gfree, der, nb, pp, safe, ...z } = j, t = JSON.stringify({ ...z, ...pp ? { pp } : {}, ...safe ? { safe } : {}, ...nb?.i || nb?.n ? { nb } : {}, der: [der?.b || 0, der?.n || 0], sus: (z.sus || []).map(live) }); let h = 5381; for (let i = 0; i < t.length; i++) h = Math.imul(h, 33) ^ t.charCodeAt(i); return (h >>> 0) + '.' + t.length; };
export const exportCode = () => btoa(unescape(encodeURIComponent(JSON.stringify(S))));
export function importCode(t) { S = sane(JSON.parse(decodeURIComponent(escape(atob(t.trim()))))); today(); save(); }

// ---- 카드 → 경기에서 쓰는 선수
/** 강화 홀수 번에 앞쪽, 짝수 번에 뒤쪽 능력치가 1씩. 두 번에 전체가 1 오르니 강화 한 번은 전력 0.5다. 각성은 wup */
export const GROW = { p: [[0, 1], [2, 3]], b: [[0, 1], [2, 3, 4]] };
export const upIdx = (k, e) => GROW[k][e % 2 ? 0 : 1];
export const grown = id => { const o = S.own[id], e = o?.e || 0, k = BY[id].k, w = wup(BY[id].r, o?.a || 0); return BY[id].st.map((v, i) => v + w + (GROW[k][0].includes(i) ? Math.ceil(e / 2) : Math.floor(e / 2))); };
export const stats = id => { const v = grown(id), k = STK[BY[id].k]; for (const s of S.own[id]?.sk || []) if (SKILL[s] && flat(SKILL[s])) for (const f in SKILL[s].fx) { const i = k.indexOf(f); if (i >= 0) v[i] += SKILL[s].fx[f]; } return v; };
export const ovrOf = st => Math.round(st.reduce((a, b) => a + b, 0) / st.length), ovr = id => ovrOf(stats(id));
export const CV = 5.2; const cv = v => Math.max(0, (v - 44) / CV);
export const skMap = o => Object.fromEntries((o?.sk || []).filter(k => SKILL[k]).map(k => [k, 1]));
function build(b, st, m, sk) {
  const o = { ...b, name: b.sn, desc: descOf(b), sk, raw: st }; if (b.k == 'p') return { ...o, vel: cv(st[0]), ctl: cv(st[1]), brk: cv(st[2]), sta: cv(st[3]), fbk: m.fast, br: Object.fromEntries(Object.entries(m).filter(([k]) => k != 'fast')) };
  return { ...o, con: cv(st[0]), pow: cv(st[1]), eye: cv(st[2]), spd: st[3], fld: st[4], sw: m, st: b.sw };
}
export const mine = id => build(BY[id], stats(id), S.own[id].m, skMap(S.own[id]));
export const foeSt = (b, add = 0) => b.st.map(v => Math.round(v + add));
export const foe = (b, add = 0) => build(b, foeSt(b, add), Object.fromEntries((b.k == 'p' ? ['fast', ...b.br] : ['contact', 'upper', 'down']).map(k => [k, z0()])), {});
const INF = ['1B', '2B', 'SS', '3B'], OUT = ['LF', 'CF', 'RF'];
/** 자기 자리가 아니면 수비 감점 */
export const fit = (id, pos) => { const p = BY[id].pos; return pos == 'DH' || p == pos ? 0 : INF.includes(p) && INF.includes(pos) || OUT.includes(p) && OUT.includes(pos) ? -10 : -22; };
/** 투수진: 선발 여섯 칸과 불펜 여섯 칸. 불펜은 칸마다 중간계투와 마무리를 고른다(br 1이 마무리) */
export const spOn = () => S.sp.filter(Boolean), pens = () => S.bp.map((id, i) => [id, S.br[i] ? 'cp' : 'rp']).filter(x => x[0]), staff = () => [...new Set([...spOn(), ...S.bp.filter(Boolean)])];
/** 맡은 일의 효과(능력치)와 공 하나에 닳는 체력의 배수. 우리 팀도 상대 팀도 같다 */
export const RFX = { rp: { vel: 5, brk: 5 }, cp: { vel: 4, ctl: 4 } }, DRAIN = { rp: 2 };
/** 쉰 날(경기 수)만큼 던지고 난 피로가 남는 비율: 하루 40%, 이틀 70%, 사흘 90%, 나흘이면 다 회복 */
export const REST = [1, .6, .3, .1, 0];
/** 지금 체력 0~1. S.fat[id] = [던지고 잃은 만큼, 쉰 날] */
export const stam = id => { const f = S.fat[id]; return f ? 1 - f[0] * REST[f[1]] : 1; }, stamD = id => { const f = S.fat[id]; return f ? REST.length - 1 - f[1] : 0; };
/** 한 경기가 끝났다: 모두 하루 쉬고, 오늘 던진 투수(arms [id, 남은 체력])는 거기서부터 하루를 쉰다 */
function restDay(arms = []) { const now = arms.map(([id, e]) => [id, Math.min(e, stam(id))]); for (const id in S.fat) if (++S.fat[id][1] >= REST.length - 1) delete S.fat[id]; for (const [id, e] of now) if (S.own[id] && e < .995) S.fat[id] = [Math.round((1 - e) * 1e3) / 1e3, 1]; }
/** 오늘의 선발. 경기를 치를 때마다 다음 차례로 넘어간다 */
export const starter = () => { const l = spOn(); return l[S.ri % l.length]; };
/** 투수가 지금 맡은 자리: ['sp'|'bp', 칸] */
export const roleOf = id => { let i = S.sp.indexOf(id); if (i >= 0) return ['sp', i]; i = S.bp.indexOf(id); return i >= 0 ? ['bp', i] : null; };
export const roleN = (r, long) => r ? r[0] == 'sp' ? (long ? `${r[1] + 1}선발` : '선발') : r[0] == 'cp' || r[0] == 'bp' && S.br[r[1]] ? '마무리' : long ? '중간계투' : '계투' : '';
/** 자리에 투수를 넣는다. 다른 자리에 있던 투수면 둘이 바뀌고, 선발을 빈 선발 칸에 또 넣으면 한 번 더 돈다. id가 없으면 비운다 */
export function putP([k, i], id) {
  const l = S[k], old = l[i], done = () => { save(); return true; }; if (old == id) return true; const at = id && roleOf(id); if (k == 'sp' && !id && spOn().length < 2) return false;
  if (at?.[0] == 'sp' && k == 'bp') { if (!old && !S.sp.some(q => q && q != id)) return false; let put = old; S.sp = S.sp.map(q => q == id ? [put, put = null][0] : q); } else if (at && (at[0] != 'sp' || old)) S[at[0]][at[1]] = at[0] == 'bp' && S.sp.some((q, j) => q == old && !(k == 'sp' && j == i)) ? null : old || null; l[i] = id || null; return done();
}
/** 투수에게 역할을 준다: 'sp' 선발, 'rp' 계투, 'cp' 마무리, null 쉬게 한다. 못 하면 까닭을 돌려준다. 오늘 선발은 그대로 남는다 */
export function setRole(id, k) {
  const at = roleOf(id), now = at ? at[0] == 'sp' ? 'sp' : S.br[at[1]] ? 'cp' : 'rp' : null, day = starter(); if (now == k) return ''; if (now == 'sp' && spOn().filter(q => q != id).length < 1) return '선발은 한 명 이상 있어야 해.';
  if (k == 'sp' && spOn().length >= 6) return '선발이 꽉 찼어. 한 명을 먼저 빼 줘.'; if (k && k != 'sp' && at?.[0] != 'bp' && !S.bp.includes(null)) return '불펜이 꽉 찼어. 한 명을 먼저 빼 줘.';
  if (at?.[0] == 'bp' && k && k != 'sp') S.br[at[1]] = +(k == 'cp'); else { S.sp = S.sp.map(q => q == id ? null : q); S.bp = S.bp.map(q => q == id ? null : q); if (k == 'sp') S.sp = [...S.sp.filter(Boolean), id]; else if (k) { const i = S.bp.indexOf(null); S.bp[i] = id; S.br[i] = +(k == 'cp'); } }
  order(day); return '';
}
/** 선발 순서를 한 칸 옮긴다. d: -1 앞으로, 1 뒤로 */
export function moveSp(id, d) { const l = S.sp.filter(Boolean), i = l.indexOf(id), j = i + d, day = starter(); if (i < 0 || j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; S.sp = l; order(day); }
/** 오늘 던질 선발을 고른다. 다음 날부터는 그다음 순서로 이어진다 */
export function setDay(id) { if (S.sp.includes(id)) order(id); }
/** 선발을 앞에서부터 채우고, 오늘 던질 투수는 바뀌지 않게 한다 */
function order(day) { const l = S.sp.filter(Boolean), i = l.indexOf(day), n = Math.max(0, i < 0 ? S.ri % l.length : i); S.sp = [0, 1, 2, 3, 4, 5].map(q => l[q] || null); S.ri = n; save(); }
/** 불펜 한 칸의 역할을 바꾼다 */
export function flipR(i) { S.br[i] = S.br[i] ? 0 : 1; save(); }
/** 투수진 평균: 강한 순서로 n명까지. 자리가 모자라면 40으로 친다 */
const avg = (l, n, need) => { const v = [...new Set(l)].map(ovr).sort((a, b) => b - a).slice(0, n); return (v.reduce((a, b) => a + b, 0) + Math.max(0, need - v.length) * 40) / Math.max(need, v.length); };
export const teamOvr = () => Math.round((avg(spOn(), 4, 4) * 2 + avg(S.bp.filter(Boolean), 3, 1) + S.nine.reduce((a, [i, p]) => a + ovr(i) + fit(i, p) / 5, 0)) / 12);
/** 강한 순서로 선발 넷(나흘씩 쉴 수 있는 수), 마무리, 중간계투. 마무리 칸 수는 고른 대로 둔다 */
export function autoPit() { const l = Object.keys(S.own).filter(i => BY[i].k == 'p').sort((a, b) => ovr(b) - ovr(a)); S.sp = [0, 1, 2, 3, 4, 5].map(i => i < 4 && l.length > (i ? 1 : 0) ? l.shift() || null : null); S.bp = [null, null, null, null, null, null]; for (const r of [1, 0]) S.br.forEach((v, i) => { if (v == r) S.bp[i] = l.shift() || null; }); save(); }
export function autoLine() {
  const bs = Object.keys(S.own).filter(i => BY[i].k == 'b'), nine = [];
  // 자리마다 최선을 넣고, 바꿔서 더 좋아지는 동안 계속 교환
  const v = (i, pos) => ovr(i) + fit(i, pos) * .9 + (pos != 'DH' ? (stats(i)[4] + fldSk(i, pos) - 50) * .1 : (stats(i)[1] - 50) * .1), all = bs.slice().sort((a, b) => ovr(b) - ovr(a)); while (all.length < 9) return;
  for (let go = 1; go;) { go = 0; for (let x = 0; x < 9; x++) for (let y = x + 1; y < all.length; y++) { const g = v(all[y], POSN[x]) + (y < 9 ? v(all[x], POSN[y]) : 0) - v(all[x], POSN[x]) - (y < 9 ? v(all[y], POSN[y]) : 0); if (g > .01) { [all[x], all[y]] = [all[y], all[x]]; go = 1; } } }
  POSN.forEach((p, x) => nine.push([all[x], p]));
  const s = i => stats(i), rest = [...nine], take = f => rest.splice(rest.indexOf([...rest].sort((a, b) => f(s(b[0])) - f(s(a[0])))[0]), 1)[0], o = {}; // 1번 출루와 발, 3~5번 장타
  o[3] = take(x => x[1] * 1.3 + x[0]); o[2] = take(x => x[0] + x[1]); o[0] = take(x => x[3] + x[0] + x[2] * .5); o[1] = take(x => x[0] + x[2]); o[4] = take(x => x[1]); for (let i = 5; i < 9; i++) o[i] = take(x => x[0] + x[1]);
  S.nine = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => o[i]); save();
}

// ---- 강화, 스킬, 스카우트
/** 강화는 +10까지, 제로 카드만 +12까지. 제로는 코인이 한 할 더 든다 */
export const emax = id => BY[id]?.r == 4 ? 12 : 10;
export const RATE = [1, 1, 1, .9, .8, .7, .6, .5, .4, .3, .25, .2];
export const upCost = (e, z = 0) => ({ coin: Math.round((80 + e * 60 + e * e * 14) * (z ? 1.1 : 1) / 10) * 10, stone: 1 + e });
export const upRate = o => Math.min(1, RATE[o.e] + o.f);
/** +4까지는 실패해도 그대로. 그 뒤로는 이 확률로 한 단계 떨어진다. 실패하면 다음 성공 확률은 오른다 */
export const DROP = [0, 0, 0, 0, .2, .25, .3, .35, .4, .5, .5, .5];
/** 강화 보호권을 쓸 수 있는가: 떨어질 수 있는 단계에서만 */
export const canSafe = id => S.safe > 0 && S.own[id].e < emax(id) && DROP[S.own[id].e] > 0;
/** 1 성공, 0 실패, -1 실패하고 하락, null 재료 부족. safe: 보호권 한 장을 써서 이번에는 떨어지지 않는다. 성공해도 돌려받지 않는다 */
export function enhance(id, safe) { const o = S.own[id], c = upCost(o.e, BY[id].r == 4); if (o.e >= emax(id) || S.coin < c.coin || S.stone < c.stone) return null; safe = safe && canSafe(id); if (safe) S.safe--; S.coin -= c.coin; S.stone -= c.stone; const ok = Math.random() < upRate(o); let r = 1; if (ok) { o.e++; o.f = 0; o.pk = Math.max(o.pk || 0, o.e); fill(id); } else { o.f = Math.min(1, o.f + .12); r = 0; if (Math.random() < DROP[o.e] && !safe) { o.pk = Math.max(o.pk || 0, o.e); o.e--; r = -1; } } count('up', 1); save(); return r; }
/** 스킬 칸: 처음 1칸, +3에 2칸, +6에 3칸. 한 번 열리면 단계가 떨어져도 그대로다. pk: 가장 높이 오른 단계 */
export const SLOT = [0, 3, 6], slots = (o, p = Math.max(o.e, o.pk || 0)) => SLOT.filter(v => p >= v).length;
/** 열린 칸이 비어 있으면 스킬을 하나 뽑아 채운다. 제로 카드의 첫 칸은 정해져 있다 */
function fill(id, o = S.own[id], st = S) { while (o.sk.length < slots(o)) o.sk.push(!o.sk.length && BY[id].ep || roll1(id, o.sk)); for (const k of o.sk) st.sks[k] = 1; }
const add = id => { S.own[id] = card(id); S.own[id].o = ++S.seq; fill(id); S.new.push(id); };
/** 스킬 변경권 한 장: 열린 칸을 모두 다시 뽑는다. 제로 카드는 첫 칸을 잠글 수 있다 */
export const rerollN = id => S.own[id].sk.length - (S.own[id].lk ? 1 : 0);
export function reroll(id) { const o = S.own[id]; if (S.swap < 1 || rerollN(id) < 1) return null; S.swap--; const old = [...o.sk], keep = o.lk ? 1 : 0, l = old.slice(0, keep); while (l.length < old.length) l.push(roll1(id, l)); o.sk = l; fill(id); count('skill', 1); save(); return { old, now: [...l], keep }; }
export const ODDS = [50, 35, 12, 3];
/** 고급 스카우트: 1★이 없고 아주 드물게 제로. 한 장은 24시간마다 무료 */
export const GODDS = [0, 56.5, 35, 8, .5], GDAY = 864e5, GTIX = 4;
/** 확정 자리: n번을 채우면 처음부터 다시 돈다. 도중에 높은 등급이 나와도 줄은 그대로다. s 그 등급 이상, 나머지는 얹어 주는 것 */
export const PIT = { k: 'pity', n: 40, at: { 10: { s: 2 }, 20: { s: 2 }, 30: { s: 2 }, 40: { s: 3 } } }, GPIT = { k: 'gp', n: 60, at: { 10: { s: 3 }, 20: { s: 3 }, 30: { swap: 2 }, 40: { s: 3 }, 50: { s: 3 }, 60: { rz: 1 } } };
/** 픽업: 확률은 고급과 같고, 제로가 나오면 일곱 몫 가운데 둘이 이번 주 선수 몫이다. 60번째는 반드시 그 선수. 센 횟수는 주가 바뀌어도 이어진다 */
export const PPIT = { k: 'pp', n: 60, at: { ...GPIT.at, 30: { safe: 3 }, 60: { id: 1 } } };
const WEEK = 6048e5, WK0 = Date.UTC(2026, 11, 27, 15), wkN = () => Math.floor((Date.now() - WK0) / WEEK);
/** 이번 주 픽업 선수. 월요일 0시(한국)에 바뀌고, 여섯 주면 여섯 명이 한 번씩 돈다 */
export const pickId = (n = wkN()) => { const z = POOL.filter(p => p.r == 4), m = z.length; return z[((n * 5 + 2) % m + m) % m].id; }, pickLeft = () => WK0 + (wkN() + 1) * WEEK - Date.now();
export const gLeft = () => Math.max(0, Math.min(GDAY, S.gfree + GDAY - Date.now()));
/** 값: 고급 티켓이 모자라면 일반 티켓 4장이 한 장 몫 */
export const gCost = n => { if (n == 1 && !gLeft()) return {}; const a = Math.min(S.gt, n), r = {}; if (a) r.gt = a; if (n > a) r.tix = (n - a) * GTIX; return r; };
const STONE = [2, 4, 10, 30, 60], pickR = r => { const l = POOL.filter(p => p.r == r); return l[(Math.random() * l.length) | 0].id; };
/** 카드 한 장을 넣는다: 처음이면 영입, 있으면 각성에 한 장 보탠다. 5각이면 강화석 */
function gain(id) { const r = BY[id].r, res = { id, r }; if (!S.own[id]) { add(id); res.isNew = 1; } else if (S.own[id].a < 5) { const o = S.own[id], n = WAKE[o.a]; o.w = (o.w || 0) + 1; if (o.w >= n) { o.w = 0; res.wake = ++o.a; } else res.part = [o.w, n]; } else { res.stone = STONE[r]; S.stone += res.stone; } return res; }
/** 섞은 뒤에도 같은 선수끼리는 먼저 뒤집는 카드가 NEW, 그다음부터 각성이 한 장씩 쌓이는 순서가 되게 */
function mixUp(out) {
  const by = {}; for (const { id, r, ...x } of out) (by[id] ??= []).push(x); for (let i = out.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0;[out[i], out[j]] = [out[j], out[i]]; }
  out.forEach((o, i) => { out[i] = { id: o.id, r: o.r, ...by[o.id].shift() }; }); return out;
}
/** 제로 가운데 픽업 선수는 두 몫 */
const pickUp = up => { const l = [...POOL.filter(p => p.r == 4).map(p => p.id), up]; return l[(Math.random() * l.length) | 0]; };
const roll = odds => { let r = Math.random() * 100, k = 0; while (k < odds.length - 1 && (r -= odds[k]) >= 0) k++; return k; };
/** n장을 뽑으며 확정 자리를 지난다. 돌려준 목록의 got: 자리에서 얹어 받은 것 */
function pull(n, odds, P, up) {
  const out = [], got = {}; for (let i = 0; i < n; i++) { let k = roll(odds); const q = P.at[++S[P.k]]; S.pulls++; if (S[P.k] >= P.n) S[P.k] = 0; if (q?.id) { out.push(gain(up)); continue; } if (q) { if (q.s != null) k = Math.max(k, q.s); else for (const r in q) got[r] = (got[r] || 0) + q[r]; } out.push(gain(k == 4 && up ? pickUp(up) : pickR(k))); }
  give(got); count('scout', n); mixUp(out); out.got = got; save(); return out;
}
export function scout(n) { if (S.free10 && n == 10) S.free10 = 0; else { if (S.tix < n) return null; S.tix -= n; } return pull(n, ODDS, PIT); }
export function scoutG(n) { const c = gCost(n), free = !Object.keys(c).length; if ((c.gt || 0) > S.gt || (c.tix || 0) > S.tix) return null; if (free) S.gfree = Date.now(); for (const k in c) S[k] -= c[k]; return pull(n, GODDS, GPIT); }
/** 픽업 영입. 무료 한 장은 고급에만 있다 */
export const pCost = n => { const a = Math.min(S.gt, n), r = {}; if (a) r.gt = a; if (n > a) r.tix = (n - a) * GTIX; return r; };
export function scoutP(n) { const c = pCost(n), id = pickId(); if ((c.tix || 0) > S.tix) return null; for (const k in c) S[k] -= c[k]; return pull(n, GODDS, PPIT, id); }
/** 보관함의 팩을 연다. 고르는 팩은 고른 선수 id를 같이 준다 */
export function openBag(k, id) { if (!(S.bag[k] > 0)) return null; const r = pkR(k); if (k[0] == 'c' && BY[id]?.r != r) return null; S.bag[k]--; const c = gain(k[0] == 'c' ? id : pickR(r)); save(); return c; }
export const bagN = () => BAG.reduce((a, k) => a + S.bag[k], 0);

// ---- 일일 미션
export const MISN = 8, MISSION = {
  so: { n: '삼진 잡기', g: 3, u: '개', r: { tix: 1, coin: 100 } }, hit: { n: '안타 치기', g: 4, u: '개', r: { tix: 1, coin: 100 } }, rel: { n: '완벽한 릴리스', g: 8, u: '번', r: { tix: 1, stone: 2 } }, combo: { n: '볼배합 2콤보 이상', g: 5, u: '번', r: { tix: 1, stone: 2 } },
  hr: { n: '홈런 치기', g: 1, u: '개', r: { tix: 2 } }, up: { n: '선수 강화 시도', g: 2, u: '번', r: { tix: 1, coin: 150 } }, win: { n: '경기 승리', g: 1, u: '번', r: { tix: 2 } }, cmd: { n: '커맨드 S로 던지기', g: 6, u: '번', r: { tix: 1, coin: 100 } }, play: { n: '경기 마치기', g: 2, u: '번', r: { tix: 2 } }, solid: { n: '정타 만들기', g: 4, u: '번', r: { tix: 1, stone: 2 } },
  out: { n: '수비로 아웃 잡기', g: 6, u: '개', r: { tix: 1, coin: 100 } }, run: { n: '득점 올리기', g: 4, u: '점', r: { tix: 1, coin: 100 } }, scout: { n: '선수 영입', g: 5, u: '번', r: { tix: 1, coin: 100 } }, skill: { n: '스킬 바꾸기', g: 1, u: '번', r: { tix: 1, stone: 3 } }
};
export const ALLR = { tix: 3, coin: 500, swap: 1 };
export const dkey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** 오늘의 미션 여덟 개. 승리와 경기 마치기는 늘 있고 나머지는 날짜로 정한다. 모자라게 저장돼 있으면 하던 것은 두고 채운다 */
export function today() { zFill(); const d = dkey(); if (S.day?.d == d && S.day.m.length == MISN) return S.day; let s = [...d].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7) >>> 0; const o = S.day?.d == d ? S.day.m : [], m = [...o.map(x => x.k)]; for (const k of ['win', 'play']) if (!m.includes(k)) m.push(k); const l = Object.keys(MISSION).filter(k => !m.includes(k)); while (m.length < MISN) { s = (s * 1103515245 + 12345) >>> 0; m.push(l.splice((s >>> 8) % l.length, 1)[0]); } S.day = { d, m: m.map((k, i) => o[i] || { k, n: 0, got: 0 }), all: S.day?.d == d ? S.day.all : 0 }; save(); return S.day; }
export const doneCb = { f: null };
/** pass가 0이면 일일 미션만 센다(연습 경기는 제로패스를 올리지 않는다) */
/** 첫 시작 연출 중에는 미션이 오르지 않게 막아 둔다 */
/** v: 시작 연출, f: 친선 경기와 실시간 대전. 켜져 있으면 미션이 오르지 않는다 */
export const mute = { v: 0, f: 0 };
export function count(k, n = 1, pass = 1) { if (mute.v || mute.f) return; nbCount(k, n); if (pass) zeroCount(k, n); const m = today().m.find(x => x.k == k); if (!m) return; const g = MISSION[k].g, was = m.n; m.n = Math.min(g, m.n + n); if (was < g && m.n >= g) doneCb.f?.(k); }
export const give = r => { for (const k in r) if (k in S.bag) S.bag[k] += r[k]; else S[k] += r[k]; };
export function claim(k) { const m = S.day.m.find(x => x.k == k); if (!m || m.got || m.n < MISSION[k].g) return null; m.got = 1; give(MISSION[k].r); zAdd(ZP.day); clAdd(CL.mis); save(); return MISSION[k].r; }
export function claimAll() { if (S.day.all || !S.day.m.every(m => m.got)) return null; S.day.all = 1; give(ALLR); zAdd(ZP.all); save(); return ALLR; }
export const claimable = () => S.day.m.filter(m => !m.got && m.n >= MISSION[m.k].g).length + (!S.day.all && S.day.m.every(m => m.got) ? 1 : 0);

// ---- 리그 진행
export const nextIdx = () => S.lg.ps ? S.lg.ps.f[S.lg.ps.r] : sched()[Math.min(LGN - 1, S.lg.res.length)];
export const nextOpp = () => oppTeam(S.lg.tier, nextIdx(), S.lg.ps?.r == 2 ? 1 : 0, S.lg.ps ? S.lg.ps.w + S.lg.ps.l : 0);
/** 지금 치를 경기의 이름 */
export const gameN = () => { const p = S.lg.ps; return p ? PSN[p.r] + (PNEED[p.r] > 1 ? ` ${p.w + p.l + 1}차전` : '') : `${S.lg.res.length + 1}차전`; };
/** 정규 시즌 순위 보상, 가을야구 라운드 보상 */
export const RKR = [{ coin: 1000, tix: 3, gt: 1 }, { coin: 800, tix: 2 }, { coin: 600, tix: 2 }, { coin: 400, tix: 1 }], ADVR = { coin: 400, tix: 1, stone: 5 }, OUTR = { coin: 300, stone: 5 };
export const upR = t => ({ coin: 1000 + t * 500, tix: 5, gt: 2, stone: 10 + t * 5, swap: 2 });
/** 긴 경기는 기본 보상이 커진다. 삼진·안타 몫은 원래 많이 쌓이니 그대로 둔다 */
const longer = (r, len) => { const k = BONUS[len]; if (k) for (const q in k) if (r[q]) r[q] = Math.round(r[q] * k[q]); return r; };
/** 친선 경기 결산: 받은 팀과의 전적만 남긴다. 보상·미션·구단 점수·지원 패스가 없고, 우리 투수진의 체력과 등판 순서도 그대로다 */
export function reportFr(win, code) { const x = S.fr.find(q => q.c == code); if (x) x[win ? 'w' : 'l']++; save(); return { r: {}, rk: null, cl: null, ev: null, fr: 1 }; }
/** 경기 결과 반영 → 보상과 리그 변화. ev: fall 가을야구 진출, out 순위 밖, adv 다음 라운드, mid 시리즈 진행 중, fail 탈락, up 승격, champ 월드 챔피언 */
/** quit: 경기를 포기하면 진 것으로 치고 경기 보상은 없다 */
export function report(win, st, quit = 0) {
  const lg = S.lg, t = lg.tier, r = longer({ coin: (win ? 260 : 110) + t * (win ? 90 : 35), stone: win ? 2 + t : 1, tix: win ? 1 : 0 }, st.len), out = { r, ev: null }; r.coin += st.so * 12 + st.h * 12 + st.hr * 40; if (quit) out.r = {}; S.ri = (S.ri + 1) % spOn().length; restDay(st.arms); if (!quit) count('play'); if (win) { count('win'); if (!st.ra) count('clean'); S.win++; } else S.loss++;
  const p = lg.ps, end = () => { lg.ps = null; lg.res = []; lg.season++; };
  if (p) {
    p[win ? 'w' : 'l']++; out.ps = { ...p }; const n = PNEED[p.r];
    if (p.w >= n) { if (p.r == 2) { const c = t == 4; out.ev = c ? 'champ' : 'up'; out.bonus = upR(t); if (c) lg.champ++; else lg.tier++; lg.best = Math.max(lg.best, lg.tier); end(); } else { out.ev = 'adv'; out.bonus = ADVR; p.r++; p.w = p.l = 0; } }
    else if (p.l >= n) { out.ev = 'fail'; out.bonus = OUTR; end(); } else out.ev = 'mid';
  } else { lg.res.push(win ? 1 : -1); if (lg.res.length >= LGN) { const k = myRank(); out.rank = k; if (k <= CUT) { lg.ps = psMake(k); out.ev = 'fall'; out.bonus = RKR[k - 1]; } else { out.ev = 'out'; out.bonus = OUTR; end(); } } }
  if (out.bonus) give(out.bonus); give(out.r); if (!quit) { out.rk = rkGame(win, st.len); out.cl = clGame(win, st.len); } save(); return out;
}

/** 숙련도 추가. 벽 앞에서는 경험치가 가득 찬 채 멈춘다 */
export function addXp(kind, s, n) {
  s.xp += n; let up = 0;
  while (s.lv < MAXLV && s.xp >= need(s.lv)) { if (wall(kind, s.lv) && s.open < s.lv) { s.xp = need(s.lv); break; } s.xp -= need(s.lv); s.lv++; up++; }
  if (s.lv >= MAXLV) s.xp = 0; return up;
}
export function tryWall(kind, s, m) { const w = wall(kind, s.lv); if (w && s.open < s.lv && s.xp >= need(s.lv) && w[1](m)) { s.open = s.lv; addXp(kind, s, 0); return true; } return false; }

/** 목록 정렬: 0 전력, 1 이름, 2 획득. 같은 버튼을 다시 누르면 뒤집힌다 */
export const SORT = ['전력순', '이름순', '획득순'];
export function sortIds(l, by = S.sort, rev = S.rev, bonus = () => 0) { const v = id => ovr(id) + bonus(id), n = (a, b) => BY[a].n.localeCompare(BY[b].n, 'ko'), f = [(a, b) => v(b) - v(a) || BY[b].r - BY[a].r || n(a, b), n, (a, b) => (S.own[b]?.o || 0) - (S.own[a]?.o || 0) || n(a, b)][by], r = [...l].sort(f); return rev ? r.reverse() : r; }

// ---- 뉴 제로패스: 미션을 깰 때마다 오르고, 스무 단계를 다 채우면 제로 랜덤팩 하나. 한 바퀴로 끝난다
export const ZP = { n: 20, need: 40, day: 15, all: 25, side: 15 };
export const ZPR = [{ tix: 1 }, { stone: 5 }, { tix: 1 }, { coin: 600 }, { swap: 1 }, { tix: 2 }, { swap: 1 }, { coin: 800 }, { tix: 2 }, { swap: 2 }, { stone: 12 }, { tix: 2 }, { coin: 1200 }, { swap: 1 }, { tix: 2 }, { stone: 15 }, { swap: 2 }, { tix: 5 }, { stone: 25 }, { rz: 1 }];
const ZM = { so: ['삼진 잡기', 9, '개'], rel: ['완벽한 릴리스', 20, '번'], cmd: ['커맨드 S로 던지기', 16, '번'], clean: ['무실점 승리', 1, '번'], combo: ['볼배합 2콤보 이상', 12, '번'], hr: ['홈런 치기', 2, '개'], solid: ['정타 만들기', 10, '번'], hit: ['안타 치기', 12, '개'], win: ['경기 승리', 2, '번'], run: ['득점 올리기', 8, '점'], out: ['수비로 아웃 잡기', 12, '개'], up: ['선수 강화 시도', 5, '번'] };
export const zmOf = m => ({ n: ZM[m.k][0], g: ZM[m.k][1], u: ZM[m.k][2] });
/** 팩까지 받아 끝낸 패스. 두 바퀴째를 돌던 저장은 이미 오른 단계의 보상만 마저 받을 수 있다 */
export const zDone = () => S.zero.n > 0;
export const zLv = () => Math.min(ZP.n, Math.floor(S.zero.xp / ZP.need)), zIn = () => zDone() || zLv() >= ZP.n ? 1 : S.zero.xp % ZP.need / ZP.need;
/** 아직 받지 않은 단계 수 */
export const zWait = () => zLv() - S.zero.got;
export const zUp = { f: null, m: null };
function zNew(skip = []) { const h = new Set([...S.zero.m.map(m => m.k), ...skip]), l = Object.keys(ZM).filter(k => !h.has(k)); return { k: l[(Math.random() * l.length) | 0], n: 0 }; }
const zFill = () => { while (S.zero.m.length < 3) S.zero.m.push(zNew()); };
export function zAdd(n) { if (zDone()) return; const a = zLv(); S.zero.xp = Math.min(ZP.n * ZP.need, S.zero.xp + n); const b = zLv(); if (b > a) zUp.f?.(b); }
function zeroCount(k, n) { if (zDone()) return; zFill(); S.zero.m.forEach((m, i) => { if (m.k != k) return; const g = ZM[k][1]; m.n = Math.min(g, m.n + n); if (m.n < g) return; zUp.m?.(ZM[k][0]); S.zero.m[i] = zNew([k]); zAdd(ZP.side); }); }
/** 밀린 단계 보상을 한꺼번에 받는다. 스무 번째는 팩으로 남고 패스는 거기서 끝난다 */
export function zTake() { const b = zLv(), r = {}; if (b <= S.zero.got) return null; for (let i = S.zero.got; i < b; i++) for (const k in ZPR[i]) r[k] = (r[k] || 0) + ZPR[i][k]; S.zero.got = b; give(r); if (r.rz) S.zero.n++; save(); return r; }

// ---- 입문자 패스: 열 단계를 순서대로 하나씩. 앞 단계를 깨야 다음 단계가 세어진다
/** k 세는 것, n 할 일, g 몇 번, u 단위, s 하는 법 한 줄, c 커맨드 그림, go 바로 가는 곳, r 보상 */
export const NB = [
  { k: 'scout', n: '선수 영입', g: 10, u: '명', s: '첫 10회는 무료다. 새 선수로 팀을 채운다.', go: 'scout', b: '영입하러 가기', r: { coin: 500 } },
  { k: 'line', n: '라인업 채우기', g: 1, u: '번', s: '자동으로 채우기를 누르면 강한 선수부터 들어간다.', go: 'line', b: '라인업 열기', r: { tix: 1 } },
  { k: 'solid', n: '정타 만들기', g: 3, u: '번', s: '← 를 누르고 기다렸다가 → 다음 A.', c: ['4!', 6, 'A'], go: 'bat', b: '타격 연습', r: { stone: 5 } },
  { k: 'pitch', n: '커맨드로 던지기', g: 5, u: '번', s: '방향을 굴리고 A. 원이 겹칠 때 다시 A.', c: [2, 3, 6, 'A', 'A'], go: 'pit', b: '투구 연습', r: { stone: 5 } },
  { k: 'play', n: '첫 경기 마치기', g: 1, u: '번', s: '한 이닝이면 끝난다. 져도 깬 것으로 친다.', go: 'vs', b: '경기 하기', r: { r3: 1 } },
  { k: 'up', n: '선수 강화', g: 2, u: '번', s: '코인과 강화석으로 능력치를 올린다.', go: 'team', b: '강화하러 가기', r: { coin: 600 } },
  { k: 'dhr', n: '홈런더비 홈런', g: 3, u: '개', s: '치기 좋은 공만 온다. 마음껏 넘긴다.', go: 'derby', b: '더비 입장', r: { tix: 3 } },
  { k: 'so', n: '삼진 잡기', g: 1, u: '개', s: '투 스트라이크를 잡고 변화구를 던진다.', go: 'vs', b: '경기 하기', r: { swap: 1 } },
  { k: 'combo', n: '볼배합 2콤보', g: 2, u: '번', s: '앞 공과 구종도 높이도 다르게 던진다.', go: 'vs', b: '경기 하기', r: { tix: 3 } },
  { k: 'win', n: '경기 승리', g: 1, u: '번', s: '배운 걸 다 써서 이긴다.', go: 'vs', b: '경기 하기', r: { r4: 1 } }
];
export const nbUp = { f: null };
/** 지금 할 미션. 다 깼으면 null */
export const nbNow = () => NB[S.nb.i] || null, nbWait = () => S.nb.i - S.nb.got, nbEnd = () => S.nb.got >= NB.length;
function nbCount(k, n) { const z = S.nb, q = NB[z.i]; if (q?.k != k) return; z.n = Math.min(q.g, z.n + n); if (z.n < q.g) return; z.i++; z.n = 0; nbUp.f?.(z.i); }
/** 이미 영입을 해 본 사람은 첫 단계를 깬 것으로 친다 */
export const nbSync = () => { if (!S.nb.i && S.pulls >= 10) nbCount('scout', 10); };
export function nbTake() { const r = {}; if (nbWait() < 1) return null; for (let i = S.nb.got; i < S.nb.i; i++) for (const k in NB[i].r) r[k] = (r[k] || 0) + NB[i].r[k]; S.nb.got = S.nb.i; give(r); save(); return r; }

// ---- 신규 지원 패스: 경기를 마치기만 하면 오른다. 서른 단계를 넘어도 보상이 이어진다
export const RP = { n: 30, need: 50, more: 200, game: 80, inn: 20, win: 20, first: 50 };
export const RPR = [{ tix: 3 }, { coin: 500 }, { stone: 10 }, { tix: 2 }, { gt: 1 }, { coin: 800 }, { swap: 2 }, { tix: 3 }, { stone: 15 }, { r3: 1 }, { coin: 1000 }, { tix: 3 }, { swap: 2 }, { stone: 20 }, { gt: 2 }, { coin: 1200 }, { tix: 4 }, { stone: 20 }, { swap: 3 }, { r3: 1 }, { tix: 4 }, { coin: 1500 }, { gt: 2 }, { stone: 30 }, { tix: 5 }, { swap: 4 }, { coin: 2000 }, { gt: 3 }, { tix: 10 }, { r4: 1 }], RPX = { tix: 2, coin: 300 };
export function rkLv(x = S.rk.xp) { const a = RP.n * RP.need; return x < a ? Math.floor(x / RP.need) : RP.n + Math.floor((x - a) / RP.more); }
/** 다음 단계까지 [찬 점수, 필요한 점수] */
export const rkIn = () => { const a = RP.n * RP.need, x = S.rk.xp; return x < a ? [x % RP.need, RP.need] : [(x - a) % RP.more, RP.more]; };
export const rkWait = () => rkLv() - S.rk.got;
/** 한 경기를 마칠 때마다. 이닝이 길수록, 이길수록 더. 하루 첫 경기는 +50 */
function rkGame(win, len = S.inn) { const d = dkey(), a = rkLv(), n = RP.game + RP.inn * len + (win ? RP.win : 0) + (S.rk.d == d ? 0 : RP.first); S.rk.d = d; S.rk.xp += n; return { n, a, b: rkLv() }; }
export function rkTake() { const b = rkLv(), r = {}; if (b <= S.rk.got) return null; for (let i = S.rk.got; i < b; i++) { const q = RPR[i] || RPX; for (const k in q) r[k] = (r[k] || 0) + q[k]; } S.rk.got = b; give(r); save(); return r; }

// ---- 구단 레벨: 경기를 치르고 미션을 깨면 오른다. 레벨이 차면 제작이 열린다
export const CL = { max: 30, game: 30, inn: 10, win: 15, mis: 10, craft: 5, craftZ: 10 };
export const clNeed = l => 100 + (l - 1) * 20;
/** [레벨, 그 안에서 찬 점수, 다음까지 필요한 점수] */
export function clLv(x = S.club.xp) { let l = 1; while (l < CL.max && x >= clNeed(l)) x -= clNeed(l++); return [l, l >= CL.max ? clNeed(l) : x, clNeed(l)]; }
export const clUp = { f: null };
const clGame = (win, len = S.inn) => clAdd(CL.game + CL.inn * len + (win ? CL.win : 0));
function clAdd(n) { const a = clLv()[0]; S.club.xp += n; const b = clLv()[0]; if (b > a) clUp.f?.(b); return { n, a, b }; }
/** 레벨 보상. 다섯 레벨마다 카드팩 */
export const clR = l => ({ 5: { r3: 1 }, 10: { r4: 1 }, 15: { c3: 1 }, 20: { c4: 1 }, 25: { r4: 2 }, 30: { cz: 1 } })[l] || (l % 2 ? { tix: 2 } : { tix: 1, coin: 400 });
export const clWait = () => clLv()[0] - S.club.got;
export function clTake() { const b = clLv()[0], r = {}; if (b <= S.club.got) return null; for (let l = S.club.got + 1; l <= b; l++) { const q = clR(l); for (const k in q) r[k] = (r[k] || 0) + q[k]; } S.club.got = b; give(r); save(); return r; }

// ---- 제작: 아무 선수나 셋으로 하나, +6 이상 4★ 넷과 강화석으로 제로 하나
export const CR = { n: 3, z: 4, e: 6, stone: 100 };
/** 넣은 셋의 별(낮은 것부터)마다 2★·3★·4★이 나올 확률. 좋은 선수를 넣을수록 위로 쏠린다 */
const MIX = { 111: [100, 0, 0], 112: [72, 28, 0], 113: [60, 36, 4], 114: [48, 37, 15], 122: [40, 60, 0], 123: [34, 58, 8], 124: [24, 54, 22], 133: [14, 44, 42], 134: [10, 35, 55], 144: [5, 25, 70], 222: [0, 100, 0], 223: [0, 80, 20], 224: [0, 65, 35], 233: [0, 40, 60], 234: [0, 28, 72], 244: [0, 15, 85] };
/** [1★, 2★, 3★, 4★, ZERO] 확률. 제로 카드는 한 장이면 반은 제로, 두 장부터는 반드시 제로. 나머지 반은 제로를 4★로 친 확률대로 */
export const mixOdds = l => { const z = l.filter(id => BY[id].r == 4).length, m = z > 1 ? [0, 0, 0] : MIX[l.map(id => Math.min(4, BY[id].r + 1)).sort().join('')] || [0, 0, 100]; return [0, ...m.map(v => z ? v / 2 : v), z > 1 ? 100 : z * 50]; };
/** 빼면 안 되는 선수: 라인업과 투수진, 멈춰 둔 경기에 나가 있는 선수 */
export const busy = () => new Set([...S.sp, ...S.bp, ...S.nine.map(x => x[0]), ...S.sus.filter(Boolean).flatMap(q => [q.pit[0], ...q.nine.map(x => x[0]), ...q.pen.map(x => x[0]), ...(q.pl || []).map(x => x.id)])].filter(Boolean));
/** 재료로 낼 수 있는 장수: 각성하려고 모아 둔 장수, 빼도 되는 선수면 카드 자신까지 */
export const spare = (id, b = busy()) => S.own[id] ? (S.own[id].w || 0) + (b.has(id) ? 0 : 1) : 0;
/** 여러 장이면 모아 둔 장수부터 쓰고, 모자랄 때만 선수가 팀을 떠난다 */
export const leaves = l => { const n = {}; for (const id of l) n[id] = (n[id] || 0) + 1; return Object.keys(n).filter(id => S.own[id] && n[id] > (S.own[id].w || 0)); };
const drop = id => { delete S.own[id]; S.cx[id] = 1; S.new = S.new.filter(i => i != id); };
export function craft(l) {
  if (clLv()[0] < CL.craft || l.length != CR.n || l.some(id => !BY[id])) return null; const b = busy(), n = {}; for (const id of l) n[id] = (n[id] || 0) + 1; if (Object.keys(n).some(id => n[id] > spare(id, b))) return null;
  const out = leaves(l), k = roll(mixOdds(l)); for (const id in n) S.own[id].w = Math.max(0, S.own[id].w - n[id]); out.forEach(drop); const c = gain(pickR(k)); save(); return c;
}
export const zOk = (id, b = busy()) => BY[id].r == 3 && !!S.own[id] && S.own[id].e >= CR.e && !b.has(id);
export function craftZ(l) { const b = busy(); if (clLv()[0] < CL.craftZ || new Set(l).size != CR.z || l.length != CR.z || S.stone < CR.stone || !l.every(id => zOk(id, b))) return null; S.stone -= CR.stone; l.forEach(drop); const c = gain(pickR(4)); save(); return c; }

// ---- 도감 보상
export const CDX = { r0: { t: '1★ 전원', r: { tix: 5, coin: 1000 } }, r1: { t: '2★ 전원', r: { tix: 8, stone: 30 } }, r2: { t: '3★ 전원', r: { tix: 12, swap: 5 } }, r3: { t: '4★ 전원', r: { tix: 20, stone: 100 } }, r4: { t: 'ZERO 전원', r: { swap: 15, stone: 150 } }, sk0: { n: 10, r: { swap: 2 } }, sk1: { n: 25, r: { swap: 4 } }, sk2: { n: 45, r: { swap: 8 } } };
export const met = id => !!(S.own[id] || S.cx[id]), cdxHave = r => POOL.filter(p => p.r == r && met(p.id)).length, cdxAll = r => POOL.filter(p => p.r == r).length, skHave = () => Object.keys(S.sks).length;
export const cdxOk = k => !S.cdx[k] && (k[0] == 'r' ? cdxHave(+k[1]) == cdxAll(+k[1]) : skHave() >= CDX[k].n);
export function cdxClaim(k) { if (!cdxOk(k)) return null; S.cdx[k] = 1; give(CDX[k].r); save(); return CDX[k].r; }
