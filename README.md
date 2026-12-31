# 한 타석

방향 커맨드로 직접 던지고 치는 3D 야구 게임. 설치도 로그인도 필요 없다.

- 가로 화면 전용. 폰, 태블릿, 컴퓨터에서 된다.
- 실시간 대전: 플레이 → 친구 대결 → 실시간 대전 → 방 만들기 → 초대 링크 보내기. 친구가 링크를 누르면 바로 시작한다.
- 기록은 쓰는 브라우저에 저장된다. 아이디로 로그인하면 다른 기기에서도 이어진다.

## 쓴 것

- 로그인과 저장: [Firebase JS SDK](https://github.com/firebase/firebase-js-sdk) (Apache License 2.0). 서버 규칙은 `firebase/firestore.rules`
- 렌더링: [three.js](https://threejs.org) (MIT)
- 동작: [카네기멜런대 모션캡처](http://mocap.cs.cmu.edu). The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
- 인체·얼굴·의상: MakeHuman (CC0). 선수 초상, 배경, 아이콘은 Blender로 렌더링
- 스킬 아이콘: Phosphor Icons (MIT). 국기: flag-icons (MIT)
- 구단 문양: [game-icons.net](https://game-icons.net) Lorc, Delapouite 외 ([CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)), 색과 테두리를 바꿨다
- 심판과 중계 목소리: [elevenlabs.io](https://elevenlabs.io)
- 홈런더비 음악: Pure Raceway, MintoDog (CC0). 다른 음악과 효과음은 직접 합성
- 글꼴: Black Han Sans, IBM Plex Sans KR, Barlow, Herr Von Muellerhoff, Graduate (SIL Open Font License 1.1)
- 실시간 대전은 공개 MQTT 서버(EMQX, HiveMQ, Eclipse Mosquitto, Eclipse Projects)에서 만나고, 되면 두 기기를 바로 잇는다.

선수, 구단, 구장은 모두 지어낸 것이다. 코드와 그림의 재사용은 허락받지 않은 상태다.
