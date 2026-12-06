# CYBER: INFILTRATION (사이버 잠입)

Three.js 로 만든 웹 브라우저용 1인칭 3D 잠입 게임.

## 실행 방법
ES 모듈을 쓰기 때문에 `index.html` 을 더블클릭하면 실행되지 않습니다.
- **start.bat** 더블클릭 → 브라우저가 `http://localhost:8000` 으로 열림 (Python 필요)
- 또는 VS Code의 Live Server 로 `index.html` 열기
- Three.js 는 CDN(jsdelivr)에서 불러오므로 인터넷 연결이 필요합니다.

## 조작
| 키 | 동작 |
|---|---|
| W A S D | 이동 |
| 마우스 | 시점 |
| Space | 점프 (최고 약 1.4m — 상자·책상 위로 올라갈 수 있음) |
| Shift | 달리기 |
| Ctrl / C | 앉기 (토글 — Ctrl+W 탭 닫힘 방지) |
| E | 상호작용 · 해킹 (게이트 패널은 길게) |
| Tab | 단서 노트 |
| ESC | 일시정지 |

## 진행 (6단계)
1. 로비 게이트 제어 패널 우회 → 건물 진입
2. 복도 카메라를 피해 연구실 LAB-07 도착
3. 단서 3개(포스트잇·사원증·현황판)로 단말기 비밀번호 해독 — 매 판 비밀번호가 바뀜
4. 서버실 진입
5. 메인 서버에서 증거 데이터 다운로드 (콘솔 근처 유지, 앉으면 카메라 엄폐)
   - 40%·75% 지점에서 **방화벽** 발동 → 3x3 노드가 깜빡이는 순서를 기억해 똑같이 입력 (4개 → 5개)
   - 틀리거나 10초 안에 못 하면 경보 +15 후 새 패턴
6. 경계 강화 상태에서 하역장 탈출 지점(초록 원)까지 이동

경보 100 → 실패. 단계마다 체크포인트가 localStorage 에 저장됩니다.

## 파일 구조
```
index.html          화면 구조(HUD, 메뉴, 해킹 터미널)
css/style.css       UI 스타일
js/main.js          진입점
js/game.js          게임 상태 관리, 시스템 연결, 퀘스트 판정
js/config.js        ★ 난이도/수치 조절 (속도, 경보 증가량, 시도 횟수 등)
js/level.js         ★ 맵 데이터 (방, 벽, 문, 소품, 카메라, 단서 위치)
js/world.js         level.js 를 읽어 3D 맵 생성
js/props.js         소품 모델 (기본 도형) — GLB 모델로 교체할 곳
js/textures.js      코드로 그린 텍스처/재질 — 이미지 텍스처로 교체할 곳
js/doors.js         문 (잠금/열림)
js/player.js        1인칭 이동/시점/앉기/달리기
js/collision.js     벽·장애물 충돌, 카메라 시야 가림 판정
js/security.js      보안 카메라 회전·감지
js/alarm.js         경보 수치
js/interaction.js   E 키 상호작용
js/hacking.js       비밀번호 해독 미니게임
js/mission.js       퀘스트 단계, 비밀번호/단서 생성
js/audio.js         효과음 (WebAudio 합성)
js/storage.js       localStorage 저장
js/ui.js            HUD/화면 제어
```

## 에셋
`assets/models/` — Kenney Factory Kit (CC0) 중 사용하는 GLB 모델과 텍스처.
- 새 모델 추가: GLB 를 `assets/models/` 에 복사 → `js/assets.js` 의 `MODEL_LIST` 에 이름 추가
  → `js/level.js` PROPS 에 `{ type: 'model', model: '이름', x, z, w, d, h }` 추가
- 상자(crate)는 box-large/box-wide, 캐비닛은 machine 모델로 자동 교체됨
- 모델을 못 불러오면 기본 도형으로 자동 대체

## 디버그 (브라우저 개발자 도구 콘솔)
- `__game.setTopView(true)` — 위에서 본 전체 지도
- `__game.teleport(x, z)` — 순간이동
- `__game.mission.password` — 현재 비밀번호
