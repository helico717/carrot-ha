# AGENTS.md — Developer & AI Agent Guidelines

> **CRITICAL RULE FOR ALL AI AGENTS & DEVELOPERS:**
> 🛑 **NEVER MODIFY COMMA FILES DIRECTLY VIA SSH OR SCP!**
> Do **NOT** connect via SSH/SCP to manually copy, edit, patch, or `mv` files in `/data` or `/data/openpilot` on the Comma device.
>
> **Why? (The Hard-Learned Lesson from Astra / Past Iterations):**
> Comma 4 runs openpilot directly out of a Git repository (`/data/openpilot`). Manually copying scripts into `/data`, injecting files into `/data/continue.sh`, or modifying python files on the device:
> 1. Dirties the working tree and breaks `git pull --ff-only`.
> 2. Gets erased or creates nasty merge conflicts whenever upstream updates or branch changes occur.
> 3. Disconnects local changes from git history, causing duplicated work, broken deployments, and confusion across AI sessions.
>
> All code running on Comma **MUST** be committed and pushed to git, then pulled cleanly on the device.
>
> 🛑 **CRITICAL RULE FOR VEHICLE JOURNAL (차계부 작업 필수 지침):**
> 차계부(`vehicle_journal`) 관련 모든 작업 및 커밋은 빠짐없이 `vehicle-journal/CHANGELOG.md`에 변경 내용, 이유, 관련 파일, 검증 및 배포 상태를 즉시 기록해야 합니다.
> 작업 전 반드시 [vehicle-journal/AGENTS.md](vehicle-journal/AGENTS.md) 및 [.agents/rules/vehicle-journal.md](.agents/rules/vehicle-journal.md) 지침을 준수하세요.

---

## 내 환경 정보는 `AGENTS.local.md`에 둔다 — 2027-01-01

- 저장소 맨 위에 `AGENTS.local.md`가 있으면 작업 전에 먼저 읽는다. HA 접속 주소, 키 파일 위치, 기록 파일 ID, 저장소 위치처럼 사용자 환경에만 맞는 값이 들어 있다.
- 이 파일은 `.gitignore`에 등록되어 있다. 커밋하지 않고, 값을 공개 문서·변경 기록에 옮겨 적지 않는다. 공개 문서에는 "HA 서버", `$HA_SSH`, `$HA_SSH_KEY`, `<entry_id>`처럼 쓴다.
- 파일이 없으면 값을 추측하지 말고 사용자에게 묻는다.

## 개인정보를 넣지 않는다 — 2027-01-01 (필수)

이 저장소는 공개되어 있고 불특정 다수가 사용한다. 한 번 푸시한 내용은 파일을 고쳐도 과거 커밋에 남는다.

- **넣지 않는 것:** 이메일·실명·계정 번호, 집 HA와 콤마의 접속 주소(외부·내부 모두)와 계정, SSH 키 파일 위치, 실제 기록 파일 ID, 내 컴퓨터의 저장소 위치, 실제 주소·동네·아파트·방문한 장소와 좌표, 실제 주행거리·결제 금액·충전 시각, 영수증·카드·승인 번호, 차량 번호, 개인 폴더 경로(`C:\Users\이름`), 비밀번호·토큰·키, 실제 기록이 보이는 화면 캡처, DB·로그·영상.
- **적용 범위:** 코드와 주석, 입력 예시, 시험, 데모, 프리뷰, 문서, 변경 기록, 커밋 메시지, 릴리즈 노트, 이슈. "실제 데이터로 확인함"까지만 쓰고 그 값은 옮겨 적지 않는다.
- **예시 값:** 지어낸 이름(한빛마을2단지, 새솔주유소, 가람시)과 서울의 공개 명소 좌표를 쓴다.
- **한 사람이나 차 한 대만을 위한 기능**은 저장소에 넣지 않고 HA 설정 파일로 둔다.
- 도구가 만든 파일(`.wrangler/`, 캐시, 로그)은 `.gitignore`에 먼저 넣는다.
- **커밋 전 확인:** `git diff --cached`를 읽고 위 항목이 없는지 본다. 아래 결과가 비어 있어야 한다.
  ```bash
  git diff --cached -U0 | grep -E '^\+' | sed -E 's/192\.168\.(43\.1|0\.50)([^0-9]|$)//g' | grep -nEi '192\.168\.[0-9]+\.[0-9]+|(^|[^0-9a-z])01[a-hjkmnp-tv-z0-9]{24}([^0-9a-z]|$)|@(gmail|naver|daum|kakao)\.|users[\\/][a-z0-9]+[\\/]|PRIVATE KEY-----[A-Za-z0-9]|gh[pousr]_[A-Za-z0-9]{20}|(^|[^0-9.])3[3-8]\.[0-9]{4,}[^0-9]{1,30}12[4-9]\.[0-9]{4,}'
  ```
  콤마 핫스팟 기본 주소 `192.168.43.1`과 예시 주소 `192.168.0.50`은 써도 된다.
- 이미 푸시했다면 숨기지 말고 사용자에게 바로 알린다. 과거 기록을 다시 쓰고 강제 푸시하는 일은 승인을 받은 뒤에만 한다.

## 주행 로그 작업 기록 — 2026-10-14

주행 로그(`driving_logs`) 관련 모든 작업 전 [driving-logs/AGENTS.md](driving-logs/AGENTS.md)를
읽고, 조사·기능·UI·테스트·문서·커밋·배포·검증의 모든 작업을
[driving-logs/CHANGELOG.md](driving-logs/CHANGELOG.md)에 즉시 기록한다.
HA 등록부·로그 프론트엔드와 openpilot의 로그 동기화 연결부에도 적용한다.
변경 내용·이유·관련 파일·검증 결과·배포 상태·미확인 사항을 포함하며, 로컬 검증과
운영 반영·실차 설치를 구분한다. 저장소의 Comma SSH/SCP 수정 금지 규칙은 유지한다.

## 저장소 위치·여러 Mac 작업·작업 시작 점검 — 2026-10-26

- **저장소는 iCloud가 동기화하는 폴더(`~/Desktop`, `~/Documents`, iCloud Drive) 밖에 둔다.**
  iCloud가 git이 파일을 바꾸는 순간을
  충돌로 오인해 `이름 2.js`, `api 2.py` 같은 복사본을 만든 사례가 있다. 에이전트는 이런
  추적되지 않은 `이름 2.확장자` 파일을 발견하면 임의로 삭제·커밋하지 말고 사용자에게 보고한다.
- 다른 Mac에서도 같은 위치 규칙으로 각자 클론하고, 동기화는 GitHub로만 한다.
  양쪽에서 `git config --global pull.ff only`를 설정해 pull이 몰래 병합 커밋을 만들지 않게 한다.
- 작업 순서: 시작 시 `git status`가 깨끗한지 확인하고 `git pull --ff-only`를 실행한다. 끝날 때
  커밋·푸시 후 `git rev-list --count origin/main..HEAD`가 0인지 확인한 뒤 다른 Mac으로 옮긴다.
  커밋하지 않은 작업을 둔 채 다른 Mac에서 시작하지 않는다. 미완성은 임시 브랜치로 푸시한다.
  병합이 충돌로 멈춘 상태(GitHub Desktop pull 포함)를 방치하지 않고 바로 해결하거나 중단한다.
- **에이전트의 시작 점검:** 커밋·푸시·배포 전에 `git status`로 `.git/MERGE_HEAD`, 충돌(`UU`/`AA`),
  이미 스테이징된 다른 작업이 있는지 확인한다. 있으면 그 작업을 함께 커밋하지 말고 분리하거나
  사용자에게 보고한다. 사용자의 스테이징 작업과 GitHub Desktop 스태시를 임의로 커밋·폐기·복원하지 않는다.
- 로컬에만 있는 브랜치와 스태시가 있을 수 있으므로 저장소를 옮길 때는 새로 클론하지 않고
  폴더를 이동(`mv`)하며, 이동 전에 `git bundle create ~/<이름>.bundle --all`로 동기화되지 않는 위치에 백업한다.

## 1. 현재 연결 구조와 두 저장소

현재 연결의 기준 문서: [직접 연결 구조](docs/CURRENT_CONNECTION_ARCHITECTURE.md).

현재 차량의 CAN 배선·신규 진단/제어 기능 조사 전 반드시
[현재 ID.4 게이트웨이 하네스](docs/CURRENT_VEHICLE_HARNESS.md)와 연결된 원본 도면을 읽는다.
2026-11-16 사용자가 현재 연결로 확인했다. 도면의 핀·논리 bus·controller 번호를
혼동하지 않으며, OBD 단자의 진단 지원을 현재 Comma 하네스의 접근 가능성으로 간주하지 않는다.

```text
Comma → 집 서버 HTTPS 역방향 프록시
          ├─ /carrot-receiver/* → 독립 Carrot Vehicle Receiver (SQLite)
          │                       ↕ 내부 HTTP :8099
          │                     HA 통합 → HA 로컬 기록·센서·대시보드
          └─ /api/carrot_ha/* → HA Core ↔ 브라우저
                               터미널·주차 카메라·영상/rlog 업로드
```

- `helico717/openpilot`, `carrot-wip-model_selector-ha`: 차량 수집기·파라미터·터미널·카메라·로그 전송 코드. Git으로만 설치한다.
- `helico717/carrot-ha`, `main`: HA 통합·프론트엔드와 `addons/carrot_receiver/` 독립 수신 앱.
- 상태·일반 주행·파라미터 큐·터미널 연결 정보는 수신 앱을 사용한다. 터미널 본 통신·카메라·영상/rlog는 HA Core에 직접 연결한다.
- Cloudflare Worker/D1/KV는 현재 연결·설치·배포 대상이 아니다. 과거 소스·증거는 `cloudflare/`와 과거 문서에 보존한다.
- `cloud.py` 등 내부 파일명과 `cloud_*` 호환 키를 실제 Cloudflare 접속으로 해석하지 않는다.

---

## 2. Decision Matrix: Where Do Your Changes Belong?

| If the user asks you to... | Work in this repository | Target Path | Deployment Method |
| :--- | :--- | :--- | :--- |
| **Change CAN decoding, battery calculation, or Comma telemetry signals** | `helico717/openpilot` (branch: `carrot-wip-model_selector-ha`) | `openpilot/selfdrive/carrot/ha/` | Commit & push to GitHub → Comma runs `git pull` |
| **Modify CarrotPilot parameter sync daemon on Comma** | `helico717/openpilot` (branch: `carrot-wip-model_selector-ha`) | `openpilot/selfdrive/carrot/ha/param_sync.py` | Commit & push to GitHub → Comma runs `git pull` |
| **Modify the reverse terminal daemon on Comma** | `helico717/openpilot` (branch: `carrot-wip-model_selector-ha`) | `openpilot/selfdrive/carrot/ha/terminal.py` | Commit & push to GitHub → Comma runs `git pull` |
| **Modify the parked camera agent, capture, or compatibility checks on Comma** | `helico717/openpilot` (branch: `carrot-wip-model_selector-ha`) | `openpilot/selfdrive/carrot/ha/camera/` | Commit & push → clean Git pull & reboot; no camera ZIP/SCP |
| **Modify independent vehicle records or command queue service** | `helico717/carrot-ha` (branch: `main`) | `addons/carrot_receiver/` | 검증·버전 갱신·커밋·푸시 → 사용자 HAOS 앱 업데이트 |
| **Modify Home Assistant sensors, coordinator, or entities** | `helico717/carrot-ha` (branch: `main`) | `custom_components/carrot_ha/` | Commit & push to GitHub → Update in HA & restart |
| **Update the Lovelace cards (Dashboard, Params, Terminal Card)** | `helico717/carrot-ha` (branch: `main`) | `custom_components/carrot_ha/frontend/` | Commit & push to GitHub → Refresh browser (`Ctrl+F5`) |

---

## 3. 개발·배포·발행 정책 (최우선, 2026-10-21 확정 · 2027-01-01 정리)

모든 Carrot HA 작업에 적용한다. 다른 문서와 다르면 이 절을 따른다.

| 단계 | 에이전트가 하는 일 | 사용자가 하는 일 |
| --- | --- | --- |
| 개발 | 수정, 시험, 변경 기록, `main` 커밋·푸시 | — |
| HA 직접 반영 | 기존 파일 백업, SSH로 반영, 파일 해시 확인 | HA 재시작. 그때마다 승인하면 에이전트가 실행할 수 있다 |
| 콤마 | openpilot 수정·시험, `carrot-wip-model_selector-ha` 커밋·푸시 | 터미널 카드에서 Git Pull 후 재부팅 |
| 수신 앱 | `addons/carrot_receiver/` 수정·시험, 앱 버전과 변경 기록 갱신, 푸시 | HAOS 앱 스토어에서 업데이트 |
| 데모 페이지 | `main`에 화면 코드가 올라가면 자동으로 공개(`.github/workflows/pages.yml`) | — |
| 프리릴리즈·정식 발행 | 승인 뒤 버전, 릴리즈 노트, 태그, GitHub Release 확인 | 발행 승인, HACS 업데이트 |

- 커밋·푸시·태그·파일 복사를 사용자에게 넘기지 않는다. 막힌 단계가 있으면 어디서 막혔는지 그대로 보고한다.
- **발행 승인:** 프리릴리즈도 사용자가 명시적으로 승인했을 때만 발행한다. 기능 수정, HA 반영 요청, CI 통과는 승인이 아니며 이전 승인을 다시 쓰지 않는다. 정식 릴리즈는 사용자가 실제 사용 시험 통과를 알리고 발행을 지시했을 때만 한다.
- **발행 직전 전체 재점검:** 최종 커밋으로 전체 시험, 모든 화면 눌러 보기(`demo/tools/click_all.mjs`), 개인정보 검사, 문서·버전 확인, HA 오류 기록 확인을 다시 한다.
- **릴리즈 노트:** 직전 릴리즈 태그 이후의 모든 변경을 `CHANGELOG.md`, `vehicle-journal/CHANGELOG.md`, `driving-logs/CHANGELOG.md`, Git 기록과 대조해 `.github/release-notes/<태그>.md`에 적는다. 기준 태그, 검증 결과, 미확인 사항을 함께 적는다.
- 사용자가 배포를 보류하면 HA 반영과 발행을 모두 멈춘다.

### HA 직접 반영

1. HA의 파일 해시가 직전 배포 커밋과 같은지 먼저 확인한다. 다르면 덮어쓰지 말고 보고한다.
2. `/config/carrot_ha/deployment-backups/<커밋>/before/`에 기존 파일을 백업한다.
3. 커밋의 파일을 그대로 보낸다. Windows에서는 줄바꿈이 바뀌지 않게 `git -c core.autocrlf=false archive HEAD <파일>`을 쓴다.
4. 반영한 파일의 해시를 `git cat-file blob HEAD:<파일>`과 비교한다.
5. 화면 파일(`frontend/`)은 새로고침으로, Python 파일은 HA 재시작으로 적용된다. 실제 화면과 HA 오류 기록까지 확인해야 완료다.

DB, 사진, `.storage`, `configuration.yaml`은 반영 대상이 아니다.

### 콤마 반영

1. openpilot 저장소(예: `../openpilot`)의 `carrot-wip-model_selector-ha`에서 수정한다.
2. `python -m unittest discover openpilot/selfdrive/carrot/ha/tests`로 시험한다.
3. 커밋·푸시하고 원격 커밋을 확인한다.
4. 사용자는 HA의 원격 터미널 카드에서 연결 → Git Pull → 재부팅을 누른다. 직접 입력할 명령은 아래와 같다.
   ```bash
   cd /data/openpilot && git pull --ff-only && sudo reboot
   ```
   `git reset --hard`는 기본 명령에 넣지 않는다.

### 버전과 발행

- 현재 단계는 **1.0.0 프리릴리즈**다. 태그는 `v1.0.0-beta.N`, 정식은 `v1.0.0`이다.
- `custom_components/carrot_ha/manifest.json`의 `version`과 태그를 똑같이 맞춘다. 이미 올린 태그는 다시 쓰지 않는다.
- 태그를 푸시하면 `.github/workflows/release.yml`이 GitHub Release를 만든다. 태그에 `-`가 있으면 프리릴리즈로 표시한다.
- HACS는 커밋이 아니라 GitHub Release만 내려받는다. 프리릴리즈는 HACS에서 베타 버전 표시를 켠 사용자에게만 보인다.
- 문서만 바뀌었으면 버전을 올리지 않는다.

---

## 4. Role of Remote Terminal vs SSH

| Access Method | Protocol | Availability | Purpose | What NEVER to do |
| :--- | :--- | :--- | :--- | :--- |
| **Home Assistant Remote Terminal Card** | Reverse WSS: Comma → HA Core (수신 앱은 접속 안내만 담당) | Available whenever parked (even on cellular!) | Diagnostics, checking git status (`[🔍 업데이트 확인]`), pulling code (`[📥 당근 Git Pull]`), rebooting (`[🔄 기기 재부팅]`) | **Do NOT** use it to manually rewrite python files on the device. |
| **Direct SSH (Port 22)** | Local SSH / Hotspot | Only when connected to Comma's local Wi-Fi hotspot (`192.168.43.1`) | **Emergency disaster recovery only** (e.g. bootloop, network interface crash). | **Do NOT** use for regular feature development or deployment. |

---

## 5. Persistent State & Storage Rules on Comma

- **Git Directory (`/data/openpilot`)**:
  - Must remain strictly clean at all times.
  - Runtime logs, sqlite databases, and cached tokens **must never** be written inside `/data/openpilot`.
- **Persistent State Directory**:
  - `selfdrive/carrot/ha` stores its runtime sqlite database and config under `/data/id4-collector/` or `/data/carrot_ha/` (outside the git tree).
  - The parked camera stores config and enabled state under `/data/carrot_ha/camera/`. Legacy `/data/carrot-camera` settings migrate automatically; camera program files are maintained only in openpilot Git.
- Openpilot Params (`/data/params/d/`) are used for vehicle state flags.
- **Auto-Sync Workflow**:
  - The GitHub Action `.github/workflows/sync_upstream_model_selector.yml` automatically pulls upstream changes from `ajouatom/openpilot:carrot-wip-model_selector` while preserving our `carrot_ha` daemon commits.
  - Keeping `/data/openpilot` clean ensures that auto-sync merges never encounter conflicts on the physical device.

---

## 6. 360° Parked Camera Monitoring Architecture & Dashboard Guidelines

1. **Streaming Architecture & Protocols**:
   - **WebCodecs Hardware Video Decoding**: Delivers ultra-low latency hardware H.264/HEVC decoding directly inside the browser using the modern `VideoDecoder` API.
   - **WSS Relay (`camera_http.py`)**: Streams live frames from the Comma 4 parked camera daemon through Home Assistant (`/api/carrot_ha/v1/camera/{deviceId}/live`). Supports alias resolution (`'comma'`, `'default'`, or exact device ID).
   - **Binary Framing (WLV1 protocol)**: Front (Wide) and Cabin (Driver) video streams are packed into binary payloads and rendered onto a 3D WebGL sphere with dual fisheye spherical projection.
   - **Interactive Navigation & PTZ Controls**: Users can drag to rotate 360°, use viewpoint buttons (360° View, Front, Cabin), or use the bottom-right PTZ directional pad (Up, Down, Left, Right, Center Reset). Double-click resets pitch to level (0°). Pitch is clamped to `[-20°, 25°]`.

2. **Dashboard Integration (Both Korean & English)**:
   - **Production Dashboards**: `carrot-dashboard-ko.js` and `carrot-dashboard-en.js` show the `#camera360Trigger` button while `parked` or `charging`.
   - **Driving Safety Interlock**: If the vehicle transitions to `driving` or `onroad`, the camera button is hidden. If the 360° monitoring modal is currently open when driving begins, streaming automatically ceases with a safety notification (`차량 주행 감지됨 — 안전을 위해 카메라 모니터링이 자동 종료되었습니다.` / `Driving detected: camera monitoring automatically stopped for safety.`).
   - **Visual Styling**: a compact pill (accent at 12% background, 14px SVG, chevron) at the bottom of the overview next to the 12V battery. Only the previous designs (`*-classic.js`) keep the blue gradient button in slot 3.

3. **Snapshot & Legacy Entity Deprecation**:
   - Comma 4 does not provide an offroad still snapshot API without running full camera pipelines. Legacy `image.*_snapshot` and polling `camera.*` entities have been permanently removed.
   - `entity_migration.py` purges any leftover `camera.*` and `image.*` entities from Home Assistant entity registry upon boot.

---

## 7. 화면·표기·브랜드 규칙

### 모든 대시보드 UI 변경 시 사전 인터랙티브 HTML 프리뷰 필수 절차 — 2026-10-17

사용자가 차량 대시보드(`carrot-dashboard-ko.js`, `carrot-dashboard-en.js`, `carrot-dashboard-debug.js`), 차계부(`carrot-vehicle-journal.js`, `carrot-journal-design.js`), 주행 로그(`carrot_logs/`) 등 **UI·레이아웃·애니메이션·인디케이터·디자인 변경**을 요청할 경우, **실제 프로덕션 파일을 수정하기 전에 반드시 아래 기준을 충족하는 로컬 인터랙티브 HTML 프리뷰를 먼저 생성하여 사용자에게 시연하고 승인**을 받아야 한다.

1. **실제 대시보드 100% 미러링 (축약·누락 없는 전체 기능 구현)**:
   - 단순 요약 목업이나 일부 영역만 떼어낸 정적 샘플 HTML로 대체하지 않는다.
   - 실제 프로덕션 프론트엔드 모듈 전체(`carrot-vehicle-journal.js`, `carrot-dashboard-ko.js`, `carrot-journal-design.js`, `carrot-view-state.js`, `carrot-trip-days.js`, `carrot-charge-payment.js`, `carrot-receipt-ocr.js`, `carrot-camera-360.js`, `leaflet.js`/`leaflet.css` 등)를 기능 누락 없이 번들링하여 실제 Custom Element가 그대로 렌더링·동작하도록 구성한다.
2. **합성 더미 데이터(`mockHass`) 기반의 실제 조작 환경 제공**:
   - 다중 차량(전기차·내연기관), 일/월/연도 기간 전환, 모든 하위 탭 이동, Leaflet 지도 마커·경로, SVG 차트·도넛, 원장 필터·정렬·페이지네이션, 모달 창, 다크/라이트 테마 및 차량 상태(주차/충전/주행) 변경이 **실제 대시보드를 조작하는 것처럼 100% 동작**하도록 `mockHass` 더미 데이터를 연결한다.
   - 비교 가능한 디자인/모션 옵션이 있을 경우 상단 시뮬레이터 컨트롤 바를 통해 실시간으로 전환·비교할 수 있게 제공한다.
3. **대시보드별 고유 테마 색상 및 기하학적 경계(Border Radius / Overflow) 준수**:
   - 각 대시보드의 고유 테마 팔레트(차계부 `--j-bg`/`--j-surface`/`--j-raised`/`--j-border`/`--j-accent`, 차량 대시보드 다크/라이트 모드 및 상태별 블루/그린/오렌지 토큰)를 존중하며, 기존 UI에 자연스럽게 스며드는 절제된 모션을 사용한다.
   - 둥근 모서리(`border-radius`)가 적용된 버튼·셀렉트·필(Pill)·테이블 요소에 각진 하이라이트가 생기는 현상이나, 로딩 애니메이션·오버레이가 카드 경계 밖으로 이탈(`overflow` 누출)하는 현상이 없는지 프리뷰 단계에서 반드시 검증한다.
4. **프리뷰 산출물 위치(`.preview/` 사용) 및 정리 원칙**:
   - 로컬 인터랙티브 HTML 프리뷰와 번들링된 임시 모듈·스크린샷은 `.gitignore`에 등록된 **`.preview/<기능명>/`** 아래에만 생성한다. (일회성 프리뷰를 추적 대상인 `preview/`나 `vehicle-journal/review-*`에 직접 쌓지 않는다.)
   - 사용자가 프리뷰를 영구 보관·커밋해 달라고 명시적으로 요청한 경우에만 `preview/`로 옮겨 커밋한다. 그 외 일회성 프리뷰·리뷰 파일과 임시 백업(`.base`/`.incoming`/`.working`/`.patch`)은 작업 완료 후 정리하여 `git status`를 깨끗하게 유지한다.

### iPhone 실기기에서 모바일 UI 확인

- Home Assistant iOS 앱에서 차량 대시보드 등 Carrot HA 모바일 UI를 확인할 때는 선택적으로 `iph` 스킬을 사용한다. 위의 인터랙티브 HTML 프리뷰와 승인 절차도 따른다.
- 현재 Windows 데스크탑에서 설치와 USB 연결을 검증했다. MacBook에서 사용할 때는 [iph 설치 안내](https://github.com/HyunSeob/iphone-cli#install)에 따라 해당 컴퓨터에 설치하고, iPhone을 USB로 연결하여 신뢰한 뒤 `iph setup`을 실행한다.
- 실기기 확인은 `iph devices`와 `iph read`로 시작한다. 화면 배치·색상 등 시각 확인에는 `iph screenshot -o <파일.png>`를 사용한다. 기기나 도구를 사용할 수 없으면 기존 프리뷰·테스트 절차로 진행하고 실기기 검증 여부를 남긴다.
- 무선으로 확인할 때는 iPhone을 잠금 해제하고 작업 컴퓨터와 같은 LAN에 둔다. USB 연결 중 `iph doctor --fix-wifi`를 실행한 뒤, 케이블을 뽑고 `iph devices`와 `iph read`로 실제 무선 연결을 확인한다. 데스크탑에서 확인된 연결은 USB이며 Wi-Fi는 검증 대기 상태다.
- 호스트별 설치 경로, iPhone UDID·IP, 페어링 정보와 개인 데이터가 담긴 실기기 캡처는 저장소에 커밋하지 않는다.

### 모든 대시보드 화폐 표기 공통 규칙 — 2026-10-09

- 한국어·영어·디버그 차량 대시보드와 차계부 등 모든 화면의 화폐 금액은 정수부에
  세 자리마다 천 단위 구분 쉼표를 반드시 표시한다. 예: `4,859원`, `1,234,567 KRW`.
- 합계·평균·단가·비교 기준 금액·증감액·차트 수치·툴팁·금액 입력 표시에도 적용한다.
  원화 소수 자릿수와 반올림은 기존 정책을 유지하고, 0·음수·미확인 의미를 보존한다.
- 금액을 문자열에 원시 숫자로 삽입하지 말고 기존 locale 숫자/화폐 포매터를 사용한다.
  API·저장·계산 값은 숫자로 유지하며 쉼표는 표시 단계에서만 적용한다.

### Brand Assets & Logo/Icon Requirements (`custom_components/carrot_ha/brand/`)
Home Assistant 2024.3+ serves brand images locally through its `/api/brands/integration/carrot_ha/` proxy without requiring external PRs to `home-assistant/brands`.

| Asset File | Resolution | Background | Purpose & Destination |
| :--- | :--- | :--- | :--- |
| **`icon.png`** | **256 × 256** | Transparent | Standard square icon used in HA Devices & Integrations list |
| **`icon@2x.png`** | **512 × 512** | Transparent | High-DPI square icon |
| **`logo.png`** | **512 × 256** (2:1) | Transparent | **Horizontal banner logo used by HA Update Card & dialog header** |
| **`logo@2x.png`** | **1024 × 512** (2:1)| Transparent | High-DPI horizontal banner logo |

> 🛑 **RULES FOR BRAND ASSETS:**
> 1. **Never commit multi-megabyte raw images:** Images must be compressed (<50KB for 1x, <200KB for 2x). Oversized images (e.g. 4MB+) cause HA proxy timeouts and fallback to generic placeholder icons.
> 2. **Always transparent background:** Images must have transparent alpha channels around borders so they cleanly blend into both dark and light dashboard themes.
> 3. **`logo.png` is required for updates:** If only `icon.png` is present, HA update banners will fail to display the brand logo.

### UI 아이콘 및 이모티콘 금지 원칙 — 2026-11-30

- 대시보드, 차계부, 주행 로그, 프리뷰를 포함한 **모든 UI·팝업·배지·버튼·안내 문구에 이모지/이모티콘(예: `📍`, `★`, `🔋`, `⚡`, `🚗` 등 유니코드 그림 문자)을 절대 사용하지 않는다.**
- 모든 아이콘은 **인라인 SVG 벡터 그래픽** 또는 `ha-icon` (`mdi:*`)을 사용한다.

---

## 8. Dashboard Freshness & Receiver Performance Contract (2026-10-27)

Treat the current loading and caching design (introduced in 0.8.6) as the maintained baseline. Do not reopen broad caching or
polling rewrites without a measured regression, a changed workload, or an explicit
feature request. This is a regression-prevention contract, not a claim that future
optimization is impossible or that post-deployment account quotas have been verified.

- **Latest state is an independent path.** Never wait for trips, charge history,
  battery-history computation, archive catch-up, catalog download, or map setup
  before displaying the current vehicle state. Keep the lightweight `live=1`
  endpoint free of archive work and preserve older-response rejection.
- **Visible-only refresh:** dashboard live checks target 15 seconds; HA coalesces
  all clients per entry and rate-limits both successful and failed receiver attempts.
  Refresh on visibility return. Keep actual measurement time distinct from receiver
  check time; successful checks do not make sleeping/offline measurements fresh.
- **History is incremental:** use the device-scoped monotonic trip revision cursor.
  Include updates to existing routes and quality metadata, not just new trip IDs.
  Persist the cursor only after the entire page is durably saved. Never download
  unchanged full routes each minute. Preserve HA history when receiver retention
  deletes old trips. Do not silently change the authoritative receiver or its source identity.
- **Bound catch-up:** at most 10 telemetry pages and 10 trip pages per sync run;
  latest-state refresh must remain available throughout catch-up. Compatibility
  fallback applies to 404/unsupported-source 409, not arbitrary transient errors.
- **No query amplification:** current state and unchanged trip-change checks each
  use indexed receiver queries. Batch trip quality reads, not per-trip
  queries. Device-scoped history must have a matching device/cursor index.
- **HA archive:** identical receiver events must not be rewritten or invalidate trip
  derivations. Share battery-history calculations across clients; never cache live
  state behind those calculations. Keep time-based cache expiration and invalidation
  on material event changes, settings changes, and retention cleanup.
- **Frontend:** load only mounted card implementations and the requested language.
  Do not make production cards wait for debug/other-language modules. Unchanged
  parameter snapshots should neither transfer the catalog nor refresh the iframe.
- **Reading continuity:** background updates must preserve HA ancestor and internal
  scroll positions, open details, focus, selected dates/trips/pages, and map view.
  Reuse an unchanged interactive map; never periodically reset its zoom/position.
  New trip indices must not be mistaken for a user selecting another trip.
  Do not replace the entire shadowRoot HTML during refresh: preserve existing DOM
  and stylesheet nodes. Check scroll after async responses AND subsequent animation
  frames in Chromium; a synchronous mock or screenshot before completion is insufficient.
  Follow assignedSlot as well as parentNode/host when finding HA scroll ancestors.
- **Parameter polling:** idle 15s, active editing/pending work 3s, failures back off
  up to 120s. Active leases must expire and hidden cards must not renew them.
  Initial idle-to-active discovery can take 15s plus transport/processing time;
  do not present this as instantaneous push. Preserve validation, local readback,
  durable queue-ID idempotency, explicit rejection, and ACK retries.
- **Receiver load:** latest-state/history/parameter reads must not add unrelated writes.
  Coalesce clients and preserve bounded polling, retry backoff, indexed reads and ACK-based retention.
- **Rollout:** validate and deploy the changed HA integration, receiver app and Git-managed
  Comma daemon separately. No manual device source edits. Verify deployed versions and
  actual workload/latency/storage; local tests alone do not establish operational success.
- **Required regression gates:** `tests/dashboard-live-loading.test.mjs`,
  `tests/dashboard-lazy-runtime.test.mjs`, `tests/dashboard-view-state.test.mjs`, `tests/test_cloud_live.py`,
  `tests/test_incremental_sync.py`, `tests/test_history_cache.py`,
  `tests/test_direct_receiver.py`, and
  openpilot `ha/tests/test_param_polling.py`. Preserve existing auth/isolation,
  trip/charge calculation, and camera driving-interlock tests. Report pre-existing
- **Modular Sub-Cards & Universal EV Adaptation:** Any future refactoring into
  independent sub-cards (trips, charges, 360 camera chips) or rich entity attributes
  for third-party EV cards MUST strictly adhere to this Receiver Performance Contract.
  Individual cards must NEVER execute separate receiver queries; all frontend cards
  must consume the shared HA local cache/coordinator (zero query amplification).
  Details: `docs/modular-ev-dashboard-architecture.md`.

Current paths: `docs/CURRENT_CONNECTION_ARCHITECTURE.md`. Historical performance evidence: `docs/dashboard-loading-audit-2026-10-01.md` (old deployment commands do not apply).


## 자동 동기화 실패 대응 및 보고 기준 — 2026-10-03

- 실패 알림을 받으면 최신 실행의 링크·시각·실행 브랜치·실패 단계와 로그를 확인한다.
  과거 실패 이력과 수정 후 신규 실패를 구분한다. 로그 없이 같은 원인으로 단정하지 않는다.
- 원인을 워크플로 설정 충돌, 실제 소스 충돌, 인증·권한, 네트워크, 동시 푸시 등으로
  구분하고 증거를 기록한다. 재실행만 반복하지 말고 원인에 맞는 수정부터 수행한다.
- 예약 실행은 기본 `carrot-wip` 브랜치의 워크플로를 사용하고,
  `carrot-wip-model_selector-ha`를 checkout해 병합한다. CI 변경 시 두 경로에 필요한
  수정이 반영됐는지 확인한다. 기본 브랜치에는 관련 CI 수정만 반영한다.
- `SYNC_PAT` 없이 동기화할 때는 fork의 `.github/workflows/` 전체 트리를 유지한다.
  파일 추가·수정·삭제와 modify/delete 충돌을 모두 처리하고, 병합 커밋 전후 트리가
  동일함을 검사한다. 실제 소스 충돌은 자동으로 한쪽을 버리지 말고 병합을 중단해
  충돌 파일과 양쪽 변경 의도를 조사한 뒤 통합한다. 무조건 ours/theirs나 force push로
  실패를 숨기지 않는다.
- 관련 충돌을 재현하는 회귀 테스트와 코드 보존 검증을 수행하고 커밋·푸시한다.
  수정된 워크플로로 새 실행을 시작해 실제 성공과 원격 반영을 확인한다.
  이전 실행 재시도는 이전 워크플로를 사용할 수 있으므로 신규 실행과 구분한다.
- 보고 상태는 **원인 확인 중 / 원인 확인·수정 중 / 수정 푸시·실행 검증 중 /
  실제 실행 성공 / 차단됨**으로 구분한다. 로컬 테스트나 푸시만으로 해결 완료를
  주장하지 않는다. 진행 중 보고에는 확인된 증거와 다음 확인 항목을 제공하고,
  차단됐으면 이유와 필요한 최소 조치를 정확히 안내한다.
- 처리 기록은 기존 관련 문서에 발생·검증 시각, 실행 링크, 원인, 이전 수정의 한계,
  수정 방향·커밋, 테스트, 실제 실행 결과, 미확인 사항을 추가한다.
  특정 충돌 재발 방지를 모든 미래 충돌의 영구 해결로 설명하지 않는다.
- Mac 테스트 오류와 실제 Comma 장애를 구분한다. 실기 로그 없이 기기 장애로 보고하지
  않는다. 사용자는 HACS 업데이트·HA 재시작 및 원격 터미널의 연결·Git Pull·재부팅
  버튼만 조작하며, 분석·코드 통합·커밋·푸시·발행은 에이전트가 담당한다.
  감시 자동화는 별도 요청이 있을 때만 생성한다.

과거 처리 기록: [GitHub Actions 상태](docs/GITHUB_ACTIONS_HEALTH.md).

## HA 원격 SSH 진단 가이드 — 2026-10-04

### 접속 경로와 범위

- HA SSH 주소(`$HA_SSH`)와 키 파일(`$HA_SSH_KEY`)은 `AGENTS.local.md`에서 확인한다. 개인키/비밀번호/HA 토큰을 출력하거나 문서·커밋에 넣지 않는다.
- 집 LAN 또는 사용자가 이미 구성한 VPN에서 주소가 연결돼야 한다. 연결 실패 시 주소/네트워크/인증을 구분하고 임의로 SSH 설정·키·방화벽을 변경하지 않는다.
- 기본 연결 확인:
  ```bash
  ssh -o BatchMode=yes -o IdentitiesOnly=yes -o ConnectTimeout=10 -i "$HA_SSH_KEY" "$HA_SSH" 'echo SSH_OK; date -Iseconds'
  ```
- sandbox에서 `Operation not permitted`이면 같은 읽기 전용 명령을 네트워크 승인 경로로 실행한다. 이를 서버 인증 실패로 오인하지 않는다. 승인 거절 시 거절 이유를 보고하고 우회하지 않는다.
- 이 경로는 **HA 서버 진단용**이다. Comma SSH 접근 또는 `/data/openpilot` 파일 수정의 허가가 아니다. HA 설치/재시작, 운영 DB 변경, 압축/복원/삭제, rsync·직접 파일 배포를 진단 요청만으로 실행하지 않는다. HA 반영 절차는 3절을 따른다.

### 위치와 읽기 전용 DB 검사

- 설치 코드: `/config/custom_components/carrot_ha/`; 버전은 manifest.json에서 확인.
- archive: `/config/carrot_ha/<entry_id>.sqlite3`. 활성 DB의 ID는 `AGENTS.local.md`를 참고한다. 작은 예전 DB도 있으므로 파일 목록과 엔트리 매핑을 확인하고 이 ID를 영구 고정값으로 가정하지 않는다.
- 원격 Python3/sqlite3 사용 가능. Python은 `sqlite3.connect(path.resolve().as_uri() + '?mode=ro', uri=True)` 및 `PRAGMA query_only=ON`으로 접속한다. 운영 파일에 VACUUM/UPDATE/DELETE/DDL을 실행하지 않는다.
- 최근 상태는 kind='state'에 대해 observed DESC LIMIT으로 조회한다. 측정시각은 data.field_measured_at를 우선 확인한다. updated/observed 시각만으로 차량 CAN 신호가 신선하다고 판단하지 않는다.
- 이벤트 body는 손실 없는 압축 wrapper일 수 있다. `json.loads(body)['data']`는 SQL용 projection일 수 있어 전체 원본과 동일하지 않다. 전체 원문 검증은 설치된 `archive_codec.py`의 loads/unpack을 사용한다(해당 파일만 importlib로 로드 가능). 일반 sqlite3에는 carrot_unpack SQL 함수가 자동 등록되지 않는다.
- 토큰이 들어 있는 config entry 파일이나 전체 위치/GPS 원문을 출력하지 않는다. 필요한 상태값/집계만 출력한다. 400MB급 전체 스캔은 동시에 반복 실행하지 않고 제한된 진단에서 수행한다.

### DB 압축의 실효성 검증

- beta.2 이상 설치만으로 압축은 실행되지 않는다. `<db>.compression-enabled` 존재 여부, `<db>.compression-status.json`의 phase/operation/compressed_rows/database_bytes/error를 먼저 확인한다.
- `<db>.before-compression.sqlite3`는 변환 전 백업이다. `.partial`은 미완료 산출물이므로 유효 백업으로 취급하지 않는다.
- 검증 항목: DB 실제 bytes, WAL/백업을 포함한 총 디스크 사용량, page_count/page_size/freelist_count, kind별 행 수/본문 bytes, `_carrot_archive_v1` wrapper 행 수, SQLite quick_check 또는 필요 시 integrity_check.
- 압축 전후 효과는 같은 기록집합의 원문 bytes와 저장 bytes를 비교한다. 압축 후 새 기록 추가/보관기간 purge/변경 가능한 cloud state를 구분한다. 단순 파일 크기 차이만으로 압축률이나 데이터 무손실을 확정하지 않는다.
- 백업과 변환 후 DB에 공통으로 남은 불변 이벤트를 codec으로 복원해 원문/hash와 비교한다. 새로 추가되거나 정상 보존기간에 따라 삭제된 행을 손실로 오인하지 않는다. API/그래프/전비/충전 내역도 별도 검증한다.
- 백업을 유지하면 운영 DB가 줄어도 합산 디스크 사용량은 늘 수 있다. 검증 목적으로 백업을 자동 삭제하지 않는다.
- 압축을 아직 실행하지 않았다면 ‘기능 설치됨, 실제 운영 절감 미검증’으로 보고한다. 압축 실행은 운영 DB 변환이므로 사용자 요청 범위를 확인하고, 실행 전 백업·여유 공간과 서비스 entry_id를 검증한다. 원격 SSH에서 수동 SQL 변환 대신 통합의 compress_archive/restore_archive 서비스를 사용한다.

## Temporary raw CAN capture — 2026-10-04

Raw CAN analysis is stored in separate gzip files, never the HA archive SQLite.
Read [docs/raw-can-capture.md](docs/raw-can-capture.md) before activating or analyzing
it. After HA and Git-managed Comma updates, start `carrot_ha.start_can_capture`
with the relevant entry ID. Verify real `.json.gz` arrival and frame timestamps
before claiming capture is running. Use the existing HA SSH access guide to read
`/config/carrot_ha/can-analysis/<entry_id>/`; do not patch Comma source remotely.
Physical CPU/load and stream completeness require device evidence.

### CAN 분석 자료 색인

CAN 연구의 기준 저장소는 비공개 `helico717/meb-can-research`이다.
충전 또는 다른 CAN 데이터의 분석·수정 전 `docs/can-analysis-index.md`의 이전 안내를
따라 연구 저장소의 AGENTS.md·색인·해당 날짜 분석 보고서를 읽는다.
새 분석 도구·실측 보고서·대장·실차 양식은 연구 저장소에 추가하고 색인을 갱신한다.
HA 수신 어댑터와 제품 적용·릴리즈 기록은 이 저장소에, Comma 실행 코드는 openpilot에 유지한다.
연구 저장소는 HACS/Comma 실행 의존성이 아니며, 접근은 사용자 Git 인증 또는 GitHub 앱의
저장소 허용 범위에 따른다. 원시 로그·개인 메모·인증정보는 연구 저장소에도 커밋하지 않는다.
요청 모드의 일치를 커넥터 연결·실제 전류 또는 모든 UDS 정의의 검증으로 확대하지 않는다.

## HA 전용 차계부 — 2026-10-06

에이전트가 작성하는 문서·지침·변경 기록은 한국어 또는 영어로 작성하고, 커밋 전에
다른 언어의 우발적 혼입을 확인·수정한다. 의도적인 제품 번역과 참고 원문은 구분한다.

차계부 작업 전에 [vehicle-journal/AGENTS.md](vehicle-journal/AGENTS.md)를 읽는다.
차계부의 모든 커밋은 기능·버그·UI·테스트·문서·배포 정책을 포함한 모든 변경을
`vehicle-journal/CHANGELOG.md`에 함께 기록한다. pre-release와 정식 릴리즈 노트는
해당 커밋 범위의 전체 변경을 포함하며, 정식 노트에는 직전 정식 릴리즈 이후의 중간
베타 변경도 누적해 기록한다. git log·diff와 대조해 누락을 확인한다.
Antigravity 등 개발 에이전트는 [차계부 배포·인계 절차](vehicle-journal/deployment.md)도
읽는다. 배포와 발행은 이 문서 3절을 따른다.
차계부 설계·지침·참고 자료·변경 이력은 `vehicle-journal/`, 향후 실행 코드는
`custom_components/carrot_ha/vehicle_journal/`에 둔다. 기존 통합 연결부에도 해당
지침을 적용한다. 커밋 접두사는 `vehicle-journal:`이다. 장기 저장·집계·수동 기록·
조회는 HA 로컬에서 처리하고 차계부 때문에 차량 수신기 요청·변경을 추가하지 않는다.
문서와 미연결 SQL만 변경한 단계에는 버전 상승·HACS 릴리즈를 하지 않는다.
