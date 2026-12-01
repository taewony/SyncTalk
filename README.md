# SyncTalk 💬🎵

> **교실·세미나·공연 현장을 위한 실시간 인터랙티브 말풍선 전광판 & 한글 자모 신시사이저**

**SyncTalk**은 별도의 앱 설치나 회원가입 없이 학습자(Guest)가 모바일 웹 브라우저로 짧은 문장(최대 140자)을 전송하면, 발표자 화면(Host `/manager`) 중앙에 각 참여자 고유의 파스텔·네온 말풍선이 겹치지 않고 옹기종기 모여 실시간으로 표시되는 웹 애플리케이션입니다.  
또한 **Poem 모드**를 활성화하면 입력된 한글 텍스트의 초성·중성·종성을 음계와 박자로 변환하여 브라우저 자체에서 다성부 멜로디로 연주할 수 있습니다.

---

## 목차

1. [주요 기능](#-주요-기능)
2. [기술 스택](#-기술-스택)
3. [프로젝트 디렉터리 구조](#-프로젝트-디렉터리-구조)
4. [설치 및 실행 방법](#-설치-및-실행-방법)
5. [Node.js 서버 동작 원리](#-nodejs-서버-동작-원리)
6. [클라이언트–서버 실시간 통신 프로토콜 (Socket.IO)](#-클라이언트서버-실시간-통신-프로토콜-socketio)
7. [프론트엔드 모듈별 상세 설명](#-프론트엔드-모듈별-상세-설명)

---

## ✨ 주요 기능

* **무설치 즉시 참여 (Guest 화면 `/`):** 접속 즉시 `localStorage` 기반 고유 식별자(`guestId`)가 발급되며, 1인 1말풍선 상태로 메시지를 실시간 수정·전송할 수 있습니다.
* **역할 분리형 전광판 (Host 화면 `/manager`):** 다수의 학습자가 보낸 말풍선이 화면 정중앙으로 모여들되, 물리 기반 충돌 해결 알고리즘을 통해 서로 겹치지 않고 간격을 유지합니다.
* **상태 비저장 색상 동기화 (`PopColors`):** 서버 통신 없이 동일한 문자열 해시 함수를 공유하여, 학습자 모바일 화면 테두리 색상과 전광판 말풍선 배경색이 정확히 일치합니다.
* **한글 자모 멜로디 신시사이저 (`PoemSynth`):** 외부 오디오 파일이나 서버 스트리밍 없이 순수 Web Audio API만으로 한글 음절을 실시간 작곡·합주합니다.
* **네트워크 단절 자동 복구:** 모바일 화면 잠금 등으로 일시 연결이 끊겼다가 재접속할 경우, 클라이언트가 기존 상태를 감지해 서버로 자동 재전송합니다.

---

## 🛠 기술 스택

| 계층 | 기술 / 표준 | 설명 |
| :--- | :--- | :--- |
| **Backend Runtime** | Node.js + Express (`^4.21.0`) | 정적 파일 서빙 및 `/manager` 라우팅 처리 |
| **Real-time Engine** | Socket.IO (`^4.8.1`) | WebSocket 기반 양방향 이벤트 통신, Room 격리, Ack 응답 처리 |
| **Frontend Core** | Vanilla HTML5 / CSS3 / ES6+ | 프레임워크·번들러 없는 노빌드(No-build) 경량 구조 |
| **Web Audio** | Web Audio API (`AudioContext`) | `OscillatorNode` 및 `GainNode` 기반 다성부 오디오 합성 |
| **Layout & Physics** | `requestAnimationFrame` + CSS3 | 다중 패스(Multi-pass) 사각형 충돌 회피 시뮬레이션, `100dvh`, `clamp()` |

---

## 📁 프로젝트 디렉터리 구조

```text
SyncTalk/
├── package.json            # 프로젝트 메타데이터 및 의존성(express, socket.io) 정의
├── server.js               # Express HTTP 서버 및 Socket.IO 실시간 상태 관리 백엔드
└── public/
    ├── index.html          # 학습자(Guest) 모바일 입력 UI 마크업
    ├── guest.css           # 학습자 화면 스타일 (가상 키보드 대응, 상태 머신 애니메이션)
    ├── guest.js            # 학습자 소켓 통신, 한글 IME 제어, 재연결 복구 로직
    ├── manager.html        # 호스트(Host) 전광판 및 컨트롤 HUD 마크업
    ├── manager.css         # 호스트 전광판 스타일 및 말풍선 팝업 키프레임
    ├── manager.js          # 말풍선 중앙 클러스터링 물리 엔진 및 호스트 제어 로직
    ├── colors.js           # 호스트·게스트 공유 60색 팔레트 및 결정론적 해시 모듈
    └── poem.js             # 한글 유니코드 자모 분해 기반 Web Audio 신시사이저

```

---

## 🚀 설치 및 실행 방법

### 1. 저장소 클론 및 패키지 설치

```bash
git clone <repository-url>
cd SyncTalk
npm install

```

### 2. 서버 실행

```bash
npm start

```

기본 포트는 `3000`번이며, 환경 변수 `PORT`를 통해 변경할 수 있습니다.

### 3. 화면 접속

* **호스트(전광판) 화면:** `http://localhost:3000/manager`
* **학습자(게스트) 화면:** `http://localhost:3000/`
* **다중 학습자 로컬 테스트:** 브라우저 탭을 여러 개 열고 쿼리 파라미터를 붙여 독립된 게스트로 시뮬레이션할 수 있습니다.
* `http://localhost:3000/?as=student1`
* `http://localhost:3000/?as=student2`



---

## 🖥 Node.js 서버 동작 원리

`server.js`는 별도의 데이터베이스 없이 **단일 프로세스 인메모리(In-Memory) 상태 머신**으로 동작하여 초저지연 실시간 동기화를 제공합니다.

### 1. HTTP 라우팅 (`Express`)

* `express.static('public')`: HTML, CSS, 클라이언트 JS 및 Socket.IO 번들(`/socket.io/socket.io.js`)을 정적 리소스로 제공합니다.
* `GET /manager`: 호스트 전용 전광판 페이지인 `public/manager.html`을 반환합니다.

### 2. 인메모리 상태 저장소 (`bubbles` & `poemMode`)

서버는 현재 활성화된 모든 메시지를 `Map` 자료구조에 유지합니다.

```javascript
// Key: guestId (문자열)
// Value: { guestId, text, updatedAt, socketId, disconnectTimer }
const bubbles = new Map();
let poemMode = false;

```

* **1인 1상태(Upsert) 모델:** 채팅방처럼 메시지가 계속 쌓이는 구조가 아니라, 각 `guestId`당 하나의 최신 메시지(`text`)만 유지합니다. 게스트가 새 문장을 보내면 기존 말풍선이 갱신되고, 빈 문자열을 보내면 `bubbles.delete(id)`로 즉시 제거됩니다.
* **입력 정제(`norm`):** 서버 측에서도 모든 수신 텍스트의 연속 공백을 단일 공백으로 정규화하고 최대 `140자`로 잘라내어 데이터 무결성을 보장합니다.

### 3. Socket.IO Room 기반 세션 격리

클라이언트가 연결되면 `join` 이벤트의 `role` 값에 따라 논리적인 방(Room)으로 분리하여 불필요한 브로드캐스트 트래픽을 차단합니다.

* **`hosts` 룸:** 모든 호스트 화면(`/manager`)이 참여하는 룸입니다. 말풍선 목록이 변경될 때마다 `io.to('hosts').emit('state', ...)`를 통해 전체 활성 말풍선 스냅샷을 수신합니다.
* **`guest:<guestId>` 룸:** 개별 게스트의 고유 ID별 룸입니다. 호스트가 특정 말풍선을 삭제하거나(`host:remove`), 동일 게스트가 브라우저 탭을 두 개 띄웠을 때 양쪽 화면 상태를 동기화하는 데 사용됩니다.

### 4. 연결 해제 유예 타이머 (`STALE_TIMEOUT_MS`)

* 게스트의 소켓 연결이 끊기면(`disconnect`) 말풍선을 즉시 지우지 않고 **10분(`600,000ms`) 유예 타이머**를 시작합니다.
* 10분 이내에 게스트가 재접속(`join`)하면 기존 `disconnectTimer`를 취소하고 화면 상태를 그대로 이어갑니다.
* 10분 이상 미접속 상태가 지속되면 메모리 누수를 방지하기 위해 `bubbles`에서 해당 항목을 자동 삭제하고 호스트 화면을 갱신합니다.

---

## 🔄 클라이언트–서버 실시간 통신 프로토콜 (Socket.IO)

### 전체 통신 흐름도

```text
  [Guest (/)]                       [Node.js + Socket.IO]                     [Host (/manager)]
       │                                      │                                       │
       │──── connect ────────────────────────►│◄─────────────────────── connect ──────│
       │──── emit('join', {role:'guest'}) ───►│◄──── emit('join', {role:'host'}) ─────│
       │◄─── emit('mine', {text}) ────────────│───── emit('state', {bubbles, poem}) ─►│
       │◄─── emit('poem', {on}) ──────────────│                                       │
       │                                      │                                       │
       │──── emit('message', {text}, ack) ───►│                                       │
       │◄─── ack({ok: true, text}) ───────────│───── emit('state', {bubbles, poem}) ─►│
       │                                      │                                       │
       │                                      │◄──── emit('host:poem', {on: true}) ───│
       │◄─── emit('poem', {on: true}) ────────│───── emit('state', {bubbles, poem}) ─►│
       │                                      │                                       │
       │                                      │◄──── emit('host:remove', {guestId}) ──│
       │◄─── emit('mine', {text: ''}) ────────│───── emit('state', {bubbles, poem}) ─►│

```

### 이벤트 명세표

#### 1) 클라이언트 → 서버 (Client to Server)

| 이벤트명 | 발신자 | 페이로드 (Payload) | 설명 |
| --- | --- | --- | --- |
| `join` | Guest / Host | `{ role: 'guest' | 'host', guestId?: string }` | 소켓 연결 직후 역할을 선언하고 룸에 입장하며 초기 상태를 동기화받음 |
| `message` | Guest | `{ text: string }`, `ack(res)` | 메시지 등록/수정 요청. 5초 타임아웃(`timeout(5000)`) 및 Ack 콜백으로 전송 성공 여부 확인 |
| `host:poem` | Host | `{ on: boolean }` | 전체 세션의 Poem(멜로디 연주) 모드 활성화 또는 비활성화 |
| `host:remove` | Host | `{ guestId: string }` | 전광판에서 특정 게스트의 말풍선을 개별 삭제 |
| `host:clear` | Host | 없음 | 전광판의 모든 말풍선을 일괄 초기화 |

#### 2) 서버 → 클라이언트 (Server to Client)

| 이벤트명 | 수신자 | 페이로드 (Payload) | 설명 |
| --- | --- | --- | --- |
| `mine` | Guest | `{ text: string }` | 서버에 저장된 해당 게스트 본인의 현재 텍스트 상태 전달 (삭제 시 `""`) |
| `poem` | All | `{ on: boolean }` | Poem 모드 전환 상태를 모든 클라이언트에 전파 |
| `state` | Host | `{ bubbles: Array<{guestId, text, updatedAt}>, poemOn: boolean }` | 호스트 화면 렌더링을 위한 전체 활성 말풍선 목록 및 모드 상태 전달 |

---

## 🧩 프론트엔드 모듈별 상세 설명

### 1. `public/guest.js` & `public/guest.css` (학습자 인터페이스)

* **영구 식별자 관리:** `localStorage.getItem('SyncTalk-guest-id')`를 조회해 없으면 `crypto.randomUUID()`로 ID를 생성합니다.
* **편집 충돌 방지:** 사용자가 새로운 문장을 타이핑 중(`norm(input.value) !== synced`)일 때 서버로부터 `mine` 이벤트가 도착해도 입력창 내용을 덮어쓰지 않고 보호합니다.
* **재접속 자동 복구:** 연결이 끊긴 뒤(`rejoined = true`) 재접속했을 때 서버에서 빈 상태(`!text`)가 내려오면, 클라이언트가 보관하던 `synced` 텍스트를 자동으로 재전송(`resend`)하여 전광판에 말풍선을 복원합니다.
* **한글 IME 및 모바일 UX 최적화:**
* `compositionend` 및 `!e.isComposing` 처리를 통해 한글 조합 중 중복 전송 및 버튼 비활성화 문제를 해결했습니다.
* CSS `100dvh`와 `env(safe-area-inset-*)`, HTML `interactive-widget=resizes-content`를 조합해 모바일 가상 키보드가 올라올 때도 입력창과 전송 버튼이 가려지지 않습니다.
* `<form>` 태그에 `.poem`, `.playing` 클래스를 토글하는 **CSS 상태 머신**으로 전송/재생/정지 SVG 아이콘 전환을 처리합니다.



### 2. `public/manager.js` & `public/manager.css` (호스트 전광판 및 물리 엔진)

* **중앙 클러스터링 시뮬레이션 (`tick`):**
* `requestAnimationFrame` 루프에서 모든 말풍선 노드에 화면 정중앙(`cx, cy`)을 향한 약한 스프링 인력을 부여합니다.
* 프레임당 **6회 반복(Multi-pass) AABB 사각형 충돌 검사**를 수행하여, 두 말풍선이 최소 여백(`GAP = 18px`) 이내로 가까워지면 겹침이 덜한 축(X 또는 Y) 방향으로 양쪽 말풍선을 절반씩 즉시 밀어냅니다.
* `offsetWidth`/`offsetHeight`를 사용해 등장 애니메이션(`scale`)에 왜곡되지 않은 실제 레이아웃 크기를 기준으로 정확한 간격을 확보합니다.


* **인터랙티브 제어:** 일반 모드에서는 말풍선 클릭 시 즉시 삭제되며, Poem 모드에서는 해당 말풍선을 클릭해 개별 연주하거나 **[전체 합주]** 버튼으로 모든 문장을 동시에 화음처럼 재생할 수 있습니다.

### 3. `public/colors.js` (공유 색상 매핑 모듈)

* 60개의 고명도 파스텔·비비드·네온 HEX 컬러 배열을 내장하고 있습니다.
* `colorFor(id)` 함수는 문자열을 32비트 부호 없는 정수 해시(`(h * 31 + charCode) >>> 0`)로 변환해 항상 동일한 인덱스의 색상을 반환하므로, 별도 DB 저장 없이도 게스트 테두리와 호스트 말풍선이 100% 동일한 색상을 유지합니다.

### 4. `public/poem.js` (한글 자모 Web Audio 신시사이저)

* 외부 오디오 샘플 없이 `AudioContext`의 오실레이터(`triangle`, `sine` 파형)만으로 소리를 합성합니다.
* **한글 음절 분해 공식:** 유니코드 한글 완성형 범위(`0xAC00`~`0xD7A3`)에서 코드포인트를 추출해 수학적 나눗셈으로 자모를 분리합니다.
* **초성 (19자):** 기본 음계 (`A` ~ `G`) 결정
* **중성 (21자):** 옥타브(`3` ~ `7`옥타브) 및 음표 길이(2분·4분·8분음표) 결정
* **종성 (28자):** 받침 자음군에 따라 반음 올림(`#`, `+1`) 또는 내림(`♭`, `-1`) 적용


* **하드웨어 클럭 스케줄링:** `ctx.currentTime` 타임라인에 모든 음표의 시작·종료 시각과 페이드 인/아웃(`linearRampToValueAtTime`, `exponentialRampToValueAtTime`)을 미리 예약하여 클릭 노이즈(Pop) 없는 정확한 박자 연주와 다성부 동시 재생(`voices` Set)을 구현했습니다.