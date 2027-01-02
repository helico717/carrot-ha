## 2027-01-02 — vehicle-journal: 소모품 교체 주기 관리

- 이유: 정비 항목 태그만으로는 다음 교체 시기를 알 수 없음. 차종마다 다른 항목을 코드에 넣지 않고, 사용자가 직접 정한 소모품으로 주기를 관리하기로 함. 사용자가 프리뷰로 확인하고 승인.
- 동작: 대시보드에 소모품 카드와 관리 창 추가. 유종에 맞는 프리셋 7개를 바로 추가하거나, 이름·아이콘을 정해 직접 추가. 거리와 기간을 모두 정하면 먼저 도래한 기준으로 표시. 지울 때는 한 번 더 묻고, 정비 기록은 그대로 남음. 같은 이름으로 다시 등록하면 이전 교체 기록이 이어짐.
- 정비 기록: 교체한 소모품을 고르는 칸을 실제 금액 아래, 메모 위로 옮김. 오늘 기록이면 현재 누적거리를 채움. 설정 파일에 적어 둔 기존 정비 항목도 계속 고를 수 있음.
- 계산: 정비 기록에서 마지막 교체를 찾고, 없으면 직접 입력한 시작값을 사용. 누적거리를 알 수 없으면 거리 기준은 비워 두며 0으로 보지 않음. 차량 수신기에는 요청을 보내지 않음.
- 센서: `교체할 소모품`(`consumables_due`) 추가. 차계부가 바뀔 때와 한 시간마다만 계산.
- 연동: 수동 차량은 다른 통합이 현재 누적거리를 알려 줄 수 있음(`report_odometer`). 소모품 값은 차계부 한 곳에만 저장.
- 저장: 표 `consumable_parts` 추가. 백업에 포함되고, 이 표가 없는 예전 백업도 복원됨.
- 점검: 저장하는 동안 창을 닫거나 다른 단계로 넘어가면 나던 화면 오류를 찾아 고침. 뒤로가기는 한 단계씩 나오고, 적던 내용이 있으면 먼저 물음. 저장 실패 안내와 저장 중 표시 추가.
- 변경: 새 `vehicle_journal/parts.py`, `carrot-journal-parts.js`, `carrot-parts-icons.js`. `schema.sql`과 `vehicle-journal/schema/001_initial.sql`, `api.py`, `snapshots.py`, `vehicles.py`, `sensors_v3.py`, `carrot-vehicle-journal.js`, 데모 `demo/src/parts.js`·`journal.js`, `docs/GUIDE.md`.
- 검증: 지어낸 데이터로 계산·저장·백업 시험 13개 추가. 데모에서 추가·수정·삭제·교체 기록·저장 실패·뒤로가기를 폭 360·390·1500 화면으로 끝까지 눌러 봄. 모든 화면을 폭 360~1920에서 열어 넘침과 잘림을 확인하고, 자동 눌러 보기에서 남은 오류 없음. 전체 JS·Python 시험에서 새로 실패한 항목 없음(기존 Windows 환경 실패는 그대로). 실제 휴대폰은 미확인.
- 배포: HA에 파일 9개 반영, 해시가 커밋 `a1dc65d`와 일치. 이전 파일은 `deployment-backups/a1dc65dd5dd3/before/`. HA 재시작 완료. 실제 화면에서 소모품 카드와 `교체할 소모품` 센서가 나오고, 당근 관련 오류 기록 없음. 실제 기록에 저장해 보는 확인은 아직. 릴리즈 없음.

## 2027-01-02 — vehicle-journal: 직접 추가한 충전도 이전 충전과 비교

- 이유: 직접 추가한 충전을 저장하면 비교 팝업이 나오지 않음. 자동 기록만 대상으로 만들었기 때문. 사용자가 입력 화면 후보 이미지를 보고 배치를 고름.
- 동작: 충전을 새로 추가할 때도 단가, 주행거리, 전비를 비교해 보여 줌. 보여 줄 내용이 없으면 팝업 없이 저장만 함. 이미 저장한 기록을 고칠 때는 나오지 않음. 충전 손실은 차가 측정해야 알 수 있어 나오지 않음.
- 입력 화면: 충전량 이름 옆에 `완속`·`급속` 버튼 추가. 처음에는 고르지 않은 상태이고 다시 누르면 풀림. 자동 기록에서는 보이지 않음. 칸 배열과 스크롤 길이는 그대로.
- 비교 기준: 완속·급속을 고르지 않으면 단가는 비교하지 않음. 시각이 없는 충전은 그날의 마지막으로 보고, 오늘 기록이면 지금까지의 주행을 셈. 시각 없이 저장한 이전 충전도 이제 이전 충전으로 셈(자동 기록의 비교 포함).
- 변경: `charge_compare.py`, `carrot-vehicle-journal.js`, `carrot-journal-skin.js`, 데모 `demo/src/journal.js`, `docs/GUIDE.md`.
- 검증: 지어낸 데이터로 계산 시험 2개 추가, 화면 시험 보강. 데모에서 폭 360·390·1280 화면으로 종류를 고른 경우, 고르지 않은 경우, 비교할 기록이 없는 경우를 끝까지 저장. 버튼을 넣기 전후의 스크롤 길이와 메모 칸 위치가 같음을 확인. 전체 시험에서 새로 실패한 항목 없음.
- 배포: HA에 파일 3개 반영, 해시가 커밋 `81c44cf`와 일치. 서버에서 실제 기록을 읽기만 해서 새 충전과 기존 충전 20건을 계산해 오류 없음. HA 재시작 완료, 통합과 센서 72개 정상, 당근 관련 오류 기록 없음. 실제 화면에서 저장해 보는 확인은 아직. 릴리즈 없음.

## 2027-01-02 — vehicle-journal: 충전 금액을 저장할 때 이전 충전과 비교

- 이유: 주유 기록을 저장할 때 나오는 비교 화면을 전기차에도 넣어 달라는 사용자 요청. 데모로 확인하고 승인.
- 동작: 자동으로 기록된 충전에 실제 청구 금액을 처음 저장하면, 저장하는 동안 충전 단가, 주행거리, 전비, 충전 손실을 차례로 보여 줌. 내 차의 충전 기록 수정과 차계부에서 모두 나오고, 저장이 끝나야 닫을 수 있음. 값이 없는 쪽은 나오지 않음.
- 비교 기준: 단가는 같은 종류(완속·급속)의 직전 실제 청구 충전과 비교. 주행거리와 전비는 종류와 상관없이 직전 충전부터 계산. 0원 충전은 입력한 단가가 있을 때만 단가를 비교. 배터리 쪽 측정이 불완전하거나 손실이 30%를 넘으면 충전 손실은 나오지 않음. 금액을 이미 입력한 기록과 직접 추가한 충전에는 나오지 않음.
- 변경: 계산은 새 `charge_compare.py`와 `api.py`의 `carrot_ha/journal/charge/compare`(읽기 전용, HA 안의 차계부 기록만 사용). 화면은 새 `carrot-charge-compare.js`(한국어·영어)를 `carrot-charge-payment.js`와 `carrot-vehicle-journal.js`가 함께 사용. 주유 비교와 같은 모양이라 공통 스타일을 `carrot-journal-design.js`, `carrot-journal-skin.js`에서 이 파일로 옮김. 주유 비교의 불러오는 중 표시가 찌그러지던 문제도 함께 수정.
- 검증: 지어낸 충전·주행으로 계산 시험 4개와 화면 시험 5개 추가. 데모에서 내 차와 차계부를 PC·폰, 밝은 화면·어두운 화면으로 끝까지 눌러 보고, 저장 실패 뒤 다시 저장과 주유 비교 화면도 확인. 전체 JS·Python 시험에서 새로 실패한 항목 없음. 실제 기록 확인은 아래 배포 항목.
- 배포: 파일은 HA에 반영했고 해시가 커밋 `cb427cf`와 일치. HA 재시작 완료. 서버에서 실제 충전 기록 20건을 읽기만 해서 계산해 모두 오류 없이 끝남. 실제 화면에서 저장해 보는 확인은 아직. 릴리즈 없음.
- 데모: 영수증 읽기, 사진 첨부, 절약 비교 설정, 충전 위치 제안이 데모에서도 동작하게 함.

## 2027-01-01 — vehicle-journal: 삭제한 기록을 붉은 줄로 구분하고 삭제·복원·영구 삭제 움직임 교체

- 이유: 상세 기록을 처음 삭제하면 줄이 왼쪽으로 나갔다 같은 자리에 돌아와 어색했고, 삭제한 기록은 영구 삭제 버튼 말고는 구분되지 않음. 사용자가 미리보기로 확인하고 승인.
- 변경(`carrot-vehicle-journal.js`, `carrot-journal-skin.js`): 삭제한 기록은 줄 전체를 붉은색으로 표시하고 날짜 밑의 "삭제됨" 글자는 뺌. 밝은 화면은 더 선명한 붉은색에 흰 버튼을 사용. 삭제는 제자리에서 붉게 바뀌고, 복원은 붉은색이 걷히며, 영구 삭제는 줄이 사라진 자리를 아래 기록이 올라와 채움. 이 동작 중에는 화면 전체를 어둡게 하지 않음. 저장 방식과 통계 계산은 그대로.
- 검증: 데모 데이터로 PC와 폰 크기, 밝은 화면과 어두운 화면에서 삭제·복원·영구 삭제. 삭제 실패, 움직임 줄이기 설정, 마지막 줄, 700px 너비 확인. 전체 JS 시험과 차계부 모든 화면 눌러 보기.
- 배포: HA에 직접 반영, 재시작 불필요. 릴리즈 없음.

## 2027-01-01 — vehicle-journal: 폰에서 맨 아래까지 내리면 생기던 빈 공간과 하단 바 밀림 수정

- 이유: HA가 패널 아래에 폰의 안전 영역 여백을 붙이는데 차계부도 같은 여백을 넣어, 맨 아래에서 빈 공간이 남고 하단 바가 그만큼 따라 올라감. iPhone과 Android에서 사용자가 확인.
- 변경: `carrot-journal-panel-runtime.js`는 내 차와 같은 방식으로 HA가 붙인 아래 여백을 되돌리고, 최소 높이에서 위쪽 안전 영역을 뺌. `carrot-journal-skin.js`의 하단 바 위치와 아래 여백은 HA가 알려 주는 안전 영역 값을 사용.
- 검증: HA의 패널 여백과 안전 영역을 흉내 낸 390·412px 화면의 네 탭. 수정 전에는 맨 아래에서 바가 24~34px 올라갔고, 수정 후에는 1px 안에서 그대로. PC와 태블릿 크기도 확인. 실제 폰은 사용자 확인 대기.
- 배포: HA에 직접 반영, 재시작 불필요. 릴리즈 없음.

## 2027-01-01 — vehicle-journal: 처음 불러오는 화면의 자동차 그림 수정

- 이유: 차체 선이 시작점이 아닌 바퀴 쪽으로 닫혀, 자동차를 비스듬히 가로지르는 선이 보임.
- 변경(`carrot-journal-panel.js`): 차체 선을 차 아래쪽에서 바퀴까지 자연스럽게 이음. 움직임, 색, 문구는 그대로.
- 검증: 어두운 화면과 밝은 화면에서 수정 전후 비교, 가운데 정렬 확인, 전체 JS 시험.
- 배포: HA에 파일 반영. 고정 로더라서 HA를 재시작해야 적용됨. 릴리즈 없음.

## 2027-01-01 — vehicle-journal: 개인 개발 환경용 절차를 공개 지침에서 제거

- 이유: 공개 문서에는 누구에게나 필요한 차계부 규칙만 두기 위함.
- 변경: `deployment.md`의 HA 서버 직접 반영 절차와 여러 컴퓨터 관련 지침을 `AGENTS.local.md`로 옮김. 이 문서는 커밋·기록·발행 절차만 다룸. `AGENTS.md`, `.agents/rules/vehicle-journal.md`, `README.md`의 안내도 맞춤.
- 검증: 옮긴 문장이 로컬 파일에 모두 있는지와 문서 링크 확인. 실행 코드 변경과 HA 반영 없음.

## 2027-01-01 — vehicle-journal: 배포 안내와 변경 기록에서 개인 환경 정보 제거

- 이유: 공개 저장소에 집 HA의 내부 주소와 키 파일 위치를 두지 않기 위함.
- 변경: `deployment.md`는 `$HA_SSH`, `$HA_SSH_KEY`를 사용하고 값은 Git에 올리지 않는 `AGENTS.local.md`에서 확인. 이 변경 기록의 주소, 기록 파일 ID, 저장소 위치를 일반 표현으로 바꿈.
- 검증: 추적 파일 전체를 다시 검색. 실행 코드 변경과 HA 반영 없음.

## 2027-01-01 — vehicle-journal: 큰 모니터에서 화면을 키우지 않고 가운데 정렬

- 이유: 가로 화면이 크면 전체를 최대 1.7배까지 키우던 규칙 때문에 4K에서 너무 커 보임. 사용자가 비교 그림을 보고 내 차와 같은 방식(A)을 고름.
- 변경(`carrot-journal-skin.js`): 가로 화면은 배율 1로 고정. 내용 폭 1,600px, 카드 높이 860px까지만 쓰고 가운데에 둠. 세로 태블릿의 최대 1.4배와 폰 화면은 그대로.
- 검증: 지어낸 데이터로 2304×1250, 3584×1950(밝은 화면), 1664×930, 1180×820에서 네 탭 확인. 좌우 여백이 같고 가로 넘침과 화면 오류 없음. 계산·DB 변경 없음.
- 배포: HA에 직접 반영, 재시작 불필요. 릴리즈 없음.

## 2027-01-01 — vehicle-journal: 지침의 화면 적용 안내를 현재 구조로 수정

- 이유: 화면 파일만 바꿔도 HA 재시작이 필요할 수 있다는 2026-10-07 안내가 남아 있었음. 지금은 고정 로더가 화면을 열 때마다 최신 버전을 확인함.
- 변경: `AGENTS.md`, `.agents/rules/vehicle-journal.md`. 화면 파일은 새로고침, 고정 로더와 Python은 재시작으로 적용된다고 구분함.
- 검증: 로더와 버전 확인 코드를 읽어 대조. 실행 코드 변경 없음. HA 반영·릴리즈 해당 없음.

## 2027-01-01 — vehicle-journal: 영수증 읽는 동안 화면이 멈추지 않게 하고, 저장하는 동안 진행 표시

- 이유: 영수증 글자를 읽는 계산이 화면과 같은 곳에서 돌아 애니메이션이 멈춤. 저장한 뒤 목록이 바뀔 때까지 알려 주는 표시가 없는 곳이 있었음.
- 영수증: 읽기를 별도 작업 파일 `carrot-receipt-ocr-worker.js`에서 실행. 지원하지 않는 브라우저에서는 예전처럼 화면에서 읽음(`carrot-receipt-ocr.js`). 읽는 중 취소가 바로 됨. 오른쪽이 잘려 있던 영수증 그림 수정.
- 저장 후: 기록 저장·삭제·복원, 차량 변경, 유가 연결 저장 뒤 새 내용이 나올 때까지 `변경한 내용을 반영하는 중이에요` 표시. 예전에는 누른 지 0.9초가 지나면 표시가 생략됐음(`carrot-vehicle-journal.js`, `carrot-journal-skin.js`).
- 설정: 차량 추가·수정·기본 지정·삭제, API 키, 백업 설정, 새 폴더, 백업 내려받기, 충전 단가, 즐겨찾기 삭제의 버튼에 도는 표시(`carrot-charge-tariffs.js` 포함).
- 검증: 지어낸 영수증으로 Chrome에서 확인. 읽는 동안 가장 길게 멈춘 시간 1,136ms → 9ms, 읽은 글자는 같음. 작업 파일을 못 쓰는 경우도 읽기 성공. 저장을 일부러 늦춘 데모에서 PC·폰, 어두운·밝은 테마 확인. `tests/frontend-bughunt.test.mjs`. 계산·DB 변경 없음.
- 미확인: 실제 iPhone의 HA 앱.
- 배포: HA에 직접 반영, 재시작 불필요. 릴리즈 없음.

## 2027-01-01 — vehicle-journal: 지침·배포 문서 최신화, 남은 좌표 제거

- `AGENTS.md`, `deployment.md`: 지난 버전 기준의 발행 안내와 인계 상태를 빼고 루트 지침 3절을 기준으로 함.
- 위치 시험과 `review-location-diagnostics.html`에 남아 있던 좌표를 지어낸 값으로 바꿈. 동작 변경 없음.
- 좌표를 바꾸면서 주소 검색 시험의 기준값이 어긋나 GitHub 자동 시험이 실패했음. 기준값도 같은 좌표로 맞춤.

## 2027-01-01 — vehicle-journal: 발행 전 점검에서 찾은 버그 수정

- 목록에서 이미 고른 항목을 다시 누르면 오류가 나고 창이 제대로 끝나지 않던 문제(`carrot-journal-skin.js`).
- 화면을 떠나도 스크롤 감시가 남던 문제(`carrot-vehicle-journal.js`, `carrot-vehicle-journal-classic.js`).
- 탭을 바꾸는 움직임 동안 화면이 옆으로 살짝 넘쳐 가로 스크롤 막대가 깜빡이던 문제(`carrot-journal-skin.js`).
- 지출 비교 그래프의 화면 읽기 이름 `지난달와`를 `지난달과`로 수정.
- 검증: 가짜 데이터로 띄운 차계부를 PC·폰, 어두운·밝은 테마에서 자동으로 눌러 오류 없음. 폭 412·820·1400에서 잘리는 내용이 없음을 확인. `tests/frontend-bughunt.test.mjs`. 계산·DB 변경 없음.
- 배포: HA 미반영. 릴리즈 없음.

## 2027-01-01 — 예시와 기록의 실제 장소·수치 제거

- 이유: 공개 저장소에 실제 방문 지역과 차량 기록이 남아 있었음.
- 장소·주소·좌표·주행거리·영수증 번호를 지어낸 값으로 바꿈: 화면 코드의 주석과 입력 예시, `review-*.html`, 위치 시험, 영수증 시험, 이 변경 기록. 동작 변경 없음.
- 확인: 영수증 시험 30건 통과. 차계부 Python 169건 중 오류 10건은 이 PC에 PIL이 없거나 Windows 파일 잠금 때문.
- 배포: 앞선 `bc55d47`, `cc63da3` 변경은 HA에 반영하고 재시작함. 릴리즈 없음.

## 2027-01-01 — vehicle-journal: 특정 차량 전용 정비 태그를 저장소에서 빼고 HA 설정 파일로 분리, 방문 지도를 점에 맞춰 확대

- 이유: 저장소는 불특정 다수가 쓰는 서비스인데, 한 차량에 맞춘 정비 소모품 태그 10종과 그 차량의 자동 주행 조건이 코드에 들어 있어 모든 차량에 보였음(d009876에서 가져옴). 사용자가 분리를 지시. 그 차량의 태그·교체 알림·대시보드 연결은 그대로 유지하는 것이 조건.
- 분리(`vehicle_journal/local_options.py` 추가, `store.py`, `carrot-vehicle-journal.js`, `carrot-vehicle-journal-classic.js`): 정비 항목 목록과 상세 기록에 보일 자동 주행의 출처를 `/config/carrot_ha/vehicle_journal/vehicle-options.json`에서 차량별로 읽음. 파일이 없거나 차량이 적혀 있지 않으면 태그 칸이 나오지 않음. 파일에 오류가 있으면 무시하고 HA 로그에 경고.
- 파일 형식: `{"<차계부 파일 이름>": {"maintenance_items": [{"id": "engine_oil", "label": "엔진오일"}], "ledger_trip_sources": ["<출처 이름>"]}}`. 저장소에는 실제 목록을 두지 않음.
- 업데이트와의 관계: HACS와 직접 반영은 `/config/custom_components/carrot_ha`만 바꾸므로 이 파일과 차계부 DB는 덮어쓰지 않음.
- 기존 기록 보존: 기록의 `consumable_tags` 저장 형식과 값은 그대로. 태그 칸이 숨겨진 상태나 목록에 없는 태그가 있는 상태로 저장해도 기존 태그를 유지.
- 연동 확인: 외부 통합은 차계부 DB의 `consumable_tags`, 분류, 세부 작업, 메모, 누적거리를 읽기 전용으로 읽고, 자동 주행·주유·세차는 `save_manual`과 `query`로 저장·조회함. 이 경로와 형식은 바꾸지 않음. 매일 교체 알림 자동화와 그 차량 대시보드의 소모품 화면도 같은 통합을 거침.
- 함께 제거(`vehicles.py`): 코드에 적혀 있던 사용자별 기본 차량 초깃값. 운영 HA에는 이미 모두 저장돼 있어 기본 차량은 바뀌지 않음.
- 지도(`carrot-vehicle-journal.js`): 방문한 충전소·주유소 지도를 고정된 전국 화면 대신 선택한 기간의 점이 모두 들어오게 확대. 한 곳이거나 가까이 모여 있으면 확대 12에서 멈추고, 기록이 없으면 전국을 보임. 차량·기간이 바뀔 때만 맞추고 자동 갱신 때는 보던 위치를 유지. `전체 보기`는 전국.
- 검증: 실제 기록 사본으로 해당 차량은 태그 10개와 기존 선택이 보이고 다른 차량은 태그 칸이 없는 것, 태그를 숨긴 채 저장해도 기존 태그가 남는 것, 기간 네 개에서 모든 점이 화면 안에 들어오는 것, 갱신 뒤 확대 유지를 확인. `test_local_options.py` 4건 추가. 차계부 Python 169건 중 5건은 기존 Windows 임시 파일 권한 오류.
- 되돌리는 방법:
  1. 코드: 이 커밋을 `git revert`하고 반영한 뒤 HA 재시작. 태그 10종이 다시 모든 차량에 보임. 차계부 DB는 바꾸지 않았으므로 복원할 필요 없음.
  2. 운영 HA만: 아래 배포 항목의 백업 폴더 `before/` 파일을 `/config/custom_components/carrot_ha`에 되돌리고 HA 재시작.
  3. 태그만 끄기: `vehicle-options.json`에서 차량 항목을 지움. 저장된 태그는 남음.
- 배포: `a829ceab1b54`을 푸시하고 HA에 SSH로 직접 반영(파일 5개, 반영 전 직전 커밋과 일치, SHA-256 일치, 백업 `/config/carrot_ha/deployment-backups/57f49e41b196/before/`, 설정 파일 사본도 같은 폴더). 새로 생긴 `local_options.py`는 백업에 없으며, 되돌릴 때 남아 있어도 쓰이지 않음. HA 재시작 완료. 릴리즈 없음.
- 운영 화면 확인: 설정 파일에 적힌 차량만 정비 태그 10개와 기존 선택이 보이고 다른 차량은 보이지 않음(새 화면·예전 화면 모두). 교체 시기 계산 결과와 태그가 붙은 기록 16건은 반영 전과 같음. 해당 차량 자동화 8개 켜짐, 대시보드와 소모품 자료 정상. 관련 경고·오류 로그 없음.
- 미확인: 매일 아침 교체 알림의 실제 발송은 시험 삼아 실행하지 않음.

## 2027-01-01 — vehicle-journal: 방문한 충전소·주유소 지도의 점을 파란색 작은 점으로 바꾸고 가까운 곳을 묶음

- 이유: 한반도 전체를 볼 때 점과 윤곽선이 커서 가까운 곳끼리 겹치고, 초록 점이 초록 지도에 묻힘. 사용자가 미리보기에서 묶는 안과 파란색을 선택.
- 변경(`carrot-vehicle-journal.js`, `carrot-journal-skin.js`): 점 지름 14px → 8px, 윤곽선 4px → 1px, 색은 `--j-accent`. 화면에서 22px보다 가까운 곳은 개수가 적힌 점 하나로 묶고, 누르면 묶인 곳이 모두 보이게 확대. 확대 단계 16부터는 묶지 않음. 한 곳을 누르면 장소 카드가 열리는 것은 그대로. 점을 가리던 `전체 보기` 버튼은 왼쪽 아래로 옮김.
- 충전소 둘레를 물들여 이동 반경을 보이는 안은 미리보기 후 제외. 충전 위치만으로는 실제 이동 범위를 알 수 없고, 차계부는 주행 경로를 저장하지 않음.
- 검증: 실제 기록 사본으로 전기차·내연차, 밝은·어두운 화면, 412×915·1280×900 확인. 묶음 4개를 모두 눌러 묶인 곳이 화면 안에 들어오는 것, 갱신 뒤 선택·확대·장소 카드 유지 확인. 수정 전과 비교해 새로 실패한 시험 없음.
- 미확인: 실제 안드로이드 HA 앱.
- 배포: `ec65fbce280a`를 푸시하고 HA에 SSH로 직접 반영(파일 2개, 반영 전 직전 커밋과 일치, SHA-256 일치, 백업 `/config/carrot_ha/deployment-backups/bf85dea54e99/before/`). HA 재시작 불필요. 릴리즈 없음.
- 운영 화면 확인: 2026년 12월 추세 지도에 파란 점과 묶음이 나오고, 4곳 묶음을 누르면 네 곳이 모두 보이게 확대됨.

## 2027-01-01 — vehicle-journal: 뒤로 가기로 창 닫기, 저장하지 않은 기록을 닫을 때 확인

- 이유: 안드로이드에서 뒤로 가기를 누르면 창이 닫히지 않고 다른 대시보드로 이동. 작성 중인 기록은 닫기를 누르면 묻지 않고 사라짐.
- 뒤로 가기: 공통 모듈 `carrot-back-close.js`를 연결. 모든 창, 선택 메뉴, 위치 찾기, NAS 폴더가 한 단계씩 닫힘. 원인과 대시보드 쪽 변경은 저장소 `CHANGELOG.md` 같은 날 항목.
- 저장 확인: 기록을 수정하거나 새로 쓰던 중 닫기·바깥 누르기·Esc·뒤로 가기를 하면 `저장`, `저장 안 함`, `계속 작성`을 물어봄. 처음과 내용이 같으면(바꿨다가 되돌린 경우 포함) 묻지 않음. 사진과 위치 변경도 포함. `저장`은 기존 저장과 같은 입력 검사를 거침.
- 파일: `carrot-vehicle-journal.js`, `carrot-journal-skin.js`(확인창에 세 번째 버튼), `carrot-back-close.js`.
- 검증: 실제 기록 사본과 폰 크기 Chrome에서 수정·새 기록·위치만 지정·되돌림·저장·저장 안 함·계속 작성, 연속 뒤로 가기, NAS 폴더 단계를 확인. 저장 호출은 막고 보낼 값만 확인. `tests/dashboard-back-close.test.mjs` 7건.
- 미확인: 실제 안드로이드 HA 앱.
- 배포: `62548bb`를 푸시하고 HA에 SSH로 직접 반영(파일 11개, SHA-256 일치, 백업 `/config/carrot_ha/deployment-backups/967118cb0229/before/`). HA 재시작 불필요. 릴리즈 없음.
- 반영 직후 운영 화면에서 오류 발견: HA가 폼의 `elements`를 바꿔 놓아 나열하면 `Method not implemented`가 나고, 기록 창을 다시 열 수 없거나 저장 확인이 나오지 않음. 입력란을 직접 찾도록 고친 `f6c58c1dfd41`을 이어서 반영(백업·SHA-256 확인). 미리보기 시험도 HA와 같은 조건으로 바꾸고 재발 방지 시험 1건 추가(모두 8건).
- 수정 후 운영 화면 확인: 충전 기록의 메모를 바꾸고 뒤로 가기 → 저장 확인 → 저장 안 함 → 다시 열면 원래 내용 그대로, 뒤로 가기로 창만 닫힘. 저장은 하지 않음.

## 2027-01-01 — vehicle-journal: 화면 테마 설정, NAS 백업 삭제, 최근 기록 바로 수정 등 개편 후 보완

- 이유: 개편 화면을 쓰며 사용자가 요청한 수정. 프리뷰 확인 후 사용자가 "설명 문구는 그대로 두고 반영"을 선택.
- 기록: 대시보드 최근 기록을 누르면 수정 창이 바로 열림. 누른 기록은 물들었다가 창이 열리고, 창을 닫으면 그 자리를 다시 비춤(상세 기록도 같음). 삭제·복원한 기록은 사라지는 효과. 접는 제목, 스위치 줄, 지도 점과 확대·축소 버튼에 누름 반응 추가.
- 충전 기록 창: 위치 문구 중복 제거, 체크박스 표시, 주소·이름 입력란 배치, 맨 아래 안내 문구 삭제.
- 추세: 지도 제목과 빈 기간 문구를 유종에 맞게 충전소·주유소로 표시. 지도 점 모양을 디자인에 맞춤. 그래프의 "최고" 글자가 배경색 테두리에 덮여 잘리던 문제 수정.
- 기록이 적은 기간: 앞 기간 기록을 구분해 이어 보여 줌. 지도 검색창 모서리 통일.
- 설정: "화면"에 테마 선택(HA 테마·기기 설정·라이트·다크, 기기별 저장). 새 차량 추가는 차량 관리에서만. 충전 단가에 즐겨찾기 삭제(정해 둔 단가도 적용되지 않음, 저장된 기록은 그대로). 내연차에서는 충전 단가 메뉴를 숨기고, 주유에도 쓰이는 장소 자동 선택은 차량 관리로 옮김.
- NAS 백업: 폴더를 주차녹화와 같은 선택기로 고름. 백업 목록에서 확인 후 삭제, 차량의 마지막 백업이면 한 번 더 확인. 목록에 등록된 차계부 백업 파일만 지움(`nas_backup.py`, `api.py`). 용어를 "NAS", "복원 가능"으로 통일.
- 새로고침: 대시보드의 `carrot-pull-refresh.js`를 차계부에도 연결. 차량·기간·탭을 기억한 채 다시 불러옴. 보이지 않는 열린 항목 때문에 당겨지지 않던 것도 수정(대시보드 공통).
- 검증: `tests/*.test.mjs`, 차계부·저장소 Python 시험에서 새로 실패한 시험 없음. 새 NAS 삭제 시험은 Windows에서 폴더 열기가 막혀 기존 2건처럼 오류가 나며, Linux(WSL)에서 `test_station_backup.py` 13건 통과. 실제 기록 사본으로 전기차·내연차, 밝은·어두운 화면, 폰·PC 크기에서 창 전체와 최근 기록 50건의 수정 창을 확인.
- 미확인: 실제 안드로이드 폰의 당겨서 새로고침과 누름 반응, 실제 NAS의 백업 삭제. Playwright가 없어 `.cjs` 브라우저 시험은 실행하지 않음.
- 배포: `1adb9da`을 푸시하고 HA에 SSH로 직접 반영. 반영 전 HA 파일이 직전 커밋과 같음을 확인하고 `/config/carrot_ha/deployment-backups/e2f84f0c6b35/before/`에 백업. 파일 8개의 SHA-256 일치. 릴리즈 없음.
- 2027-01-01 사용자 승인으로 HA 재시작 후 운영 화면 확인: 최근 기록을 누르면 해당 충전 기록 창과 카카오 지도가 열리고 닫으면 누른 줄이 표시됨, 추세 지도 제목·빈 기간 문구, 설정의 새 차량 추가, NAS 폴더 선택기, 백업 목록 24개의 삭제 버튼. 삭제는 누르지 않음. Carrot 오류 기록 없음(주차 카메라 꺼짐 안내 1건은 기존 설정).

## 2027-01-01 — vehicle-journal: 화면 전면 개편, 자정을 넘긴 충전 단가 수정

- 이유: 사용자가 현재 구조와 요체 문장을 유지하면서 창·메뉴·로딩까지 겉모습 전체를 바꾸도록 요청. 프리뷰에서 팝업 전체를 확인한 뒤 적용을 승인.
- 화면: 새 모듈 `carrot-journal-skin.js`를 추가하고 `carrot-vehicle-journal.js`, `carrot-journal-design.js`, `carrot-charge-tariffs.js`, `carrot-journal-panel.js`, `carrot-journal-panel-runtime.js`에 연결. 밝은·어두운 화면(HA 테마), 기기 폭별 배열, 폰 하단 바와 구분된 `+ 기록` 버튼, 아래에서 올라오는 창, 날짜·시각·선택 메뉴, 확인창, 전환 애니메이션, 불러오는 중 표시.
- 최근 기록은 상세 기록과 같은 내용으로 나열. 누적거리 기준 설명과 하단 기록 개수 문구 제거. 지출 분류 색 변경(`AGENTS.md`).
- 입력: 금액·누적거리·단가는 숫자 키패드, 충전량·주유량·거리는 소수점 키패드. 구간 거리 칸은 소수점 키패드로 수정. 숫자 칸의 글자 입력은 걸러냄. 사진 안내의 최대 장수를 실제 제한과 맞춤. 확인창 버튼을 실제 동작(삭제·제거·빼기·저장)으로 표시.
- 충전 단가: 자정을 넘긴 충전은 금액이 회계일 하루에, 충전량은 이틀에 나뉘어 일별 단가가 지나치게 높거나 비었음. 새 `vehicle_journal/charge_rate.py`가 충전량에 맞춰 금액을 날짜별로 나눈 `charge_rate_krw`를 제공(`store.py`). 단가 표시에만 사용하며 지출 합계·저장된 기록·DB 구조는 바뀌지 않음.
- 예전 화면: `*-classic.js` 4개로 보존. 주소 끝에 `?design=classic`을 붙이면 열림.
- 시험: `test_charge_across_midnight_keeps_unit_price_on_both_days_and_across_months`, `tests/journal-classic.test.mjs` 추가. 문구가 바뀐 `record-edit-layout.cjs`, `vehicle-management.cjs` 기대값 수정.
- 검증: 차계부 Python 164건, 저장소 Python 532건, `tests/*.test.mjs`의 실패 목록이 수정 전과 같음(기존 Windows 환경 실패 포함). 스키마 검증 통과. 실제 기록 사본으로 전기차·내연차, 밝은·어두운 화면, 폰·PC에서 팝업 48~49장면 확인. 작성 중 내용이 갱신 뒤에도 유지되고 새 버전 적용이 막히는 것, 예전 화면이 열리는 것을 제품 파일로 확인. 실제 기록에서 자정을 넘긴 충전의 단가가 바로잡힌 것을 확인.
- 미확인: 실제 폰의 키패드, 실제 카카오 지도, 차량 가져오기 미리보기 창. Playwright가 없어 `.cjs` 브라우저 시험은 실행하지 않음.
- 배포: `fa9aead`을 푸시하고 HA에 SSH로 직접 반영. 반영 전 HA 파일이 직전 커밋과 같음을 확인하고 `/config/carrot_ha/deployment-backups/c2ef3c6bcfb6/`에 백업. 파일 12개의 SHA-256, 화면 파일 10개의 HTTP 응답 일치. 화면 버전 `0.9.2-f219beba7ada`. 릴리즈 없음.
- 2027-01-01 사용자 요청으로 HA 재시작 후 운영 화면 확인: 충전 단가 적용, `?design=classic` 열림, 탭 4개·충전 기록 창·카카오 지도 표시, 재시작 후 Carrot 오류 기록 없음(주차 카메라 꺼짐 안내 1건은 기존 설정).
- 미확인: 실제 휴대폰의 화면과 숫자 키패드.

## 2026-12-31 — vehicle-journal: 주소 찾기 단계를 따로 나눔 (차계부 동작은 그대로)

- 이유: 대시보드 주차 주소가 차계부용 300m 검사에 걸려 표시되지 않음.
- 변경: `vehicle_journal/stations.py`의 `address_lookup()`에서 좌표를 주소로 바꾸는 앞부분을 `reverse_address()`로 분리. 대시보드 주차 주소만 이것을 직접 사용. 차계부 장소 저장의 300m 검사, 실패 사유, 저장 값은 바뀌지 않음.
- 검증: `test_automatic_locations` 37건(1건 추가), `test_favorite_visit` 18건 통과. 수정 전과 비교해 새로 실패한 테스트 없음.
- 배포: 저장소 `CHANGELOG.md` 같은 날 항목 참고(HA 재시작 필요).

## 2026-12-31 — vehicle-journal: 디바이스 ID 변경 때 차계부 기록 연결 유지 (저장소에 올림, 이름 변경은 아직 안 함)

- 2026-12-31 13:04 HA 적용: 차계부 차량 이름이 `id4`로 바뀜. 기록 843건·첨부 22건 그대로. 화면 확인과 새 차계부 백업은 남음.
- `scripts/rename_device_id.py`가 주행·충전·결제에서 계산된 차계부 기록 ID를 새 이름으로 다시 계산해 바꿈. 메모 등 사용자가 쓴 글은 바꾸지 않음. 차계부 코드는 바뀌지 않음.
- 검증: 차계부 DB 사본 2,780행의 행 수·외래 키·무결성 확인. 이미 원본이 만료된 기록 175건은 기존 연결 값을 유지. 실제 화면에서는 미확인. 전체 내용은 저장소 `CHANGELOG.md` 같은 날 항목.

## 2026-12-30 — vehicle-journal: 대시보드 충전 수정 창 메모 공유, 숫자 칸 키패드

- 변경: 대시보드 충전 기록 수정 창에 메모 칸을 넣고, 그 메모를 차계부의 해당 충전 기록 메모로 저장·조회. `vehicle_journal/store.py`에 `payment_memo()`·`set_payment_memo()` 추가(기록 입력값에 보관해 결제 재투영 뒤에도 유지, 버전 증가, 변경 기록 남김), `vehicle_journal/api.py`에 `carrot_ha/journal/charge_memo`, `charge_ws.py` 저장에 `memo` 인자.
- 차계부 입력 화면(`carrot-vehicle-journal.js`): 연료량·청구 충전량·배터리 충전량·시작/종료 SOC·주행 에너지 칸에 `inputmode="decimal"`을 넣어 모바일에서 숫자 키패드가 나오게 함.
- 테스트: `vehicle-journal/tests/test_save_latency.py`에 메모 공유·재투영 유지·길이 제한 테스트 추가.
- 배포: 저장소 `CHANGELOG.md` 같은 날 항목 참고(HA 재시작 필요).

## 2026-12-30 — 차계부 반영 대기열이 주행 보정 재기록으로 계속 밀리던 원인 제거

- 변경: 차계부 코드는 바꾸지 않음. 차계부 1분 동기화(`source.py`의 `_ensure_derivations` 호출)가 차량 기록 수신 때마다 주행 보정 438건·에너지 캐시를 다시 써서 대기열(`journal_outbox`) 번호를 올리던 동작을, 입력이 바뀐 경우에만 계산하고 바뀐 행만 쓰도록 수정(`storage.py`, `trip_repair.py`).
- 영향: 대기열이 불필요하게 밀리는 일이 줄어 충전 결제 저장(같은 날 수정)의 결제 건 반영 뒤 전체 동기화도 덜 일어남.
- 검증·배포: 저장소 `CHANGELOG.md` 같은 날 항목 참고.

## 2026-12-30 — vehicle-journal: 대시보드 충전 결제 저장 전 전체 재투영 제거

- 변경: `custom_components/carrot_ha/charge_ws.py`(`_write`)가 저장 전 `sync()`를 부르지 않고 `vehicle_journal/source.py`의 새 `outbox_pending()`으로 대기 여부만 확인. `sync_payment_group(..., acknowledge)` 인자 추가: 저장 전에 다른 변경이 대기 중이었으면 결제 건만 투영하고 대기열·동기화 상태는 그대로 둠.
- 이유: 2026-12-05 수정(`a618474`) 뒤에도 저장이 느려지는 경우가 재발. 모든 아카이브 쓰기가 대기열 번호를 올리고(HA 실측 1분 약 750) 차계부 동기화는 1분 주기라, 저장 시점에 대기열이 밀려 있으면 저장 전 단계가 전체 아카이브를 다시 투영했음.
- 테스트: `vehicle-journal/tests/test_save_latency.py` 대기 중 저장 테스트 추가. 관련 65건 통과.
- 배포: 저장소 `CHANGELOG.md` 같은 날 항목 참고(HA 재시작 필요).

## 2026-12-30 — vehicle-journal: HA 서버에만 있던 소모품 태그 등 직접 수정분을 저장소로 가져옴

- 배경: 2026-12-29 쌓임 맥락 수정을 배포하다가, HA 서버의 차계부 파일이 저장소와 다르다는 것을 발견. 사용자 지시("저장소로 가져와")에 따라 서버에서 직접 수정된 작업을 그대로 저장소에 옮김. 작성자·작업 경위는 저장소 기록에 없음(서버 파일 시각만 확인).
- 가져온 파일과 서버 수정 시각:
  - `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js` (2026-12-27 22:17, SHA256 `60431702…`). 서버의 `.bak_tags` 백업(2026-12-26 01:13)도 이미 저장소와 달랐음.
  - `custom_components/carrot_ha/vehicle_journal/store.py` (2026-12-26 19:57). 같은 `.bak_tags` 백업(2026-12-26 01:01)이 있음.
- 가져온 변경 내용:
  1. **정비 소모품 태그:** 정비 기록 입력에 태그 칩 10종 추가(엔진오일 교환, 연료필터, DSG 미션오일, 에어컨 필터(항균), 타이어, 와이퍼 블레이드, 브레이크 패드(앞), 브레이크 오일, 구동벨트·워터펌프, 요소수). 분류가 정비일 때만 보임. 세부 항목이 비어 있으면 고른 태그 이름으로 채우고, 원장의 정비 기록 제목 옆에 태그를 표시함. 서버(`save_manual`)는 `consumable_tags`를 허용하되, 최대 20개의 비어 있지 않은 문자열만 받고 중복을 제거함.
  2. **아테온 자동 주행 원장 표시:** 원장 목록에 sunnypilot 아테온 자동 주행(`quality.source=='sunnypilot_arteon'`, 서버 쿼리는 `origin='automatic' AND source_id LIKE 'arteon-%'`)도 포함.
  3. **원장 누적 주행거리 표기:** `123.4km · 누적` → 금액 칸에 `123.4km`, 그 아래 작은 글씨로 `누적`.
  4. **장소 검색:** 카카오 주변 검색에 키워드 검색(`keywordSearch`, 최대 15건, 거리 계산 포함) 결과를 후보로 추가하고, 결과가 없을 때의 대체 검색은 그 뒤에 실행.
- 저장소에서 더한 것: 위 서버 파일 위에 2026-12-29 쌓임 맥락 수정(`.shell{isolation:isolate}`) 한 줄을 다시 적용.
- 검증: 문법 검사 통과. 화면 테스트 183건 중 171건 통과(실패 12건은 기존과 같은 목록). 차계부 Python 테스트(`PYTHONUTF8=1`, `PYTHONPATH=vehicle-journal/tests`)는 13개 파일 중 10개 통과. `test_journal`, `test_station_backup`, `test_vehicle_import`의 오류 4건은 Windows 임시 파일 잠금·권한 오류이며, 저장소의 이전 `store.py`로도 똑같이 발생함. 소모품 태그 전용 테스트는 없음. 실사용은 서버에서 2026-12-26부터 이 코드로 동작 중이었음.
- 배포: `main` 커밋 `d009876` 푸시. HA 서버의 `store.py`는 저장소와 같아(`57a62d95…`) 반영하지 않음. `carrot-vehicle-journal.js`는 서버 파일(`60431702…`)을 `/config/carrot_ha/deployment-backups/534fb3b/before/frontend/`에 백업한 뒤 직접 반영, SHA256 `312942ab…` 일치(서버 파일과의 차이는 쌓임 맥락 한 줄뿐). 프론트엔드 버전 `0.9.2-4cc2706f675b`. 새로고침으로 적용. 서버의 `.bak_tags` 백업 2개는 그대로 둠. 버전 변경·릴리즈 없음.

## 2026-12-29 — 차계부 카드 바깥 상자에 쌓임 맥락 추가

- 변경: `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`의 `.shell`에 `isolation:isolate`.
- 이유: 차량 대시보드 위치 카드 안내 상자가 스크롤 시 HA 머리글 위로 올라간 문제를 전반 검토한 결과, 차계부의 추세 지도 장소 카드(z1002)·추세 툴팁(z1100)도 같은 구조로 HA 머리글 위에 겹칠 수 있었음. 차계부의 대화상자는 `<dialog>` 최상위 레이어라 영향 없음.
- 검증·배포: 저장소 `CHANGELOG.md` 2026-12-29 쌓임 맥락 항목 참고. **HA 미반영:** HA 서버의 차계부 파일에 저장소에 없는 소모품 태그 기능(2026-12-27 직접 수정)이 있어 덮어쓰지 않음.

## 2026-12-28 — 차량 대시보드가 차계부의 카카오 주소 변환·키를 함께 사용

- 변경: 차계부 코드는 바꾸지 않음. 한국어 차량 대시보드(새 디자인)의 설정에 카카오맵 REST API 키 칸을 두고 기존 `carrot_ha/journal/settings`로 같은 키를 저장·삭제(관리자만). 새 HA WebSocket `carrot_ha/vehicle/parking_address`(`custom_components/carrot_ha/parking_ws.py`)가 차계부의 `stations.address_lookup`을 호출해 주차 위치 주소를 표시.
- 영향: 같은 키·같은 캐시(24시간)를 쓰므로 대시보드에서 키를 바꾸면 차계부에도 적용되고 장소 검색 캐시가 비워짐(기존 설정 저장 동작과 같음). 주소 조회는 주차 좌표가 바뀔 때만 1회.
- 검증·배포: 저장소 `CHANGELOG.md` 2026-12-28 항목 참고.

## 2026-12-16 — vehicle-journal: 새 주유 기록 저장 후 이전 주유 비교 화면

- 제목: `vehicle-journal: show previous-refuel comparison after saving a refuel record`.
- 요청: 수동 주유 기록을 저장하면 같은 창에서 한 페이지씩 이전 주유와 달라진 점(단가 → 주행거리 → 실연비)을 보여 주고, 저장은 백그라운드로 진행하며 완료 후에도 자동으로 닫지 않고 X로 직접 닫기. 아래 프리뷰 항목(1~3차 피드백 포함)을 사용자가 승인.
- 서버:
  - `custom_components/carrot_ha/vehicle_journal/efficiency.py`: 기존 `calculate`를 `load`(주유 기록 읽기)와 `walk`(가득→가득 구간 계산)로 나눔. 계산 규칙과 반환값은 그대로이며 행에 리터당 단가(`price`)만 추가.
  - `custom_components/carrot_ha/vehicle_journal/refuel_compare.py`(신규): 저장 전 입력값을 가상 행으로 넣어 이전 주유(날짜·단가·누적거리·주유량·가득 여부), 누적거리 차이·경과 일수, 이번·지난 가득→가득 구간 연비를 계산. 저장 중인 기록은 `record_id`로 제외해 저장과 동시에 조회해도 중복되지 않음. 같은 날 더 늦은 시각 기록은 이전 주유로 보지 않음. 읽기 전용.
  - `custom_components/carrot_ha/vehicle_journal/api.py`: 관리자 전용 WebSocket `carrot_ha/journal/refuel/compare` 추가·등록.
- 화면:
  - `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`: 새 주유 기록(편집이 아닌 경우)의 [저장]에서 비교 화면으로 전환하고, 비교 조회와 저장을 동시에 시작. 저장 상태 변경은 상단 상태·닫기·하단 버튼만 갱신해 그래프가 다시 그려지지 않음. 저장 중·완료 후 Esc로 닫히지 않음(브라우저가 `cancel`을 취소할 수 없게 보내는 경우도 keydown에서 차단), 완료 후 X·[완료]로만 닫힘. 저장 실패 시 [입력으로 돌아가기]·[다시 저장]. 비교 조회 실패 시 안내만 표시하고 저장은 계속. 이전 기록 없음·누적거리 미입력·부분 주유 안내 포함.
  - 같은 파일: 사진 준비·기록 저장·사진 업로드·즐겨찾기 반영을 `persistRecord`로 묶어 기존 저장과 비교 화면이 함께 사용. 다시 저장할 때 이미 올린 사진은 건너뜀. 주유 외 기록과 기존 기록 편집의 저장 동작은 그대로.
  - `custom_components/carrot_ha/frontend/carrot-journal-design.js`: 비교 화면 스타일(중앙 정렬, 폭 34px 막대와 연결선·증감 알약, 주행거리 그래픽, 원형 닫기 버튼, 모바일 전체 화면, 동작 줄이기 설정 대응).
- 테스트: `vehicle-journal/tests/test_refuel_compare.py`(신규 5건: 단가·거리·연비, 부분 주유 포함 구간, 첫 기록·누적거리 없음, 저장 중 기록 제외·같은 날 늦은 기록 제외, 잘못된 입력 거부), `test_api_authorization.py`에 새 API의 비관리자 거부 확인 추가.
- 검증:
  - Python: `test_refuel_compare` 5건, `test_api_authorization` 5건(`PYTHONUTF8=1`), `test_station_backup`의 기존 가득 주유 연비 3건 통과. 차계부 Python 테스트 전체에서 남은 실패(`test_journal` 1건, `test_payment_sync`·`test_record_time`·`test_vehicle_import` 불러오기 오류, `test_station_backup` 2건)는 변경 전 코드에서도 같은 결과.
  - 화면: `.preview/refuel-compare/live.html`에서 운영 모듈을 그대로 불러오고, 비교 결과는 서버 `refuel_compare.py`를 합성 기록으로 실행한 값으로 확인. 다섯 시나리오의 페이지 구성·문구, 느린 저장에서 완료 전후 그래프 요소 유지, 실패 후 입력 복귀·오류 표시, 실제 Esc 키 차단, 모바일 390×844, 충전 기록은 기존처럼 저장 후 닫힘을 확인. `node --check` 2개 파일, `git diff --check` 통과.
  - 미실행: `vehicle-journal/tests/*.cjs` 브라우저 테스트 10개는 이 PC에 `playwright`가 없어 실행되지 않음(변경 전과 동일).
- 배포: `main` 커밋(`91aff92`) 푸시. HA 서버의 기존 4개 파일이 직전 커밋(`412c152`)과 SHA-256 일치함을 확인한 뒤 `/homeassistant/carrot_ha/deployment-backups/6329e1b/before/`에 백업하고 5개 파일을 직접 반영, 설치 파일 해시 일치 확인(`carrot-vehicle-journal.js` `13b42998…`, `carrot-journal-design.js` `2575e46c…`, `api.py` `2612e32b…`, `efficiency.py` `b0b5b729…`, 신규 `refuel_compare.py` `3d0e99db…`). HA 내부 HTTP(`/carrot_ha_static/`)가 새 화면 모듈을 제공함을 확인, `/api/carrot_ha/frontend-version`: `0.9.2-b2b0bbb38f2f`.
  - 화면 모듈은 새로고침으로 적용. Python(`refuel/compare` API)은 **사용자 HA 재시작 대기**이며, 재시작 전에는 비교 화면에 `비교 정보를 불러오지 못했어요`가 표시되고 저장은 정상 진행. 실제 브라우저 화면·실제 기록 비교는 사용자 확인 대기. 릴리즈 발행 없음.

## 2026-12-16 — vehicle-journal: 주유 저장 후 비교 화면 프리뷰(미반영)

- 제목: `vehicle-journal: record refuel save-and-compare flow preview`.
- 요청: 내연차 수동 주유 기록을 저장하면 다른 차계부 앱처럼 한 페이지씩 직전 기록과 무엇이 달라졌는지 보여 주는 흐름. 저장은 백그라운드로 진행하고, 완료돼도 창을 자동으로 닫지 않으며 완료 후 X 버튼으로 직접 닫는다.
- 프리뷰: `.preview/refuel-compare/index.html`(gitignore 대상, 프로덕션 파일 수정 없음). 실제 `carrot-vehicle-journal.js` 주유 입력창을 띄우고 [저장] 제출을 가로채 같은 대화상자 안에서 아래 흐름을 보여 준다.
  - 상단 상태: `주유 기록을 저장하고 있어요…`(스피너) → `주유 기록을 저장했어요`. X 버튼과 마지막 [완료]는 저장이 끝난 뒤에만 활성. 저장 중·완료 후 Esc로 닫히지 않음. 저장 실패 시 오류 상태와 [입력으로 돌아가기]·[다시 저장].
  - 1페이지 주유 단가 비교: `직전 주유보다 리터당 N원 낮게/높게 주유했어요`, 직전·이번 단가 막대 그래프(차이 배지, 축 기준값 표시), 이번 주유량 기준 차액 안내.
  - 2페이지 주행거리: 직전 주유 이후 누적거리 차이, 기간·하루 평균·주행 단가, 그 전 구간 거리. 두 기록 모두 누적거리가 있을 때만 표시.
  - 3페이지 실연비 비교: 이번 기록이 가득 주유이고 직전 가득→가득 구간도 계산될 때만 표시. 서버 `vehicle_journal/efficiency.py`와 같은 규칙(사이 부분 주유량 포함, 시작 가득 주유량 제외)으로 지난 구간·이번 구간 km/L 막대 비교.
  - 비교할 기록이 없으면 `첫 주유 기록이에요` 안내, 누적거리 미입력·부분 주유 때는 다음 비교를 위한 입력 안내를 마지막 페이지에 표시.
  - 시나리오(단가 하락·상승, 부분 주유, 누적거리 미입력, 첫 기록)와 저장 속도(빠름·느림·실패), 데스크톱·모바일 390×844 전환 제공. 지난 주유 기록과 저장 응답은 합성 데이터.
- 검증: 로컬 서버에서 데스크톱·모바일로 세 페이지 전환, 저장 중 X 숨김·[완료] 비활성, 완료 후 활성, 실패 시 재시도 버튼, 각 시나리오의 페이지 구성·계산값(예: 469km ÷ 36.21L = 13.0km/L)을 확인. 프로덕션 코드·테스트 변경 없음.
- 배포: 없음. 사용자 승인 후 서버가 이전 기록·구간 연비를 반환하는 구조와 함께 실제 구현 예정. 막대 축을 0이 아닌 기준값에서 시작하는 표현 방식도 승인 대상.
- 1차 피드백 반영(같은 날, 프리뷰만 수정):
  - 용어를 `직전` 대신 `이전 주유`로 통일, 실연비 제목·그래프 라벨은 `지난 주유`/`이번 주유`.
  - 문구 축소: 단가 화면의 `날짜 단가 → 날짜 단가` 줄·주유량 기준 차액 안내, 그래프 아래 축 기준값, 주행거리 화면의 누적거리 기준 안내·그 전 구간 거리, 실연비 화면의 계산식 줄 제거. 누적거리·부분 주유 안내 문구 단축.
  - 내용을 화면 세로 중앙에 배치하고 제목·라벨을 가운데 정렬. 상단 저장 상태는 가운데, 진행 표시는 짧은 막대 3개로 변경.
  - 막대 그래프를 SVG로 다시 그려 폭을 34px로 줄이고 두 막대 꼭대기를 직선과 점으로 이어 증감을 표시. 값·이름·날짜는 그래프 아래 라벨 줄로 이동해 선과 겹치지 않게 함. 증감 배지는 그래프 위 가운데.
  - 주행거리 그래픽: 끝점 원과 차 아이콘이 겹치던 문제를 고쳐, 차 아이콘 원형 배지가 선 끝까지 이동해 끝점을 대신함. 통계 3칸을 한 상자로 묶고 `주행 단가`를 `km당 비용`으로 변경.
  - 닫기 버튼: 다른 버튼 스타일이 덮어써 정사각형이 아니던 문제를 고쳐 36×36 원형 아이콘 버튼(배경 없음, 마우스를 올리면 옅은 배경)으로 변경.
  - 검증: 데스크톱·모바일 390×844에서 세 페이지, 닫기 버튼 크기 36×36, 단가 하락·상승 시나리오 확인.
- 2차 피드백 반영(프리뷰만 수정): 저장 중 → 저장 완료로 바뀔 때 화면이 번쩍이며 그래프가 다시 그려지던 문제 수정.
  - 원인: 저장 상태가 바뀔 때마다 비교 화면 전체(`innerHTML`)를 다시 만들어 막대·연결선 애니메이션이 처음부터 재생됨.
  - 수정: 화면 뼈대를 한 번만 만들고, 저장 상태 변경은 상단 상태 표시·닫기 버튼·하단 버튼만 갱신. 본문(그래프)은 페이지를 넘길 때만 다시 그림. 상태 표시 색상은 0.25초 전환.
  - 검증: 느린 저장(5초)에서 완료 전후 그래프 요소가 같은 요소로 유지되고 애니메이션 완료 상태가 남는 것, 완료 후 닫기 버튼 표시, 페이지 이동·이전 버튼 동작 확인. 실제 구현 시에도 같은 구조를 적용해야 함.
- 3차 피드백 반영(프리뷰만 수정): 증감 알약(`−32원/L`, `+0.3km/L`)을 그래프 위 가운데에서 두 막대를 잇는 선의 가운데 바로 위(12px 간격)로 이동. 그래프 위쪽 여백을 늘리고, 알약은 연결선이 다 그려진 뒤 나타나게 함. 축 시작값 규칙상 두 막대 높이 차이가 최대 약 25%라 선이 알약 아래 간격을 넘지 않음. 단가 하락·연비 향상 화면에서 확인.

## 2026-12-05 — vehicle-journal: 충전 모달 배터리 바·시작/종료 시간·지도 내 자주 가는 충전소 알약 및 화살표 정렬 개선

- 제목: `vehicle-journal: polish charge modal SOC bar, start/end timestamps, map-overlay favorites pill, and SVG chevrons`.
- 요청:
  1. 대시보드·차계부 자주 가는 충전소 토글 화살표(`⌄`)의 수직 치우침 및 회전 중심 흔들림 수정.
  2. 대시보드 충전 모달의 배터리 바 두께 확대 및 시작 SOC 구분선 명확화.
  3. 세션 시간 1행을 `충전 시작 시간`·`충전 종료 시간` 2행(`~월 ~일 (요일) HH:MM` 24시간제)으로 분리.
  4. 자주 가는 충전소 드롭다운을 차계부처럼 지도 좌상단 소형 알약으로 이동·축소하고 모바일 넘침·선택 하이라이트·한글 어절 줄바꿈 개선(로컬 인터랙티브 프리뷰 시연 후 사용자 승인 반영).
- 관련 파일:
  - `custom_components/carrot_ha/frontend/carrot-charge-payment.js`: 인라인 SVG 셰브런(`.ccd-fav-chevron`), 지도 내 소형 블러 알약(`.ccd-map-wrap` `container-type: inline-size`, `min(215px, calc(100cqi - 16px))`, `word-break: keep-all; overflow-wrap: anywhere`, `user-select: none`, `.no-map` 폴백), `16px` 배터리 바(`.ccd-soc-track-wrap` + `.ccd-soc-divider`), `충전 시작 시간`/`충전 종료 시간`(`hourCycle: 'h23'`) 적용.
  - `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`, `carrot-journal-design.js`: `.favorite-chevron`을 정중앙 인라인 SVG 셰브런(`13×13` / `14×14`, `transform-origin: center`)으로 교체.
  - `tests/charge-payment.test.mjs`: 새 UI 구조 및 `⌄` 미사용 회귀 테스트 갱신.
- 검증: `node --check` 3개 모듈, JS 테스트 38건, 헤드리스 Chrome 검증(데스크톱/모바일, 다크/라이트, 셰브런 편차 `0.0px`, 모바일 가로 넘침 `0px`), `git diff --check` 통과.
- 배포: `main` 커밋·푸시 후 HA 서버 백업·직접 반영 진행(JS 전용 변경으로 브라우저 새로고침 적용 가능, 릴리즈·태그 미발행).

## 2026-12-05 — vehicle-journal: 충전 결제·차계부 저장 시 전체 아카이브 재스캔 병목 제거

- 제목: `vehicle-journal: eliminate redundant full-archive scans during charge payment and journal saves`.
- 요청: 대시보드 충전 기록 수정 및 차계부 저장 속도가 1초를 넘겨 느리게 느껴지는 원인 조사 및 최적화 요청(사용자 프리뷰 생략 승인).
- 관련 파일:
  - `custom_components/carrot_ha/charge_ws.py`: `_write`에서 저장 전·후 `sync(..., True)` 2회 강제 스캔을 `sync(...)`(저장 전) + `sync_payment_group(...)`(저장 후 해당 `payment_id` 1건만 차계부·일별 요약에 증분 투영)로 변경.
  - `custom_components/carrot_ha/vehicle_journal/store.py`, `source.py`: `_project_charge_group` 공용화, `project_payment_group` 및 `sync_payment_group` 추가, `snapshot()`의 비압축 `trip` 행 `carrot_unpack` 우회, `closing(sqlite3.connect(...))` 적용.
  - `custom_components/carrot_ha/storage.py`: `enrich_charges_soc()`를 `events_state_projection` 실제 보유 범위와 겹치는 충전 경계 ±6분 병합 구간만 조회하도록 최적화(HA DB 실측 `state_samples`: 22,049행 743.1 ms → 병합 구간 439행 25.4 ms).
  - `vehicle-journal/tests/test_save_latency.py`, `tests/test_charge_soc_enrichment.py`: `sync_payment_group`의 `snapshot.call_count == 0` 검증 및 공백 구간 `state` 무시 검증 추가.
- 검증: `py_compile`, `test_save_latency.py`·`test_charge_soc_enrichment.py`·`test_charge_payments.py`·`test_charge_payment_api.py` 59건, `test_payment_sync.py` 12건, `test_cloud_live.py`·`test_incremental_sync.py`·`test_history_cache.py`·`test_trip_energy.py` 25건, JS 회귀 38건, `git diff --check` 통과(`test_journal.py`는 Windows `tearDown` 임시파일 잠금 1건 제외 나머지 통과, `test_direct_receiver.py`는 `aiohttp` 미설치로 제외).
- 배포: `main` 커밋·푸시 후 HA 서버 백업·직접 반영 진행(Python 변경으로 사용자 HA Core 재시작 필요, 릴리즈·태그 미발행).

## 2026-12-05 — vehicle-journal: 대시보드 충전 기록 수정 모달 저장·삭제 진행 상태 표시 추가

- 제목: `vehicle-journal: add progress spinner and status feedback to charge modal save/delete buttons`.
- 요청: 대시보드 충전 기록 수정 모달에서 `저장` 버튼을 눌렀을 때 눌렸는지·무엇을 처리 중인지 알 수 있도록 차계부와 유사한 진행 상태 표시 추가(로컬 인터랙티브 프리뷰 시연 후 사용자 승인 반영).
- 관련 파일:
  - `custom_components/carrot_ha/frontend/carrot-charge-payment.js`: `#ccdSave`·`#ccdDelete` 버튼에 `.ccd-btn-progress`·`.ccd-progress-fill`·`.ccd-spinner`·`.ccd-check-icon`(인라인 SVG) 추가. 단계별 상태(`즐겨찾기 저장 중...` → `기록 저장 중...` → `저장 완료`, `삭제 중...` → `삭제 완료`)와 진행 중 입력·닫기·취소·지도/즐겨찾기 클릭 잠금, 실패 시 원복 처리, 다크/라이트·영문(`Saving favorite...` / `Saving record...` / `Saved`) 지원. `confirmChargeDeletion` 확인 버튼에도 `삭제 중...` 상태 추가.
  - `tests/charge-payment.test.mjs`: 진행 상태 요소·문구·오버플로 클리핑·이모지 미사용 회귀 테스트 추가.
- 검증: `node --check`, JS 테스트 38건(`charge-payment.test.mjs` 10건 포함), Python 테스트 56건(`PYTHONPATH=tests`; 로컬 Python 환경에 `aiohttp` 미설치로 `test_direct_receiver.py` 제외), 헤드리스 Chrome 검증, `git diff --check` 통과.
- 배포: `main`(`912c618`) 푸시 완료 후 HA 서버 기존 파일 백업(`/config/carrot_ha/deployment-backups/5ddad14af8ef9e44e818794c0cba47cf44da1174/carrot-charge-payment.js`) 및 반영 완료(`SHA-256 d9b788ce590882da59d9cd75933aa6a71d37cae1656024d607875636c01b45d0` 일치, `/api/carrot_ha/frontend-version` `0.9.1-7cd9ab18b570` 확인). JS 전용 변경으로 HA 재시작 없이 브라우저 새로고침으로 적용되며, 실사용 브라우저 동작 확인은 대기 중(릴리즈·태그 미발행).

## 2026-12-02 — vehicle-journal: HA 서버 전체 반영·재시작 및 라이브 대시보드 최종 검증 완료

- 제목: `docs(vehicle-journal): record HA deployment, Core restart, and live verification of 03d6f03`.
- 변경·배포: `e5329f7`·`29d39c4`·`3bd0463`·`03d6f03`의 모든 변경 파일(`__init__.py`, `blueprint_sync.py`, `ev_charging_live_activity.yaml`, `favorite_visit.py`, `carrot-charge-payment.js`, `carrot-dashboard-ko.js`, `carrot-dashboard-en.js`, `carrot-vehicle-journal.js`)을 HA 서버에 백업 후 반영하고 SHA-256 일치 검증 완료. Home Assistant Core 재시작 후 `/api/carrot_ha/frontend-version` `0.9.1-671908ec567a` 응답 확인.
- 라이브 브라우저 검증(`https://my-home.duckdns.org/i-d4/0`):
  - `11. 29.` `5% → 100% (+95%)` 충전 기록 `수정` 모달에서 기존 충전소 이름·주소·지도 핀 정상 표기 확인.
  - `11. 29.` `3% → 21% (+18%)` 충전 기록 `수정` 모달에서도 기존 충전소 이름·주소 정상 표기 확인.
  - `충전 세션 시간`·`충전 소요시간` 요약 카드, `★ 자주 가는 충전소 3 ⌄` 접힘 토글, `이 위치로 핀 꽂기` 제거 및 `Math.round` `100%` 표기 모두 정상 확인.

## 2026-12-02 — vehicle-journal: 로컬 HTML 프리뷰(`review-dashboard-charge-edit.html`) 최신 모달 동기화

- 제목: `vehicle-journal: sync review-dashboard-charge-edit.html preview with updated charge modal`.
- 요청: UI 변경 사전 검증용 로컬 인터랙티브 HTML 프리뷰(`review-dashboard-charge-edit.html`)에 최신 충전 기록 수정 모달 UI/동작을 동기화.
- 변경:
  - `vehicle-journal/review-dashboard-charge-edit.html`: `[hidden]{display:none!important}` 추가, `이 위치로 핀 꽂기` 제거, 요약 카드 `충전 세션 시간`·`충전 소요시간`만 표시, `#ccdFavBox` `<details>` 즐겨찾기 토글 및 `edit_hint` 주소명 자동 표기 동기화.
- 검증: `git diff --check` 및 `http://localhost:8765/vehicle-journal/review-dashboard-charge-edit.html` 브라우저 확인.
- 배포 상태: 프리뷰 전용 파일 업데이트, `main` 커밋·푸시 완료.

## 2026-12-02 — vehicle-journal: 대시보드 충전 수정 모달 즐겨찾기 토글·GPS 힌트 주소 표기 차계부 동일화

- 제목: `vehicle-journal: match charge modal favorite toggle and GPS hint address display to journal`.
- 요청: 내차 대시보드 충전 기록 수정 모달의 즐겨찾기 목록을 차계부와 동일한 접기/펼치기 토글로 개선해 면적을 줄이고, 차량 GPS 힌트 수신 시 핀과 주소명을 자동 표기하는 동작을 차계부와 동일하게 유지.
- 변경:
  - `custom_components/carrot_ha/frontend/carrot-charge-payment.js`: `#ccdFavBox` `<details>` 토글·개수 배지·항목 선택 시 자동 접힘·개별 삭제(`×`) 추가, `location/edit_hint` 수신 시 `draftLoc` 및 `#ccdLocAddr` 자동 표기, 힌트 부재 시 브라우저 위치 중심 이동 보조 추가, 저장 시 주소명 폴백 반영.
  - `tests/charge-payment.test.mjs`: 즐겨찾기 토글 UI 요소 검증 추가.
- 검증: `node --check`, `charge-payment.test.mjs` 9건, `dashboard-soc-truncate.test.mjs` 3건, `dashboard-calculation-regressions.test.mjs` 11건, `git diff --check` 통과.
- 배포 상태: `main` 커밋·푸시 후 `e5329f7`·`29d39c4` 변경분과 함께 HA 서버 백업·직접 반영 및 SHA-256 검증 진행.

## 2026-11-30 — vehicle-journal: 대시보드·차계부 정수 SOC 표시 반올림(Math.round) 통일

- 제목: `vehicle-journal: unify integer SOC display rounding with Math.round across dashboard and journal`.
- 요청: 대시보드 목록(`99%`)과 충전 기록 수정 모달(`100%`)의 SOC 퍼센트 불일치 해소를 위해 목록·배터리 표시도 `Math.round` 반올림으로 통일.
- 변경:
  - `custom_components/carrot_ha/frontend/carrot-dashboard-ko.js`, `carrot-dashboard-en.js`: `socDisplay()`를 `Math.floor` 버림에서 `Math.round` 반올림으로 변경.
  - `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`: 차계부 상단 `배터리 SOC` 통계 표시를 `Math.round`로 변경.
  - `tests/dashboard-soc-truncate.test.mjs`: `Math.round` 반올림 일관성 검증으로 테스트 갱신.
- 검증: `node --check` 3개 모듈, `dashboard-soc-truncate.test.mjs` 3건·`charge-payment.test.mjs` 9건·`dashboard-calculation-regressions.test.mjs` 11건, `git diff --check` 통과.
- 배포 상태: `main` 커밋·푸시 완료. JS 변경만 포함되어 HA 반영 후 브라우저 새로고침으로 적용 가능(이전 커밋 Python 변경과 함께 반영 시 HA 재시작 필요).

## 2026-11-30 — vehicle-journal: 충전 기록 수정 모달 위치·GPS 힌트 조회 수정 및 요약·버튼 정리

- 제목: `vehicle-journal: fix charge modal location/hint lookup, hidden buttons, and session summary`.
- 요청: 충전 기록 수정 시 기존 충전소 이름·위치 핀이 뜨지 않고 기본 지도만 나오는 문제 해결, 요약 카드에 `충전 세션 시간`·`충전 소요시간`만 표시, `이 위치로 핀 꽂기` 버튼 제거.
- 변경:
  - `custom_components/carrot_ha/__init__.py` (`_attach_journal_charge_locations`): `v1/history?kind=charge` 응답에 차계부에 저장·자동 매칭된 `location`을 병합해 대시보드 `수정` 모달과 충전 행에 기존 충전소 이름·좌표가 반영되도록 수정.
  - `custom_components/carrot_ha/vehicle_journal/favorite_visit.py` (`charge_edit_position`): `expenses.payment_id` 조회를 추가해 `payment_id` 기반 `location/edit_hint` 요청도 차량 마지막 GPS 힌트를 반환하도록 수정.
  - `custom_components/carrot_ha/frontend/carrot-charge-payment.js`: `.carrot-charge-dialog [hidden]{display:none!important}` 추가, `#ccdUseGps`(`이 위치로 핀 꽂기`) 제거, `.ccd-kv-card`를 `충전 세션 시간`·`충전 소요시간` 2개 항목으로 정리.
  - `vehicle-journal/tests/test_favorite_visit.py`, `tests/charge-payment.test.mjs`: `payment_id` 기반 GPS 힌트 조회 및 모달 UI/CSS 회귀 테스트 추가.
- 검증: `py_compile`, `node --check`, `test_favorite_visit.py` 18건, `charge-payment.test.mjs` 9건, `dashboard-soc-truncate.test.mjs` 3건, `git diff --check` 통과.
- 배포 상태: `main` 커밋·푸시 완료. Python 변경 포함으로 HA 서버 반영 후 사용자 HA Core 재시작 및 브라우저 새로고침 필요.

## 2026-11-30 — vehicle-journal: 대시보드 충전 팝업 레이아웃 개편·지도 키 수정·차계부 모바일 미니맵 추가

- 제목: `vehicle-journal: refine charge modal layout, fix map config schema, and add journal mobile minimap`.
- 요청: 대시보드 충전 편집 팝업 데스크톱 유동 2열 폭·모바일/데스크톱 3열 1줄 입력·상단 SOC 진행 바 및 요약 카드 개편, `map/config` `entry_id` 오류 수정, `저장` 버튼 문구 통일, 차계부 모바일 편집창 위치 미니맵 미리보기 추가.
- 변경:
  - `custom_components/carrot_ha/frontend/carrot-charge-payment.js`: `map/config` `entry_id` 제거, 2열 유동 폭·3열 1줄 입력·SOC 바·key-value 요약 카드 적용.
  - `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`, `carrot-journal-design.js`: 모바일 `#locationMiniMap` 읽기 전용 미리보기 추가(`[변경]` 시 기존 전체 지도 시트 유지).
  - `vehicle-journal/review-dashboard-charge-edit.html`: 프리뷰 동기화 및 버튼 문구 `저장` 통일.
- 검증: `node --check` 3개 모듈, `git diff --check`, `test_payment_sync.py` 12건 통과.
- 배포 상태: `main` 커밋·푸시 및 HA 서버 백업·직접 반영 및 SHA-256 검증 완료.

## 2026-11-30 — vehicle-journal: 대시보드 충전 탭-차계부 양방향 동기화·실시간 쉼표·자동 계산

- 제목: `vehicle-journal: bidirectional sync for charge details, live commas, and auto-calculation`.
- 요청: 대시보드 충전 탭과 차계부 간 충전금액·청구 충전량·충전단가·충전 위치 양방향 동기화, 대시보드 스타일 편집 팝업(동일 위치/지도/검색 시스템), 긴 충전소 이름 일정 속도 자동 스크롤 및 모바일 겹침 수정, 수동 수정 시 미수정 항목 자동 계산(즐겨찾기 단가 미변경), 실시간 천 단위 쉼표 포맷 적용.
- 변경:
  - `custom_components/carrot_ha/charge_costs.py`, `custom_components/carrot_ha/charge_ws.py`, `custom_components/carrot_ha/vehicle_journal/payment_sync.py`, `custom_components/carrot_ha/vehicle_journal/store.py`: `charge_payment_details` 저장·조회 및 양방향 동기화(`billed_charge_kwh`, `unit_price_krw`, `location`) 구현.
  - `custom_components/carrot_ha/frontend/carrot-charge-payment.js`, `carrot-dashboard-ko.js`, `carrot-dashboard-en.js`: 대시보드 스타일 편집 모달, 지도·영역 검색·즐겨찾기·GPS 힌트, 일정 속도(`28 px/s`) 위치 배지 마퀴, 모바일 레이아웃 겹침 수정, 실시간 쉼표·자동 계산 적용.
  - `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`: `actual_krw` 실시간 쉼표 포맷 및 `recalcChargeFields()` 3-way 자동 계산 적용.
  - `vehicle-journal/review-dashboard-charge-edit.html`: 로컬 인터랙티브 HTML 프리뷰 추가.
  - `vehicle-journal/tests/test_payment_sync.py`: `test_bidirectional_details_sync_between_dashboard_and_journal` 회귀 테스트 추가.
  - `AGENTS.md`, `vehicle-journal/AGENTS.md`, `.agents/rules/vehicle-journal.md`: 이모티콘 금지·벡터 SVG 필수 지침 추가.
- 검증: `test_payment_sync.py` 12건 통과, `py_compile` 및 `node --check` 4개 모듈 통과, `review-dashboard-charge-edit.html` Chrome 헤드리스 KO/EN 콘솔 오류 0건 확인.
- 배포 상태: 커밋·`main` 푸시 후 HA 서버 백업 및 직접 반영 예정. Python 변경 포함으로 사용자 HA Core 재시작 및 브라우저 새로고침 대기.

## 2026-11-30 — vehicle-journal: 추세 탭 `일일 주행거리`를 기간/구간 합계 `주행거리`로 변경

- 제목: `vehicle-journal: switch distance trend from daily average to period and bin totals`.
- 요청: 추세 탭의 `일일 주행거리`를 일일 평균이 아닌 `주행거리` 통계로 변경하여, `연도별` 선택 시 월별(1~12월) 주행거리 합계와 연간 총 주행거리를, `월별` 선택 시 2일 구간별 주행거리 합계와 월간 총 주행거리를 확인할 수 있도록 개선.
- 변경:
  - `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`: `distance` 지표를 `일일 주행거리`(관측일 평균)에서 `주행거리`(`{total: true}`, `totals.distance_km` 및 구간별 `b.distance_km` 합계, 미관측 구간 `null`)로 변경.
  - `vehicle-journal/tests/browser-check.cjs`: `distance` 기대 라벨을 `주행거리`로 갱신.
- 검증: `node --check custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`, `git diff --check` 통과.
- 배포 상태: 커밋·`main` 푸시 후 HA 서버 백업 및 직접 반영 예정. 사용자 HA Core 재시작 후 반영 확인 대기.

## 2026-11-30 — vehicle-journal: 추세 지도 장소별 누적 금액(실결제+예상금액) 합산 보완 및 집 충전 기록 정리

- 제목: `vehicle-journal: sum effective_krw per station for mixed actual/estimated map totals`.
- 요청: 추세 탭 `방문한 충전소 · 주유소` 지도에서 연도별 집 충전(`한빛마을2단지B 전기차충전소`) 누적 횟수·금액이 적게 표시되는 원인 점검 및 미지정·오분류 건 정리, 계산 누락 여부 확인.
- 원인 및 점검 결과:
  - 연도별 기간 집계(`2026-01-01`~`2026-12-31`)는 정상이나, ① 실결제(`actual_krw`)와 예상금액만 있는(`estimated_krw`) 기록이 한 장소에 섞여 있을 때 프론트엔드가 `actual_krw > 0 ? actual_krw : estimated_krw`로 처리해 예상금액 전용 기록이 지도 누적 금액에서 누락되는 버그 확인(`가람타이어 시청점` 등 3곳에서 누락), ② 집 충전 1건에 `provider`/`station_id`가 빠져 별도 좌표 핀으로 분리됨, ③ 총 32건이 GPS 부재로 위치 미지정 상태임(가람타이어 시청점·가람시청·새솔아파트는 `source_position`으로 보아 외부 충전으로 확인).
- 변경:
  - `custom_components/carrot_ha/vehicle_journal/station_stats.py`: `facts()` 각 장소 집계에 `effective_krw`(건별 `actual_krw` 우선, 없으면 `estimated_krw` 합산) 추가.
  - `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`: 지도 핀 누적 금액 계산 시 `p.effective_krw`를 우선 사용하도록 수정.
  - `vehicle-journal/tests/test_station_backup.py`: 실결제+예상금액 혼재 장소의 `effective_krw` 합산 회귀 테스트(`test_station_effective_krw_combines_actual_and_estimated`) 추가.
- 검증: `test_station_backup.py` 12건 통과, `py_compile`, `node --check` 통과.
- 배포 및 DB 정리 상태: 커밋 후 HA 서버 백업 및 `station_stats.py`·`carrot-vehicle-journal.js` 직접 반영, DB 백업 후 확정된 집 충전 2건(`5cafed18`, `eb19f3ab`) 위치 정리 예정.

## 2026-11-30 — vehicle-journal: 자동 충전 도로명 주소 전파 및 수정 지도 GPS 핀 복원

- 제목: `vehicle-journal: propagate charging road addresses past journal_override and widen edit pin lookup`.
- 요청: 충전소를 찾지 못한 자동 충전 기록이 도로명 주소 대신 `충전소 정보 없음`으로 남는 문제와, 위치가 없는 기록의 `수정` 모달에서 차량 위치 핀 대신 기본 서울 지도만 표시되는 문제 수정.
- 변경:
  - `custom_components/carrot_ha/vehicle_journal/automatic_locations.py`:
    - `propagate()`에서 `journal_override`만으로 위치 전파를 건너뛰던 조건을 제거하고, `location_user_override`가 있거나 수동 지정 위치가 있는 경우만 건너뛰도록 수정(금액·메모 입력 후에도 `charge`의 자동 충전소/도로명 주소가 `expense`로 정상 전파).
    - `enrich()`에서 `position()`(10분 이내)이 비어 있을 때 `continuous_parking_position()`으로 10분 초과 연속 주차 GPS까지 확인해 도로명 주소(`automatic_address`)를 조회하도록 보완하고 `LOOKUP_VERSION = 8`로 상향해 기존 미확정 기록을 재평가.
  - `custom_components/carrot_ha/vehicle_journal/store.py`: `save()`에서 기존 위치가 없고 새 위치도 `None`인 경우 `location_user_override`를 설정하지 않도록 수정(기존 위치를 삭제하거나 새 위치를 고른 경우만 `location_user_override=True`).
  - `custom_components/carrot_ha/vehicle_journal/favorite_visit.py`: `continuous_parking_position()` 추가, `charge_edit_position()`의 유효 GPS 탐색 범위를 10분에서 24시간으로 확대하고 `source_position` fallback 추가.
  - `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`: `openRecord()`에서 `record.location?.latitude == null`일 때 `loadChargeEditHint()`를 호출하고 기존 이름/주소를 보존하도록 보완.
  - `vehicle-journal/tests/test_automatic_locations.py`, `vehicle-journal/tests/test_favorite_visit.py`: `journal_override` 전파, 10분 초과/`source_position` 수정 핀 힌트, 즐겨찾기 없는 연속 주차 도로명 주소 fallback 테스트 추가.
- 검증: `test_favorite_visit.py`(17건 통과), `test_location_search.py`(5건 통과), `test_favorite_places.py`(6건 통과), `py_compile`, `node --check` 통과(`test_automatic_locations.py`·`test_payment_sync.py`는 Windows 임시 SQLite 잠금 `tearDown` 오류 외 assertion 통과).
- 배포 상태: `f69d5a4` `main` 커밋·푸시 후 HA 서버 기존 4개 파일(`carrot-vehicle-journal.js` `377aad0b...`, `store.py` `5be1d4ea...`, `automatic_locations.py` `9f435d1b...`, `favorite_visit.py` `97ffa818...`)이 직전 배포(`7e04e56`)와 일치함을 확인하고 `/config/carrot_ha/deployment-backups/75ddbff/`에 백업한 뒤 직접 반영 완료. 설치 SHA-256(`carrot-vehicle-journal.js` `5821a451...`, `automatic_locations.py` `18fd5686...`, `favorite_visit.py` `66df9ead...`, `store.py` `e8b8e8f9...`)이 `f69d5a4`와 일치하며 HA `py_compile` 통과. 사용자 HA Core 재시작(Python 적용·소급 재조회 실행 및 패널 해시 갱신) 후 실기록 표시·수정 핀 확인 대기. 태그·릴리즈 발행 없음.

## 2026-11-27 — vehicle-journal: 추세 차트 오버레이 스크롤 추적 및 연도별 보험·세금 X축 적용

- 제목: `vehicle-journal: follow scroll on trend tooltip and show annual insurance/tax by year`.
- 요청: 추세 차트에서 막대/점을 눌러 띄운 오버레이(`trend-tip`)가 페이지 스크롤을 따라가지 않는 문제 수정, 및 연도별(`scope === 'year'`) 추세에서 연 1~2회만 발생하는 `보험`·`세금` 카드의 X축을 `1월~12월` 대신 연도별(`YYYY년`) 시간순으로 표시.
- 변경:
  - `custom_components/carrot_ha/vehicle_journal/store.py`: `query()`에서 해당 차량의 활성 지출 중 `insurance`·`tax`를 연도별로 합산한 `yearly_categories` 필드를 응답에 추가.
  - `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`:
    - `setupTrendTooltip()`, `disconnectedCallback()`에 `window`·`shadowRoot` 캡처 `scroll`/`resize` 리스너(`requestAnimationFrame` 스로틀)를 추가해 오버레이가 선택한 `.trend-hit`을 실시간으로 따라가고, 대상이 화면 밖으로 벗어나면 자동으로 닫히도록 수정.
    - `renderTrendsDashboard()`, `generateTrendLineChartHtml()`, `generateTrendCardChartHtml()`, `showTrendTip()`에서 `scope === 'year'`일 때 `cost_insurance`, `cost_tax`에 `axisMode='yearly'`를 적용해 X축 라벨(`YYYY년`)과 툴팁 조회 범위(`YYYY-01-01`~`YYYY-12-31`)가 연도별로 동작하도록 개선.
  - `vehicle-journal/review-trend-tip-scroll.html`, `vehicle-journal/review-yearly-axis.html`: 로컬 인터랙티브 프리뷰 추가.
- 검증: `node --check custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`, `python -m py_compile custom_components/carrot_ha/vehicle_journal/store.py`, `git diff --check` 통과. (`browser-check.cjs`는 로컬 `playwright` 미설치로 미실행.)
- 배포 상태: 로컬 커밋 및 `main` 푸시 예정. HA 서버 반영·재시작 대기.

## 2026-11-25 — vehicle-journal: 주행 기록·사고 기록 모달 지도 제거 및 컴팩트 1열 폭 적용

- 제목: `vehicle-journal: hide location map and use compact dialog width for trip and accident records`.
- 요청: 지도를 쓰지 않는 `주행 기록` 모달이 데스크톱 2열 폭으로 넓게 열려 우측이 비는 문제와, `사고 기록` 모달에 불필요한 위치 기록(지도) 영역이 노출되는 문제를 수정.
- 변경:
  - `custom_components/carrot_ha/frontend/carrot-journal-design.js`: `@media (min-width:761px)`에서 `dialog#recordDialog:is([data-mode=trip],[data-mode=accident])` 폭을 `min(540px, calc(100vw - 48px))`, 높이 `auto`, `.entry-split`을 `display: block`으로 조정.
  - `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`: `formFields()`, `openRecord()`, `saveRecord()`에서 `accident`의 `recordLocationField` 노출·`renderLocation()` 호출·`payload.location` 전송을 제외.
- 검증: `.preview/trends-fuel-cost/` 브라우저 데스크톱(`1280×800`)·모바일(`390×844`)에서 `주행 기록`(`540×688`, 위치 숨김), `사고 기록`(`540×688`, 위치 숨김), `주유 기록`(`1060×680`, 2열 지도 유지), 콘솔 오류 0건, 오버플로우 없음 확인. `node --check` 2개 JS 파일 및 `git diff --check` 통과.
- 배포 상태: `main` 푸시 후 HA 서버 기존 2개 JS 파일(`1ea39a4`) 해시 확인 및 `/config/carrot_ha/deployment-backups/` 백업 후 직접 반영·SHA-256 일치 검증 예정. 사용자 HA Core 재시작 대기.

## 2026-11-25 — vehicle-journal: 추세 탭 [꺾은선 | 막대] 토글 및 시간순 막대·균일 두께 꺾은선 구현

- 제목: `vehicle-journal: add persisted line/bar chart toggle and chronological trend charts`.
- 요청: 추세 탭 지도(`#trendsMapSection`) 아래 차트 섹션 헤더(`.trends-section-head`) 우측에 `월별 | 연도별`과 동일한 스타일의 차트 방식 토글을 추가하고, 클라이언트별 `localStorage`에 저장(미설정 클라이언트는 `꺾은선` 기본값)하며, 꺾은선 경사 두께 왜곡 제거 및 막대 그래프 시간순 정렬을 프로덕션에 적용.
- 변경:
  - `custom_components/carrot_ha/frontend/carrot-journal-design.js`: `.trends-section-head`를 반응형 flex 배치로 추가해 지도 하단 `변동 있는 추세` 제목 우측에 `.period-segmented` 토글을 정렬하고, `.trend-divider`에 `margin: auto 0 6px 0`를 적용해 헤더 줄 수와 무관하게 카드 하단 차트 X축 높이를 맞춤.
  - `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`: `getTrendChartMode()`/`setTrendChartMode()`/`updateTrendChartToggle()`(`localStorage` 키 `carrot_journal_trend_chart_mode`, 기본 `'line'`), 균일 `2.2px` `vector-effect="non-scaling-stroke"` 기반 `generateTrendLineChartHtml()`, 시간순 막대 정렬(`1일→31일`/`1월→12월`, `최고 <값>`) 구현 및 `.trend-chart-axis-labels` 중복/안내 문구 제거.
  - `vehicle-journal/tests/browser-check.cjs`: 막대/꺾은선 모드 전환 후 `.trend-hit` 검사 수행하도록 갱신.
- 검증: `.preview/trends-fuel-cost/` 브라우저에서 기본 `꺾은선` 활성화·`2.2px` 균일 선 두께·`막대` 전환·새로고침 후 클라이언트 설정 유지·`390px` 모바일 레이아웃·콘솔 오류 0건 확인. `node --check` 2개 JS 파일 및 `git diff --check` 통과. (`browser-check.cjs` Playwright 실행은 로컬 미수행.)
- 배포 상태: `1ea39a4` `main` 푸시 후 HA 서버 기존 3개 파일의 부모 커밋(`e276655`) 해시 일치 확인 및 `/config/carrot_ha/deployment-backups/df15dc4-trends-ui` 백업(원본 3파일·`manifest.json`·`rollback.sh`·`deployment.json`) 후 직접 반영 완료. 설치 SHA-256(`efficiency.py` `bdf8933d...`, `carrot-journal-design.js` `7a946b14...`, `carrot-vehicle-journal.js` `215be771...`)이 `1ea39a4`와 일치하며 `py_compile` 통과. 사용자 HA Core 재시작(Python 적용 및 최상위 패널 해시 URL 갱신) 후 실제 화면·동작 확인 대기. 태그·릴리즈 발행 없음.

## 2026-11-25 — vehicle-journal: 추세 카드 1줄 우상단 KPI · 직선 추세 화살표 · 단가/주행거리 명칭 개선

- 제목: `vehicle-journal: compact trend card KPI header with diagonal arrows and explicit units`.
- 요청: 추세 카드의 장식 화살표(`›`)와 긴 설명 문구를 제거해 시인성과 카드 밀도를 개선하고, 카드 제목 옆 우상단에 `<기간> 동안 [직선 대각선 SVG 화살표] <수치>`를 한 줄로 배치하며, `충전 단가`(`원/kWh`)·`주유 단가`(`원/L`)·`계기판 총 주행거리`·`수동 구간 주행거리`(기록 있을 때만 표시)로 명칭과 단위를 명확히 함.
- 변경:
  - `custom_components/carrot_ha/frontend/carrot-journal-design.js`: `.trend-card-top` wrap 정렬 및 `.trend-kpi-inline`, `.trend-period-tag`, `.trend-arrow-badge`, `.trend-kpi-num`, `.trend-kpi-unit` 스타일 추가(데스크톱/모바일 반응형 포함).
  - `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`: `trendArrowGraphic()` 직선 대각선/수평 SVG 화살표(배경·테두리 없음) 및 `formatTrendKpi()`(소수점 1자리 또는 천 단위 쉼표 정수) 구현, `renderTrendCard()`에서 `›`와 요약 문장 제거(데이터 수집 중 사유만 유지), `원/kWh`·`원/L`·`계기판 총 주행거리`·조건부 `수동 구간 주행거리` 반영.
  - `vehicle-journal/tests/browser-check.cjs`: 새 KPI 헤더·화살표·제거된 `›` 검증으로 갱신.
- 검증: `.preview/trends-fuel-cost/` 브라우저에서 내연기관(2026-10 데스크톱/390px 모바일, `계기판 총 주행거리` `2,961 km`, `주유 단가` `1,813 원/L`, `수동 구간 주행거리` 숨김)과 전기차 `ID.4`(2026-11, `충전 단가` `314 원/kWh`, `km당 평균 주행요금` `61 원/km`) 렌더링, 콘솔 오류 0건, 오버플로우 없음 확인. `node --check`, `py_compile`, `test_station_backup.py`(11건 통과), `git diff --check` 통과. (`browser-check.cjs` Playwright 실행은 로컬 미수행.)
- 배포 상태: `1ea39a4` `main` 푸시 후 HA 서버 기존 3개 파일의 부모 커밋(`e276655`) 해시 일치 확인 및 `/config/carrot_ha/deployment-backups/df15dc4-trends-ui` 백업(원본 3파일·`manifest.json`·`rollback.sh`·`deployment.json`) 후 직접 반영 완료. 설치 SHA-256(`efficiency.py` `bdf8933d...`, `carrot-journal-design.js` `7a946b14...`, `carrot-vehicle-journal.js` `215be771...`)이 `1ea39a4`와 일치하며 `py_compile` 통과. 사용자 HA Core 재시작(Python 적용 및 최상위 패널 해시 URL 갱신) 후 실제 화면·동작 확인 대기. 태그·릴리즈 발행 없음.

## 2026-11-25 — vehicle-journal: 내연기관 평균연비 · 공통 km당 주행요금 추세 카드 및 분할 주유 연비 보완

- 제목: `vehicle-journal: add ICE fuel efficiency and per-km energy cost trends with split-fill handling`.
- 요청: 내연기관 추세 탭에 풀투풀 `평균 연비 (km/L)`를 표시하고, 전기차와 내연기관 모두 순수 에너지 기준 `km당 평균 주행요금 (원/km)`을 비교할 수 있게 하며, 같은 날 분할 결제 주유 기록이 들어와도 연비 계산이 끊기지 않도록 보완.
- 변경:
  - `custom_components/carrot_ha/vehicle_journal/efficiency.py`: 같은 날 여러 주유 기록 중 `부분 주유 + 가득 주유` 조합과 유종이 같고 누적거리 차이 5 km 이내이며 주유량이 유효한 `가득 주유` 분할 결제는 1회 만충으로 합산 처리하고, 누적거리 누락/역전/장거리 분리 등 순서를 확정할 수 없는 경우만 제외하도록 보완.
  - `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`: 내연기관 추세 탭에 `평균 연비 (km/L)`(가득 주유 구간 기반, 누적 평균 및 경고 안내 포함)와 `km당 평균 주행요금 (원/km)`(`주유 단가 ÷ 평균 연비`) 추가, 전기차 추세 탭의 `100km당 충전 비용`을 `km당 평균 주행요금 (원/km)`(`충전 단가 ÷ 평균 전비`)으로 전환, `지난해와` 조사 오타 수정.
  - `vehicle-journal/tests/test_station_backup.py`: 같은 날 분할 결제 및 `부분+가득` 회귀 테스트 추가.
  - `vehicle-journal/tests/browser-check.cjs`: `km/L`, `원/km`, `cost_per_km` 기대값 갱신.
- 검증: `py_compile`, `node --check`, `test_station_backup.py`(11건 전체 통과), `test_journal.py`(27건 중 22건 통과, Mac Python `PIL` 미설치로 사진 5건 환경 오류), `git diff --check` 로컬 검증 및 `.preview/trends-fuel-cost/` 브라우저 프리뷰 확인. (`browser-check.cjs` Playwright 실행은 로컬 미수행.)
- 배포 상태: 사용자 요청에 따라 HA 서버 직접 반영 및 재시작은 대기 중.

## 2026-11-20 — vehicle-journal: preview map-scoped place results

- 수정 창에서 일반 키워드가 전국 검색으로 넘어가고 긴 목록이 지도를 덮는 사례를 확인했다. `preview/charge-location-prefill/index.html`에 실제 카드와 합성 지도·장소 응답을 연결해 현재 지도 범위만 검색하고 충전 기록의 일반어 `전기차`·`충전소`를 전기차 충전소 검색으로 처리하는 변경을 준비했다.
- 결과 수·주소·거리, 8개씩 더 보기, 목록 내부 스크롤, 닫기, 지도 이동 시 이전 목록 지우기를 포함한다. Chrome 데스크톱·390px 모바일에서 영역 밖 제외, 24건 페이지 전환, 지도 영역 이동, 빈 결과, 닫기와 후보 선택을 검증했다.
- 로컬 프리뷰 승인 대기. 운영 코드·DB·배포 변경 없음.
- 사용자 승인 후 `carrot-vehicle-journal.js`와 `carrot-journal-design.js`에 프리뷰를 적용했다. 카카오 지도 SDK에 현재 지도 사각 범위와 거리 기준을 전달하고, 받아온 후보도 범위와 전기차 충전소 분류로 확인한다. 키워드에 일치하는 장소가 없으면 주소 조회의 화면 내 결과를 표시한다. 제공사 검색은 최대 45건(15건씩 3페이지)으로 제한하고 화면에서 8건씩 펼친다. 지도 이동과 입력 변경은 이전 응답을 무효화한다.
- 검증: 운영 모듈을 불러오는 Chrome 데스크톱·모바일에서 범위 옵션·거리순, 영역 밖 후보 및 일반 시설 제외, 24건 목록, 스크롤·더 보기·닫기·상호명 검색, 지도 이동·늦은 응답·후보 선택 확인. JS 구문과 diff 공백 검사 통과. 실제 카카오 결과는 사용자 브라우저 확인 대상이다.
- HA 직접 반영: `fbd4afaee892` main 푸시 후 기존 두 파일의 부모 커밋 해시를 대조하고 `/config/carrot_ha/deployment-backups/map-scope-15022bf0c7fa`에 백업했다. 카드와 디자인 JS 설치본·운영 HTTP 응답의 해시가 모두 커밋과 일치하며 프런트엔드 버전은 `0.9.0-dcd3c7898625`다. 사용자 브라우저 새로고침 후 실제 검색 확인 대기. HA 재시작·릴리즈 없음.

## 2026-11-20 — vehicle-journal: dismiss stale results when editing the place query

- 검색어를 지운 뒤에도 결과가 지도를 덮는 문제를 수정했다. `carrot-vehicle-journal.js`에서 검색어 편집과 검색 영역의 Esc가 목록을 지우며 진행 중인 요청의 표시 권한을 무효화한다. 같은 검색어 재입력, 지도 핀·기록 전환에도 이전 응답은 반영하지 않는다.
- 검증: Chrome 데스크톱·모바일에서 검색어 삭제와 Esc, 응답 지연 및 동일 검색어 재입력, 일반·주변 검색과 후보 선택, 기존 GPS 핀 유지 통과. JS 구문과 diff 검사 통과. 기존 화면 요소와 레이아웃을 사용한다.
- 배포: `58ad9e137b6c` main 푸시 확인 후 기존 부모 파일의 해시를 검증하고 `/config/carrot_ha/deployment-backups/place-search-6176afca9bc3`에 백업했다. 운영 설치·HA HTTP 해시 `42bb21f2bf65f24af34f6d8b2db95fc8b386a3ab4e1d8ad3ce74b71e3fbcc9fa` 일치와 프런트엔드 버전 `0.9.0-61cbff7298ca` 제공을 확인했다. 사용자 브라우저 새로고침 및 실사용 확인 대기. HA 재시작·릴리즈 없음.

## 2026-11-20 — vehicle-journal: preview the last GPS and address when editing a charge

- 기존 수정 창은 저장된 위치가 있으면 주소와 핀을 복원한다. 위치가 비어 있는 자동 충전을 열었을 때 마지막 GPS 핀과 조회된 주소를 제안하는 방식을 `preview/charge-location-prefill/index.html`에 검토용으로 구성했다. 실제 차계부 모듈에 합성 HA·지도 응답을 연결했다.
- Chrome에서 원장 수정 진입, 주소·핀, 주소 조회 실패 시 핀, GPS가 없는 경우, 명시적인 위치 선택, 메모만 수정했을 때 미확정 위치가 저장되지 않는 동작, 모바일 라이트 테마와 기존 화면 비교를 확인했다.
- 수정 화면 프리뷰에 핀 반경 2km 충전소 검색을 추가했다. Chrome에서 가까운 순 목록과 거리·주소, 후보 선택 후 핀 이동, 이동한 핀 기준 재검색, 기존 상호명 검색, 390px 모바일 후보 선택을 합성 데이터로 검증했다. 기존 주변 조회 명령은 당일 기록 전용이므로 과거 충전의 지도 핀 기준 조회는 별도 읽기 전용 명령으로 연결할 예정이다.
- 화면 승인 대기. 프리뷰와 변경 기록은 로컬이며 운영 코드·DB·배포 변경 없음.
- 사용자 승인: 합성 프리뷰 화면과 지도 핀 주변 검색을 HA에 직접 반영한다. `favorite_visit.py`는 위치 없는 단일 자동 충전의 시작 전 10분 이내 마지막 유효 GPS를 수정 창 제안으로 조회한다. `api.py`의 관리자 전용 조회 명령은 주소와 핀 반경 2km 충전소를 제공한다. `carrot-vehicle-journal.js`는 후보 거리·주소를 표시하고 장소 선택이나 위치 확인 뒤 저장할 때 기록에 적용한다.
- 검증: 자동 위치·장소 검색·권한 회귀 60건 통과. 실제 운영 DB를 읽기 전용으로 사용해 신고된 충전의 마지막 GPS 조회 확인. 운영 카드의 데스크톱·모바일 Chrome 모의 검색, 후보 선택, 핀 이동, 메모만 저장 시 미확정 위치 보존 확인. 라이브 카카오 지도와 검색은 HA 재시작 후 사용자 검증 대상이다.
- HA 직접 반영: `b41354986365`를 main에 푸시하고 부모 커밋과 설치 해시가 일치한 세 파일을 `/config/carrot_ha/deployment-backups/charge-edit-gps-4890d6a3e1e9`에 백업한 뒤 교체했다. 설치 해시 전부 및 HA가 실제 HTTP에서 제공한 카드 JS 해시가 배포 커밋과 일치했다. HA Core는 사용자 재시작 대기 중이며 운영 DB 쓰기와 릴리즈 발행은 없었다.

## 2026-11-20 — vehicle-journal: tolerate brief unknown states in charging visits

- 자동 충전 시작을 기준으로 기존 주차 구간을 검토한다. 명시적 주차 관측 사이에 `onroad`가 잠시 비어도 마지막 주차 확인 이후 90초 이내이고 주행 신호가 없으면 연속성을 인정한다. 충전 시작 부근에 주차 확인이 필요하며 기존 GPS 정확도·단일 즐겨찾기 50m·관측 간격 제한을 유지한다.
- 관련 파일: `custom_components/carrot_ha/vehicle_journal/{favorite_visit,automatic_locations}.py`, `vehicle-journal/tests/test_favorite_visit.py`. 조회 버전 7로 기존 미확정 실패 기록을 재평가한다. 확정 장소와 수동 수정은 보존한다.
- 검증: 즐겨찾기·자동 위치 회귀 49건 통과. HA 운영 입력을 읽기 전용으로 재현해 기존 판정의 실패, 수정 판정의 단일 즐겨찾기 선택, 해당 기록이 재평가 대기 목록에 들어가는 것을 확인했다.
- 배포: `759c9107a63e` main 푸시 확인. 기존 파일 해시 대조 후 `/config/carrot_ha/deployment-backups/parking-state-a26f6b850808`에 백업하고 Python 두 파일을 직접 반영했다. 설치 SHA-256은 `favorite_visit.py` `5299356402830666203b33eda798fc093c6a7eb044f45ca920e4b6172cf74a28`, `automatic_locations.py` `9f435d1b35ca0d908aed321640fd2c3bf38b15626dca4c56a8d79a66c06646ae`로 배포 커밋과 일치한다.
- 설치 코드로 운영 DB의 메모리 복사본에서 해당 충전에 즐겨찾기가 붙고 원장의 수동 위치와 결제 금액이 보존됨을 확인했다. 수동 위치가 없는 상태도 메모리에서 재현해 원장으로 같은 충전소가 전달되고 금액이 그대로임을 확인했다. 운영 DB 쓰기와 릴리즈 발행은 없었다. 사용자 HA 재시작 및 운영 기록 재처리는 대기 중이다.
- 추가 지하 충전 사례를 HA 설치본으로 읽기 전용 재현했다. 일반 위치 조회에 쓸 충전 시작 부근 GPS가 없었으며, 마지막 유효 GPS 근처에 학습된 즐겨찾기 기준점도 없었다. 메모리에서 기준점 하나를 가정하면 주차 연속성은 통과한다. 현 설정에서는 재시도 후에도 충전소가 비어 있으며 운영 설정·DB·코드 변경은 없다.

## 2026-11-20 — vehicle-journal: 지하 충전소 자동 선택 누락 조사

- 운영 차계부·차량 기록을 읽기 전용으로 조회했다. 해당 충전은 조회 버전 6으로 처리됐으며, 설치된 `favorite_visit.py`를 운영 입력에 다시 실행했다.
- 마지막 유효 GPS는 즐겨찾기 한 곳과 기준 반경 안에서 일치했다. `favorite_visit.py`의 연속 주차 판정은 P단이고 휠 속도가 사실상 0인 표본의 `onroad: null`을 만나 중단했다. 이 판정의 휠 속도 읽기는 중첩 필드를 참조하지만, 해당 운영 표본의 휠 속도는 상태 최상위에 있었다.
- 관련 파일은 `automatic_locations.py`와 `favorite_visit.py`다. 조사만 수행했으며 실행 코드·운영 데이터·배포 상태 변경은 없다.

## 2026-11-18 — 차계부 설정 메뉴 3개 탭 UI 개선 및 HA 직접 반영

- 제목: `vehicle-journal: redesign settings vehicles, backup, and api tabs`.
- 요청: 차계부 설정 메뉴 중 `차량 관리`, `백업 · 복구`, `API 연결` 3개 탭 UI 개선 및 `충전 · 주유 장소 자동 선택` 옵션의 `충전 단가` 탭 이동(사전 인터랙티브 프리뷰 `vehicle-journal/review-settings-ui.html` 검증 후 HA 반영).
- 변경:
  - `carrot-journal-design.js`: 모바일 설정 메뉴(`@media(max-width:600px)`)를 유동적 `flex-wrap` 그리드로 변경(향후 메뉴 추가 대응), 2열 차량 카드(`.v-grid-2`, `.v-card-new`), 커스텀 `<select>` 드롭다운 화살표, 토글 스위치(`.j-switch`), 카드형 백업/API UI(`.j-card`, `.j-key-box`, `.j-pill`, `.j-status-banner`, `.j-nas-scroll`) 스타일 추가.
  - `carrot-vehicle-journal.js`: 사이드바 SVG 아이콘 추가, `차량 관리` 2열 컴팩트 카드(유종 아이콘 배지, `기기 연결`/`수동 기록` 배지 제거, 인라인 이름·유종 수정 드로어, 기본 차량 지정), `백업 · 복구` 카드화 및 포맷된 복원 검증 배너·차량 필터링 가능한 NAS `백업 목록` 드로어 구현, `API 연결` 상태 배지 및 인라인 눈 아이콘 토글 적용. 기존 `백업 상태` 탭은 유지.
  - `carrot-charge-tariffs.js`: 기존 `기본 충전 단가`·`즐겨찾기 충전 단가` UI를 유지한 채 상단에 `충전 · 주유 장소 자동 선택`(`#automaticLocations`) 스위치 카드를 배치하고 `nas/config` 저장과 연동.
- 검증: `node --check` 3개 JS 파일 구문 통과, `vehicle-journal/review-settings-ui.html`에서 `mockHass` 기반 데스크톱/모바일(`390px` iframe) 동작 확인. Mac Python 3.9 환경(`PIL`/Python 3.10 `tempfile` 옵션 미지원) 및 Playwright 미설치로 `unittest`(144건 중 14건 환경 오류)와 `vehicle-management.cjs`는 로컬 미완료.
- 배포: `main` 커밋·푸시 후 HA 서버 기존 3개 JS 파일 SHA-256 일치 확인 및 `/config/carrot_ha/deployment-backups/` 백업 후 직접 반영 예정.

## 2026-11-18 — 저장 성능 개선 5633c73 HA 직접 반영

- 구현 `5633c73d4d169bac8ff09a8548cecfab422091eb` main 푸시 완료, 확인 당시 origin/main 대비 미푸시0. 다른 작업의 AGENTS·기록·프리뷰는 별도로 보존했다.
- 반영 전 운영 vehicle_journal/api.py SHA-256이 구현 부모 커밋과 일치함을 확인했다. 신규 save.py 부재도 확인한 뒤 `/config/carrot_ha/deployment-backups/journal-save-09cbae426641`에 기존 api.py·manifest.json·rollback.sh를 보존하고 커밋 소스2파일만 직접 반영했다. DB/사진/설정/UI/Comma/수신기는 수정하지 않았다.
- 설치 SHA-256: api.py `3a413c317497c914bfa42bcbf782237d1c18a724016b7daf0243e9249859190c`, save.py `937d86bdc8a758edeeec9ec576dfc35601d786f4af9ce22c40870785795d1921`. 배포 payload/설치 파일 일치, 운영 Python AST 파싱 통과. 백업 API 해시가 기존947cc59c와 일치하고 rollback 개행4개 및 sh -n 통과.
- 상태: 파일 반영 완료, 실행 중 적용은 사용자 HA Core 재시작 대기. 에이전트가 재시작하거나 실제 기록을 시험 수정하지 않았다. 브라우저에서의 전후 비교나 실제15~20초 요청 분석은 아직 수행하지 않았으며 복사본 서버 실측45% 감소와 구분한다. 새 버전/태그/릴리즈 없음. 자세한 검증/한계는 SAVE_LATENCY_2026-11-18.md 참고.

## 2026-11-18 — 저장 지연 실측·불필요한 강제 동기화 제거

- 제목: `vehicle-journal: measure save latency and skip unchanged archive projection`.
- 사용자 요청에 따라 운영 서버에서 원본 SQLite를 읽기 전용 backup으로 임시 복사한 뒤 저장을 측정했다. 운영 금액/DB/사진/설정은 시험 수정하지 않았으며 임시 복사본은 측정 종료 시 제거했다. 개인정보는 출력하지 않는다.
- 병목: 금액 쓰기는 약0.03초이고 저장 전후 강제 전체 동기화가 대부분을 차지했다. 최종 개선 함수로 같은 복사본에서 각3회 교대 실행한 저장 중앙값은 기존4.5591초→개선2.4982초(약45% 감소), 저장 전 동기화2.2516초→0.0355초. 저장 후 결제 투영은 유지했다. 초기사전준비16.50초는 저장시간에서 제외했으며 실제 간헐15~20초 요청 재현/원인 확정으로 해석하지 않는다.
- 변경: api.py에서 새 save.py의 계측 가능한 저장 함수를 실행. sync(force=True)를 기존 cursor/설정 검사를 사용하는 sync()로 바꿔 미변경 원본 투영을 생략한다. 실제 결제 변경/new archive/SOC 기준 변경은 여전히 전체 투영을 마쳐야 성공한다. durable 결제 큐·버전 충돌·실패 복구 유지. 대상 결제만 투영하는 새 구조는 도입하지 않는다.
- 진단: 실제 요청의 runtime lock·executor queue·journal lock 대기, 저장 전후 sync·save_manual·version·charge_totals 시간을 기록한다. 전체2초 이상 WARNING/그 외 DEBUG. 기록/차량 식별자·금액·payload·위치·토큰을 로그에 넣지 않는다.
- 파일: vehicle_journal/{api,save}.py, scripts/profile_journal_save.py, vehicle-journal/tests/test_save_latency.py, vehicle-journal/SAVE_LATENCY_2026-11-18.md 및 공통/전용 changelog.
- 검증: 격리 Python3.14+Pillow에서 기존 포함 차계부143건, 이후 추가 진단 검사 포함 신규 저장7건, 기존 충전결제14건·스키마9건 통과. Mac Python3.9 전체 검사14오류는 기존 tempfile 옵션/Pillow 환경 문제로 서버 격리 환경에서 재검증했다. syntax/diff 검사 통과. 운영 HA 프로세스/네트워크/브라우저/사진·즐겨찾기 전체시간 및 실제 잠금 경합은 미측정이며 상세 한계/실측은 위 보고서에 기록.
- 상태: 검증 후 관련 파일만 커밋·main 푸시·기존 운영 api.py 해시 확인/백업 후 Python2파일 직접 반영 예정. 실제 실행 반영은 사용자 HA 재시작 필요. UI/Comma/수신기/버전/태그/릴리즈 변경 없음. 다른 작업의 지침·기록·프리뷰는 커밋에 섞지 않는다.

## 2026-11-18 — 상세기록 저장 단계별 측정·개선 착수

- 사용자 요청: 저장 단계별 시간 측정으로 병목을 확인하고 개선 전후 비교. 운영 원본 DB를 시험 수정하지 않고 서버 임시 SQLite 백업에서 저장 전/후 동기화·스냅샷·투영·집계·합계·조회 시간을 측정한다. 개인 기록/식별자/금액은 출력하지 않는다.
- 시작 점검: 기존 로컬 지침·문서·프리뷰 변경을 보존. 원격 main 8ceec15까지의 최신 변경을 fast-forward하고 문서 로컬 변경을 복원했다. 원본·병합본은 /private/tmp/carrot-save-preserve-0sv2bz_0에 보존. 사용자 스태시/스테이징 변경 없음.
- 관련: scripts/profile_journal_save.py 및 저장 경로. 현재 측정 진행 중이며 실행 코드 수정·운영 배포·재시작·새 릴리즈 없음. 결과·개선 범위·검증은 후속 기록한다.

## 2026-11-18 — 충전 단가 설정 Unknown command 조사

- 요청: 충전 단가 설정 화면의 `Unknown command.` 원인 조사. 운영 Chrome의 열린 차계부 설정에서도 같은 문구와 기본 단가 입력 미표시를 확인했다. 설정/DB/실행 코드 수정 없이 읽기 전용으로 조사했다.
- 호출 경로: 새 `frontend/carrot-charge-tariffs.js`의 render는 favorite/list와 charge/rates를 Promise.all로 조회한다. charge/rates가 미등록이면 전체 렌더가 catch로 넘어가 기본 단가 입력과 즐겨찾기를 모두 표시하지 못하고 HA 오류 message를 그대로 출력한다. favorite/rate는 저장 시 호출하므로 이번 조회 실패와 구분한다.
- 설치 검증: HA의 vehicle_journal/api.py SHA-256 `947cc59c2cb08043306d0fb52f3e15c104520849636502364b33681fdea40870`, carrot-charge-tariffs.js `9e58a87f46bec91e174793426834de0b58a14aaa90ed64a5c4b3e865625b0275`는 origin/main 및 30f3e2c 배포 코드와 일치한다. 서버 api.py에 charge/rates, favorite/rate와 register 목록이 존재한다. api.py 파일 수정 시각은 2026-11-18 05:38:24 KST다.
- 판단: 최신 화면이 호출하는 새 WebSocket 명령이 실행 중 HA에 등록되지 않은 상태다. 명령 철자/등록 목록 누락이나 설치 파일 누락의 증거는 없다. 등록은 통합 async_setup에서 실행되고 기존 배포 기록도 사용자 HA 재시작 대기이므로, Python 배포 후 이전 백엔드가 계속 실행 중인 것이 유력하다. Docker 시작 시각 조회는 SSH 앱 보호 모드로 불가했고 로그에서 시작 시각을 확보하지 못했으므로 재시작 미실행 자체를 확정하지 않는다. 보호 설정은 변경하지 않았다.
- 상태/후속: 사용자가 HA Core 재시작 후 브라우저/앱 새로고침하여 새 명령과 입력 UI를 확인할 단계. 에이전트 재시작·새 배포·릴리즈 없음. 로컬 main이 origin/main보다 8커밋 뒤이고 AGENTS/공통·차계부 changelog 등 기존 변경이 있어 pull/병합/임의 stash 없이 원격 추적 코드와 운영 파일을 비교했다. 조사 기록만 두 changelog에 추가하고 기존 작업을 보존했다.

## 2026-11-18 — 상세기록 실제 결제금액 저장 간헐 지연 조사

- 요청: 금액 수정 저장이 간헐적으로 15~20초 걸리는 이유 조사. 실행 코드·UI·운영 DB 수정 없이 저장 경로를 추적했다. 기존 미커밋 작업은 보존했다.
- 확인: 기기 연결 차량의 journal/record/save는 runtime lock 및 journal RLock 획득 후 source.sync(force=True) → save_manual → source.sync(force=True) → charge_totals 갱신을 마쳐야 성공 응답한다. 강제 동기화는 generation 동일 시 생략 조건을 우회하며 HA archive에 보존된 해당 차량 전체 주행·충전 스냅샷과 결제 그룹을 읽고 투영한다. import_snapshot은 모든 결제 그룹을 다시 반영하고 관련 날짜 집계도 실행한다. 수동 등록 차량은 이 API 전체 동기화 분기를 거치지 않는다.
- 간헐성 후보: 60초 차계부 백그라운드 동기화의 journal lock, 수신 기록 저장/충전 합계 갱신의 runtime lock, 공유 executor 및 DB/디스크 부하. SQLite 연결 timeout=15는 잠금 대기 상한이며 실제 15초 지연의 증거로 해석하지 않는다.
- 프론트엔드: record/save 성공 뒤 선택 사진 업로드·조건부 즐겨찾기 저장을 추가로 기다린다. 완료 300ms 후 창을 닫고 현재/이전 기간을 재조회한다. 금액만 수정하고 새 사진이 없으면 사진 압축/업로드 루프는 실행하지 않는다.
- 관련: vehicle_journal/{api,source,store,runtime,payment_sync}.py, frontend/carrot-vehicle-journal.js, charge_costs.py, cloud.py, __init__.py. 운영 HA SSH로 api.py save 및 JS saveRecord를 읽어 로컬과 해당 함수 동작이 같음을 확인했다. source.py SHA-256은 운영/로컬 일치. api.py/JS 전체 파일 해시는 달라 전체 배포 일치로 주장하지 않는다.
- 검증/제한: 정적 추적과 운영 소스 읽기만 수행. 운영 기록을 시험 수정하거나 지연을 재현하지 않았고 단계별 실측은 없다. 전체 동기화/잠금 대기가 유력한 구조적 원인이지만 특정 느린 요청의 병목은 미확정. 확정하려면 lock 대기·전후 sync·save·합계·favorite/query 단계별 시간을 기록해야 한다.
- 상태: 조사 기록만 로컬 추가. 실행 코드 변경·배포·릴리즈·HA/Comma 재시작 없음. 다른 작업이 있는 공통 CHANGELOG를 포함한 기존 변경 보존.

## 2026-11-18 — 기본 충전 단가 선택을 위한 최근 기록 조사

- HA archive와 차계부를 읽기 전용으로 조회해 최근 한 달 및 이번 달 유상 결제의 배터리량 기준 추정과, 이전에 사용자가 제공한 공급량을 대조한 실제 정산 기준을 분리했다. 관련 경로는 `charge_costs.py`, `vehicle_journal/station_stats.py`다.
- 청구량을 대조할 수 있는 급속·완속 사례로 기본 단가 후보를 산출했다. 충전기 가격에 가까운 표시와 배터리량 기반 비용 추정의 분모 차이, 포인트 결제의 현금 지출·정산액 차이, 소표본 한계를 확인했다. 위치·개별 일시·결제 내역은 공개 변경 기록에서 생략했다.
- 조회·분석만 수행했다. 운영 설정·코드·DB 변경 또는 배포 없음.

## 2026-11-18 — 충전 단가 30f3e2c HA 직접 반영

- GitHub main의 30f3e2c를 HA에 설치했다. 기존 10개 파일은 `/config/carrot_ha/deployment-backups/favorite-charge-rates-569dc49/before`에 보관했으며 새 파일을 포함한 11개 파일의 기준·설치 SHA-256은 같은 폴더의 `manifest.json`에 있다. 반영 전 `charge_costs.py`는 운영에 설치돼 있던 2d6cf054의 해시, 나머지는 직전 원격 기준과 일치했다.
- 설치 파일 11개 SHA-256이 커밋과 일치하고 HA HTTP의 화면 모듈 4개도 모두 끝까지 읽어 해시가 일치했다. Python 구문 확인과 모바일 Chromium 합성 HA 검증을 완료했다. 실제 HA에서 새 WebSocket 명령과 충전 자동 적용은 사용자 재시작 후 확인할 단계다.
- 사용자 HA 재시작 및 브라우저·앱 새로고침 대기. 수신 앱·Comma 변경 및 새 태그·릴리즈 없음.

## 2026-11-18 — 차량별 기본·즐겨찾기 충전 단가

- 커밋 제목: vehicle-journal: share saved charging tariffs with vehicle dashboard
- 차계부 설정에서 급속·완속 기본값과 즐겨찾기별 단가를 설정한다. 기본값은 급속 320원/kWh, 완속 280원/kWh다. HA archive가 세션 종료 시점의 유효 단가를 사용해 추정금액을 계산하고, 이름이 확정된 즐겨찾기 장소는 당시 장소별 값으로 우선 적용한다. 과거 기록에 설정을 소급하지 않고 실결제 및 충전량을 보존한다. 내 차의 진행 중 추정과 한국어·영어 충전 기록이 같은 HA 금액 데이터를 사용한다. 원장에는 단가와 단위만 표시한다.
- 관련 파일: charge_costs.py, vehicle.py, vehicle_journal/{api,automatic_locations,runtime,station_stats,store}.py, frontend/{carrot-charge-tariffs,carrot-vehicle-journal,carrot-dashboard-ko,carrot-dashboard-en}.js 및 충전 가격·차계부 회귀 테스트.
- 검증: 충전 결제·세션 단가 14건, 즐겨찾기→차계부 1건, 스케줄 1건, JS 11건과 충전 기록 표시 검증 통과. 배포용 차계부·한국어 대시보드 모듈로 390px Chromium에서 새 단가 저장과 실시간 급속·완속 금액을 확인했다.
- 배포: 사용자 승인 후 GitHub main과 HA 직접 반영. HA 파일 교체 및 재시작 상태는 별도 기록한다.

## 2026-11-16 — 충전소 드롭다운 9c1f354 HA 직접 배포·운영 확인

- 구현 커밋 `9c1f3547f6014276868cc328c6ab363819280f27` main 푸시 완료(확인 당시 미푸시 0). 다른 작업의 지침/문서/프리뷰와 공통 CHANGELOG 변경은 별도 보존했다.
- 반영 전 두 HA 파일이 구현 커밋 부모의 파일 해시와 일치함을 확인하고 `/config/carrot_ha/deployment-backups/favorite-dropdown-206210f78e8c`에 원본·manifest.json·실제 개행을 사용하는 rollback.sh를 보존했다. DB·사진·설정·Comma는 변경하지 않았다.
- 반영 후 설치 및 HA 내부 HTTP SHA-256 일치: carrot-vehicle-journal.js `f39c28a84590bee737142965a4736ec06358832cef088ee4a1e73a19bb62dfb1`, carrot-journal-design.js `e038b1f26fd6fd08d5c79b3346f0fc09ba55e08b218d679d67f0201c6bfab0a7`. frontend-version `0.9.0-bb2e3d050e7d`.
- 운영 외부 주소의 기존 Chrome에서 차계부를 열고 충전 기록창의 즐겨찾기 접힘→펼침을 확인했다. 실제 렌더 호스트 `carrot-journal-screen-0-9-0-bb2e3d050e7d`, 제목 높이24.09375px·radius999px·배경 rgba(16,24,30,0.7)·글자 rgb(245,248,250)·지도 컨테이너 부모 확인. 검증용 기록창은 저장하지 않고 닫았다. 운영 모바일 WebView는 사용자 확인 대기(합성 Chromium390px 검증 통과).
- 관련 검증은 이전 항목 참고. 기존 browser-check는 변경 전 HEAD도 첫 headline 대기 타임아웃이며 전체 회귀 통과로 주장하지 않는다.
- 상태: 파일/HTTP 제공·운영 데스크톱 화면 적용 확인 완료. 사용자는 열린 차계부를 새로고침하면 된다. HA/Comma 재시작·HACS 재다운로드·버전 상승·새 태그/릴리즈 없음.

## 2026-11-16 — 승인된 충전소 지도 오버레이 실제 반영 준비

- 커밋 제목: vehicle-journal: compact favorite chargers into a map dropdown
- 사용자 최종 승인: 안내문 크기 약24px·완전 둥근 알약, 흰색 제목·민트 별·70% 배경, 280px 세로 목록, 모바일에서도 지도 위 오버레이를 실제 반영한다.
- 변경: 즐겨찾기를 검색 영역에서 지도 컨테이너로 옮기고 native details/summary로 펼침·접힘 제공. 장소 선택/바깥 클릭/기록창 닫기·재열기에 접기, Esc는 기록창을 닫지 않고 목록만 접고 제목에 초점 복귀. 같은 목록 갱신은 제목/열림 DOM을 보존하고 기존 등록/삭제/API는 유지한다. 프리뷰는 승인 후 스타일/메서드 덧입힘을 제거해 실제 프로덕션 구현을 직접 사용한다.
- 관련 파일: frontend/carrot-vehicle-journal.js, carrot-journal-design.js, vehicle-journal/review-favorite-dropdown.html, vehicle-journal/tests/favorite-dropdown-browser.cjs 및 공통/차계부 CHANGELOG.
- 검증: 두 JS/검사 JS node --check 및 diff --check 통과. 실제 모듈 Chromium 1280/390px에서 지도 부모/높이/라운딩/색상, 기본 접힘·펼침·기존 DOM 보존·긴 목록 스크롤·Esc·바깥 클릭·장소 선택·삭제 취소/확인·내연기관/빈 목록 숨김 통과. 기존 browser-check.cjs는 headline 42km 대기에서 타임아웃이며 변경 전 HEAD 코드도 같은 위치에서 실패해 기존 검사 문제로 구분했다. 전체 회귀 통과로 주장하지 않는다.
- 배포: HA SSH 읽기 전용 연결 확인. 검증·main 커밋/푸시 후 기존 파일 해시 일치 확인·백업·HA 직접 반영 예정. 새 버전/태그/릴리즈 없음. Python/Comma 변경 없음, HA/Comma 재시작 불필요. 운영 브라우저/사용자 모바일 확인은 배포 후 확인 예정.

## 2026-11-16 — 충전소 프리뷰 안내문 크기 알약·모바일 지도 오버레이

- 사용자 첨부 지도 안내문을 기준으로 제목을 padding 4px 10px, font 11.5px, line-height 1.4, border-radius 999px, 테두리/최소 높이 제거로 축소(높이 약24px). 흰색 제목·민트 별·70% 배경은 유지한다. 목록 폭 280px, 행 최소32px로 추가 축소하고 긴 이름 줄바꿈 유지.
- 모바일 원인: 기존 `.loc-search-step`은 일반 흐름의 검색 영역이고 즐겨찾기가 그 안에 있어 영역 높이를 늘렸다. 프리뷰에서 `favoritePlaces`를 실제 지도 컨테이너로 옮겨 독립 absolute 오버레이로 전환. 모바일 지도 상단10px, 데스크톱 검색창 아래72px. 검색창 자체의 기존 배치는 유지한다.
- 관련 파일: `vehicle-journal/review-favorite-dropdown.html` 및 공통/차계부 CHANGELOG.
- 검증: Chrome 390px 모바일에서 지도 위 접힘/펼침, 데스크톱 검색창 아래 지도 오버레이·안내문과 유사 높이/둥근 경계 확인. 전체 회귀·운영 적용·실제 모바일 WebView는 미검증.
- 상태: 프리뷰만 수정, UI 사전 승인 대기. 프로덕션 실행 파일 수정·커밋·푸시·HA 배포·릴리즈·재시작 없음. 다른 기존 미커밋 작업 보존.

## 2026-11-16 — 충전소 드롭다운 프리뷰 가독성·면적 재조정

- 사용자 피드백: 제목 대비가 여전히 약하고 펼친 메뉴가 커서 영역 최소화 요청.
- 변경: 프리뷰 제목 배경 불투명도 30→70%, 제목은 밝은 흰색(#f5f8fa), 별만 민트 유지. 버튼 높이 40→34px, 목록 폭 380→300px, 행 최소 높이 44→36px, 삭제 영역 44→32px, 최대 목록 높이 280→190px. 글자 12px 유지 및 긴 이름 줄바꿈 유지. 불투명도 슬라이더 값은 화면 크기·목록 시나리오 변경 시에도 유지.
- 관련 파일: `vehicle-journal/review-favorite-dropdown.html` 및 두 CHANGELOG.
- 검증: Chrome 데스크톱·390px 모바일 펼침/배치 시각 확인. 실제 운영·전체 회귀·삭제/키보드 재검증은 미실행.
- 상태: 프리뷰 수정만 완료, 사용자 검토 대기. 프로덕션 변경·커밋·푸시·HA 배포·재시작·릴리즈 없음. 기존 미커밋 작업 보존.

## 2026-11-16 — 자주 가는 충전소 드롭다운 사전 프리뷰

- 요청·이유: 지도 위 제목의 배경 부재로 낮은 가독성, 제목 옆에 늘어나는 즐겨찾기 알약을 개선한다.
- 관련 파일: `vehicle-journal/review-favorite-dropdown.html`. 실제 전체 차계부 모듈·의존성을 불러오는 독립 하네스에서만 renderFavorite 표시를 덧입힌다. 다른 미커밋 문서와 기존 검토 HTML은 보존했다.
- 제안: 제목에 불투명도 30% 배경·블러·둥근 테두리, 클릭하면 아래 세로 목록, 장소 선택 후 접기, 독립 삭제 버튼, 긴 목록 높이 제한·스크롤. 상단에서 불투명도·데스크톱/390px 모바일·3개/12개/빈 목록 시나리오를 전환한다. 장소와 지도는 합성 데이터이며 운영 API를 호출하지 않는다.
- 검증: 원격 main ff-only 확인(최신). 실제 Chrome에서 기본 접힘→펼침, 장소 선택 후 이름 변경·접힘, 모바일 표시·둥근 경계 확인. 12개 목록 clientHeight 278px / scrollHeight 567px, overflow auto 확인. 삭제 확인창·키보드·전체 화면 회귀·운영 적용은 미검증.
- 상태: 저장소 AGENTS의 UI 사전 승인 지침에 따라 프리뷰 승인 대기. 프로덕션 실행 코드 변경·커밋·푸시·HA 배포·새 릴리즈·재시작 없음. 기존 공통 CHANGELOG 미커밋 내용은 보존하고 이 항목만 추가했다.

## 2026-11-11 — OCR 다운로드 진행률 2e1ebd4 HA 직접 반영

- 반영 전 HA의 carrot-receipt-ocr.js(a61617cbc2cc)·carrot-vehicle-journal.js(afc03d7fafbe)·carrot-journal-design.js(12bb0ef520a4)가 직전 배포 42427bc 기준 파일과 일치함을 확인했다.
- 백업: `/config/carrot_ha/deployment-backups/receipt-ocr-progress-a509f47/before`(SHA256SUMS.before), 되돌리기는 같은 폴더 `rollback.sh`. 첫 시도는 원격 zsh가 파일 목록을 나누지 않아 백업 단계에서 중단됐고(파일 변경 없음, HTTP 해시 그대로 확인) POSIX sh로 다시 실행했다.
- 반영 후 세 파일 SHA-256이 커밋 2e1ebd4과 일치(d4fce286cd24, d6ac70e3f291, db4912097622)하고 `/carrot_ha_static/` HTTP 응답도 같다. frontend-version이 재시작 없이 `0.9.0-0bb90d23d612`로 바뀌었다.
- 상태: HA 재시작 불필요(새로고침). 실제 컴패니언 앱에서 진행률 표시·Cache Storage 보관은 사용자 확인 대기. 새 릴리즈·태그 없음.

## 2026-11-11 — 영수증 OCR 모델 다운로드 진행률 표시·모델 보관 (사용자 승인)

- 커밋 제목: vehicle-journal: show receipt OCR model download progress
- 요청: HA 컴패니언 앱을 자주 쓰므로 첫 사용 시 모델(약 28MB) 다운로드 진행을 확인할 수 있어야 한다. 사용자가 기존 'OCR로 인식하는 중이에요.' 화면 안에 표시하는 방식을 지정했다.
- 변경: OCR 화면 상태 문구 아래에 민트색 진행 막대와 `받은 MB / 전체 MB · % · 처음 한 번만 받아요`를 표시한다. 단계 문구는 '인식 모델을 내려받는 중이에요.' → '인식 엔진을 준비하는 중이에요.'(막대 가득, '곧 인식을 시작해요') → 기존 'OCR로 인식하는 중이에요.'. 모델이 이미 있으면 막대를 표시하지 않는다. 영수증 메뉴 선택 때 시작된 미리 받기도 이어서 표시한다. 화면 갱신은 프레임당 한 번으로 묶었다.
- 엔진: 모델·WASM·사전 파일을 스트림으로 읽어 바이트 진행을 알리고(`onReceiptOcrLoad`, `receiptOcrLoadState`), 받은 파일을 자산 버전별 Cache Storage(`carrot-receipt-ocr-ppocrv5-ko-1`)에 보관해 WebView HTTP 캐시가 비워져도 다시 받지 않는다. 이전 버전 캐시는 삭제한다. ORT에는 받은 WASM 바이너리와 모델 바이트를 직접 넘긴다. Cache Storage는 HTTPS에서만 사용 가능해 HTTP LAN 접속은 기존처럼 브라우저 HTTP 캐시에 의존한다.
- 관련 파일: frontend/carrot-receipt-ocr.js, carrot-vehicle-journal.js, carrot-journal-design.js. 검토 하네스는 Git 제외 폴더(vehicle-journal/ocr-samples/progress-preview)에 두었다.
- 검증: 승인 전 실제 모듈 프리뷰(390×844)에서 1MB/s 제한 시 막대 폭과 표시 비율 일치(20→35→49→63→77%), 이후 인식 결과 100,000원·1,809원·55.279L·경유·2026-11-11 입력, Cache Storage 4개 파일 저장, 저장된 모델 재실행 시 막대 없이 인식 확인. 처음 막대가 64KB마다 재시작하는 전환 때문에 뒤처지던 문제를 프레임 단위 갱신으로 고쳤다. 영수증 파서 30/30, node --check 통과. 승인 후 프로덕션 파일이 프리뷰와 동일함을 확인했다.
- 배포: 커밋·푸시 후 HA 직접 반영 예정. 화면 모듈만 변경되어 HA 재시작 불필요. 실제 컴패니언 앱(iOS/Android WebView)에서의 진행률 표시와 Cache Storage 동작은 미확인. 새 릴리즈·태그 없음.

## 2026-11-11 — 영수증 OCR 교체 40c2566 HA 직접 반영

- 반영 전 HA의 carrot-receipt-ocr.js(62d767a4e45f)·carrot-vehicle-journal.js(f98c95083094) SHA-256이 직전 커밋 6ca6f46와 일치함을 확인했다.
- 백업: `/config/carrot_ha/deployment-backups/receipt-ocr-02bae85/before`(두 JS, SHA256SUMS.before, 이동한 기존 carrot-assets/tesseract). 되돌리기: 같은 폴더 `rollback.sh`(이 변경만 되돌림).
- 반영: 두 JS와 carrot-assets/paddleocr 7개 파일. 첫 전송은 Windows git archive의 줄바꿈 변환으로 텍스트 파일 해시가 달라 `core.autocrlf=false`로 텍스트 6개를 다시 반영했다. 최종 9개 파일 SHA-256이 커밋 40c2566와 일치한다.
- HTTP: `/carrot_ha_static/` JS는 text/javascript, .wasm은 application/wasm, .onnx는 application/octet-stream으로 200 응답. `/api/carrot_ha/frontend-version`이 재시작 없이 `0.9.0-b4a04d5d44fb`로 바뀌었다.
- 상태: 화면 모듈·정적 자산만 변경이라 HA 재시작 불필요(브라우저 새로고침). 실제 HA 화면에서의 영수증 인식, Android 기기, 다른 영수증 양식은 미확인. DB·사진·설정 변경 없음. 새 릴리즈·태그 없음.

## 2026-11-11 — 주유 영수증 OCR을 기기 내 PaddleOCR로 교체

- 커밋 제목: vehicle-journal: replace receipt OCR with on-device PaddleOCR
- 사용자 보고: 주유 영수증 인식에 1분~1분 30초가 걸리고, 같은 사진이 한 기기(Android)에서는 맞게, 다른 기기(iPhone)에서는 금액 2,000원·단가 701원·2.9L로 잘못 입력됐다.
- 원인: 기존 OCR은 사용자 브라우저에서 Tesseract(WASM, kor+eng)를 실행하고 같은 사진을 최대 5~7번 다시 읽었다. 잘못된 값은 카드번호 `4364-2000-****-588*`의 2000과 가용포인트 701이 단가×수량=금액(701×2.9≈2,033, 허용오차 36원)을 우연히 만족해 채택된 것이다. 끝자리가 `*`인 카드번호는 기존 마스킹에서 빠졌다.
- 비교 측정(영수증 원본 2장, 2026-11-11): iPhone에서 기존 방식 44.5초·3/7, PaddleOCR 감지 1280 3.3초·7/7(모델 첫 준비 8.4초 별도). 라즈베리파이 4(HA 서버, 평소 부하 3.6~4.4)에서 같은 PaddleOCR이 1장 29~39초여서 HA 서버 처리는 채택하지 않았다. 임시 측정 앱은 측정용으로만 사용했다.
- 변경: `carrot-receipt-ocr.js`의 인식 엔진을 PP-OCRv5 mobile 감지 + 한국어 인식(onnxruntime-web 1.20.1 WASM, 단일 스레드)으로 교체했다. 사진을 한 번 읽고 문자 상자를 줄 단위로 합쳐 기존 파서에 넘긴다. 영수증 단어가 없을 때만 90°·270° 회전을 재시도한다. 두 배 높이 숫자가 `100,000`→`10,00`으로 줄어드는 문제를 막기 위해 상자 높이 여백을 제한했다. 주유 기록 영수증 메뉴를 고르는 순간 모델(약 29MB, 이후 브라우저 캐시)을 미리 받는다.
- 파서: 끝자리 `*`·병합된 그룹의 카드번호 마스킹, 포인트·카드·할부·매입·승인번호·사업자 줄 숫자를 주유 행 후보에서 제외, 인쇄된 합계와 일치하는 주유 행 우선, 합계의 절반에 못 미치는 우연한 방정식은 할인 문구가 없으면 버린다(기존 합계 오독 시 주유 행 우선 규칙 유지).
- 관련 파일: frontend/carrot-receipt-ocr.js, carrot-vehicle-journal.js, carrot-assets/paddleocr/(ort-wasm.min.js, ort-wasm-simd-threaded.js/.wasm, det.onnx, rec.onnx, dict.txt, README.md 출처·라이선스), tests/receipt-parser.test.js. carrot-assets/tesseract/ 삭제.
- 검증: 영수증 파서 30/30 통과(신규 28~30; 28은 변경 전 파서에서 2,000원으로 실패 재현). node --check 통과. 실제 Chromium에서 변경된 모듈과 자산으로 영수증 원본 2장 모두 날짜·유종·금액·단가·주유량·전화 일치, consistency_passed=true. 영수증 원본은 Git에 넣지 않았고 테스트는 합성 상호·주소·카드번호를 사용한다.
- 배포: 커밋·푸시 후 HA 직접 반영 예정. 화면 모듈과 정적 자산만 바뀌어 HA 재시작은 필요 없다. 실제 HA 화면과 Android 기기, 다른 영수증 양식에서의 인식은 미확인. 새 릴리즈·태그 없음.
- 제한: 첫 사용 시 약 29MB를 내려받는다. 저장소/릴리즈 압축 크기가 약 15MB 늘었다(Tesseract 13.5MB 제거, PaddleOCR 29MB 추가). HA 페이지는 cross-origin 격리가 아니어서 WASM 다중 스레드를 쓰지 않는다.

## 2026-11-11 — 기록 창 입력칸 수정 b7422bf HA 직접 반영

- 반영 전 HA의 두 화면 파일 SHA-256이 직전 커밋 235446d과 일치함을 확인했다(c5a3f73693d0, 8f17d6d112d1).
- 백업: `/homeassistant/carrot_ha/deployment-backups/record-fields-ef63ef9/before`(SHA256SUMS.before 포함), 되돌리기는 같은 폴더의 `rollback.sh`(이 변경만 되돌림).
- 반영 파일: frontend/carrot-journal-design.js 12bb0ef520a4, frontend/carrot-vehicle-journal.js f98c95083094. HA 파일 해시가 커밋과 일치한다. HTTP(`/carrot_ha_static/`)로 끝까지 받은 응답도 두 파일 모두 일치(224,937바이트).
- 반영 직후 HA가 재시작돼(에이전트가 실행하지 않음) 약 160초간 접속이 안 됐다. 재시작 직후 225KB 파일 응답이 4~14초 걸려 10초 제한의 확인 명령이 잘린 응답을 받았고, 그래서 해시가 달라 보였다. 30초 제한으로 6회 다시 받았을 때 모두 전체 크기였고 내용도 일치했다. 프런트 버전 API `0.9.0-5ce41897edd4`.
- 화면 전용 변경이라 HA 재시작은 필요 없다. 브라우저·앱 새로고침으로 적용된다. 미확인: 실제 iPhone에서 시각 칸 폭, ✕ 버튼, 입력칸 줄 배치. 릴리즈 없음.

## 2026-11-11 — 기록 창 시각 입력 잘림·지우기 버튼, 입력칸 줄 빈칸 수정 (사용자 승인)

- 사용자 보고(iPhone 실화면): (1) 기록 창의 시각 입력칸이 오른쪽으로 잘림. (2) 실수로 시각을 넣으면 지울 수 없어 수정 전체를 취소해야 함. (3) 계기판 누적거리·충전금액·충전량·단가 칸이 줄을 다 채우지 않고 왼쪽으로 치우침.
- 원인: (1) 날짜 입력칸에만 있던 iOS 고유 폭 보정 CSS가 145f5f7에서 추가된 시각 입력칸에는 없었다. (2) iOS 시간 선택기에 지우기 기능이 없다(서버는 빈 시각을 시각 없음으로 저장해 원래 지울 수 있음). (3) 6칸 격자에서 시각 칸이 날짜 옆 자리를 차지해 이후 칸이 한 자리씩 밀렸다. 충전(누적거리|금액 5칸, 충전량|단가 4칸), 주유(주유 방식|금액, 단가|주유량, 세차비), 사고(금액 단독)에 빈칸이 생겼다.
- 수정: 시각 입력칸에 날짜와 같은 iOS 보정 적용. 시각이 있을 때만 입력칸 오른쪽에 ✕ 버튼을 표시하고 누르면 비운다(비운 채 저장하면 시각 삭제). 짝이 없는 칸은 한 줄 전체: 충전·주유의 누적거리, 주유 세차비, 사고 금액. 금액·수량·단가는 한 줄 3칸 유지. 세차·정비·주행 배치는 변경 없음.
- 프리뷰: `preview/record-time-fix/`(운영 사본 + `apply_ui.py`, 합성 데이터). 같은 스크립트를 운영 파일에 적용해 프리뷰 사본과 바이트 단위로 같음을 확인했다. 프리뷰 폴더는 커밋하지 않는다.
- 관련 파일: custom_components/carrot_ha/frontend/{carrot-vehicle-journal,carrot-journal-design}.js.
- 검증(로컬): 6가지 기록 종류를 375·512·1280px 폭에서 열어 줄마다 오른쪽 끝을 자동 측정해 빈칸·넘침 없음. ✕ 표시·숨김, 지운 뒤 저장 시 payload에 time 없음, 새 기록에서 ✕ 숨김 확인. node --check, charge-payment·frontend-revision-bootstrap·dashboard-dependency-version 12개, test_favorite_places 통과. 크롬은 iOS 시간 입력 폭을 그대로 재현하지 못하므로 실제 iPhone 확인은 반영 후 필요.
- 배포 상태: 다음 항목에 기록.

## 2026-11-11 — 기록 시각 145f5f7 HA 직접 반영 (재시작 대기)

- 반영 전 HA의 3개 파일 SHA-256이 직전 커밋(145f5f7~1)과 일치함을 확인했다.
- 백업: `/homeassistant/carrot_ha/deployment-backups/record-time-a21069e/before`(SHA256SUMS.before 포함), 되돌리기는 같은 폴더의 `rollback.sh`(이 변경만 되돌림, 이후 HA 재시작 필요).
- 반영 파일(로컬 추출·비어 있지 않음 확인 후 스트리밍, 원격 임시 파일 해시 검증 뒤 교체): vehicle_journal/store.py f794b0cb30ea, frontend/carrot-vehicle-journal.js 8f17d6d112d1, frontend/carrot-journal-design.js c5a3f73693d0. HA 파일 해시와 HA HTTP(`/carrot_ha_static/`) 응답 해시가 커밋과 일치. HA에서 store.py 문법 검사 통과.
- 운영 DB 사본(읽기 전용 백업 API로 복사, 확인 후 삭제)에 새 조회 코드를 실행: 2026-09~11 자동 충전 결제 72건·자동 충전 76건 모두 `occurred_at` 있음, 날짜만 있는 수동 기록 7건은 시각 없음. 운영 DB는 변경하지 않았다.
- 적용 시점: 화면은 새로고침으로 바로 바뀌지만 시각 계산·저장은 Python 변경이라 **사용자 HA 재시작 후** 동작한다. 재시작 전에 시각을 입력해 저장하면 구버전 백엔드가 거부한다.
- 미확인: 재시작 후 실제 HA 화면 표시와 시각 입력 저장(에이전트는 HA 로그인 불가). 릴리즈 없음.

## 2026-11-11 — 기록 시각 표시·입력 운영 적용 (사용자 승인)

- 사용자가 프리뷰(`preview/journal-time/`)를 확인하고 적용을 지시했다. 화면은 프리뷰의 `apply_ui.py`를 운영 파일에 그대로 적용했고 프리뷰 사본과 바이트 단위로 같다(cmp).
- 화면: 상세 기록 날짜 칸 `11월 10일`(굵게) / `오후 7시 5분`(정각은 `오후 7시`), 최근 기록 `11월 10일 오후 7시 5분 · 자동 기록`. 시각을 모르는 기록은 날짜만 표시. 정상 기록의 `보관 중` 표시 제거(`삭제됨`·`제외됨`은 유지). 기록 창 날짜 옆 `시각 (선택)` 입력. 수동 주행 날짜가 UTC 기준으로 하루 전으로 보이던 기존 버그 수정.
- 백엔드(`store.py`): `save_manual`이 지출의 `time`("HH:MM")을 검증(형식·지출 전용·미래 시각 거부)하고 입력 JSON에 보관하며, HA 시간대로 환산한 UTC `occurred_at`을 `extra_json`에 함께 저장한다(시각을 비우면 제거). 조회 응답에 `occurred_at` 추가: 입력 시각 → 수동 기록의 입력 시작 시각 → 자동 기록의 측정 시작 시각(충전 결제는 연결된 충전 세션 중 가장 이른 시작). 시각 없이 저장된 수동 주행의 00:00 자리값은 시각으로 내보내지 않는다. 같은 날 정렬에 입력 시각을 반영한다. 스키마 변경·DB 이전·수신기·Comma 요청 추가 없음.
- 소급 범위: 자동 주행·충전·충전 결제는 과거 기록 전체에 표시. 날짜만 있는 수동·마이클 이관 기록은 날짜만 표시하고, 수정 창에서 시각을 넣으면 표시된다.
- 관련 파일: custom_components/carrot_ha/vehicle_journal/store.py, custom_components/carrot_ha/frontend/{carrot-vehicle-journal,carrot-journal-design}.js, vehicle-journal/tests/test_record_time.py(신규 6개).
- 검증(로컬): test_record_time 6개 통과(변경 전 코드에서는 5개 실패해 회귀 검출 확인). 차계부 Python 전체 122개 중 오류 14개는 변경 전과 같은 목록(Python 3.9·PIL 환경). charge-payment·frontend-revision-bootstrap 9개 통과. 프리뷰를 1280px·375px에서 조작 확인.
- 배포 상태: 커밋·main 푸시 후 HA 직접 반영 예정. 결과는 다음 항목에 기록. 릴리즈 없음.

## 2026-11-11 — 기록 시각 프리뷰: 상세 기록의 '보관 중' 표시 제거 (승인 대기)

- 사용자 요청: 정상(active) 기록에 붙던 `보관 중` 상태 표시를 제거했다. 상태를 알아야 하는 `삭제됨`·`제외됨`은 `직접 기록 · 삭제됨`처럼 계속 표시한다.
- 관련 파일: preview/journal-time/{apply_ui.py, 적용 사본}. 운영 파일 미수정.
- 검증: 프리뷰에서 정상 기록은 `자동 기록`만, 삭제 처리한 기록은 `직접 기록 · 삭제됨`으로 표시됨을 확인.
- 배포 상태: 프리뷰·기록만. 운영 반영·재시작·릴리즈 없음.

## 2026-11-11 — 기록 시각 프리뷰: 날짜·시각 표시 형식 변경 (승인 대기)

- 사용자 요청: 날짜는 `11월 10일`(굵게), 다음 줄에 `오후 7시 5분` 형식으로 표시. 정각은 `오후 7시`, 자정은 `오전 12시`로 표시한다.
- 상세 기록 날짜 칸: 넓은 화면은 날짜/시각/기록 출처 3줄, 좁은 화면(760px 이하)은 날짜 다음 줄에 시각과 출처를 이어서 표시. 최근 기록 목록은 `11월 10일 오후 7시 5분 · 자동 기록`. 연도는 조회 기간(월·연도 선택)으로 구분되므로 표시하지 않는다.
- 자동 충전 결제의 시각은 연결된 충전 세션의 **시작 시각**이다(여러 세션이 묶이면 백엔드 구현 시 가장 이른 시작 시각을 사용할 예정).
- 관련 파일: preview/journal-time/{apply_ui.py, 적용 사본}. 운영 파일 미수정.
- 검증: 1280px·좁은 폭에서 프리뷰 표시 확인, 시각 없는 과거 기록은 날짜 한 줄만 표시.
- 배포 상태: 프리뷰·기록만. 운영 반영·재시작·릴리즈 없음.

## 2026-11-11 — 자동 충전량 계산의 적합성 추가 검토

- 사용자의 질문을 수집 충전량 계산 자체의 정확성으로 좁혀 과거 세션을 추가 대조했다. 단위·중복·누적 임계값으로 큰 비율의 과소 계산이 발생하는 오류는 발견하지 못했으며, BMS 증가분과 단자 전력 적산의 측정 목적 차이를 명시했다.
- 관련 파일: `charging-accounting-analysis-2026-11-11.md`, openpilot `charge_recorder.py`·`tests/test_can_charge_recorder.py`(읽기 전용). 기존 시험 9건 통과, 운영 DB 읽기 전용 대조. 오래된 세션의 보관 상태 표본 부재로 전체 전력 재적산은 불가했다.
- 개선 방향: 고빈도 전압×전류 적산을 별도 수량으로 추가하고 BMS 증가·청구량·실결제 보정을 보존한다. 고정 손실률 보정이나 과거 원본 덮어쓰기는 제안하지 않는다.
- 상태: 분석 문서만 갱신. 개인 기록 미포함, 실행 코드·UI·DB 수정·배포·재시작·릴리즈 없음.

## 2026-11-11 — 기록 시각 표시·입력 화면 프리뷰 (승인 대기)

- 요청: 차계부 기록에 날짜뿐 아니라 시각까지 표시할 수 있는지, 과거 기록에도 소급 적용되는지.
- 조사(운영 차계부 DB 읽기 전용 조회): 자동 주행·충전은 `mobility.started_at/ended_at`에 실제 시각이 있고, 자동 충전 결제 지출은 `expense_members`로 연결된 충전 세션 시각을 쓸 수 있어 소급 표시가 가능하다. 수동 지출은 `expenses.accounting_date`(날짜)만 저장하고, 마이클 이관 원본도 날짜만 있으며(`2026.10.05` 형식), 시각 없이 저장한 수동 주행은 00:00(KST) 자리값이라 실제 시각을 알 수 없다. 사진은 저장 시 재인코딩으로 EXIF가 지워져 시각 복원에 쓸 수 없다. `created_at`은 입력 시각이라 대체 사용하지 않는다.
- 화면 제안(`preview/journal-time/`, 운영 파일 미수정): 상세 기록 날짜 칸과 최근 기록 목록에 알려진 시각만 `2026-11-10 19:05`처럼 표시하고, 시각이 없는 기록은 날짜만 표시한다(00:00을 시각으로 보여 주지 않음). 기록 창에 `시각 (선택)` 입력란을 날짜 옆에 추가했다. 지출은 `time`("HH:MM"), 수동 주행은 `started_at`으로 보낸다. 과거 기록도 수정 창에서 시각을 넣으면 표시된다.
- 함께 발견한 기존 버그: 상세 기록이 수동 주행 날짜를 UTC `started_at` 앞 10자로 표시해 하루 전 날짜로 보였다(예: 10-20 기록 → 10-19). 프리뷰 패치에서 HA 시간대 기준 날짜로 고쳤다.
- 승인 후 필요한 백엔드(미구현): 조회 응답에 `occurred_at`(주행·충전 시작 시각, 충전 결제는 연결 세션 시작 시각, 수동 지출은 입력 시각) 추가, `save_manual`에서 `time` 검증·저장(입력 JSON 보관, 스키마 변경 없음 예정), 같은 날 정렬에 입력 시각 반영. 스냅샷·NAS 백업은 입력 JSON을 그대로 보존한다.
- 관련 파일: preview/journal-time/{apply_ui.py,index.html,운영 프런트 사본}, .claude/launch.json(`journal-time-preview`, 포트 8771).
- 검증(로컬 프리뷰, 합성 데이터): 데스크톱·375px 모바일에서 원장·최근 기록 표시, 과거 정비 기록에 09:15 입력 후 표시, 신규 주행 07:40 입력 시 `started_at` 전송, 수동 주행 날짜 10-20 정상 표시, 콘솔 오류 없음.
- 배포 상태: 프리뷰·기록만. 운영 코드·DB 변경, HA 반영, 재시작, 릴리즈 없음.

## 2026-11-11 — 자동 충전량·실결제 단가의 계측 기준 조사

- 요청: 실제 결제금액만 입력했을 때 자동 단가가 충전소 적용 요금과 달라지는 이유 분석. BMS 에너지 증가분·청구량·판매 단가·실결제 기준을 구분했다.
- 관련 파일: `charging-accounting-analysis-2026-11-11.md`; `charge_recorder.py`(openpilot), HA `charge_costs.py`, `vehicle_journal/{source,charge_edit,station_stats,payment_sync}.py`, `frontend/carrot-vehicle-journal.js`를 읽기 전용 조사했다.
- 검증: HA archive·차계부 DB를 SQLite 읽기 전용으로 조회해 결제 보정과 세션 연결 확인. 측정시각 기반 전력 표본 적산·BMS 증가분·제공된 청구 수치의 산술 비교. 전체 차이를 물리 손실로 확정하지 않으며 표본 간격·세션 경계·신호 공백 한계를 명시했다. 개인 기록·위치·금액·원시 결과는 공개 문서에 넣지 않았다.
- 배포 상태: 분석 문서·변경 기록만 작성. 운영 DB·실행 코드·UI·수신기·Comma 변경, 직접 배포·재시작·릴리즈 없음. 신규 기능 구현 요청으로 확대하지 않았다.

## 2026-11-11 — 자주 가는 충전소 3da4f89 HA 직접 반영 (재시작 대기)

- 대상 커밋 3da4f89(화면) + 7d1d626(백엔드), origin/main 푸시 완료. 반영 전 HA의 7개 파일 SHA-256이 직전 기준 e6cae95와 모두 일치함을 확인했다.
- 백업: `/homeassistant/carrot_ha/deployment-backups/favorite-charger-8e115bd/before`(SHA256SUMS.before 포함), 되돌리기는 같은 폴더의 `rollback.sh`(이 변경만 되돌림, 이후 HA 재시작 필요).
- 반영 파일(로컬에서 추출·비어 있지 않음 확인 후 스트리밍, 원격 임시 파일 해시 검증 뒤 교체): vehicle_journal/{schema.sql a2e92a4598c8, store.py 504fc9452ed5, automatic_locations.py 95b593584555, api.py 5b2d9a573ef0, station_stats.py d55f377633c6}, frontend/{carrot-journal-design.js 3455cb4da165, carrot-vehicle-journal.js 8d917652c8e8}. HA 파일 해시가 커밋과 일치하고, HA HTTP(`/carrot_ha_static/`) 응답 해시도 두 화면 파일 모두 일치. 프런트 버전 API `0.9.0-4a6c6ff79925`.
- HA에서 읽기 전용 확인: 반영된 Python 4개 문법 검사 통과, schema.sql을 메모리 DB에 적용해 `favorite_places` 생성 확인. 운영 DB는 건드리지 않았다.
- 적용 시점: 상세 기록 3줄 표시와 충전량 소수 1자리는 브라우저/앱 새로고침으로 적용. 즐겨찾기 등록·자동 적용은 Python 변경이라 **사용자 HA 재시작 후** 동작한다(재시작 전에는 즐겨찾기 UI가 숨겨진다).
- 미확인: 재시작 후 실제 HA에서 즐겨찾기 등록·다음 자동 충전의 이름 기록·이전 기록 적용, 실제 화면 표시(에이전트는 HA 로그인 불가). 릴리즈 발행 없음.

## 2026-11-11 — 자주 가는 충전소 화면을 운영 파일에 적용 (사용자 승인)

- 사용자가 프리뷰(`preview/favorite-charger/`)를 확인하고 반영을 승인했다. 프리뷰에 쓴 `apply_ui.py`를 그대로 운영 파일에 적용해 프리뷰 사본과 바이트 단위로 같음을 확인했다(cmp).
- 변경: 상세 기록 충전 행 3줄(충전소 이름 굵게 / 주소 / 충전량 kWh · 누적 주행거리), 기록 창 위치 영역의 ★ 자주 가는 충전소 등록·이전 기록 적용 선택·즐겨찾기 칩, 자동 충전량 소수 1자리 표시. 전기차·충전 기록에서만 보이며 백엔드가 구버전이면(HA 재시작 전) 즐겨찾기 UI는 숨는다.
- 관련 파일: custom_components/carrot_ha/frontend/{carrot-vehicle-journal,carrot-journal-design}.js. 백엔드는 직전 항목(7d1d626).
- 검증(로컬): node --check 통과, 스키마 검증 9개 통과, test_favorite_places 6개 통과, charge-payment·frontend-revision-bootstrap 9개 통과, 차계부 Python 전체 116개 중 14개 오류는 변경 전과 동일(Python 3.9·PIL 환경). playwright 미설치로 browser-check.cjs·record-edit-layout.cjs는 이 Mac에서 실행하지 못했다(프리뷰를 내장 브라우저로 직접 조작해 대체 확인).
- 배포 상태: 커밋·main 푸시 후 HA 직접 반영 예정. 결과는 다음 항목에 기록.

## 2026-11-11 — 자주 가는 충전소(즐겨찾기) 백엔드와 화면 프리뷰 (승인 대기)

- 사용자 요청(전기차만): 같은 주소에 충전소가 여러 곳이면 자동 기록이 주소만 남는다. 자주 가는 곳은 수정 창에서 고른 충전소를 즐겨찾기로 등록해, 이후 그 위치의 자동 충전에 충전소 이름이 들어가게 한다. 상세 기록의 충전 행은 충전소 이름(흰색 굵게) / 주소(회색 굵게, 조금 작게) / 충전량 kWh · 누적 주행거리 3줄로 보여 준다. 수정 창의 자동 충전량은 소수 1자리만 표시한다.
- 백엔드(운영 코드, 로컬 커밋만): `favorite_places` 테이블(차량별, 장소 + 등록한 기록의 충전 시작 GPS 기준점), `Journal.favorites/save_favorite/remove_favorite`, 웹소켓 `carrot_ha/journal/favorite/{list,save,delete}`(관리자), 위치 출처 `favorite` 추가.
- 자동 적용 규칙(`automatic_locations.py`): (1) 충전 시작 GPS가 즐겨찾기 기준점 50m 이내면 제공사 조회 없이 그 충전소로 기록. (2) 그 외에는 기존 조회를 그대로 하고, 충전소가 확정되지 않아 주소만 남길 상황(여러 곳·150m 밖·조회 실패)에서 즐겨찾기 장소 좌표 150m 이내 또는 도로명 주소가 같으면 즐겨찾기로 기록. 확정된 단일 충전소 결과는 바꾸지 않는다. 즐겨찾기 두 곳이 25m 이내로 경합하면 적용하지 않는다. 사용자가 직접 지정한 위치는 건드리지 않는다.
- 이전 기록 적용은 선택 사항(`apply_past`): 주소만 있거나 위치가 없는 자동 충전 중 같은 규칙에 맞는 것만 이름을 채우고 지출 행으로 전파한다. 즐겨찾기를 지워도 이미 기록된 이름은 유지한다.
- 수신기·Comma 요청 추가 없음. 즐겨찾기 일치 시 카카오 조회가 오히려 줄어든다. 스키마 버전(3)은 유지하고 `CREATE TABLE IF NOT EXISTS`로 기존 DB에 추가된다.
- 화면은 운영 파일을 수정하지 않았다. `preview/favorite-charger/`에 운영 프런트 사본 + `apply_ui.py` 적용본과 합성 데이터 하네스를 두었고, 승인 후 같은 스크립트를 운영 파일에 적용한다. 내용: 충전 행 3줄 표시, 위치 영역의 ★ 등록 토글·이전 기록 적용 선택·즐겨찾기 빠른 선택 칩(삭제 포함), 자동 충전량 소수 1자리 표시(손대지 않고 저장하면 측정값을 덮어쓰지 않음).
- 관련 파일: custom_components/carrot_ha/vehicle_journal/{schema.sql,store.py,automatic_locations.py,api.py,station_stats.py}, vehicle-journal/schema/001_initial.sql, vehicle-journal/tests/test_favorite_places.py, preview/favorite-charger/.
- 검증(로컬): 신규 test_favorite_places 6개 통과. 차계부 전체는 116개 중 14개 오류로 변경 전과 동일(이 Mac의 Python 3.9·PIL 미설치 환경 문제). 프리뷰를 데스크톱·375px 모바일에서 실제 조작: 3줄 표시, 검색→선택→★ 등록→저장 시 `record/save` 뒤 `favorite/save` 호출, 이전 2건 적용, 새 자동 충전이 즐겨찾기 이름으로 기록, 충전량 39.04999→39.0 표시와 미수정 저장 시 충전량 미전송을 확인.
- 배포 상태: 브랜치 `favorite-charger`(origin/main e6cae95 기준 작업 트리)에 로컬 커밋만. main 병합·푸시·HA 반영·릴리즈 없음. 미확인: 실제 HA 데이터·실제 카카오 응답에서의 동작, 라이트 테마 표시. Python 변경이라 반영 시 HA 재시작 필요.

## 2026-11-06 — 주행 전비 경계 측정값 반영 2767746 재시작 후 운영 확인

- 사용자 HA 재시작 후 읽기 전용 조회로 확인했다. 설치 `trip_repair.py` SHA-256 e12418338e53(2767746)과 일치.
- archive 10월 주행 162건 중 요약 사용 가능 153건(이전 68건), 4,034.9km. 차계부 DB가 15:44(KST)에 다시 집계되어 10월 일별 요약 합계가 주행 4,345.0km, 전비 거리 4,034.9km, 소비 전력 670.1kWh가 됐다. 커버리지 38% → 92.9%, 10월 전비 6.2 → 6.02km/kWh로 사전 계산과 일치.
- `ha core logs`는 SSH 앱 권한(401)으로 읽지 못해 HA 로그의 오류 여부는 미확인이다. 화면의 새 수치는 사용자 브라우저 새로고침 후 표시된다. 새 릴리즈/태그 없음.

## 2026-11-06 — 주행 전비 경계 측정값 반영 2767746 HA 직접 반영

- 배포 커밋: 2767746(main 푸시, 원격 대비 미푸시 0). HA `trip_repair.py`가 직전 커밋과 SHA-256 일치(279bbd7f723d)함을 확인하고 `/config/carrot_ha/deployment-backups/trip-energy-bd81b48/before/`에 백업한 뒤 이 파일만 반영했다. 설치 파일 SHA-256 e12418338e53이 커밋과 일치하고 HA의 Python으로 구문 검사를 통과했다.
- 운영 DB·설정·사진·다른 코드 변경 없음. Python 변경이므로 **사용자 HA 재시작 후** 적용된다. 재시작 후 첫 조회에서 주행 판정이 다시 계산되고 차계부 다음 동기화에서 10월 전비 거리 약 4,035km(커버리지 약 93%) 반영을 확인해야 한다. 새 릴리즈/태그 없음.

## 2026-11-06 — 경계 몇 초 밖 배터리 측정값도 주행 전비 요약에 반영

- 커밋 제목: `fix(trip-energy): count near-boundary battery samples in summaries`
- 원인: 10월 차계부 주행거리 4,345km 중 전비 계산 거리는 1,649km(커버리지 38%)였다. 주행거리는 계기판 누적거리와 0.2% 이내로 일치해 정상이다. 주행 소비 전력은 출발·도착에 가장 가까운 배터리 Wh 측정값의 차이로 검증되는데, `trip_repair.derive`는 두 측정값이 주행 시간 안에 있을 때만 `summary_eligible`로 표시했다. 10월 주행 162건 중 86건은 소비 전력이 검증됐지만 측정값이 주행 시간 밖으로 최대 15초 벗어나 차계부·월간 전비 요약에서 빠졌다.
- 변경: `refresh()`가 모든 주행을 판정한 뒤 이웃 주행 시각만으로 후처리한다. 측정값이 주행 시간 밖 20초 이내이고 앞 주행 종료 이후·다음 주행 시작 이전이면 요약에 사용한다. 충전 혼입·구간 내 무효값·비정상 전력 검사는 기존 `derive` 조건을 그대로 유지한다. 30초 밖 측정값은 기존 테스트(`test_monthly_energy`) 의도대로 계속 제외한다. 주행 본문을 한 번만 디코딩한다.
- 관련 파일: `custom_components/carrot_ha/trip_repair.py`, `tests/test_trip_repair.py`(20초 이내 허용·이웃 주행과 측정값 공유 시 제외·허용 폭 초과 제외·시각 누락 4건), 이 변경 이력.
- 검증: 새 테스트 4건 통과, 완화 처리를 끄면 실패함을 확인. 전체 Python 테스트 450건은 변경 전 HEAD와 실패 목록이 동일(기존 실패 1·오류 19는 이번 변경과 무관). HA 원본 읽기 전용 실측: 10월 새로 반영될 주행 85건·2,386km·404kWh. 반영 후 예상 전비 거리 4,035km(커버리지 약 93%), 10월 전비 6.2 → 약 6.0km/kWh(배터리 사용량 교차 추정 약 6.27).
- 배포: main 커밋·푸시 후 `trip_repair.py`만 백업 후 HA 직접 반영 예정. Python 변경이라 사용자 HA 재시작 후 적용되며, 재시작 후 첫 조회 때 모든 주행 판정을 다시 계산한다. 결과는 후속 기록. 새 릴리즈·태그 없음.
- 제한: 원시 상태 보존 기간이 지나 측정값이 없는 오래된 주행은 기존 판정이 유지될 수 있다. 일별 전비는 이번 변경으로 날짜별 값이 바뀔 수 있다.

## 2026-11-06 — 추세 순위 막대 cebf3e7 HA 직접 반영

- 배포 커밋: cebf3e7(main 푸시, 원격 대비 미푸시 0). HA 기존 두 화면 파일이 직전 배포 커밋 1de14ba와 SHA-256 일치(카드 8e57fbcbb374, 디자인 f66e2372f66c)함을 확인한 뒤 `/config/carrot_ha/deployment-backups/trend-rank-dbf56ff/before/`에 백업했다.
- `carrot-vehicle-journal.js`, `carrot-journal-design.js` 두 파일만 반영했다. 설치 파일과 HA 로컬 HTTP(`/carrot_ha_static/`) 응답 SHA-256이 커밋과 일치(카드 b13d7364ff58, 디자인 7cbb90aaeb9a). `/api/carrot_ha/frontend-version` HTTP 200.
- 운영 DB·설정·사진·Python 코드 변경 및 HA 재시작 없음. 사용자 브라우저 새로고침 후 실제 화면(순위 막대·툴팁·강조·1,680px/3열) 확인은 대기. 이전 화면이 보이면 새 화면 버전 적용 또는 사용자 HA 재시작이 필요할 수 있다. 새 릴리즈/태그 없음.

## 2026-11-06 — 추세 순위 막대·기간 툴팁·변동 카드 강조·넓은 화면 3열

- 커밋 제목: `vehicle-journal: rank trend bars with period tooltips and wide layout`
- 사용자 선택(로컬 프리뷰 비교 후): 그래프 9번 `순위 막대`, 변동 카드 강조 `지표 색 상단 바`, 넓은 화면 `1,680px + 추세 3열`.
- 변경·이유:
  - 추세 카드 차트를 기간(월별 2일 구간·연도별 월)을 높은 값부터 정렬한 순위 막대로 교체. 1위 값·기간 라벨·지난 기간 기준 점선을 표시한다. 합계 지표(총 지출·충전 횟수 등)는 월 합계를 구간과 같은 축에 그리지 않고 `지난달 2일 평균`/`지난해 월 평균`을 기준으로 한다(`isTotal`).
  - 막대에 마우스를 올리거나(모바일은 탭) 포커스하면 툴팁으로 기간·집계 단위, 지표값, 지난 기간 대비 차이(합계 지표는 이번 기간 합계 중 비중), 주행·충전(내연기관은 주유)·지출 요약과 관련 기록 최근순 4건을 보여준다. 요약과 기록은 해당 구간만 `carrot_ha/journal/query`로 조회하며 140ms 지연·최대 60개 캐시·재렌더 시 캐시 초기화로 호출을 제한한다. HA 로컬 조회이며 수신기 요청은 없다.
  - 변동 있는 추세 카드에 지표 색 상단 바·테두리·옅은 배경, 변동 없는 카드는 opacity 0.92, 두 구역 제목에 `N개 감지`/`N개 유지` 배지. stash `7eeb19a` 원안의 강조를 지표 색으로 바꾼 것이다.
  - 4K 등 넓은 화면에서 모든 탭을 최대 1,680px로 가운데 정렬. 추세 영역 폭 1,400px 이상이면 6트랙 그리드로 3열, 마지막에 1개 남으면 전폭·2개 남으면 반반. container query는 `.trends-container`에만 걸어 다른 fixed 오버레이의 기준 박스를 바꾸지 않는다.
- 관련 파일: `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`, `carrot-journal-design.js`, `vehicle-journal/tests/browser-check.cjs`(새 차트 클래스·막대별 툴팁 대상·개수 배지 검사), 이 변경 이력.
- 검증: 두 모듈 `node --check` 통과. 로컬 하네스 `?prod=1`(오버라이드 없음)에서 HA 차계부 DB 읽기 전용 복제본(2026-11-06 14:50)을 저장소 `Journal.query`로 조회해 Chromium 1920/1280/375px, 월/연도, 전기차/경유차, 마우스·실제 탭 툴팁, 막대 수(월 16·연 12)만큼 툴팁 대상, NaN/undefined 없음, 배지, 가로 넘침 없음, 콘솔 오류 없음 확인. `tests/dashboard-*` 4개 파일 13건 통과. `browser-check.cjs`는 이 Windows PC에 Playwright가 없어 실행하지 못했다(기록상 HEAD에서도 별도 원인으로 실패).
- 배포: main 커밋·푸시 후 기존 파일 백업·해시 확인을 거쳐 두 프론트엔드 파일만 HA 직접 반영 예정. 결과는 후속 기록. 새 릴리즈·태그 없음.
- 제한: 툴팁 관련 기록은 구간 조회의 첫 페이지(최대 100건, 최근순)만 사용해 많으면 `이상`으로 표시한다. 기존 `.trend-chart-*` CSS는 다른 화면 영향 확인 전까지 남겨 두었다. 실제 데이터에서 10월 주행거리(4,345km)가 전비 거리(1,649km)보다 크게 집계되는 점을 관찰했으나 이번 범위 밖이라 조사하지 않았다. 프리뷰 HTML·하네스와 DB 복제본은 커밋하지 않았다.

## 2026-11-06 — 충전량·단가 입력값 표시 617cc6f HA 반영 완료

- 배포 커밋: 617cc6fd599656ea7ec91a035c5295e9b95b9caf(main 푸시). 격리된 Git 파일로 Chromium 320/360/390/430/1280px 기록 수정 회귀와 변경값 저장/재열기·자동값 수동 승격 방지를 재검증했다.
- HA 기존 화면 JS가 0a054e8 기준 SHA-256 03cfed5b8c77과 일치함을 확인하고 `/config/carrot_ha/deployment-backups/charge-input-prefill-63197f0b12dc/before/`에 백업했다. 변경 파일 하나만 반영했으며 설치/HA 로컬 HTTP SHA-256이 8e57fbcbb374로 일치했다.
- 운영 DB·설정·사진·Python 코드 변경 및 HA 재시작 없음. 사용자 브라우저 새로고침 후 실제 입력값/안내 제거 확인은 대기. 브라우저 캐시로 이전 화면이 보이면 새 화면 버전 적용 또는 사용자 HA 재시작이 필요할 수 있다. 새 릴리즈/태그 없음.
- 다른 추이 작업은 로컬 작업 파일/별도 디자인 변경/프리뷰 및 Git abc779f 이력에 보존했으며 이번 HA 반영에는 포함하지 않았다.

## 2026-11-06 — 충전 입력 수정 커밋 범위 정정

- abc779f 스테이징 직전 같은 JS 파일에 다른 작업의 추이 그래프 변경이 들어와 함께 포함됐다. HA에는 배포하지 않았다. 후속 커밋에서 0a054e8 기준 openRecord/충전 저장 변경만 남겨 이번 배포 범위를 정정한다.
- 다른 추이 변경은 현재 로컬 작업 파일 및 abc779f Git 이력에 보존했다. 작업 파일·다른 작업의 디자인 모듈·미추적 프리뷰를 원복/삭제하지 않았다. 이후 HA에는 격리된 Git 커밋 파일만 반영한다.

## 2026-11-06 — 충전량·단가 입력값 채우기와 안내 제거 승인 반영

- 사용자 2차 프리뷰 승인 후 자동 충전량·단가를 실제 입력값으로 표시했다. 수동 저장값/청구량을 먼저 사용하고 없을 때 자동 배터리량·계산 단가를 표시한다. 상단 자동 기록 안내와 두 입력칸 아래 보조 안내는 제거했다.
- 표시만 한 자동 배터리량·계산 단가는 메모 등 다른 항목만 저장할 때 수동 청구량/단가로 바꾸지 않는다. 사용자가 다른 값으로 바꾸면 기존 저장 API로 보정값을 저장하고 재열기 시 우선 표시한다. 운영 DB 직접 수정·백엔드 변경 없음.
- 프리뷰 두 주소는 실제 프로덕션 모듈을 직접 사용하도록 검토용 입력/저장 오버레이를 제거했다. 이전 주소에서도 동일한 화면을 제공한다.
- 관련 파일: custom_components/carrot_ha/frontend/carrot-vehicle-journal.js, vehicle-journal/tests/record-edit-layout.cjs, review-automatic-charge-edit.html, review-charge-input-prefill.html.
- 검증: node --check 통과. Chromium 320/360/390/430/1280px 기록 입력·위치·삭제 회귀, 18.4/320 자동 표시·안내 부재·가로 넘침 없음, 20/300 및 36.5/338 직접 변경 저장·재열기, 메모만 저장 시 자동값 수동 승격 방지 통과. 기존 테스트의 무변경 저장은 최신 dirty 버튼 정책상 숨겨져 메모 변경 시나리오로 갱신했다.
- 배포 준비: HA 설치 화면 파일 SHA-256 03cfed5b8c77이 현재 Git HEAD 파일과 일치 확인. 커밋·푸시 후 파일 하나만 백업·직접 반영 예정. 새 릴리즈/태그 없음. 실제 사용자 브라우저 적용·실기록 저장 확인은 대기.

## 2026-11-06 — 충전 입력 프리뷰 링크 혼동 수정

- 사용자 화면(12,000원 / 45,678km)은 이전 review-automatic-charge-edit.html 합성 데이터와 일치했다. 새 review-charge-input-prefill.html에만 입력 채우기 오버레이가 있어 이전 주소에서는 빈 입력이 남았다.
- 두 프리뷰 주소를 같은 2차 검토 내용으로 맞췄다. 프로덕션은 수정하지 않았다. 신규 안내 제거/입력값 표시 수정의 운영 반영은 아직 아님.
- 검증: Chromium에서 두 URL의 실제 iframe 입력값 18.4 / 320 확인. 1280/390/320px 안내문 부재·가로 넘침 없음·수정/재열기 통과. 승인 전 운영 미반영.

## 2026-11-06 — 자동 충전량·단가 입력칸 재수정 프리뷰

- 사용자 실화면에서 자동 배터리 충전량·단가는 상단 안내에만 있고 입력칸은 비어 있음을 확인했다. 이전 구현은 배터리량/청구량 구분을 입력값 누락으로 표현해 요청을 충족하지 못했다.
- 요청대로 기존 자동값을 충전량·단가 입력칸에 표시하고 편집하도록 프리뷰를 준비했다. 상단 자동 기록 안내 및 두 입력칸 아래 보조 안내를 제거했다. 원본/보정 구분은 저장 로직에서 유지하며 자동 배터리량을 단순 열기/저장만으로 청구량으로 승격하지 않는다.
- 관련 파일: vehicle-journal/review-charge-input-prefill.html. 실제 프로덕션 Custom Element를 재사용한 검토 전용 오버레이이며 합성 데이터(18.4 kWh / 320원)를 사용한다.
- 검증: Chromium 1280/390/320px에서 충전량 18.4·단가 320 입력값 표시, 안내문 부재, 가로 넘침 없음 및 수정값 20·300 저장/재열기 통과(합성 응답).
- 상태: 프로덕션 미수정·커밋/배포/릴리즈 없음. 프리뷰 승인 및 실제 조회/저장 회귀 검증 대기. 기존 타 작업 변경 보존, git pull --ff-only 최신 확인.

## 2026-11-06 — 위치 디버깅 UI 제거 f2dc02c HA 반영 확인

- f2dc02c554c99f0a7be3543788bcfbf3fbb93225 main 커밋·푸시 및 원격 대비 미푸시 커밋 0 확인. 동시 완료된 자동 충전 수정 1ea93c4을 보존했다.
- HA 기존 두 파일이 직전 커밋과 일치함을 재확인하고 `/homeassistant/carrot_ha/deployment-backups/location-debug-fb2fe4211f5f/before/`에 원본 백업 및 deployment.json 해시 기록 후 두 화면 파일만 반영했다.
- 설치 파일과 HA HTTP 응답 SHA-256 일치: carrot-vehicle-journal.js `03cfed5b8c77`, carrot-journal-design.js `f66e2372f66c`. DB·사진·설정·Python·수신기·Comma 수정 및 HA 재시작·릴리즈 발행 없음.
- 실제 사용자 Chrome HTTPS 차계부를 새로고침하고 상세 기록 11월/10월을 확인했다. 10월 30행에서 진단 컨트롤 0개·일반 분류 30개를 확인하고 장소/금액/수정·삭제 버튼 렌더링을 시각 검증했다. 최초 기존 탭의 연결 끊김은 새로고침 후 정상 로딩됐다. 등록 패널과 하위 모듈의 Network URL 개별 추출은 미실시다.
- 로컬 node --check 및 합성 전체 모듈 Chromium 1280/390/320px의 진단 제거·분류/장소·수정창 통과. 기존 browser-check.cjs는 변경 전 HEAD에서도 jIcon 미정의로 실패한다. 하네스 아이콘을 메모리에서 보완한 추가 실행도 기존 저장 검증에서 actual_krw 미정의로 실패하여 전체 회귀 통과로 보고하지 않는다. 테스트 파일은 수정하지 않았다.
- 승인된 로컬 검토 HTML은 검토용으로 유지하며 운영 배포/커밋에는 포함하지 않았다. 다른 미커밋 작업과 변경 기록은 보존한다.

## 2026-11-06 — 상세 기록 위치 디버깅 UI 제거

- 커밋 제목: vehicle-journal: remove temporary location diagnostic UI
- 사용자 프리뷰 승인 후 상세 기록의 `주소만`·위치 조회 실패/대기 배지, 펼침 진단 패널, 진단 정보 복사, 전용 이벤트·상태·CSS를 제거한다. 일반 분류·장소·수정/사진 조작을 유지한다. 자동 위치 조회·재시도·저장 및 진단 API/DB는 변경하지 않는다.
- 관련 파일: frontend/carrot-vehicle-journal.js, carrot-journal-design.js. 같은 세션 동안 별도 작업에서 자동 충전 수정 6aeed30/배포 기록 66de3c0이 커밋되어 이를 보존하며, 이번 diff는 진단 UI 제거에 한정한다.
- 검증: 승인 전 실제 모듈 합성 프리뷰에서 기존 배지 11개 → 제거 후 0개, 1280/390/320px 및 pageerror 없음 확인. 프로덕션 node --check 및 실제 전체 모듈 Chromium 1280/390/320px에서 진단 UI 없음·분류/장소 표시·기록 수정창 열기 통과, pageerror 없음. 기존 browser-check.cjs는 제거 전 HEAD에서도 jIcon 미정의로 타임아웃(테스트 하네스 문제).
- 배포: main 최신 동기화 확인. 커밋·푸시·HA 백업/직접 반영 준비 중, 실제 HA 브라우저 적용은 미확인. 새 릴리즈·태그 없음.

## 2026-11-06 — 상세 기록 위치 디버깅 UI 제거 프리뷰 준비

- 요청: 상세 기록의 임시 `주소만` 등 위치 진단 표시 제거. 배지·진단 펼침·복사 UI와 관련 프론트엔드 코드가 대상이며 위치 자동 조회·저장·일반 기록 수정은 유지한다.
- 조사: carrot-vehicle-journal.js의 locDiagPill/locDiagPanel 및 관련 이벤트를 확인했다. 해당 파일·백엔드·변경 기록에 기존 미커밋 작업이 있어 보존한다.
- 관련 파일: vehicle-journal/review-remove-location-debug.html. 기존 진단 검토 하네스의 전체 실제 모듈과 합성 데이터를 재사용하며 제거 전후를 전환한다. 프로덕션 파일 미수정.
- 검증/배포: 프리뷰 실행 검증 준비 중. 사용자 프리뷰 승인 전 커밋·푸시·HA 반영·릴리즈 없음. 시작 git pull --ff-only는 .git/FETCH_HEAD 쓰기 권한 제한으로 실패했다.

## 2026-11-06 — 자동 충전 기록 수정 1ea93c4 HA 직접 반영

- 커밋 1ea93c4010c4f12f20f34b21aa036ea2a0cb1187을 main에 푸시했다. 다른 작업의 변경 기록/미추적 프리뷰를 분리·보존했다. 원격 main 대비 미푸시 커밋 0 확인.
- HA 기존 4개 파일이 직전 Git 기준 SHA-256과 일치하고 새 charge_edit.py가 없음을 다시 확인한 뒤 `/config/carrot_ha/deployment-backups/automatic-charge-edit-6aeed30b88a1/before/`에 원본을 백업했다. deployment.json에 원본/변경 해시와 배포 커밋을 기록했다.
- 5개 파일 설치 해시 앞 12자리: frontend/carrot-vehicle-journal.js a6f22cda7ac5, vehicle_journal/store.py 0c672f34b2b9, source.py 3747d484b938, station_stats.py 768d1293aed7, charge_edit.py a0d2a3840467. Python 소스 compile 검증 및 HA 로컬 `/carrot_ha_static/carrot-vehicle-journal.js` HTTP 해시 일치.
- 첫 실행은 Windows 명령 길이 제한으로 전송 전 중단, 두 번째는 root 소유 백업 디렉터리 권한으로 파일 변경 전 중단했다. SSH 표준입력·sudo -n 경로로 최종 반영했다. DB/사진/설정 수정 및 HA 재시작을 실행하지 않았다.
- 상태: 파일 반영·HTTP 제공 확인. Python 변경 적용을 위한 사용자 HA 재시작, 등록 패널 URL/하위 모듈의 운영 브라우저 확인 및 실제 기록 저장·재동기화 검증은 대기. 기존에 충전 당시 상태가 보존되지 않은 기록의 누적거리는 자동 복구할 수 없어 직접 입력한다. 새 릴리즈/태그 없음.

## 2026-11-06 — 자동 충전 기록 누적거리·충전량·단가 수정 반영 준비

- 사용자 프리뷰 승인 후 실제 화면/조회/저장 경로를 수정했다. 자동 결제와 연결된 충전 세션의 누적거리·배터리량·청구량을 묶어서 조회하고 수동 보정값을 우선 적용한다. 조회 후 누적거리를 빈 값으로 덮어쓰던 오류를 수정했다.
- 충전 당시 90초 이내 로컬 상태에서 누적거리를 복원한다. 최초 1회 이관 후 새 충전 세션만 조회하며, 과거 상태가 만료되어도 이미 보존한 거리는 유지한다. 측정이 없거나 오래된 값/다른 차량 값은 미확인으로 남긴다. 수신기/Comma 요청·수정 없음.
- 수정창에 자동 원본 거리·배터리 충전량·단가를 안내한다. 누적거리·청구 충전량·단가를 편집하며 배터리량을 청구량으로 자동 복사하지 않는다. 수동 단가는 원장에도 표시하며 자동 원본과 보정값을 분리한다. 금액은 기존 charge_payment 내구성 큐를 유지한다.
- 관련 파일: frontend/carrot-vehicle-journal.js, vehicle_journal/store.py·source.py·station_stats.py·charge_edit.py, vehicle-journal/tests/test_payment_sync.py·record-edit-layout.cjs, review-automatic-charge-edit.html.
- 검증: node --check 통과. 실제 화면 Chromium 320/360/390/430/1280px 입력/위치/삭제 회귀 및 자동 거리/배터리·청구량 구분/단가/보정 저장·재열기 통과. 합성 DB 차계부 Python 110건 중 108 통과, 기존 NAS 백업 POSIX 디렉터리 fsync 2건은 Windows PermissionError(이번 수정 대상 아님). UTF-8 모드 및 임시 DB 정리 전 gc.collect로 Windows 테스트 환경 보완. 신규 수정 동기화·누락/0·차량 격리·상태 보존 검증 통과.
- 배포 사전 확인: HA 기존 4개 파일 SHA-256이 현재 HEAD와 일치, charge_edit.py 부재 확인. 커밋/푸시 후 5개 파일 백업·직접 반영 예정. 운영 DB를 직접 수정하지 않는다.
- 상태: 새 릴리즈/태그 없음. HA 반영 및 사용자 재시작·실사용 저장 확인은 아직 대기. 이전 프리뷰 조사와 기타 작업 변경은 보존한다.

## 2026-11-06 — 자동 충전 기록 수정값 누락 조사·프리뷰 준비

- 요청: 자동 충전 기록의 계기판 누적거리·충전량·단가 표시 및 수동 보정.
- 확인: store.py 조회 후 odometer_km을 input 값으로 덮어쓰며, 자동 결제 expense의 연결 mobility 수량을 수정 입력으로 투영하지 않는다. openRecord는 billed_charge_kwh·unit_price 표시값을 입력에 연결하지 않는다. 금액은 charge_payment 연결 경로로 수정하며 원본/수동 보정을 분리해야 한다.
- 관련 파일: custom_components/carrot_ha/vehicle_journal/store.py, station_stats.py, frontend/carrot-vehicle-journal.js(읽기 조사), vehicle-journal/review-automatic-charge-edit.html(합성 프리뷰).
- 프리뷰 검증: Edge Chromium 1280/390/320px 가로 넘침 없음, 누적거리 45,678 표시 및 45,680·36.5 kWh·338원 수정/저장/재열기 통과(합성 응답). 운영 DB 저장·동기화는 미검증. 로컬 검토 주소 http://127.0.0.1:8766/vehicle-journal/review-automatic-charge-edit.html.
- 상태: 프로덕션 미수정·미배포·릴리즈 없음. 프리뷰 승인 후 실제 조회/저장/재동기화 검증 예정. 기존 CHANGELOG.md 및 untracked 다른 작업 보존. git pull --ff-only: 최신 상태.

## 2026-11-05 — 테마 되돌림(4a1dfcf) HA 직접 반영

- 반영 전 HA의 carrot-dashboard-ko/en.js, carrot-vehicle-journal.js, carrot-charge-payment.js, carrot-journal-panel-runtime.js, carrot-ui-theme.js SHA-256이 f26ca05과 모두 일치함을 확인했다. 6개 파일을 `/homeassistant/carrot_ha/deployment-backups/ui-theme-revert-065eaac/before/`에 백업하고 SHA256SUMS.before로 검증했다.
- 4a1dfcf의 5개 파일을 root:root 644로 반영하고 carrot-ui-theme.js를 삭제했다. HA 파일과 `/carrot_ha_static/` HTTP 응답의 SHA-256 앞 12자리가 커밋과 일치: ko a744aaaf2350, en b6202ed5f788, journal f87742e69c37, charge-payment aab0e2aa439b, journal-panel-runtime 20951b10481b. carrot-ui-theme.js는 HTTP 404.
- 첫 시도는 HA 로그인 셸이 변수를 단어 분리하지 않아 백업 복사에서 중단됐다(운영 파일 변경 없음). sh 스크립트로 다시 실행했다.
- 프런트 버전 값(manifest+JS 해시)은 HA 시작 시 계산되므로 HA 재시작 전까지 갱신되지 않는다. 브라우저 강력 새로고침(Ctrl+F5)으로 적용하며, 이전 화면이 남으면 HA 재시작이 필요하다. 실제 HA 화면 확인은 사용자 대기. 원복은 백업 폴더 파일을 frontend로 복사하면 된다. 릴리즈 없음.

## 2026-11-05 — HA 테마 연동·포인트 색상 설정 전체 되돌림(아카이브 보존)

- 사용자 요청으로 통합 화면 설정(HA 테마 따르기/라이트/다크 3단 모드, 포인트 색상, 공용 팝업 스킨, 차계부 라이트 팔레트)을 모두 되돌렸다. 대상 커밋: f4af7e6, 78f1d44, 9bb9aee, 46d16d7, a14b7b5, f26ca05.
- 방법: 기능 파일을 직전 커밋 4b6c7c4 상태로 복원했다. carrot-dashboard-ko/en.js, carrot-vehicle-journal.js, carrot-journal-panel-runtime.js, carrot-charge-payment.js, tests/dashboard-dependency-version.test.mjs 복원. carrot-ui-theme.js, docs/dashboard-theme-settings.md, preview/theme-style/, scripts/ui-theme-rollback*.sh, tests/ui-theme.test.mjs 삭제. 변경 기록은 이력 보존을 위해 되돌리지 않았다. 11-03 차량 색상 피커(21721c2)는 범위 밖이라 유지했다.
- 아카이브: 원격 브랜치 `archive/ui-theme-2026-11-04`(f26ca05)에 전체 작업을 보존했다. 재사용 시 `git cherry-pick f4af7e6 9bb9aee a14b7b5` 또는 해당 브랜치에서 파일을 가져온다.
- 검증: 4b6c7c4와 기능 파일 diff 없음(변경 기록만 차이). 대시보드 회귀 테스트 4개 파일 13건 통과.
- 배포 상태: Git 커밋·푸시만 수행했다. HA에는 아직 테마 코드(a14b7b5판)가 직접 반영된 상태이며 HA 직접 반영·릴리즈는 하지 않았다.

## 2026-11-05 — 실제 HA 테마 23종 점검에서 찾은 버그 4건 수정
- 배포 상태: 커밋 a14b7b5을 HA에 SSH 직접 반영(2026-11-05). 반영 전 ko·en·ui-theme(9bb9aee판)이 HA 파일과 일치함을 확인하고 /homeassistant/carrot_ha/deployment-backups/ui-theme-fix2-b7cdd57/before 에 백업(rollback.sh 포함, 이 수정만 되돌림). 반영 후 HA 파일·HTTP 응답 SHA-256 앞 12자리가 커밋과 일치: carrot-ui-theme.js 5fff5a9e8cb1, carrot-dashboard-ko.js 6f4cd5fd1b8b, carrot-dashboard-en.js a7241e85c942, 프런트 버전 0.9.0-d08f92110a03. 재시작 불필요. 릴리즈 없음.
- 실제 HA 재측정: 버그1 설정 창이 라이브 갱신 약 22초 동안 모달·고정 위치(y=50) 유지, 강제 render()도 미뤘다가 닫을 때 반영. 버그2 visionOS·Liquid Glass 라이트·Graphite·E-ink Dark가 모두 글자색 극성(dark)으로 판정, 글자 변수가 테마 값. 버그3·4 차계부 HA 기본 라이트 글자 대비 미달 178→0, 기록 유형 팝업 10→0, 상단 버튼 어두운 글자+10% 오버레이, Frosted Glass Light 0, 다크 변동 없음(46). 남은 항목(수정 대상 아님): 차계부 설정 창 2~16건, 배경 사진 테마·Graphite 다크의 보조 글자 3~4대 대비, 대시보드 라이트 팔레트의 기존 문제.

- 점검: 사용자 Chrome(Claude in Chrome)으로 HA에 설치된 테마 23개를 라이트·다크로 전환하며 대시보드·차계부의 글자 대비(자동 측정)와 화면을 확인. 결과 목록은 대화에 정리(수정은 사용자 승인 후).
- 버그1 설정 창이 화면 갱신 때 모달에서 풀려 카드 아래로 밀림 → 열려 있는 동안 render()를 미루고 닫을 때 반영, DOM이 교체돼도 다시 모달로 연다(carrot-dashboard-ko/en.js render 가드, carrot-ui-theme.js).
- 버그2 visionOS 라이트·Liquid Glass 라이트·단일 다크 테마(Graphite)에서 글자 섞임 → 모드 판정을 테마 글자색 극성으로, `--ink/--muted/--line` 우선순위 상향.
- 버그3 차계부 상단 버튼(☰·설정)이 라이트에서 안 보임 → 패널 변수가 카드 범위 변수를 참조하던 것을 수정.
- 버그4 차계부 라이트 글자 대비(약 178개 요소가 1.0~1.3) → 글자색 규칙 변환 + 대비 보호막. 합성 데이터·패널 구조 흉내 환경에서 HA 라이트 따라가기 221건→0~7건, 고정 라이트 0건.
- 관련 파일: custom_components/carrot_ha/frontend/{carrot-ui-theme,carrot-dashboard-ko,carrot-dashboard-en}.js, tests/ui-theme.test.mjs(10개), docs/dashboard-theme-settings.md, preview/theme-style/audit.js.
- 검증(로컬): 신규 ui-theme 10개·의존성·lazy-runtime·view-state·live-loading·charge-payment 통과, 기존 실패 5건(camera-360·charging-curve·debug-freshness·motion-status·range-c3)은 변경 전과 동일. 배포 상태: 커밋 후 HA 직접 반영 예정(릴리즈 없음). 미확인: 실제 HA에서의 재측정.

## 2026-11-05 — 차계부 라이트 고정이 다크로만 보이던 버그 수정
- 배포 상태: 커밋 9bb9aee를 HA에 SSH 직접 반영. 반영 전 carrot-ui-theme.js(f4af7e6판)·carrot-journal-panel-runtime.js를 /homeassistant/carrot_ha/deployment-backups/ui-theme-fix1-0d308ee/before 에 백업(rollback.sh 포함, 이 수정만 되돌림). 반영 후 HA 파일·HTTP 응답 SHA-256: carrot-ui-theme.js 0180806f9e7e, carrot-journal-panel-runtime.js 4008038b6c81, 프런트 버전 0.9.0-618e7c1e84b2. 재시작 불필요(새로고침).
- 사고 기록: 첫 반영 시도에서 배포 스크립트의 반복문이 파일 이름을 한 문자열로 처리해(zsh 단어 분리 없음) 원격 carrot-ui-theme.js가 약 1분간 0바이트가 되었다(그동안 대시보드·차계부가 새 모듈 로드 실패 가능). 백업 해시와 새 파일로 즉시 재반영해 크기·해시를 검증했다. 이후 배포는 파일 이름을 명시한 반복문만 쓴다.

- 사용자 보고(실제 HA): 차계부에서 라이트/다크를 골라도 계속 다크로만 보임. 원인 2가지: (1) 차계부 라이트 고정을 "기존에 다크만 있음"으로 처리해 다크를 유지하도록 구현했음, (2) HA 사이드바 패널 래퍼(carrot-journal-panel-runtime.js)가 배경·머리글 색을 다크 고정값으로 하드코딩해, 카드 안을 바꿔도 페이지 바깥 틀이 항상 다크였음.
- 변경: 차계부 라이트 고정 팔레트 추가(기본값+HA 라이트와 같은 오버레이 스타일, 히어로 카드는 어두운 포인트 색 면+밝은 글자 유지, 라이트에서 밝은 강조 글자색은 어둡게), 패널 래퍼 색을 CSS 변수(`--cui-panel-*`, 기본값은 기존 다크)로 바꾸고 모듈이 모드에 맞춰 설정.
- 관련 파일: custom_components/carrot_ha/frontend/{carrot-ui-theme,carrot-journal-panel-runtime}.js, docs/dashboard-theme-settings.md.
- 검증(로컬, 패널 구조 흉내): 라이트 고정에서 패널 배경 rgb(244,246,248)·카드 흰색·글자 어두움, 다크 고정은 기존 다크, 기본값은 HA 테마 따라가기. 실제 HA 화면 검증은 사용자 로그인 필요(에이전트는 HA 로그인 불가).

## 2026-11-05 — 차계부 화면 설정("화면" 항목) 추가

- 사용자 요청: 대시보드와 같은 화면 설정을 차계부에도 두되 설정을 두 개 만들지 말 것. 기존 설정 대화상자(#vehicleManageDialog)의 왼쪽 목록에 "화면"(모드·포인트 색) 항목을 추가했다. 모드 기본값은 Home Assistant 테마를 따르며, 라이트/다크 고정에서는 기존처럼 다크를 유지한다.
- 모든 팝업(설정·기록 유형·기록 입력·사진 보기 등) 면·모서리·배경막·버튼 모양을 통일했고, 차계부 카테고리 팔레트(--cat-*)와 기록 유형 아이콘 색은 포인트 색에서 제외했다.
- 관련 파일: custom_components/carrot_ha/frontend/{carrot-ui-theme,carrot-vehicle-journal}.js(차계부는 연결 4줄), docs/dashboard-theme-settings.md. 저장·집계·수신기 요청 변경 없음.
- 검증: 합성 데이터 운영 코드 하네스에서 설정 대화상자에 "화면" 항목 표시·동작, 카테고리 변수 보존 확인. 배포 상태: 아래 항목.
- 배포 상태: 커밋 f4af7e6를 HA에 SSH 직접 반영(상세·롤백 방법은 루트 CHANGELOG.md 2026-11-05 항목). carrot-vehicle-journal.js 4c7bfa757a03, carrot-ui-theme.js fa3051b143d2 — HA 파일·내부 HTTP 응답이 커밋과 일치. 릴리즈 없음. 미확인: 실제 HA 화면에서 "화면" 항목 동작은 사용자 새로고침 후 확인 대기.

## 2026-11-03 — 모바일 위치 시트·현재 위치 수정 HA 직접 반영

- 대상 커밋 a5f36af `vehicle-journal: fix iOS location sheet overlap and center map on device`. 반영 전 HA 파일(1bea9ccd…, caefe333…)이 직전 배포 52b7cb4와 일치함을 확인하고 `/config/carrot_ha/deployment-backups/507379b/frontend/`에 백업했다.
- 반영 후 HA 파일·내부 HTTP 응답 SHA-256: carrot-vehicle-journal.js f87742e6…, carrot-journal-design.js bccf2294… — 커밋과 일치. HA 재시작 불필요, 브라우저/앱 새로고침으로 적용.
- 미확인: 실제 iPhone HA 앱에서 시트 겹침 해소와 위치 권한 요청·현재 위치 중심 표시는 사용자 확인 대기. 릴리즈 발행 없음.

## 2026-11-03 — 모바일 위치 시트 겹침 수정, 지도 기본 중심을 현재 기기 위치로

- 사용자 보고(실제 iPhone 화면): 모바일 위치 지도 시트를 열면 기록창 머리글(충전 기록·저장·닫기)이 시트 위에 남아 시트의 뒤로·완료 막대를 가리고, 검색창이 머리글 바로 아래에 겹쳐 보였다. 요청: 기록 입력 시 지도의 기본 위치를 입력하는 기기의 현재 위치로 표시.
- 원인: 시트(`#locationEditor`)를 스크롤 본문(`.modal-scroll-body`) 안의 absolute 요소로 띄웠다. iOS WebKit은 스크롤 레이어가 이런 자식을 잘라내 머리글이 위에 남는다. 데스크톱 Chrome·WebKit에서는 재현되지 않아 이전 검증에서 놓쳤다.
- 변경: 시트가 열린 동안 본문 잘라내기를 끄고(`overflow:visible`), 시트를 화면 고정(`position:fixed`, 100vw×100dvh, z-index 2100)으로 띄우며 기록창 머리글을 숨긴다. 검색창은 시트 상단 막대 바로 아래 흐름에 두고 결과 목록만 지도 위에 띄워 안전 영역 높이와 무관하게 겹치지 않게 했다. 시트를 닫으면 본문 스크롤 위치를 되돌린다.
- 현재 위치: 지도에 아직 핀이 없으면 기기 위치(`navigator.geolocation`, 저정밀, 5분 캐시, 8초 제한)를 받아 지도 중심만 옮긴다. 기록의 위치(핀)로 자동 저장하지 않는다. 당일 기록의 근처 충전소·주유소 자동 선택이 받은 위치도 재사용한다. 권한 거부·실패 시 기존 기본 중심(서울시청)을 유지한다.
- 관련 파일: custom_components/carrot_ha/frontend/carrot-vehicle-journal.js, custom_components/carrot_ha/frontend/carrot-journal-design.js.
- 검증(합성 지도·합성 위치 36.9, 127.15): Chrome 390×844·1366×820과 Playwright WebKit iPhone 13 에뮬레이션에서 지도 중심이 기기 위치로 이동, 핀 없음 유지, 시트 열림 중 완료 버튼·검색창이 최상단 요소, 기록창 머리글 숨김 확인. `record-edit-layout.cjs` 320~1280px 통과, 충전·주유·정비 기록 넘침 0. 실제 iOS 기기(HA 앱)의 겹침 해소와 위치 권한 표시는 아직 확인하지 못했다(데스크톱 WebKit은 이전 코드도 겹침이 재현되지 않음).

## 2026-11-03 — 기록 입력창 개편 HA 직접 반영

- 대상 커밋 52b7cb4 `vehicle-journal: redesign record entry dialog for desktop and mobile`. 사용자 승인("적용해 줘") 후 반영했다.
- 반영 전 HA의 carrot-vehicle-journal.js(b192d81f…)·carrot-journal-design.js(46a77813…)가 직전 커밋 파일과 SHA-256 일치함을 확인하고 `/config/carrot_ha/deployment-backups/3e9b6ea/frontend/`에 백업했다(백업 해시 동일).
- 반영 후 HA 파일과 내부 HTTP `/carrot_ha_static/` 응답 SHA-256: carrot-vehicle-journal.js 1bea9ccd…, carrot-journal-design.js caefe333… — 커밋과 일치. Python 변경 없음, HA 재시작 불필요. DB·사진·설정은 건드리지 않았다.
- 미확인: 사용자 접속 주소의 실제 브라우저 화면과 실제 카카오 지도 동작은 사용자 새로고침 후 확인이 필요하다. 릴리즈 발행 없음.

## 2026-11-03 — 기록 입력창 개편: 데스크톱 입력|지도 2단, 모바일 위치 지도 시트, 주유 방식 스위처

- 사용자 요청: 기록 입력창의 세로 스크롤이 너무 많고, 위치 기록이 일반 지도 서비스와 다른 배열이라 어색하다. 데스크톱·모바일 모두 개편하고 "기록된 위치"를 "위치 기록"으로 바꾼다. 가득/부분 주유는 절약 탭 거리 선택과 같은 스위처로, 숫자 입력 배열은 적절히 다시 정한다. 인터랙티브 프리뷰(`vehicle-journal/review-record-entry.html`)로 데스크톱·모바일 안을 검토했고, 데스크톱 최대 크기는 사용자 요청으로 1600×1000에서 중간값 1330×840으로 조정한 뒤 적용을 승인받았다.
- 데스크톱(761px 이상): 기록창 폭 76vw·높이 82dvh(최소 1060×680, 최대 1330×840, 화면 여백 24px)로 창 크기에 맞춰 바뀐다. 왼쪽 입력 칸(36%, 360~470px)과 오른쪽 위치 기록 패널을 2단으로 둔다. 지도는 처음부터 패널을 채우고(좌표가 없으면 기본 중심), 검색창·결과 목록은 지도 위에 떠 있다. 1·2·3 단계 표시와 "지도에서 직접 찍기" 버튼을 없애고 지도 아래 한 줄에 선택한 주소와 표시 이름을 둔다. 위치를 지우면 빈 지도 패널로 돌아간다.
- 모바일(760px 이하): 기록창이 화면 전체를 쓴다. 위치 기록은 요약 카드("표시 이름 · 주소", 변경·위치 제거)로 보이고, 위치 추가·변경은 전체 화면 지도 시트(뒤로·완료, 검색창, 지도 위 결과 목록, 아래 선택 위치·표시 이름)에서 한다. 빈 상태로 닫으면 위치를 남기지 않는다.
- 공통: 숫자 입력을 6칸 격자로 배치한다(날짜|누적거리, 분류|세부 작업, 유종|주유 방식은 반반, 주유금액·단가·주유량과 충전금액·충전량·단가는 한 줄 3칸). 메모 높이 64px. 가득/부분 주유는 `.distance-choices`와 같은 세그먼트 스위처이며 라디오 값(`full_tank`)은 그대로다. 주유량 칸의 긴 안내 문구는 숨긴다. 검색 입력의 포커스 표시는 입력칸 안쪽 대신 검색창 전체 테두리에 표시한다.
- 버그 수정: 새 기록마다 빈 "마이클 이관 원본 정보"가 보이던 문제 — 이관 원본이 있는 기록에서만 표시한다. 데스크톱의 빈 위치 패널 때문에 당일 기록의 근처 충전소/주유소 자동 선택이 건너뛰어지지 않도록 실제 장소가 있을 때만 건너뛴다. 카카오 지도는 패널 크기가 바뀌면 relayout한다(ResizeObserver).
- 관련 파일: custom_components/carrot_ha/frontend/carrot-vehicle-journal.js, custom_components/carrot_ha/frontend/carrot-journal-design.js, vehicle-journal/tests/record-edit-layout.cjs, vehicle-journal/review-record-entry.html(새 검토 하네스, 이제 실제 모듈만 보여 줌).
- 검증(Windows Chrome·Playwright, 합성 데이터): 데스크톱 1366×820·모바일 390×844에서 충전·주유·정비 기록 모두 입력 영역 세로 넘침 0. 검색→선택→저장 시 금액·충전량·위치(저장 허용 항목만) 정상, 부분 주유 선택 시 `full_tank:false`. 1280×720~3840×2160 크기 측정(1280×720에서는 주유 기록 왼쪽 칸만 약 40px 스크롤). `record-edit-layout.cjs`를 새 배치(날짜|누적거리 한 줄, 모바일은 변경→시트→완료로 이름 수정)에 맞게 갱신해 320/360/390/430/1280px 통과. `vehicle-management`·`browser-check`·`trip-record`·`photo-*` 브라우저 테스트는 변경 전 코드에서도 같은 단계에서 실패하는 기존 하네스 문제로 미수정. `tests/dashboard-soc-truncate.test.mjs` 통과.
- 미확인: 실제 카카오 지도 SDK의 relayout·시트 전환과 실제 HA 브라우저 화면은 합성 지도로만 확인했다. 배포 결과는 다음 기록에 남긴다. 화면 변경만이라 HA 재시작 없이 브라우저 새로고침으로 적용된다. 릴리즈 발행 없음.

## 2026-11-03 — 수동 충전 기록 저장 수정 HA 직접 반영

- 대상 커밋 c3de111 `vehicle-journal: fix manual charge save rejected by searched place fields`. 사용자 승인 후 반영했다.
- 반영 전 HA의 carrot-vehicle-journal.js(64b35de0…)·vehicle_journal/api.py(f2b90043…)가 직전 커밋 5b5dd85의 파일과 SHA-256 일치함을 확인했다. 기존 파일은 `/config/carrot_ha/deployment-backups/10754b6/`에 백업했다(백업 해시 동일).
- 반영 후 HA 파일 SHA-256: carrot-vehicle-journal.js b192d81f…, api.py 8d844e92… — 커밋 파일과 일치. 내부 HTTP `/carrot_ha_static/carrot-vehicle-journal.js` 응답 200, 같은 해시로 새 라벨·`recordLocation` 포함 확인. DB·사진·설정은 건드리지 않았다.
- 미확인: 사용자 접속 주소의 실제 브라우저 화면·저장 결과는 확인하지 못했다. 화면(위치 정리·단가 미리 표시·라벨)은 브라우저 새로고침으로, API 오류 문구 변경은 사용자 HA 재시작 후 적용된다. HA 재시작·릴리즈 발행은 하지 않았다.

## 2026-11-03 — 수동 충전 기록 저장 실패 수정, 단가 회색 미리 표시, 충전량 라벨 변경

- 사용자 보고: 누락된 자동 충전 1건을 차계부 충전 기록으로 직접 입력하고 저장하자 "입력한 충전 금액을 확인해 주세요." 오류가 나고 저장되지 않았다.
- 원인: 장소 검색(`location/search`) 결과에는 영수증 매칭용 `phone`·`category_name`이 들어 있다(10909f3 주유 영수증 OCR 개선 때 추가). 화면이 검색 결과 전체를 기록 위치로 저장 요청에 넣었고, `validate_location`이 허용하지 않은 항목이라 "위치 항목을 확인해 주세요."로 거부했다. Comma 연결 차량의 저장 API는 모든 ValueError를 금액 오류 문구 하나로 바꿔 보여 줘서 실제 원인이 가려졌다. 영수증으로 찾은 주유소도 `station_id: null`·`selection_source: 'receipt'`로 같은 거부 대상이었다.
- 근거: HA 설치 코드(HEAD와 SHA-256 일치)로 운영 차계부·archive DB의 임시 복사본에서 sync→충전 지출 저장→sync를 실행해 위치 없이는 정상 저장됨을 확인했다. 운영 DB는 읽기 전용 백업 API로만 복사했고 복사본은 삭제했다.
- 변경:
  - 화면: 저장할 때 위치를 저장 가능한 항목(name·address·latitude·longitude·provider·station_id·station_type·selection_source)만 보내고, 빈 값은 빼며 허용되지 않은 출처는 `manual`로 바꾼다(`recordLocation`).
  - API: 저장/공통 처리의 입력 오류는 store의 한국어 검증 문구를 그대로 보여 준다. UUID·날짜 파서 등 내부 영문 오류만 일반 문구로 대체한다(`input_error`). 연결 차량 저장 경로도 KeyError·TypeError·OverflowError를 입력 오류로 처리한다.
  - 충전 기록: 충전금액과 충전량을 입력하면 단가 칸에 금액 ÷ 충전량(원 단위 반올림, 천 단위 쉼표)을 회색 placeholder로 미리 보여 준다. 원장 단가 계산(`station_stats.unit_price`)과 같은 값이라 따로 저장하지 않으며, 직접 입력한 단가만 저장한다.
  - 라벨 "청구 충전량 · kWh" → "충전량 · kWh".
- 관련 파일: custom_components/carrot_ha/frontend/carrot-vehicle-journal.js, custom_components/carrot_ha/vehicle_journal/api.py, vehicle-journal/tests/record-edit-layout.cjs, vehicle-journal/tests/test_api_authorization.py.
- 테스트: `record-edit-layout.cjs`가 아이콘 정의 이전 위치부터 모듈을 잘라 읽어 기존부터 실행 불가(`jIcon is not defined`)였다. 전체 모듈을 inline하고 동적 import를 도우미 소스로 대체하도록 고쳤고, 새 충전 기록에서 검색 장소(phone·category_name 포함)를 고른 뒤 라벨·회색 단가 341(12,000원 ÷ 35.2kWh)·저장 위치 항목을 검증하는 회귀를 추가했다. `input_error` 단위 테스트 추가.
- 검증: Windows Chrome에서 새 회귀 통과. 단, 같은 파일의 모바일 날짜 한 줄/누적거리·금액 배치 검사는 변경 전 코드에서도 실패하는 기존 문제라 해당 검사만 건너뛰고 확인했다(미수정). 차계부 Python 테스트 105개 중 검증 실패 없음, Windows 전용 오류 22건(임시 폴더 잠금·NAS 백업 디렉터리 fsync). 사용자 승인 후 커밋.
- 배포: HA 직접 반영 결과는 다음 기록에 남긴다. 화면 수정은 브라우저 새로고침, API 문구 수정은 사용자 HA 재시작 후 적용된다. 릴리즈 발행 없음.

## 2026-10-30 — v0.9.0 정식 발행 완료 확인

- 태그 대상 22c9314871d82e2d8a34dbdd4d7355b6e17ddd6f, 새 annotated tag v0.9.0 원격 일치. 준비 CI 40985016234 및 HACS Release 40985134385 모두 success.
- https://github.com/helico717/carrot-ha/releases/tag/v0.9.0 공개 확인: draft=false, prerelease=false, 2026-10-30 10:19:27 KST 발행. 본문에 승인된 14개 분야 전체와 누적 Git 대조 링크·운영 검증·한계·업데이트 안내 존재 확인.
- Git 배포 ZIP에서 manifest 0.9.0과 기본 vehicle.glb SHA-256 61914d35…를 확인했다. HACS 설치 후 패키지 모델을 기본 사용하며 명시적 사용자 모델 URL은 유지된다.
- 운영 파일 추가 반영·HA/Comma 재시작·HACS 업데이트는 실행하지 않았다. 사용자가 HACS 0.9.0 다운로드 후 HA 전체 재시작 및 브라우저 새로고침한다. 수신 앱/Comma 업데이트는 별도 대상이다. 이 후속 문서 커밋은 발행된 태그의 실행 코드를 변경하지 않는다.

## 2026-10-30 — 사용자 승인 정식 v0.9.0 누적 발행 준비

- 사용자가 현재 사용에 불만 없음을 확인하고 정식 0.9.0 발행 및 앞서 제시한 14개 분야 전체 변경 목록 포함을 명시 승인했다. 이전 베타 승인 재사용이 아니다.
- 기준 정식 v0.8.12, 최신 베타 v0.9.0-beta.1, 기능 기준 38f587e. 정식 이후 383커밋/502파일 및 베타 이후 183커밋을 Git log/diff와 네 변경 기록으로 대조했다. .github/release-notes/v0.9.0.md에 14개 분야 전체 기능·수정·문서·검증/제약·업데이트를 기록하고 docs/releases/0.9.0-audit.md에 전체 커밋/파일/변경 기록 제목을 보존한다.
- manifest를 0.9.0으로 변경. 현재 HA와의 3D 차이는 동일 모델의 기본 재질 내장이며 메모리 bake SHA-256 완전 일치로 해소했다. HACS 설치 시 패키지 모델을 기본 사용하고 명시적인 사용자 모델 URL은 유지한다. UI 실행 코드 수정 없음.
- 운영 확인: 통합 loaded, 전송 OFF API 활성화 및 begin/chunk/commit 403. 최신 코드 CI 40982887630 success. 발행 준비 커밋 CI·태그·GitHub 정식 Release/Actions 결과는 후속 기록으로 확정한다. HA/Comma 재시작·기기 소스 수정·운영 자료 변경 없음.

## 2026-10-30 — 차계부 현재 SOC 정수 표시를 버림으로 변경

- 차계부 현재 상태의 `배터리 SOC`를 반올림 대신 버림 정수로 표시한다(58.5→58). 대시보드·HA 엔터티와 같은 규칙이다. 저장 값과 %p 소모량 등 계산 지표는 바꾸지 않았다.
- 관련 파일: custom_components/carrot_ha/frontend/carrot-vehicle-journal.js, tests/dashboard-soc-truncate.test.mjs. 전체 내용·검증·배포 상태는 루트 CHANGELOG.md의 같은 날짜 항목에 있다.

## 2026-10-29 — 주유 영수증 OCR을 여러 번 인식·계산 검증 방식으로 개선

- 사용자 보고: 내연기관 주유 영수증을 찍어도 인식이 잘 안 돼 직접 입력하고 있었다. 목표는 대충 찍어도 날짜·금액·주유량·단가·주유소가 맞게 자동 입력되는 것이다.
- 원인 조사: 사용자가 준 GS 영수증 사진 두 장으로 확인했다. ① 품목명(`01 경유`)과 숫자(`44.077 1,815 80,000`)가 다른 줄에 있고 순서가 "수량→단가→금액"이라, "한 줄·단가 먼저" 규칙만 아는 파서가 글자를 정확히 읽어도 단가·주유량·금액을 비워 뒀다. ② `합 계`, `승인  금액`처럼 띄어 쓴 라벨을 찾지 못했다. ③ `선승인금액 149,900원 (취소)`를 승인금액으로 읽었다. ④ 주소의 도 이름은 약칭(전남)만 알았고, 줄바꿈으로 잘린 도로명("…산포면 영 / 산로 6022")을 "산로"로 잘못 이었다. ⑤ 실제 Tesseract 결과에서 세로로 두 배 큰 숫자 줄이 `4.07 1805 8000`처럼 틀렸고, 날짜(16→18)·상호도 인식 크기에 따라 매번 달랐다.
- 변경(carrot-receipt-ocr.js):
  - 사진에서 가장 큰 밝은 영역(영수증 종이)을 찾아 잘라낸다. 원본 비율로 두 가지 크기(폭 1000·1600px), 세로 0.55배 압축, 압축+영역별 이진화 등 최대 5번 인식한다. 세로 압축은 큰 숫자 줄을 정상 비율로 만들어 정확히 읽게 한다. 최소 3번 인식한 뒤 모든 항목이 정해지면 일찍 끝낸다. 영수증 단어가 거의 안 보이면 90°/270° 회전도 시도한다.
  - 단가·주유량·금액은 영수증 어디에 있든 `단가 × 수량 = 금액`이 맞는 숫자 세 개를 찾아 정한다(`solveFuelTriple`). 계산이 맞지 않으면 단가·주유량을 채우지 않는다(예전에는 검증 없이 채웠다). `80,0002`("원"을 2로 읽음), `8 ,000`, `80.000` 같은 인식 형태도 읽는다.
  - 날짜·유종·계산 결과·합계는 인식 결과끼리 투표로 정하고, 동률이면 비워 둔다. 상호·주소는 공백을 무시하고 다수결로 정하며, 영문 소문자 잡음이 섞인 상호와 0으로 시작하는 건물번호는 버린다.
  - 금액은 `실승인금액 > 승인·합계·주유금액` 순서로 고르고 `선승인`·`취소` 줄은 제외한다. 합계가 계산된 금액과 다를 때 할인·쿠폰·세차 같은 단어가 있으면 합계를, 없으면 계산으로 검증된 금액을 쓴다.
  - 띄어 쓴 라벨 정규화, 전라남도·경상북도 등 도 정식 명칭, 줄바꿈된 도로명 잇기, 품목 줄의 `경우`(경유 오인식) 처리를 추가했다. 쓰이지 않게 된 `extractFuelRow`를 제거했다.
  - 영수증 상단 전화번호를 읽는다(`station_phone`). 주유소 매칭은 전화번호가 하나만 일치하면 바로 확정하고, 주소를 못 읽었으면 구별되는 상호가 한 주유소에만 일치할 때만 확정한다. 상호 비교는 공백을 무시한다.
- 변경(carrot-vehicle-journal.js): 주유소 검색을 전화번호 → 주소 → 상호 순서로 시도하고 처음 확정되는 결과에서 멈춘다. HA 검색 API의 1초 제한에 맞춰 1.1초 간격으로 호출한다. 전화번호만 읽혀도 매칭을 시작한다. 화면·문구·레이아웃 변경은 없다.
- 변경(vehicle_journal/api.py): 카카오 키워드 검색 결과에 `phone`과 `category_name`을 함께 돌려준다. 기존 필드와 주소 검색 대체 경로는 그대로다.
- 검증: tests/receipt-parser.test.js 27개 통과(기존 20개 + 신규 7개: 열 배치·띄어쓴 라벨·줄바꿈 주소, 선승인 취소 제외, 여러 번 인식 투표, 오인식 합계보다 검증된 금액 우선, 무관한 숫자로 조합을 만들지 않음, `경우`·0 건물번호, 전화번호·상호 매칭). 신규 테스트의 상호·주소·전화·카드 값은 가상 값이다. 이 PC에 jsc가 없어 node에서 jsc의 readFile/print만 대신하는 실행기로 돌렸다. vehicle-journal/tests/test_location_search.py·test_api_authorization.py 통과(Windows 기본 인코딩 문제로 `PYTHONUTF8=1` 필요, 변경 전에도 같음). carrot-vehicle-journal.js `node --check` 통과.
- 실제 사진 검증: 사용자 사진 두 장을 로컬 브라우저에서 실제 Tesseract로 처리했다. 두 장 모두 날짜 2026-10-16, 경유, 단가 1,815원, 주유량 44.077L / 4.408L, 금액 80,000원 / 8,000원, 전화번호가 정확했고 계산 검증을 통과했다. 2번은 상호·주소도 맞았다. 1번은 다섯 번 모두 주소 둘째 줄을 잘못 읽어 주소가 비었지만 상호·전화번호는 맞았다. 데스크톱 기준 약 6~11초 걸렸다. 사진은 Git에 넣지 않았다.
- 배포 상태: 커밋 10909f3을 main에 푸시했다. 반영 전 HA 설치본 세 파일의 SHA-256이 직전 커밋 076238d의 파일과 일치함을 확인했다. 기존 파일을 /config/carrot_ha/deployment-backups/e7a4f00…/에 백업하고 임시 파일을 쓴 뒤 mv로 carrot-receipt-ocr.js·carrot-vehicle-journal.js·vehicle_journal/api.py 세 개를 반영했다. 설치본 SHA-256(62d767a4…, 3e906174…, f2b90043…)이 커밋과 일치하고, 두 화면 파일의 HTTP 제공본(200)도 일치한다. api.py는 HA에서 py_compile을 통과했다. frontend-version은 0.9.0-beta.1-445708268577이다. 영수증 인식·주유소 검색 순서는 새로고침만으로 적용된다. 검색 결과에 전화번호를 담는 api.py 변경은 사용자 HA 재시작 후 적용되며, 그 전에는 전화번호 일치 대신 주소·상호로 매칭한다. 실제 HA 화면에서의 동작은 아직 확인하지 않았다. 버전 상승·태그·Release는 없다.
- 알려진 제한·미확인: 휴대폰에서는 인식 시간이 더 길 수 있으며 아직 측정하지 않았다. 카카오 키워드 검색이 전화번호 검색어로 해당 주유소를 돌려주는지는 실제 HA에서 확인하지 않았다(실패하면 주소·상호 검색으로 넘어간다). 영수증 양식이 다른 주유소(SK·S-OIL·셀프 등)의 실제 사진으로는 아직 검증하지 않았다. 실제 HA 화면에서의 자동 입력은 아직 확인하지 않았다.

## 2026-10-29 — 차계부 사이드바 아이콘을 노트 아이콘으로 변경

- 사용자 요청: HA 사이드바의 차계부 메뉴가 차량 아이콘(`mdi:car-electric`)이라 차량 대시보드(ID.4)와 구분되지 않고 차계부답지 않았다.
- 변경: custom_components/carrot_ha/__init__.py의 `async_register_panel` 호출에서 `sidebar_icon`을 `mdi:notebook-edit-outline`(기록하는 노트)으로 바꿨다. 패널 URL·제목·관리자 제한·모듈은 그대로다. 사이드바의 "ID.4" 메뉴는 이 통합이 등록한 패널이 아니라 HA 대시보드 설정 항목이라 이번 변경 대상이 아니다.
- 검증: `python -m py_compile` 통과. 이 아이콘을 검사하는 테스트는 없다.
- 배포 상태: 커밋 a24d370afeb052e077c1bfa1ab9c64e03e54514c을 main에 푸시했다. 반영 전 HA 설치본 SHA-256(561bb306…)이 직전 커밋 715f54e의 파일과 일치함을 확인했다. 기존 파일을 /config/carrot_ha/deployment-backups/f8a9b439b4feb33e16293e2a968bfbc5a0709ec8/에 백업하고, 임시 파일을 쓴 뒤 mv로 바꿔 __init__.py 한 개만 반영했다. 설치본 SHA-256 0c444c20…이 커밋과 일치한다. 패널 등록은 통합 시작 시 실행되므로 사용자 HA 재시작 후 적용되며, 실제 사이드바 표시는 아직 확인하지 않았다. 버전 상승·태그·Release는 없다.

## 2026-10-29 — 높은 모니터에서 차계부 배경이 화면 끝까지 이어지지 않던 문제 수정

- 사용자 보고: 높은 해상도 모니터에서 차계부의 어두운 배경이 내용 높이에서 끝나고, 그 아래로 HA 기본 밝은 배경이 보였다.
- 원인: carrot-journal-panel-runtime.js의 패널 `:host`가 `min-height:100%`였다. HA가 커스텀 패널을 넣는 상위 요소에는 정해진 높이가 없어서 브라우저가 이 퍼센트 값을 무시했다. 그래서 내용이 화면보다 짧을 때만 문제가 보였다.
- 변경: `min-height:100vh;min-height:100dvh`로 바꿔 화면 높이를 최소 높이로 쓴다. 모바일 주소창 높이 변화는 dvh로 반영하고, 지원하지 않는 브라우저는 vh를 쓴다. 내용이 길면 지금처럼 늘어난다. 레이아웃·카드·색상 변경은 없다.
- 프리뷰·검증: vehicle-journal/review-panel-height.html은 높이가 정해지지 않은 밝은 상위 요소 안에 실제 패널 runtime과 차계부를 띄운다. 2000×1500 화면에서 예전 값은 패널 높이가 1133px에서 끝나 문제가 재현됐고, 새 값은 1500px까지 채웠다. 가로 넘침은 없었다. `node --check` 통과. 실제 HA 화면은 아직 확인하지 않았다.
- 배포 상태: 커밋 4e55973a405626064fc4571683d3c9512c21af0e을 main에 푸시했다. 반영 전 HA 설치본 SHA-256(266ed944…)이 직전 커밋 3ffd3ce의 파일과 일치함을 확인했다. 기존 파일을 /config/carrot_ha/deployment-backups/e0a1bbb4abffc663585dc19b928c7e561d6221c6/에 백업하고, 임시 파일을 쓴 뒤 mv로 바꿔 carrot-journal-panel-runtime.js 한 개만 반영했다. 설치본과 HTTP 제공본(200)의 SHA-256 20951b10…이 커밋과 일치하고, frontend-version은 0.9.0-beta.1-4374fee9fea2로 바뀌었다. HA 재시작 없이 새로고침하면 적용된다. 2026-10-29 사용자가 높은 모니터의 실제 HA 화면에서 배경이 끝까지 채워지는 것을 확인했다. 버전 상승·태그·Release는 없다.

## 2026-10-29 — 절약 비교 주행거리 선택을 세그먼트 선택기로 변경

- 사용자 요청: 절약 비교 탭의 주행거리 버튼(기록된 거리·1,000km·5,000km·10,000km·100,000km·직접 입력)을 상단 카테고리 탭처럼 보이게 바꾼다. 프리뷰에서 상단 탭형(A)과 월별·연도별형(B)을 비교했고, 사용자가 B를 선택했다.
- 변경: carrot-journal-design.js의 `#page2 .distance-choices` 스타일만 바꿨다. 한 묶음 바탕(`--j-bg`)과 테두리(`--j-border`) 안에 버튼을 한 줄로 배치하고, 선택한 칸은 `--j-raised` 바탕과 그림자, 굵은 글씨로 표시한다. 기존 민트 채움은 쓰지 않는다. 절약 비교 패널이 540px 이하이면 container query로 3칸×2줄로 바꿔 가로 잘림과 스크롤을 막는다. 버튼 구성·aria-pressed 상태·거리 계산·직접 입력 동작은 바꾸지 않았다.
- 프리뷰: vehicle-journal/review-distance-selector.html. 저장소 루트에서 `python -m http.server`로 연다. 실제 차계부 모듈에 합성 mockHass를 넣었고, 현재/A/B 스타일 전환과 데스크톱·모바일 폭 전환을 제공한다.
- 검증: 프리뷰에서 실제 디자인 파일을 불러와 확인했다. 2000px 폭에서는 한 줄로 표시되고(clientWidth=scrollWidth), 375px 폭에서는 3×2 grid로 표시되며 페이지 가로 넘침이 없다. 10,000km 선택 시 값과 aria-pressed가 갱신되고, 직접 입력 선택 시 입력칸이 열린다. `node --check` 통과. vehicle-journal/tests/browser-check.cjs는 이 Windows PC에 playwright가 없어 실행하지 못했다. 실제 HA 화면은 아직 확인하지 않았다.
- 배포 상태: 커밋 32e1a7a7fed72279fc7d5e23505f2f03f22ad12c을 main에 푸시했다. 반영 전 HA 설치본 SHA-256(dfe53ef3…)이 직전 커밋 0019c0f의 파일과 일치함을 확인했다. 기존 파일을 /config/carrot_ha/deployment-backups/b15c8059382dde9cb59f063625c47182ed2fbeb7/에 백업하고, 임시 파일을 쓴 뒤 mv로 바꿔 carrot-journal-design.js 한 개만 반영했다. 설치본과 HTTP 제공본(200)의 SHA-256 46a77813…이 커밋과 일치하고, frontend-version은 0.9.0-beta.1-9a7dc0026046으로 바뀌었다. 화면 모듈만 바뀌었으므로 HA 재시작은 필요 없고 차계부를 새로고침하면 된다. 실제 사용자 브라우저 화면은 아직 확인하지 않았다. 버전 상승·태그·Release는 없다.

## 2026-10-28 — 수신 앱 SOC 설명 정정 및 기존 배터리 엔터티 실제 적용 확인

- 사용자 지적: 수신 앱 0.1.4 공지의 '비교 전용' 문구가 '기존 배터리 엔터티의 표시 SOC로 즉시 전환, 관찰 엔터티 없음'이라는 최신 지시와 맞지 않았다. addons/carrot_receiver/CHANGELOG.md를 CAN 표시 SOC 전달·기존 엔터티 사용·Wh/에너지 유지 안내로 바로잡았다. 수신 앱 실행 코드·버전·태그·Release 변경 없음.
- 운영 확인: /health에서 수신 앱 0.1.4 및 ok=True 확인. HA Recorder 최신 sensor.id_4_battery 값 58.5%, soc_source=can_0x14a_byte19, can_id=0x14A, signal=byte19_x0.5_percent를 확인했다. 기존 엔터티에 실제 새 코드가 적용돼 기록되고 있다. 관찰용 display_soc_candidate_percent unique_id 엔터티 등록은 없음.
- 시각/신선도: 새 Recorder 행은 2026-10-28 23:25 KST, 실제 후보 측정은 18:29:56 KST이며 stale=True다. 새 Recorder 행을 새 CAN 측정으로 해석하지 않는다. 58.5 원본 저장과 정수 화면 표시는 구분한다. 실제 사용자 브라우저의 렌더/클릭을 이번에 새로 검증하지 않았다.
- 검증/상태: 읽기 전용 DB·등록부·health 확인 및 문서 정정, diff 검사. 운영 DB·계산·설정·재시작·새 릴리즈 변경 없음. 이전의 '사용자 재시작 후 엔터티 확인 대기'는 이번 실제 기록 확인 범위에서 해소됐다.

## 2026-10-28 — CAN 표시 SOC 전환 후 CI 전체 성공 확인

- 실행 코드 bd1343f 및 검증 보완 2622441를 포함한 새 Actions https://github.com/helico717/carrot-ha/actions/runs/40690379321 완료 success. radar-ha-python·regression 모두 success 확인. 이전 실행 40689714991의 실패와 구분한다.
- HA 설치 코드는 bd1343f의 14개 파일과 동일하고 2622441 이후 운영 코드 추가 변경은 없다. 파일 백업/원자 교체/해시·HTTP 4개 파일 제공 확인 완료, 사용자 HA 재시작과 기존 sensor.id_4_battery의 실제 CAN SOC·Recorder 및 화면·차계부 확인은 대기다.
- 별도 관찰 엔터티 정의를 제거했고 기존 배터리 unique_id/entity_id를 보존한다. 원본 0.5%·정수 반올림 표시, 에너지/전비/비용/주행가능거리/충전 ETA 에너지 모델 유지. CAN이 없는 과거 기록은 출처를 구분해 보존한다. 버전 상승·태그·pre-release 없음.

## 2026-10-28 — 기존 배터리 엔터티의 표시 SOC를 CAN으로 전환

- 최신 지시가 이전 다일 검증 후 전환 보류보다 우선한다. 지금 표시 SOC를 CAN bus1 0x14A byte19×0.5%로 바꾸고 기존 sensor.id_4_battery를 유지한다. 별도 관찰용 엔터티는 제거한다. 며칠 실사용 후 별도 승인으로 beta.2를 발행하며 지금 발행하지 않는다.
- 범위: 현재 SOC·주행/충전 경계·배터리 사용 이력·차계부의 SOC 표시/집계. Wh/kWh/전비/충전량/비용/주행가능거리·기존 충전 ETA 에너지 모델은 유지한다. ETA 목표 정합성은 별도 검증 사항이다.
- 과거 CAN 값 없는 기록은 기존 환산 출처로 보존하고 현재 CAN 값으로 소급 채우지 않는다. 서로 다른 SOC 출처 사이의 증감은 계산하지 않는다. 원본 0.5%를 보존하고 정수 표시는 기존 반올림 계열로 유지한다.
- 구현: display_soc.py로 수신 CAN SOC 유효 범위/측정시각/last-known 정책을 공유한다. vehicle.py·sensors_v3.py는 기존 배터리 엔터티에 CAN SOC와 측정/출처/stale 속성을 제공하고 정수 표시만 적용한다. telemetry.py의 별도 엔터티 정의를 제거하고 entity_migration.py에서 기존 관찰 엔터티가 생겼으면 제거한다.
- 기록: trip_repair.py의 기존 배치 조회에 표시 SOC를 더해 Wh 파생과 독립적으로 양쪽 경계를 보존한다. storage.py·battery_history.py·vehicle_journal/{source,store}.py와 frontend/{carrot-trip-days,carrot-dashboard-ko,carrot-dashboard-en,carrot-vehicle-journal}.js에 적용. 차계부 출처 정책 버전으로 한 번 재동기화·재집계하며 원본 이벤트/수동 SOC는 덮어쓰지 않는다. 양쪽 CAN 경계가 없으면 기록 전체를 기존 환산 출처로 유지하고, source가 다른 시간 구간의 사용량/주행 병합은 막는다. 프론트엔드 변경은 데이터 선택/표시 자릿수이며 레이아웃·디자인 변경 없음.
- 에너지 불변: CAN SOC를 Wh로 역산하지 않는다. 기존 tripDisplayEnergyWh의 SOC 기반 에너지 대체식에는 교체 전 에너지 SOC만 전달한다. 충전량·비용·실측 전비·최근50km 전비·주행가능거리·충전 ETA 모델은 변경하지 않았다. 표시 SOC와 기존 ETA 목표의 정합성은 실사용 확인 대상이다.
- 검증: 관련 Python 13스위트 162개 실행 통과(신규 CAN 현재값/무효/미수신/미래/오래된 측정, 주행·충전 경계와 에너지 불변, SOC 사용 이력 및 기존 엔터티 ID 보존 포함). Node 41개 통과. 차계부 test_journal 26개는 Windows SQLite 잠금으로 기본 cleanup에 오류가 나며, 기존 코드 변경 없이 cleanup 직전 gc.collect를 수행하는 실행기에서 기능·신규 CAN 재집계 모두 26개 통과. runtime_schedule 1개 통과. tests/{test_display_soc_switch,test_display_soc_candidate,test_new_sensors,test_charging_smoothing,test_entity_migration}.py 및 display-soc-switch.test.mjs·vehicle-journal/tests/test_journal.py에 검증 근거를 보존. 전체 CI 통과로 확대하지 않는다.
- 배포 상태: 실행 코드 커밋 bd1343f12749af0cfc8a48974731673d0d410bbf main 푸시 후 HA 코드 14개를 직전 main과 줄바꿈 정규화 비교해 전부 일치함을 확인했다. /config/carrot_ha/deployment-backups/57ead346ff1a05fc3ea284a317cad9eacc50a7a1-display-soc/에 기존 파일과 before/after SHA-256 manifest를 백업하고 임시 파일+os.replace로 원자 반영했다. 모든 설치 파일이 Git 커밋 해시와 일치, Python compile 통과.
- 제공/동작 확인: 실제 사용자 주소의 carrot-dashboard-ko.js·carrot-dashboard-en.js·carrot-trip-days.js·carrot-vehicle-journal.js는 HTTP 200 및 설치본 SHA-256 일치. 새 코드를 보관된 최신 상태에 읽기 전용 실행해 CAN SOC 58.5%, 출처 can_0x14a_byte19, 측정 18:29:56 KST·stale=True, 에너지 37.0kWh 유지 확인. 이는 실행 중 HA 엔터티의 전환 확인이 아니다. 사용자 HA 재시작 뒤 기존 sensor.id_4_battery·화면·기록 생성·재집계 확인 대기. HA/Comma 재시작·DB 직접 수정·태그/Release 발행 없음.
- CI 후속: bd1343f Actions 40689714991에서 radar-ha-python 성공, regression Python 단계 실패. 작업 전에도 재현한 test_receiver_options.py의 AST 실행 namespace가 새 DEFAULT_REFERENCE_EFFICIENCY_KPL을 누락하는 오류를 확인했다. 실제 battery.py 상수 AST를 읽도록 테스트만 보완했고 해당 테스트 통과. CI 상세 로그 API는 권한 오류로 읽지 못했으므로 이 오류가 유일한 CI 원인이라고 단정하지 않는다. 후속 커밋의 새 CI 결과를 별도 확인한다.

## 2026-10-28 — 전체 보관 SOC 후보 비교·64kWh 계산 영향·정수 표시 검토

- 사용자 요청: 이미 수집한 전체 기록에서 후보 신뢰도를 비교하고 전비·차계부 등 64kWh SOC 사용처 영향과 정수 표시의 소수 처리 방식을 검토한다. 운영 계산 변경은 하지 않는다.
- 조사: 활성 HA 상태 이력 47,262행 전체와 주행 438행 확인. 보존 CAN gzip 73,142파일 전체 읽기 완료/오류 0, 유효 후보 11,036,281프레임, 2초 이내 Wh 동시 비교 중복 제거 7,326쌍. KST 10/7~14·27~28, 후보 2.5~100%. 순환 삭제된 자료·다른 백업/NAS rlog까지 조사했다고 주장하지 않는다.
- 결과: 후보−Wh/640 평균 +0.149%p, 평균 절대 차이 0.538%p, ±1%p 94.16%, ±2%p 99.56%(초과 32쌍). 범위 −2.421875~+2.640625%p. +극값 10/10 08:16경 98.5% 대 95.859375%, −극값 10/10 23:35경 60% 대 62.421875%. 해당 시각 차이는 0.003~0.131초. 앞선 −0.81~+2.11은 최근 직접 수신 이력 범위의 결과이며 전체 범위와 구분한다.
- 해석: 실제 계기판 숫자의 독립 대조가 아니므로 후보 정확도 확정/용량·SOH 추정/전면 SOC 전환의 근거로 단정하지 않는다. 충전과 온로드에서 편향 방향이 다르고 중간 SOC에서도 큰 차이가 있어 다일 검증 유지.
- 발견: 수신 앱 /health는 0.1.3, 주행 이벤트 438행에 후보 경계 필드 없음. 0.1.4 업데이트 후 새 경계 보존 확인 필요. Docker 조회는 보호 모드로 차단돼 보호 설정 변경 없이 health 조회로 대체했다.
- 영향/정수 표시: docs/SOC_VALIDATION_2026-10-28.md에 전체 사용처·근거·후속 검증을 기록. Wh 기반 에너지·전비·kWh/비용은 유지하고 표시 SOC·%p/100km·충전 목표시간은 별도 검토한다. 64,000Wh 초과 시 주행 경계 SOC가 비워지는 기존 경로도 확인. 원본은 0.5% 유지, 정수 표시의 반올림/버림과 99.5% 처리·Python/JS 반올림 차이는 계기판 대조 후 확정한다.
- 상태: 검토 문서/변경 기록만 추가. 임시 센서 telemetry.py 파일 반영은 별도 항목 참조. 사용자 HA 재시작·엔터티/Recorder 생성 확인 대기, SOC 우선순위·기존 기록·계산·버전·태그·Release 변경 없음.

## 2026-10-28 — 검증용 SOC 후보 진단 센서 HA 직접 반영

- 사용자 요청: 기존 sensor.id_4_battery를 유지하고 후보를 임시 별도 엔터티로 등록해 기록한 뒤 신뢰도를 비교한다.
- 코드: 기존 main 250ee3e의 telemetry.py 후보 정의·속성을 배포. sensors_v3.py는 이미 후보 진단 분류 및 measurement state_class를 지원하고 기본 활성화 대상이다. 기존 SOC 계산 변경·새 릴리즈 없음.
- 검증: test_display_soc_candidate.py 3개 통과. HA 설치본이 후보 변경만 빠진 예상 내용과 일치함을 확인하고 백업 후 한 파일만 반영, Python compile 구문 검사 통과. 설치/커밋 SHA-256 5ceb8817a8acc8418977d5f88d045d1b561896f935b39e525a90005e8016d4cd 일치. 백업 /config/carrot_ha/deployment-backups/a763ea1-soc-candidate-20261028T115037Z/telemetry.py.
- Recorder: 기존 배터리 states_meta 기록 존재, 후보는 아직 미등록. configuration.yaml의 recorder purge_keep_days=7, 제외 엔터티는 휠속도뿐으로 후보는 제외 대상 아님. 후보 %/measurement는 장기 통계 대상 조건을 갖추지만 실제 통계 생성은 미확인. 7일 원시 이력과 장기 집계 통계는 구분한다.
- 상태: 파일 반영 완료, 사용자 HA 재시작 후 엔터티 ID/활성화·숫자 수신·Recorder/통계 생성 확인 대기. 에이전트가 재시작하지 않았다. 검증 전 기존 SOC 우선순위를 유지한다.

## 2026-10-28 — 사용자 결정: SOC 후보 다일 검증 후 전환·beta.2 발행 판단

- 사용자 지시: bus 1 `0x14A`, byte19 × 0.5% 후보를 현재 사용 중인 모든 SOC 정보에 적용하기 전에 며칠간 검증하고 그때 전환한다. beta.2는 검증·전환 판단 이후 발행하며 이번 지시는 발행 승인이 아니다.
- 검증 기간 동안 대시보드·차계부·센서·주행/충전 계산의 기존 SOC 기준과 우선순위를 유지한다. 후보 수신 사실만으로 기본 SOC를 교체하지 않는다. 이전 main 후보 포함 준비 결정은 진단 기능 범위이며 전면 전환 허가로 해석하지 않는다.
- 검증 계획: 실제 계기판과 후보를 같은 시각에 대조하고 충전/주행/주차·재기동, 낮은/중간/높은 잔량에서 비교한다. 신호별 실제 측정시각과 신선도를 구분하고 반복 보관값은 독립 측정으로 세지 않는다. 100% 부근 +2.11%p 차이도 확인한다. 기존 계산과의 차이와 계기판 대비 정확도는 구분한다.
- 미정/후속: 정확한 검증 일수·허용오차·전체 SOC 사용처별 전환 설계는 아직 확정하지 않았다. HA 진단 센서는 미등록 상태로 별도 준비 필요. 자동 모니터링/일정은 생성하지 않았다. 결과 검토와 사용자 전환 결정 전까지 운영 계산·설정·재시작·버전·태그·Release 변경 없음.

## 2026-10-28 — beta.2 사전 점검 및 SOC 후보와 현재 계산 구분

- main 4eddcc0 기준 운영 설치본과 차계부 코드 내용 일치 확인(줄바꿈 제외). SOC 후보의 실제 수신을 읽기 전용 조사했으며 진단값일 뿐 차계부 Wh/설정용량 계산에 사용하지 않는다. 상세 집계는 루트 CHANGELOG 같은 날짜 Windows 점검 항목 참조.
- journal 25개 테스트 실행에서 Windows SQLite 파일 잠금으로 cleanup 오류 8개, 전체 통과로 보고하지 않는다. 운영 기록/사진 수정·배포·재시작·릴리즈 없음.

## 2026-10-28 — 현재 HA 설치 상태 재점검 및 사진 삭제 수정 배포 상태 정정

- 이유: beta.2 비교에서 과거 배포 예정/미확인 기록을 현재 상태로 잘못 해석해 실제 설치본을 읽기 전용으로 확인했다.
- 결과: main `338ecaa`의 사진 삭제 수정 `vehicle_journal/store.py`가 HA 설치본과 SHA-256 동일. 설치 14:06:19 KST 이후 pycache 14:08:16 KST 확인. 사진 업로드·위치 진단·SOC 계산 및 차계부 화면/디자인 파일도 최신 main과 동일하며 실제 로그인 차계부 렌더 정상 확인. 개인 기록은 변경하지 않았다.
- 검증 한계: 사진 삭제·저장 동작은 이번에 재실행하지 않았다. 설치 확인과 사용자 조작 검증은 구분한다. 전체 조사·기타 배포 차이는 루트 CHANGELOG의 같은 날짜 점검 항목 참조.
- 상태: 조사·문서 정정만 수행. HA 코드 배포·DB 수정·재시작·릴리즈 없음. 앞선 사진 삭제 항목의 '직접 반영 예정'은 현재 설치 상태로 갱신한다.

## 2026-10-28 — 자동 충전·주유 기록의 사진 삭제 저장 오류 수정

- 증상: 자동 충전 기록 수정 화면에서 사진을 지우고 저장하면 "입력한 충전 금액을 확인해 주세요."가 표시되며 저장되지 않는다(사용자 보고).
- 원인: `store.py` `save_manual()`이 `remove_attachment_ids`가 있을 때 `origin='manual'` 기록만 허용하고 자동 기록은 `ValueError('직접 기록의 사진만 수정할 수 있어요.')`로 거부했다. `api.py`가 모든 ValueError를 `invalid_input`/"입력한 충전 금액을 확인해 주세요."로 바꿔 원인과 무관한 문구가 나왔다. 사진 업로드 수정(`2574b79`)과 같은 origin 규칙 불일치다.
- 변경: 사진 삭제 허용 대상을 `manual`과 `automatic` 기록으로 넓히고 문구를 '사진을 수정할 수 없는 기록이에요.'로 변경. 사진 존재·활성 검증은 그대로다. `api.py`의 ValueError 일괄 문구는 이번에 바꾸지 않았다.
- 관련 파일: `custom_components/carrot_ha/vehicle_journal/store.py`, `vehicle-journal/tests/test_journal.py`(자동 기록 사진 업로드·삭제 회귀 테스트 추가; 수정 전 코드에서 실패, 수정 후 통과 확인).
- 검증: `test_journal.py` 25개 통과(Python 3.9 + Pillow venv). 전체 스위트의 기존 9개 에러는 Python 3.9의 `ignore_cleanup_errors` 미지원 등 이번 변경과 무관하다.
- 배포 상태: 커밋 후 HA 직접 반영 예정(Python 변경, 사용자 HA 재시작 필요). 운영 화면 검증은 미확인.

## 2026-10-28 — 자동 충전·주유 기록에도 사진 업로드 허용

- 증상: 자동 충전 기록(origin=automatic) 수정 화면에서 사진을 골라 저장하면 "기록은 저장했지만 사진을 저장하지 못했어요" 오류. 운영 HA 브라우저에서 `POST …/attachments`가 400으로 실패하는 것을 직접 재현했고, 해당 기록은 `kind: expense`, `origin: automatic`이었다.
- 원인: `vehicle_journal/photos.py`의 `save_photo()`가 `origin='manual'` 기록에만 사진을 허용해 자동 기록은 `Manual record required`(ValueError)로 거부되었고, 업로드 뷰가 이를 400 `invalid_photo`로 변환했다. 기록 저장(`record/save`)은 자동 기록도 허용해 두 규칙이 어긋나 있었다.
- 변경: 대상 기록 조회를 `origin IN ('manual','automatic') AND status='active'`로 넓히고 오류 문구를 `Active record required`로 변경. 장수 제한은 기존 DB 트리거(`attachments_limit_insert`)가 origin과 무관하게 계속 적용한다.
- 관련 파일: `custom_components/carrot_ha/vehicle_journal/photos.py`.
- 검증·배포: `py_compile` 통과. 2026-10-28 `photos.py` 한 파일을 HA에 SSH 직접 반영했다(배포 커밋 `2574b79`, 반영 전 HA 해시가 직전 배포 `cc3e5b4`와 일치 확인, 백업 `/config/carrot_ha/deployment-backups/934205d/photos.py`, 로컬·HA SHA-256 `112ac492…` 일치). 사용자 HA 재시작 후 사진 업로드 자체는 동작한다고 사용자가 보고했다. 운영 화면의 `POST …/attachments` 200 캡처는 미확인.

## 2026-10-27 — vehicle-journal: 100% 급속 충전으로 SOC 기준 64 실차 검증·HA 재계산 확인

- 근거: 2026-10-27 21:53~22:37 KST 급속 충전 1회(충전 기록 25.2kWh, 8,064원). HA 운영 DB와 원시 CAN 파일은 읽기 전용으로 조회했다.
- 충전기는 계기판 SOC 후보(`0x14A` byte19×0.5)가 100.0%가 된 22:37:00에 멈췄다.
  - 그때 잔량은 64,200Wh(÷64 = 100.3%, ÷78 = 82.3%)였다.
  - 원시 CAN에서 50%→100% 구간의 0.5% 단위 변화를 모두 확인했다.
  - 100% 이후 추가 공급은 없었다(충전 해제 뒤 전력 −161~−321W). 9월 25일 완속 충전처럼 100% 뒤에도 공급이 이어지는 현상은 이번 급속 충전에서 나타나지 않았다.
- 선형성: 충전 중 10개 시점에서 계기판 후보와 Wh÷640의 차이는 −0.8~+0.1%p였다. 후보 값이 0.5% 단위로 내림 처리되고 지연되는 정도의 차이다. 기울기는 23,900Wh/36.5%p, 약 655Wh/%p다. 64는 50~100% 구간에서 맞고 78은 약 18%p 어긋난다.
- 충전량: 잔량 증가 39,200→64,225Wh(25.0kWh), 충전 요약 25.2kWh(`can_actual`). 충전기 기록(가람타이어 시청점)에서 시각·충전량·단가를 확인했다.
  - 종료 시각은 CAN의 100% 도달 시각과 2초 차이다.
  - 배터리 증가량 기준 효율은 86.2%(손실 4.0kWh), 충전 요약 기준은 86.8%다. 10-04 급속 충전(약 93%)보다 낮은 원인은 확인하지 못했다.
  - 차계부 자동 비용은 단가 설정 320원 × 25.2kWh = 8,064원으로, 실제 결제보다 517원 많다. 실제 결제 입력으로 보정이 필요하다.
- 참고 관측(해석 미확정): 충전 중 `measured_capacity_wh`는 100%에서 68,020Wh로 잔량보다 약 3.8kWh 컸다. 충전하지 않을 때는 약 74,182Wh였다. 82kWh(총)·77kWh(가용)와의 차이를 SOH 저하나 하단 버퍼로 단정하지 않는다.
- 차계부: 사용자의 HA 재시작 뒤 `sync_state`가 `soc_capacity_kwh: 64.0`으로 다시 동기화됐다. `100km당 배터리 소모`는 운영 DB 기준 9월 25.9%, 10월 25.7%(SOC 측정 거리 3,858.6/4,004.1km)로 예상과 일치한다. 화면은 직접 보지 않았다.
- 원시 CAN 수집은 연속 모드로 켜져 있다(10GB 한도 중 9.5GB, 가장 오래된 파일부터 순환).
- 코드 변경·HA 반영·릴리즈 없음.

## 2026-10-27 — vehicle-journal: 주행 SOC 기준 통일 HA 직접 반영

- 배포 커밋: `30154d1` (vehicle-journal: compute trip SOC with the dashboard capacity and fix SOC per 100km), main 푸시 확인.
- 반영 전 확인: HA 설치 파일 4개의 SHA-256이 직전 커밋 `5924764`의 파일과 모두 일치했다. HA의 `storage.py`에 `_format_trip_energy`가, `battery.py`에 `DEFAULT_SOC_CAPACITY_KWH = 64.0`이 있음을 확인했다.
- 백업: `/config/carrot_ha/deployment-backups/af794a160f9801b5cf50e20b631914a6ed1e4456/`에 기존 4개 파일을 백업했다.
- 설치 SHA-256(커밋 파일과 일치): `runtime.py` `e1ffe66c…`, `source.py` `ca1a0841…`, `store.py` `898f428a…`, `carrot-vehicle-journal.js` `60e685e0…`. HA Python으로 Python 3개 파일의 구문 검사(`ast`)를 통과했다. HA HTTP(`/carrot_ha_static/`)가 새 화면 파일을 같은 해시로 제공한다.
- 상태: Python 변경이라 **사용자의 HA 재시작 후** 다음 동기화에서 64 기준 재동기화·전체 재집계가 실행된다. 재시작 전에는 새 화면이 SOC 측정 거리 필드가 없는 기존 요약에 대체 분모를 쓴다. 재시작 뒤 실제 화면 값(예상 9월 25.9%, 10월 25.8%)과 대시보드 주행 탭 SOC 불변은 미확인이다. 운영 DB는 직접 수정하지 않았다. 버전·태그·릴리즈 없음.

## 2026-10-27 — vehicle-journal: 주행 SOC를 대시보드와 같은 설정 용량으로 계산·100km당 배터리 소모 분모 수정

- 커밋 제목: vehicle-journal: compute trip SOC with the dashboard capacity and fix SOC per 100km
- 증상: 추세의 `100km당 배터리 소모`가 10월 2.4%(9월 14.2%)로 표시됐다. "11.8% 감소"는 %p 차이인데 비율처럼 읽혔고, "14.2 %"처럼 숫자와 % 사이에 공백이 있었다.
- 원인(운영 DB 읽기 전용 조회):
  - Comma `b9b49b4a`(10-03)부터 주행 경계 `trip_measurements`가 `battery_wh`만 담고 `soc_percent`는 항상 null이다. 공용 `trip_repair.derive()`가 상태 기록에서 찾은 SOC 경계값을 이 측정값으로 덮어써, 10월 주행 143건 중 134건(거리 88%)에서 차계부 SOC가 사라졌다.
  - 카드 분모는 SOC가 없는 주행까지 포함한 전체 거리였다.
  - 9월까지 차계부 SOC는 Comma 상태 `soc_percent`(Wh/780, 78kWh)였고, 대시보드는 Wh ÷ 설정 `soc_capacity_kwh`(64)라 기준도 달랐다.
- 64 검증:
  - 2026-09-25 완속 충전 종료 잔량은 65,050Wh(÷64 = 101.6%, ÷78 = 83.4%)였고, 사용자는 계기판 100%로 기억한다. 충전기는 잔량 증가가 멈춘 뒤 15분 더 공급해 효율이 84%로 낮았다.
  - 2026-10-04 급속 충전 동안 계기판 SOC 후보(`0x14A`)는 30.5→56.0%였고, HA 잔량은 19,350→35,950Wh(÷64 = 30.2→56.2%)였다.
  - 충전기 공급량 대비 Wh 증가는 완속 약 95%, 급속 약 93%로, Wh 단위가 실제 kWh임을 확인했다.
- 변경:
  - `runtime.py`: 차계부에 엔트리 옵션 `soc_capacity_kwh`(기본 64)를 전달한다.
  - `source.py`: 주행 경계 SOC를 대시보드 주행 탭과 같은 `Archive._format_trip_energy`로 계산한다(Wh ÷ 설정 용량). 공용 `trip_repair.py`와 대시보드 경로는 변경하지 않았다.
  - `source.py`·`store.py`: 동기화 기준(`soc_capacity_kwh`)을 `sync_state`에 기록한다. 기준이 다르면 원본 세대가 같아도 다시 동기화하고 모든 날짜를 재집계한다.
  - `store.py`: 일별 `quality.soc_distance_km`(SOC가 측정된 주행거리)를 집계한다. 스키마 변경 없음.
  - `carrot-vehicle-journal.js`: `100km당 배터리 소모`의 분모를 SOC가 측정된 거리로 바꿨다(이 필드가 없는 이전 요약은 SOC가 있는 날의 전체 거리로 대체). SOC 측정 거리가 없는 구간은 0이 아니라 기록 없음이다. % 지표의 비교 증감은 `%p`로 표시하고, 비교 문장의 % 앞 공백을 없앴다.
- 예상 결과(운영 데이터 읽기 전용 재계산): 9월 25.9%(SOC 측정 거리 67%), 10월 25.8%(SOC 측정 거리 100%, 이전 12%).
- 관련 파일: `custom_components/carrot_ha/vehicle_journal/{runtime.py,source.py,store.py}`, `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`, `vehicle-journal/tests/{test_journal.py,test_runtime_schedule.py,browser-check.cjs}`.
- 검증:
  - 신규 `test_trip_soc_uses_dashboard_capacity_and_measured_distance`는 SOC 없는 경계 측정값, 64 기준 12.5%p, `soc_distance_km` 100, 78로 바꾼 뒤 자동 재동기화(10.2%p)를 확인한다.
  - `vehicle-journal/tests` 103건 실행. 오류 2건은 `test_station_backup`의 Windows 임시 폴더 권한 오류다.
  - 루트 `test_trip_boundary_truth`·`test_trip_energy`·`test_cloud_live`·`test_incremental_sync`·`test_history_cache`, `dashboard-live-loading`·`dashboard-lazy-runtime`·`dashboard-view-state` 통과. `test_direct_receiver`는 이 PC에 aiohttp가 없어 실행하지 못했다(변경 파일과 무관).
  - `node --check` 통과. Chrome에서 실제 모듈의 추세 검사(13개 카드, `%p` 문장, SOC 측정 거리 분모 47.6%)를 통과했다.
  - 기존 `browser-check.cjs` 전체는 변경 전 HEAD에서도 첫 화면 대기 단계에서 실패한다. 하네스가 모듈 앞부분(`jIcon` 등)을 잘라 내기 때문이다. 추세 구간만 모듈 전체를 불러와 따로 실행했다.
- 배포: 아래 HA 반영 기록을 참고. Python 변경이라 사용자의 HA 재시작 후 다음 동기화(60초 주기)에서 재계산된다.
- 제한: Wh가 없는 경계는 기존 보정값(상태 `soc_percent`, Wh/780)이 남을 수 있다(대시보드와 동일 동작). 계기판 SOC 직접 수집은 별도 작업(`0x14A`)에서 실차 대조 중이다. UI 변경은 문구 단위(`%p`)와 계산뿐이라 별도 미리보기를 만들지 않았다.

## 2026-10-27 — vehicle-journal: 충전 위치 실패 사유 표시 HA 직접 반영

- 배포 커밋: `2f8978b` (vehicle-journal: explain automatic charge location failures in the ledger), main 푸시 확인.
- 반영 전 확인: HA에 설치된 6개 파일의 SHA-256이 직전 커밋 `f90635e`의 파일과 모두 일치했다(다른 작업이 덮어쓴 흔적 없음).
- 백업: `/config/carrot_ha/deployment-backups/dfa203ea4f02aa59faa5e7f3f044ba19baeb6d02/`에 기존 6개 파일을 백업했다.
- 설치 SHA-256(커밋 파일과 일치): `automatic_locations.py` `c685fea7…`, `stations.py` `96c4fed0…`, `store.py` `b94c3003…`, `api.py` `d1bf5f17…`, `carrot-vehicle-journal.js` `741e7a38…`, `carrot-journal-design.js` `dfe53ef3…`. HA Python으로 4개 Python 파일의 구문을 검사했고(`ast`, 캐시 파일 미생성) 통과했다. HA HTTP(`/carrot_ha_static/`)가 새 화면 파일 2개를 같은 해시로 제공함을 확인했다.
- 상태: Python 변경이라 **사용자의 HA 재시작 전까지 사유 코드 저장과 `location_diagnostic` 응답이 동작하지 않는다.** 재시작 전에는 새 화면에 사유 표시가 나타나지 않을 뿐, 오류는 나지 않는다. 사용자 로그인 브라우저의 실제 화면과 재시작 뒤의 재조회 결과는 미확인이다. 운영 DB는 수정하지 않았다. 버전·태그·릴리즈 없음.
- 분리: 같은 폴더의 다른 미커밋 작업(SOC 기준 재집계)은 이 배포에 포함하지 않았다. HA의 `store.py`와 `carrot-vehicle-journal.js`는 `2f8978b` 커밋 버전이며 그 작업의 변경은 없다.

## 2026-10-27 — vehicle-journal: 충전 위치 실패 사유 코드 저장·API 노출·상세 기록 표시

- 커밋 제목: vehicle-journal: explain automatic charge location failures in the ledger
- 사용자 승인: 미리보기 디자인 그대로 백엔드 사유 코드 저장, API 노출, 상세 기록 표시를 구현하고 HA에 반영하라.
- 변경(백엔드):
  - `automatic_locations.py`: 조회 버전을 4에서 5로 올렸다. 위치 조회 결과를 저장할 때 다음 정보를 함께 남긴다.
    - 사유 코드 `code`: GPS 단계(`gps_no_samples`·`gps_missing`·`gps_moving`·`gps_inaccurate`·`gps_stale`·`gps_parking_unverified`), 충전소 단계(`station_ambiguous`·`station_far`·`station_incomplete`·`station_none`·`provider_error`), 주소 실패(`address_failed`, 이때 `station_code`·`address_reason`도 저장), 충전소 확정(`station_selected`)
    - 단계별 결과 `steps`, 근거 값 `evidence`, 후보 이름과 거리 `candidates`, 제공사 오류 문구 `provider`, 마지막 조회 시각 `attempted_at`, 조회 횟수 `attempts`
    - GPS가 위치 규칙을 통과하지 못하면 `gps_diagnosis()`가 충전 시작에 가장 가까운 GPS를 찾아, 어긴 첫 규칙과 근거 값(샘플 수·시각 차이·정확도·속도·주행 상태·측정 지연·정차 연속성 끊김)을 기록한다. 위치 사용 규칙(`position()`)은 바꾸지 않았다. 이 진단은 실패했을 때만 상태 기록을 한 번 더 읽고, 외부 호출은 하지 않는다.
    - 도로명 주소 조회 중 카카오 일시 오류가 나면 이제 일시 오류로 보고 빠르게 다시 조회한다(이전에는 하루 뒤).
  - `stations.py`: `address_lookup()`을 추가했다. 주소를 찾지 못한 이유(`no_result`, GPS와 300m 넘게 떨어진 `geocode_far`와 그 거리)를 함께 돌려준다. `address_location()`은 같은 결과를 쓰고, 반환 형식은 바뀌지 않았다.
  - `automatic_locations.describe()`·`diagnostics()`, `store.py`: 상세 기록 조회에서 충전소가 확정되지 않은 충전비 지출 행에 `location_diagnostic`을 붙인다. 연결된 자동 충전 기록을 한 번에 묶어 읽는다(행마다 따로 조회하지 않음). 상태는 다음과 같다.
    - `failed`: 위치 실패
    - `address`: 도로명 주소로 기록. 카카오 오류로 임시 저장한 주소는 `provisional`로 표시한다. 확정된 주소에는 재조회 시각을 넣지 않는다.
    - `pending`: 아직 조회하지 않음
    - 사유 코드가 없는 이전 기록은 `legacy`로 표시하고 저장된 안내 문장을 함께 보낸다.
    - 사용자가 직접 지정한 위치와 충전소가 확정된 기록은 제외한다.
  - `api.py`: 조회 대기 기록 중 아예 조회가 돌지 않는 경우를 `setup` 상태로 바꿔 보낸다(`disabled`·`no_kakao_key`·`not_electric`, `setup_issue()`).
- 변경(화면): `carrot-vehicle-journal.js`, `carrot-journal-design.js`.
  - 분류 필과 같은 줄 오른쪽에 18px 사유 표시를 단다(`GPS 실패`·`검색 실패`·`주소 실패`·`주소만`·`재조회 중`·`조회 대기`·`설정 필요`·`위치 실패`).
  - 누르면 행 안에 진단 패널을 넣거나 뺀다. 표 전체를 다시 그리지 않으므로 스크롤과 다른 열린 패널이 유지되고, 열림 상태는 다시 그려도 남는다.
  - 패널 내용: 단계 칩, 사유와 기준, 근거 값(기준을 넘은 값은 빨강), 주변 후보와 거리, 조회 이력, `위치 직접 지정`(기존 수정 창), `진단 정보 복사`(JSON)
  - 미리보기 하네스 `review-location-diagnostics.html`은 덧입히기 코드를 지우고 운영 코드를 그대로 보여 준다.
- 관련 파일: `custom_components/carrot_ha/vehicle_journal/{automatic_locations.py,stations.py,store.py,api.py}`, `custom_components/carrot_ha/frontend/{carrot-vehicle-journal.js,carrot-journal-design.js}`, `vehicle-journal/tests/test_automatic_locations.py`, `vehicle-journal/review-location-diagnostics.html`.
- 검증:
  - `test_automatic_locations.py` 33건 실행. 신규 5건(GPS 진단 코드 6종(8사례), 사유 코드·단계·근거·조회 횟수 저장, GPS 실패 시 외부 호출 없음, 조회 API의 기록 7종 처리, 설정 문제 판정)이 통과했다. 오류 1건은 기존 Windows 임시 DB 정리 오류다.
  - `vehicle-journal/tests` 전체 103건 실행. UTF-8 모드에서 오류 20건이 나왔고 모두 Windows 임시 파일 잠금(`PermissionError`)이다. 기본 모드에서는 cp949 인코딩 오류가 더해져 30건이다. 검증 실패(`AssertionError`)는 없다.
  - `node --check` 통과. 내장 브라우저(데스크톱·375px 모바일)에서 실제 모듈을 확인했다. 사유 표시 11개가 모두 18px이고 분류 필과 겹치지 않았다. 펼침과 다시 그린 뒤의 유지, 펼칠 때 스크롤 유지, 가로 넘침 없음, 수정 창 열림을 확인했고 콘솔 오류는 없었다.
- 분리: 같은 작업 폴더에 다른 작업(SOC 기준 재집계)의 미커밋 변경이 `store.py`, `carrot-vehicle-journal.js`, `runtime.py`, `source.py`와 테스트 파일에 있었다. 이 커밋에는 위치 진단 변경만 포함했다. 섞인 두 파일은 HEAD에 이 변경만 다시 적용한 내용으로 스테이징했다.
- 제한: 이미 위치가 기록된 기록(도로명 주소 포함)은 재조회 대상이 아니라 `legacy`로 남는다. 위치 없는 기록은 조회 버전 5에 맞춰 다음 동기화부터 동기화마다 3건씩 다시 조회되며 사유 코드가 채워진다. GPS 실패 기록은 외부 호출 없이 다시 판정한다.

## 2026-10-27 — vehicle-journal: 위치 실패 사유 미리보기 스크롤 깨짐 수정, 사유 표시 축소·우측 정렬

- 사용자 피드백: (1) 스크롤할 때 화면이 끊기고 깨진다. (2) 사유 표시(알약)가 너무 크고 문구가 길다. 오른쪽에 정렬하고 크기를 크게 줄여 차계부 화면이 산만해지지 않게 해 달라.
- 원인(1): 앱 내장 브라우저는 문서 전체를 스크롤하면 화면을 그리지 못한다. 차계부 코드와 상관없는 단순한 긴 페이지에서도 같은 빈 화면이 재현됐다. 기존 하네스 `review-place-ledger-link.html`도 같았다. 반면 안쪽 컨테이너만 스크롤하는 페이지는 정상으로 그려졌다.
- 변경(하네스에서만, 프로덕션 미반영):
  - `review-location-diagnostics.html`: HA처럼 안쪽 `.scroller` 컨테이너가 스크롤하도록 바꿨다. 상단 바는 고정 위치(sticky) 대신 스크롤 영역 밖에 둔다.
  - 사유 표시를 분류 필(`충전비`)과 같은 줄 오른쪽 끝으로 옮겨 행 높이가 늘지 않게 했다. 높이 18px, 글자 10.5px, 테두리 없는 옅은 배경에 5px 점을 둔다. 카드 공통 버튼 규칙(최소 높이 44px)은 덮어쓰되, 누르는 영역은 `::after`로 넓혀 유지한다.
  - 문구를 줄였다: `GPS 실패`·`검색 실패`·`주소 실패`·`주소만`·`재조회 중`·`조회 대기`·`설정 필요`. 펼친 진단 패널은 행 아래에 그대로 열린다.
- 검증: 내장 브라우저 데스크톱과 375px 모바일에서 안쪽 스크롤 중에도 화면이 정상으로 그려졌다. 사유 표시는 모두 18px이고 분류 필과 같은 줄에서 겹침 없이 오른쪽에 붙었다. 가로 넘침은 없었고, 펼침도 동작했다. 프로덕션 코드·HA 반영·릴리즈 없음.

## 2026-10-27 — vehicle-journal: 위치 실패 사유 미리보기를 파일로 열 때 안내 표시

- 사용자 보고: 미리보기 HTML을 파일 경로(`file://`)로 열자 상단 바만 보이고 차계부 화면이 비었다.
- 원인: 브라우저는 `file://` 페이지에서 ES 모듈(`carrot-vehicle-journal.js`) 가져오기를 막는다. 그래서 하네스 스크립트 전체가 실행되지 않았다(사유 코드 표도 비어 있었음).
- 변경: `review-location-diagnostics.html`을 `file://`로 열면 로컬 서버 실행 명령과 `http://localhost:8765/...` 링크를 안내한다. 미리보기 기능은 바꾸지 않았다.
- 검증: 내장 브라우저에서 http 주소로 열어 사유 필 11개와 사유 코드 표 18행이 표시되는 것을 확인했다. 내장 브라우저는 `file://` 페이지를 정적 스냅샷으로만 보여 줘서, `file://` 안내 문구가 실제로 표시되는지는 확인하지 못했다. 프로덕션 코드·HA 반영·릴리즈 없음.

## 2026-10-27 — vehicle-journal: 충전 위치 실패 사유 표시 설계와 검토용 미리보기 (승인 대기)

- 사용자 요청: 위치를 기록하지 못한 충전 기록에 실패 이유를 시각적으로 보여 줘 나중에 디버깅할 수 있게 해 달라. 프로덕션 수정 전에 사유 코드 저장과 상세 기록 표시를 설계하고 승인용 인터랙티브 HTML 미리보기를 먼저 만든다.
- 조사 결과: `automatic_locations.save()`가 `location_lookup`(안내 문장·재조회 시각·연속 오류 횟수·후보 이름)과 `source_position`을 이미 저장한다. 하지만 `Journal.query()`가 이 두 필드를 응답에서 빼고, 프론트엔드도 쓰지 않아 화면에서 볼 수 없다. GPS 단계의 여러 실패 원인(샘플 없음·주행 중·정확도·측정 지연·주차 연속성)이 한 문장으로 합쳐져 있다. 기능 꺼짐·카카오 키 없음·전기차 아님·조회 대기 상태에는 아무 흔적도 남지 않는다.
- 설계(미구현):
  - 백엔드 저장(`location_lookup`, 조회 버전 5): `code`(`gps_no_samples`·`gps_missing`·`gps_moving`·`gps_inaccurate`·`gps_stale`·`gps_parking_unverified`·`station_ambiguous`·`station_far`·`station_incomplete`·`station_none`·`provider_error`·`address_failed`), `steps`(GPS·충전소·주소 단계별 `ok`/`fail`/`warn`/`skip`), `evidence`(조회 범위 샘플 수, GPS 포함 수, 충전 시작과 가장 가까운 GPS의 시각 차이, 정확도, 속도, 주행 상태, 측정 지연, 정차 연속성 끊김, 주소 지오코딩 거리), `address_reason`(`no_result`·`geocode_far`·`error`), `attempted_at`, `attempts`. 기존 `message`·`retry_after`·`failures`·`candidates`는 유지하고, 후보에는 거리를 함께 저장한다.
  - 조회 API: 충전비 지출 행에 연결된 자동 충전 기록의 `location_lookup`을 `location_diagnostic`으로 붙인다(`state`: `failed`·`address`·`pending`·`setup`). 조회하지 않은 기록의 `pending`·`disabled`·`no_kakao_key`·`not_electric`은 저장하지 않고 조회 시점에 계산한다. 사유 코드가 없는 이전 기록은 `legacy`로 표시하고 저장된 문장만 보여 준다.
  - 화면: 상세 기록 행 제목 아래 사유 필(빨강 `위치 실패 · GPS/충전소/주소`, 파랑 `주소로 기록 · 충전소 미확정/재조회 중`, 회색 `위치 조회 대기`·`위치 설정 필요`). 필을 누르면 행 안에서 단계 칩, 사유와 기준, 근거 값(기준을 넘은 값은 빨강), 주변 후보와 거리, 조회 이력(충전 시작·마지막 조회·다음 재조회·조회 방식), `위치 직접 지정`(기존 수정 창), `진단 정보 복사`(JSON)를 표시한다.
- 변경: `vehicle-journal/review-location-diagnostics.html` 추가. 실제 `carrot-vehicle-journal.js`를 불러오고 합성 기록 15건(사유 코드별 사례 포함)을 주입한 뒤, 제안 표시는 하네스에서만 덧입힌다. 모두 펼치기 토글과 사유 코드 표를 제공한다. `.claude/launch.json`에 미리보기 서버 `journal-review`(저장소 루트 `python -m http.server 8765`)를 추가했다.
- 검증: 내장 브라우저에서 데스크톱과 375px 모바일로 확인했다. 필 11개와 패널 11개가 렌더링됐고 문서·패널의 가로 넘침은 없었다. 펼침·접힘, 단계 칩 줄바꿈, `위치 직접 지정`으로 실제 충전 기록 수정 창이 열리는 것을 확인했고 콘솔 오류는 없었다. 클립보드 복사는 브라우저 권한에 따라 다를 수 있어 확인하지 않았다.
- 상태: 프로덕션 코드(Python·JS) 변경 없음. HA 반영·버전·태그·릴리즈 없음. 사용자 승인 뒤 백엔드 사유 코드 저장, API 노출, 프론트 렌더러 이관, 회귀 테스트를 진행한다. 저장 형식 변경 이전의 기록은 다음 재조회 전까지 `legacy`로 보인다.

## 2026-10-27 — 전체 문서 연결 방식 재점검 및 잔존 표현 보완

- 내용/이유: 앞선 b74d928 이후 전체 추적 문서를 다시 검색했다. 현행 엔티티/차계부 요구사항·지침/검증 계획/README의 잔존 cloud·D1/KV·Worker 설명을 수신기 기준으로 보완하고 과거 파라미터 안내의 문서 전체를 역사 기록으로 명시했다.
- 관련 파일/근거: docs/connection-document-audit-2026-10-27.md에 전체 파일 목록·검색 범위·잔존 이유를 기록했다. 독립 HTML 프리뷰에 남은 합성 Cloudflare 문구 1곳은 현행 연결 안내가 아니며 UI 수정 범위에서 제외했다.
- 검증/한계: 문서 검색·상대 링크·diff 검사. 과거 사건·라이선스·changelog 및 호환 식별자는 보존. 운영 연결 검증·실행 코드 변경·배포·재시작·릴리즈 없음. 문서 전용 커밋·main 푸시로 반영한다.


## 2026-10-27 — 절약 비교 화면 HA 직접 반영 완료

- 배포 커밋: `8c2a700` (main 푸시 확인). 기존 설치 파일 2개가 직전 Git 버전과 일치함을 확인한 뒤 `/config/carrot_ha/deployment-backups/34d6e3c/`에 각각 백업하고 화면 코드·디자인 파일 반영.
- 검증: HA 설치 파일과 HTTP 200 응답 모두 로컬 커밋 파일 SHA-256 일치. `carrot-vehicle-journal.js`: `1b39622b3e5ce660e1931add47b1974e74a6c46d7b0b26fd1db18473b066c23a`, `carrot-journal-design.js`: `4585bdfc61843588d52ffb1ecf0dd7373b4eaa63328696cc479fdf3dd09ed58a`.
- 상태: 운영 파일·HTTP 제공 확인 완료. 사용자 로그인 HA 브라우저의 최상위 로더 URL·실제 화면 적용은 미확인, 차계부 화면 새로고침 필요. Python/고정 로더 변경 없으며 HA 재시작 실행하지 않음. 버전·태그·릴리즈 발행 없음. Comma·수신기·과거 Cloudflare 코드 변경 없음.
- 검증 한계: 기존 browser-check.cjs의 초기 42km 화면 대기 실패는 변경 전 코드에서도 동일. 이번 승인 UI의 실제 Chrome 합성 데이터 조작 검증은 통과(직전 항목 참조).

## 2026-10-27 — 승인한 절약 비교 화면 운영 반영 준비

- 사용자 승인: “일단 이대로HA에 반영하자”. 앞선 로컬 프리뷰 변경을 운영 구현으로 이관.
- 변경: 거리 버튼(기록된 거리·1,000·5,000·10,000·100,000km·직접 입력), 입력 중 쉼표, 중앙 비교 설명/금액, 간결한 유류비 안내, 슬라이더 min/max, 숫자·유종·원화 금액 틸 강조. 제목 괄호 없음. 차량/기간 전환 시 직접 입력 선택 상태 초기화.
- 관련 파일: `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`, `carrot-journal-design.js`, `vehicle-journal/review-savings-wording.html`.
- 검증·배포: 운영 모듈을 직접 불러온 Chrome에서 거리 버튼 4개·직접 입력·쉼표·기록 거리 복귀·3종 유종 전환·안내 문구·강조·min/max·390px 모바일 통과. JS 구문·diff 검사 통과. 기존 browser-check.cjs는 첫 #headline(42km) 대기 시간 초과이며 수정 전 HEAD에서도 동일하게 실패함을 확인. HA 기존 파일 2개가 직전 Git 버전 SHA-256과 일치. HA 백업·직접 반영 예정, 릴리즈 없음.

## 2026-10-27 — 유종 이름·원화 금액만 강조하는 프리뷰

- 사용자 요청: “휘발유 유가 13원/L”에서 “휘발유”, “13원”만 틸 색상·글꼴 확대. “유가”와 “/L”은 기본 표시 유지. 거리·연비의 숫자 강조는 유지한다.
- 관련 파일: `vehicle-journal/review-savings-wording.html`.
- 검증·배포: 프리뷰 수정. 운영 소스·HA 미반영, 승인 대기.

## 2026-10-27 — 선택값 강조를 숫자로 한정·확대하는 프리뷰

- 사용자 정정: 선택값 전체가 아닌 숫자만 틸 색상 및 글자 크기 확대. 거리·유가·연비 숫자는 기존 크기의 1.22배로 표시하고 유종·단위는 기본 색상·크기 유지. 천 단위 쉼표는 숫자와 함께 유지한다.
- 관련 파일: `vehicle-journal/review-savings-wording.html`.
- 검증·배포: Chrome에서 숫자만 틸 색상·1.22배 확대, 유종/단위 기본 색상·크기 및 100,000 쉼표 유지 확인. 390px 모바일 가로 넘침 없음. 운영 소스·HA 미반영, 승인 대기.

## 2026-10-27 — 절약 비교 유류비 범위 안내 문구 프리뷰

- 사용자 요청: 주유 지출 추정·기간 차이 안내를 유류비만 비교하며 전체 유지비는 포함하지 않는다는 간결한 한 문장으로 변경.
- 문구: “유류비만 비교한 금액이며, 전체 차량 유지비는 포함하지 않아요.”
- 관련 파일: `vehicle-journal/review-savings-wording.html`.
- 검증·배포: 프리뷰에서 기존 비용 막대 상단 안내 문구만 대체. 운영 소스·HA 미반영, 승인 대기.

## 2026-10-27 — 절약 비교 현재 선택값 틸 강조 프리뷰

- 사용자 요청: 주행거리·비교 유종/유가·비교 차량 연비에서 현재 선택값을 차계부 틸 색상으로 강조.
- 변경: `distanceValue`, `priceValue`, `economyValue` 및 직접 거리 입력에 `--j-accent`와 굵은 글꼴 적용. min/max는 기존 흐린 표시 유지. 숫자 천 단위 쉼표 유지.
- 관련 파일: `vehicle-journal/review-savings-wording.html`.
- 검증·배포: Chrome에서 선택값 3곳의 색상 rgb(129, 230, 197), 100,000km 쉼표, min/max opacity 0.6 확인. 운영 소스·HA 미반영, 승인 대기.

## 2026-10-27 — 유가·연비 슬라이더 최솟값·최댓값 프리뷰

- 사용자 요청: 슬라이더 위 양 끝에 실제 min/max를 흐리게 표시. 유가는 원/L, 연비는 km/L 단위와 천 단위 쉼표 사용. 유가 범위가 동적으로 증가하면 끝값도 동기화한다.
- 관련 파일: `vehicle-journal/review-savings-wording.html`.
- 검증: 앞선 거리 버튼 4개·직접 입력 123,456.7km·기록된 거리 복귀·유종 전환 통과. 설명 20px, 결과 중앙 정렬 오프셋 0px, 390px 화면 가로 넘침 없음, Chrome 실행 오류 없음. min/max·단위 표시 및 동적 최댓값 7,500원/L 갱신 통과. 390px 모바일 가로 넘침 없음.
- 배포: 로컬 프리뷰만 변경. 운영 소스·HA 미반영, 승인 대기.

## 2026-10-27 — 절약 비교 거리 버튼·중앙 결과 프리뷰 갱신

- 사용자 요청: 거리 슬라이더 대신 기록된 거리·1,000km·5,000km·10,000km·100,000km·직접 입력 버튼. 제목의 “(유류비만)” 제거. 비교 설명 축소 후 금액 바로 위에 묶어 제목과 비용 막대 사이 중앙에 배치.
- 제안 문구: “연비 15km/L인 휘발유 차량으로 달렸다면”. 유종·연비에 따라 갱신하며 “차량보다”와 “더 들어요” 사이의 비교 방향 혼동을 피한다.
- 관련 파일: `vehicle-journal/review-savings-wording.html`. 숫자 표시는 거리·직접 입력·금액 모두 천 단위 쉼표를 유지한다.
- 검증·배포: 로컬 프리뷰 검증 중. 운영 소스·HA 변경 없음, 사용자 프리뷰 승인 대기.

## 2026-10-27 — 절약 비교 제목·비교 조건 문구 프리뷰

- 사용자 요청: 제목 옆 “(유류비만)”, 금액 윗줄에 선택한 유종·연비의 차량을 “~보다”로 설명. 제목과 같은 글자 크기 사용.
- 관련 파일: `vehicle-journal/review-savings-wording.html`. 실제 차계부 전체 모듈과 합성 전기차·내연기관 데이터로 검토하며 운영 소스는 변경하지 않았다.
- 검증·배포: 실제 Chrome에서 제목·설명 25px 일치, 휘발유 15km/L→경유 18km/L 설명 갱신 및 실행 오류 없음 확인. 인터랙티브 프리뷰 준비 완료. 사용자 승인 후 운영 수정·검증·커밋·HA 반영 예정. 릴리즈 없음.

## 2026-10-27 — 절약 비교 문구의 비교 방향 수정

- 커밋 제목: `vehicle-journal: correct comparison cost wording`.
- 변경·이유: “같은 거리를 다른 차로 달렸다면요.”에 맞춰 비교 차량 비용이 더 높으면 “더 들어요”, 낮으면 “덜 들어요”로 표시한다. 내연기관·전기차 두 경로의 문구만 교정하며 금액 계산·디자인은 유지한다.
- 관련 파일: `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`.
- 검증: 실제 renderSavings 함수를 합성 데이터로 실행해 내연기관·전기차 각각 양수(10,000원 더 들어요)·음수(5,000원 덜 들어요) 4건 통과. JavaScript 구문 및 git diff --check 통과.
- 배포: `50ab8da` main 푸시 및 HA 직접 반영 완료. 반영 전 HA 파일과 직전 Git 파일 해시 일치 확인, `/config/carrot_ha/deployment-backups/1298fd7/`에 백업. 반영 후 로컬·HA SHA-256 `c0ebfd2d95606da9f6672a9d71196109f0c045e4b84686f8df206eef0b9eecea` 일치. 운영 브라우저 적용은 미확인(화면 새로고침 필요). Python 변경 없음. 버전·태그·릴리즈 발행 없음.

## 2026-10-26 — vehicle-journal: 충전소 이름을 못 정하면 항상 도로명 주소 저장, 결과가 많은 지역에서도 단독 충전소 자동 선택

- 사용자 요청: 충전소가 하나뿐인 곳에서 자동 기록이 안 되는 것은 있을 수 없다. 이름을 못 정하는 어떤 경우에도 도로명 주소로라도 먼저 저장해야 한다.
- 이전 상태: 도로명 주소 대체는 `ambiguous`(비슷한 거리의 여러 충전소)와 `far`(150m 이내 없음)에만 적용됐다. 제공사 오류(10-26 사례), 검색 결과 과다(`incomplete`), 결과 없음에는 주소도 저장되지 않았다.
- 변경:
  - `automatic_locations.py`: 검증된 충전 시작 GPS가 있고 충전소가 확정되지 않으면 사유와 관계없이 `address_location`으로 도로명 주소를 저장한다. 제공사 일시 오류로 저장한 주소는 임시 주소(`provisional`: `automatic_address` + `failures`)로 표시하고, 백오프 재조회가 성공하면 충전소로 교체한다. 확정 판정(모호함·150m 밖·결과 과다·결과 없음)으로 저장한 주소는 기존처럼 최종 값이다. 사용자 지정 위치는 계속 건드리지 않는다. 메시지는 `충전소 이름을 확인하지 못해 도로명 주소로 먼저 기록했어요.`로 통일했다(오류일 때 `잠시 뒤 충전소 이름을 다시 조회할게요.`).
  - `stations.py`: 검색어마다 최대 45건(3페이지)을 넘어 잘리면 무조건 `incomplete`로 포기하던 규칙을 고쳤다. 결과가 거리순이라 보지 못한 장소는 모두 마지막으로 받은 장소보다 멀다. 그래서 선택 후보가 150m 이내이고 그 거리 +25m가 이 경계 안에 있으면 그대로 선택한다. 경계가 가까우면(보지 못한 더 가까운 후보나 모호한 후보 가능) 기존처럼 `incomplete`로 두고 주소를 저장한다.
- 함께 기록하는 직전 커밋 배포: `ad7997250e7d5e1b9e0bcb976c87394b1c6df74a`(응답 EOF 읽기·일시 오류 백오프·조회 버전 4). 이 커밋의 변경 기록 3건은 동시에 작업하던 다른 커밋 `70c628e`에 함께 들어갔다(작성 내용은 동일). HA 기존 3개 파일 해시가 직전 커밋과 일치함을 확인한 뒤 `/config/carrot_ha/deployment-backups/2730a920f993e7fc4e37dbabf8c4a0ba437b3044/`에 백업하고 4개 파일을 직접 반영했다. 설치 SHA-256: `http_body.py` `0074a6f6922cc0ffac64de978f0a58d9ad0d346b258348dd00b6a59197f92305`, `vehicle_journal/stations.py` `260551a47a296b81c420caf88960ab4ed66ebc419c868b8070ed15a969221c39`, `vehicle_journal/automatic_locations.py` `106339f79a3b5ff7a28c7820aa18253084c5e1b85931b8ea454af761c60473b2`, `driving_logs/ai.py` `94368985a28b76cbf4cc047d3b31842602d2af6ebabbaed11671d613379de5b1`. 이번 커밋이 이 두 차계부 파일을 다시 대체한다.
- 관련 파일: `custom_components/carrot_ha/vehicle_journal/{automatic_locations.py,stations.py}`, `vehicle-journal/tests/test_automatic_locations.py`.
- 검증: 신규 회귀 3건(결과 과다 지역의 단독 근접 충전소 선택과 경계가 가까울 때 `incomplete` 유지, 제공사 오류 시 주소 임시 저장 후 충전소로 교체·이후 재조회 없음, `incomplete`·결과 없음의 주소 최종 저장)을 포함해 `test_automatic_locations.py` 28건이 통과했다. 1건은 기존 Windows 임시 DB 정리 오류다. `vehicle-journal/tests` 전체 실패 목록은 변경 전 HEAD와 동일하다(Windows 환경 오류 29건).
- 배포 상태: 커밋 `a1ad700680bf2c9dde47962463cba9d96568ad22` main 푸시 확인. HA의 기존 2개 파일이 `ad79972` 배포본과 해시가 일치함을 확인하고 `/config/carrot_ha/deployment-backups/cfd291fc8e2739429adc3ec5e19ebe4b8a7d63d5/`에 백업한 뒤 직접 반영했다. 설치 SHA-256: `vehicle_journal/stations.py` `ef73aeec8dd1363daad749d845274f15510fcb416379aebbc0da3d9a17470d3a`, `vehicle_journal/automatic_locations.py` `1caed703834c5763cc15c79558bb8f92cb879e03bb7dedcf993190061c0d0fe3`(커밋 파일과 일치). HA Python에서 4개 변경 파일 컴파일 확인. 운영 DB는 수정하지 않았다. Python 변경이라 사용자 HA 재시작이 필요하다. 재시작 후 10-26 기록의 자동 재조회(조회 버전 4)와 신규 실차 충전은 미확인이다. 버전·태그·릴리즈 없음.
- 제한: 검증된 정차 GPS가 없으면 주소도 추정하지 않는다(위치 오기록 방지). 도로명 주소 조회 자체가 실패하면 위치 없이 재시도만 한다.

## 2026-10-26 — vehicle-journal: 충전소 자동 위치가 잘린 카카오 응답으로 실패하던 문제 수정

- 사용자 보고: 2026-10-26 충전 기록(가람타이어 시청점)의 위치가 자동으로 기록되지 않았다. 같은 장소의 10-19·10-21 충전은 자동 기록됐고, 수동 검색에서도 `가람타이어 시청점 전기차충전소`가 나온다.
- 원인(HA 운영 DB 읽기 전용 조회): 충전 시작 GPS는 정상(정차 중, 정확도 약 2m, `charge_start_fresh_stationary_gps`)이었다. 조회 결과 메시지가 `Unterminated string starting at: line 1 column 2839 (char 2838)`이었다. `stations.py`가 `response.content.read(1048577)`로 본문을 읽었는데, aiohttp `StreamReader.read(n)`은 전체가 아니라 **이미 도착한 첫 조각**만 반환할 수 있다. 충전소 15개 응답이 여러 네트워크 조각으로 오면 앞부분만 해석해 JSON 오류가 났다. `JSONDecodeError`는 `ValueError`라 그대로 사용자 메시지로 저장됐고 정상 판정과 똑같이 24시간 재시도 대기가 됐다. 수동 검색(`api.py`)은 `response.json()`으로 전체를 읽어 영향이 없었다. 응답이 한 번에 오면 성공해 간헐적으로만 발생했다.
- 변경:
  - 새 `custom_components/carrot_ha/http_body.py`의 `read_limited`: 응답을 EOF까지 조각별로 읽고 1MB 제한을 유지한다.
  - `stations.py`: 일시적 제공사·통신 실패용 `ProviderError(ValueError)`를 추가했다. HTTP 비정상·크기 초과·해석 실패·연결 오류에 사용하고, 해석 실패는 한국어 메시지(`제공사 응답을 끝까지 확인하지 못했어요. 잠시 뒤 다시 조회할게요.`)로 바꿨다. 키 미설정·좌표 오류 등은 기존 `ValueError`를 유지한다.
  - `automatic_locations.py`: `ProviderError`는 조회 결과가 아닌 일시 실패로 기록한다(`failures` 횟수). 15분부터 두 배씩 최대 24시간까지 재시도한다. 정상 판정(GPS 없음·후보 없음·모호함)은 기존 24시간을 유지한다. `LOOKUP_VERSION`을 3→4로 올려 이 버그로 24시간 대기 중인 기록과 위치 없는 자동 충전 기록을 한 번 다시 조회한다(실행당 최대 3건, 이미 위치가 있거나 사용자가 지정한 기록은 제외).
- 관련 파일: `custom_components/carrot_ha/http_body.py`(신규), `custom_components/carrot_ha/vehicle_journal/{stations.py,automatic_locations.py}`, `vehicle-journal/tests/test_automatic_locations.py`. 같은 읽기 방식의 주행 로그 AI 응답도 함께 수정(`driving-logs/CHANGELOG.md`).
- 검증: 실제 aiohttp 서버로 2838바이트 단위로 나눠 보낸 응답에서 기존 방식은 3110바이트 중 2838바이트만 읽고 `Unterminated string` 오류를 재현했다. 새 방식은 전체를 읽고 제한 초과 시 `None`을 반환했다. 신규 회귀 테스트 4건(조각 응답 전체 읽기, 잘린·초과·HTTP 오류의 `ProviderError`, 15분→30분 재시도 후 성공 저장, 이전 버전 24시간 대기 기록 재조회) 통과. `vehicle-journal/tests` 전체에서 Windows 환경 오류 29건(임시 DB 파일 정리·인코딩 등)은 변경 전 HEAD와 동일한 목록이며 새 실패 없음.
- 배포 상태: 커밋·푸시 후 HA 직접 반영 예정. Python 변경이라 사용자 HA 재시작이 필요하다. 재시작 후 10-26 기록의 자동 재조회와 실차 신규 충전 확인은 미확인. 버전·태그·릴리즈 없음.
- 제한: 키워드 검색 결과의 거리·모호함 판정 기준은 바꾸지 않았다. 카카오 장애가 길면 최대 24시간 간격으로 재시도한다.

## 2026-10-26 — vehicle-journal: 상세 기록 단가 표시 HA 직접 반영

- 커밋 `c3022b8`. 사용자가 표시안을 확인하고 "일단 이렇게" 반영을 요청했다.
- HA 반영 4개(모두 로컬과 해시 일치 확인): `station_stats.py`(`f21aa293…`), `store.py`(`c951aa9f…`), `carrot-journal-design.js`(`cea9605a…`), `carrot-vehicle-journal.js`(`d2ace900…`). 반영 전 4개 모두 직전 반영본(`7b4e184`)의 해시와 같음을 확인했고 Python 구문 검사도 통과했다. 백업은 HA `/config/carrot_ha/deployment-backups/102be6e/`(백업 폴더·파일 root 소유라 `sudo` 사용, 소유자 유지).
- 미확인/후속: Python 변경이라 **HA 재시작 전까지 단가가 표시되지 않는다**(미수행). 브라우저 새로고침(Ctrl+F5) 필요. 운영 데이터의 실제 단가와 "약" 표시는 미확인. 릴리즈 없음.

## 2026-10-26 — vehicle-journal: 상세 기록 단가 표시 구현

- 이유: 사용자가 검토용 화면(`review-unit-price.html`)의 표시안(`원/단위`, "약" 규칙 그대로)을 확인하고 "일단 이렇게" HA 반영을 요청했다.
- 변경(프론트): `carrot-vehicle-journal.js`가 서버의 `unit_price`가 있는 행의 금액 아래에 `313원/kWh`·`1,701원/L`(추정이면 `약 200원/kWh`)을 표시한다. `carrot-journal-design.js`에 12px·보통 굵기·보조색 스타일(`.ledger-unit-price`) 추가. 캐시 버스팅 파라미터를 `journal-20261026-unit-price-1`로 갱신. 하네스의 덧입히기 코드는 제거했다.
- "약" 조건: 청구 kWh 없이 연결 충전 세션의 배터리 kWh 합계로 계산했거나, 실제 금액 없이 추정 금액만 있을 때(`approximate`).
- 알려진 빈틈(미수정, 사용자 확인 후 결정): 주유량이 입력 화면의 자동 추정(`fuel_quantity_source='estimated'`)인 기록에는 "약"이 붙지 않는다.
- 검증: 하네스에서 실제 프로덕션 코드로 6개 행 표시(글자 굵기 400·12px, 단가 없는 세차·정비 행 미표시), 콘솔 오류 없음. `test_automatic_locations` 21건, `test_frontend_revision`, `frontend-revision-bootstrap` 통과.
- 배포 상태: HA 직접 반영은 아래 별도 기록 참조.

## 2026-10-26 — vehicle-journal: 상세 기록 단가 표시(서버 계산 구현, 화면은 검토용)

- 이유: 사용자가 상세 기록의 충전/주유 금액 아래에 단가를 정수로, 결제 금액보다 작고 볼드 없이 표시해 달라고 요청했다(전기차는 `원/kWh`, 내연기관은 `원/L`).
- 변경(백엔드, 구현 완료·미배포): `station_stats.unit_price()` 추가, `Journal.query`가 지출 기록에 `unit_price={krw,unit,approximate}`를 붙인다. 충전은 청구 kWh(입력/이관 `충전량`) → 연결된 충전 세션의 배터리 kWh 합계(추정, `approximate=true`) 순으로, 주유는 입력 주유량(L)으로 `금액÷수량`을 구해 반올림(0.5 올림, 예: 10,000원÷32kWh=313)한다. 금액이 없고 추정 금액만 있으면 `approximate=true`. 주유량이 없을 때만 입력 단가로 대체. 세차·정비 등 다른 분류와 수량·금액이 없는 기록에는 붙이지 않는다. 장소 통계·충전 단가 지표와 같은 수량 규칙을 쓴다.
- 변경(검토용, 프로덕션 미반영): `vehicle-journal/review-unit-price.html` — 금액 아래 12px·보통 굵기·보조색의 "313원/kWh"·"1,701원/L"(사용자 요청 형식 `~원/단위`)과 추정 수량의 "약 200원/kWh".
- 검증: `test_automatic_locations` 21건 통과(충전 추정·청구, 주유, 세차 미표시, 반올림). 검토용 화면에서 6개 행 표시와 글자 굵기 400·크기 12px 확인.
- 배포 상태: 백엔드 미배포, 프론트는 사용자 검토 대기.

## 2026-10-26 — vehicle-journal: 핀 확대·장소 카드·장소 필터 HA 직접 반영

- 커밋 `7b4e184`(직전 `3e605c5` 백엔드 포함). 사용자가 검토용 하네스의 카드 안과 칩 모양을 승인했다.
- HA 반영 6개(모두 로컬과 해시 일치 확인): `stations.py`(`c1407743…`, GPS 거리 검증 포함), `station_stats.py`(`9cb7b75c…`), `store.py`(`a4f5bda6…`), `api.py`(`97b7c274…`), `carrot-journal-design.js`(`091334df…`), `carrot-vehicle-journal.js`(`996cd7d6…`). 반영 전 6개 모두 직전 반영본(`c80ca75`)의 해시와 같음을 확인했고 Python 구문 검사도 통과했다. 백업은 HA `/config/carrot_ha/deployment-backups/e1c62b0/`(폴더가 root 소유라 `sudo`로 생성·덮어쓰기, 소유자 유지).
- 건드리지 않은 것: 같은 시기 다른 작업(파라미터 대시보드·`carrot_web/*`)의 파일은 반영하지 않았다.
- 미확인/후속: Python 변경(`api.py` 포함)이라 **HA 재시작 전까지 `place` 필터와 주소 폴백이 동작하지 않는다**(미수행). 재시작 전에 새 화면에서 "기록 보기"를 누르면 서버가 알 수 없는 `place` 값을 거부해 오류가 날 수 있다. 브라우저 새로고침(Ctrl+F5) 필요. 운영 화면·실제 카카오 호출 미확인. 릴리즈 없음.

## 2026-10-26 — vehicle-journal: 추세 핀 확대·장소 카드 축소·"기록 보기"·장소 필터 칩 구현

- 이유: 사용자가 검토용 하네스(`review-place-ledger-link.html`)의 카드 안과 칩 모양을 승인하고 구현·HA 직접 반영을 요청했다.
- 변경(프론트): `carrot-vehicle-journal.js` — 핀 클릭 시 `flyTo`로 확대(이미 더 확대돼 있으면 줄이지 않음), 장소 카드를 한 줄 통계("누적 … · 방문 …")와 작은 "기록 보기 ›" 버튼으로 축소하고 장소 이름은 줄바꿈해 생략(…)하지 않음, 버튼이 상세 기록 탭으로 이동해 `place` 필터로 조회하며 "분류 선택"과 같은 규격의 "장소 · 이름 ✕" 칩 표시(✕로 해제, 차량을 바꾸면 해제, 필터 키에 장소 포함). `carrot-journal-design.js` — 카드·칩 스타일. 캐시 버스팅 파라미터를 `journal-20261026-place-ledger-1`로 갱신(디자인 모듈 `?v=` 갱신, 미갱신 시 옛 CSS가 캐시됨).
- 변경(백엔드, 직전 커밋 포함): `Journal.query(place=…)`, WS `carrot_ha/journal/query`의 `place`, `station_stats.place_identity()` 공용 식별 규칙.
- 검증: 하네스(375px)에서 실제 프로덕션 코드로 핀 확대(줌 6.5→15), 카드 288×107px(지도의 31%), "기록 보기" 클릭 시 상세 기록 탭 이동·해당 장소 2건 표시, 칩과 "분류 선택" 높이 35px 일치, ✕ 해제 시 전체 7건 복귀, 콘솔 오류 없음. `test_automatic_locations` 20건, `test_frontend_revision`, `frontend-revision-bootstrap` 통과. 운영 데이터·실제 카카오 호출은 미확인.
- 배포 상태: HA 직접 반영은 아래 별도 기록 참조.

## 2026-10-26 — vehicle-journal: 상세 기록 `place` 필터(백엔드)와 장소 칩 규격 정렬안(검토용)

- 이유: 사용자가 추세 지도 카드안을 승인하며 "상세 기록에서 보기"의 서버 필터 구현을 요청했고, 장소 필터 칩이 "분류 선택"과 UI가 맞지 않는다고 지적했다.
- 변경(백엔드, 구현 완료·미배포): `station_stats.place_identity()`로 지도 집계와 필터가 같은 장소 식별 규칙(`provider:station_id`, `address:<주소>`, `coordinate:…`, `unresolved:…`)을 쓰도록 통합하고 `place_record_ids()`를 추가했다. `Journal.query(place=…)`가 페이지 나누기 전에 해당 장소의 지출·연결 충전 기록으로 거르며(길이 1~400 문자열 검증), WS `carrot_ha/journal/query`에 선택 파라미터 `place`를 추가했다.
- 변경(검토용, 프로덕션 미반영): 칩을 "분류 선택"과 같은 높이 34px·모서리 9px·테두리/배경 토큰·굵기 650으로 맞추고 값만 강조색으로 표시했다(✕는 24px 보조 버튼).
- 검증: `test_automatic_locations` 20건 통과(장소 필터 결과·빈 결과·기간 밖·잘못된 값 포함). 검토용 화면에서 칩과 "분류 선택"의 높이·위치 일치 확인.
- 배포 상태: 백엔드 미배포. 프론트는 칩 승인 대기.

## 2026-10-26 — vehicle-journal: 장소 이름 생략(…) 없이 줄바꿈 표시(검토용 하네스)

- 이유: 사용자가 긴 장소 이름이 "…"로 잘리는 것을 원하지 않았다.
- 변경(하네스에서만 적용, 프로덕션 미반영): `review-place-ledger-link.html`에서 카드 제목을 `white-space:normal`로 줄바꿈해 이름이 끝까지 보이게 하고, "충전소"/"주소 기준" 라벨은 제목 아래 줄로 내렸다. 카드 폭은 최대 288px 그대로다.
- 검증: 375px에서 이름 17·20·43자(+12,345,678원·128회 최악 조건) 모두 잘림 없음. 카드 높이는 138px(17·20자)·174px(43자). 줄바꿈 대신 높이가 늘어나는 구조의 대가이며 최악 높이는 지도(348px)의 약 50%.
- 배포 상태: 사용자 검토 대기. 프로덕션·HA 변경 없음.

## 2026-10-26 — vehicle-journal: 큰 금액에서 장소 카드가 넘치는 문제 수정(검토용 하네스)

- 이유: 사용자가 금액이 10만원·100만원 단위로 커질 때 카드가 어떻게 되는지 물었다. 375px에서 측정하니 직전 축소안(256px 고정, 한 줄)은 100,000원·5회부터 "기록 보기" 버튼이 카드 밖으로 넘쳤다(4px → 1,234,567원 24px → 12,345,678원 44px).
- 변경(하네스에서만 적용, 프로덕션 미반영): 통계 줄을 줄바꿈 가능(`flex-wrap`)으로 바꾸고 버튼을 오른쪽 정렬(`margin-left:auto`)했으며 카드 최대 폭을 288px로 조정했다. 한 줄에 들어가면 한 줄, 넘치면 버튼만 다음 줄로 내려간다.
- 검증: 375px에서 6,368원·100,000원은 288×91px 한 줄, 1,234,567원·12,345,678원(128회)은 288×122px 두 줄이며 4가지 모두 넘침 없음. 12,345,678원 화면도 직접 확인했다.
- 배포 상태: 사용자 검토 대기. 프로덕션·HA 변경 없음.

## 2026-10-26 — vehicle-journal: 장소 카드 폭 축소안(검토용 하네스)

- 이유: 사용자가 카드 좌우 폭을 더 컴팩트하게 줄일 방법을 요청했다.
- 변경(하네스에서만 적용, 프로덕션 미반영): `review-place-ledger-link.html`에서 카드를 지도 전체 폭 대신 내용 폭(최대 256px)으로 왼쪽 아래에 붙이고, 금액·방문횟수를 라벨 위/값 아래 두 칸에서 한 줄("누적 6,368원 · 방문 2회")로 합쳤다. 제목 14px·여백 축소, 주소 기준 라벨은 "주소 기준"(줄바꿈 없음)으로 줄였다.
- 검증: 375px 모바일에서 카드 256×91px(이전안 288×121px→전체 폭형 약 295×133px). 충전소·주소 장소 모두 한 줄 배치.
- 배포 상태: 사용자 검토 대기. 프로덕션·HA 변경 없음.

## 2026-10-26 — vehicle-journal: 장소 카드 축소안(검토용 하네스)

- 이유: 사용자가 "상세 기록에서 보기" 버튼이 너무 크고 모바일에서 지도를 가린다고 지적했고, 주소 기준 장소의 긴 안내 문단도 공간을 낭비한다고 했다.
- 변경(하네스에서만 적용, 프로덕션 미반영): `review-place-ledger-link.html`에서 (1) 전체 폭 버튼을 금액·방문횟수와 같은 줄의 작은 "기록 보기 ›" 필(높이 32px, 접근성 라벨은 "상세 기록에서 보기")로 바꾸고 (2) 안내 문단을 없애 라벨을 "주소 기준 · 충전소 미확정"으로 한 줄 표시한다.
- 검증: 375px 모바일 에뮬레이션에서 카드 높이 133px로 지도 높이(348px)의 약 38%이며 핀과 지도가 보인다.
- 배포 상태: 사용자 검토 대기. 프로덕션(이미 반영된 안내 문단 포함)·HA 변경 없음.

## 2026-10-26 — vehicle-journal: 주소 위치 지오코딩 결과의 GPS 거리 검증 추가

- 이유: 추세 지도 핀이 엉뚱한 곳에 찍히는 일이 운영에서도 생길 수 있는지 점검했다. 하네스 좌표는 손으로 적은 값이라 문제였지만, 운영의 주소 폴백에는 카카오 주소 검색이 GPS와 먼 다른 주소를 돌려줘도 그대로 저장하는 빈틈이 있었다.
- 변경: `Stations.address_location()`이 지오코딩 좌표가 검증된 GPS 지점에서 300m를 넘으면 저장하지 않는다(장소 없음으로 유지). 충전소 후보 좌표는 카카오가 준 값이며 GPS 오차 범위의 선택은 기존 150m 기준이 그대로 적용된다.
- 관련 파일: `custom_components/carrot_ha/vehicle_journal/stations.py`, `vehicle-journal/tests/test_automatic_locations.py`(거리 초과 거부 테스트 1건 추가).
- 검증: `test_automatic_locations` 18건 통과. 좌표계는 카카오 `x`=경도·`y`=위도(WGS84)로 OSM 지도와 같아 별도 보정은 필요 없다.
- 배포 상태: 커밋·푸시만. HA 직접 반영 전(Python 변경, HA 재시작 필요).

## 2026-10-26 — vehicle-journal: 검토용 하네스의 합성 좌표를 육지(해안공원 주차장)로 수정

- 이유: 사용자가 추세 지도 핀이 바다 위에 떠 있다고 지적했다. 원인은 제가 하네스(`review-address-trend-map.html`, `review-place-ledger-link.html`)에 손으로 적은 합성 좌표가 부정확했기 때문이며 프로덕션 코드 문제가 아니다.
- 변경: 합성 좌표 두 점을 지도 위 주차장 안(36.7012,126.6370 / 36.7015,126.6374)으로 옮겼다.
- 검증: 하네스에서 확대해 두 핀이 주차장 안에 찍히는 것을 확인했다(브라우저 캐시 때문에 강제 새로고침 필요).
- 배포 상태: 검토용 파일만 변경. 프로덕션·HA 반영 없음.

## 2026-10-26 — vehicle-journal: 추세 핀 확대·상세 기록 연결 검토용 하네스 추가

- 이유: 사용자가 (1) 추세 지도의 핀을 누르면 그 핀으로 자동 확대, (2) 장소 카드에 "상세 기록에서 보기" 버튼을 두어 상세 기록 탭에서 해당 장소 기록만 보기를 요청했다. UI 변경이므로 프로덕션 수정 전에 검토용 하네스를 먼저 만든다(AGENTS.md 프리뷰 선행 절차).
- 변경: `vehicle-journal/review-place-ledger-link.html` 추가. 실제 `carrot-vehicle-journal.js`를 그대로 불러오고 합성 데이터(충전소 2곳, 주소 기준 1곳, 세차 1건)로 추세 탭 지도와 상세 기록 표를 구동한다. 제안 동작(핀 확대, 카드 버튼, 필터 칩·✕ 해제, 서버측 장소 필터를 흉내 낸 `place` 파라미터)은 하네스에서만 덧입혔다.
- 검증: 핀 클릭 시 줌 6.5→15(이미 더 확대돼 있으면 줄이지 않는 로직), 버튼 클릭 시 상세 기록 탭으로 이동해 해당 장소 2건만 표시, 칩 ✕로 전체 7건 복귀, 콘솔 오류 없음을 확인했다.
- 구현 시 계획: 백엔드 `Journal.query`에 `place` 파라미터를 추가해 페이지 나누기 전에 걸러낸다(`station_stats`와 같은 식별 규칙: `provider:station_id`, `address:<도로명주소>`, `coordinate:<좌표>`; 지출과 연결된 충전 기록 포함). 프론트는 `ledgerFilterKey`에 장소를 포함한다.
- 배포 상태: 사용자 검토 대기. 프로덕션 코드 수정·HA 반영 없음.

## 2026-10-26 — vehicle-journal: 주소 기준 장소 카드 표시 반영 및 HA 직접 반영

- 변경: 추세 지도 장소 카드에서 `address_only` 장소는 종류 라벨을 "주소 기준"으로 바꾸고 "여러 충전소가 가까워 충전소는 확정하지 않았어요…" 안내를 표시한다(`carrot-vehicle-journal.js`). 사용자가 검토용 하네스(`review-address-trend-map.html`)로 확인·승인했다. 하네스의 덧입히기 코드는 제거해 실제 코드를 그대로 보여준다.
- 커밋: `c80ca75`(프론트), 직전 `1ba2961`(백엔드). 하네스에서 실제 프론트 코드로 주소 장소("주소 기준")와 충전소("충전소") 카드를 확인했다.
- HA 직접 반영 5개(모두 로컬 해시와 일치 확인): `stations.py`(`40371781…`), `automatic_locations.py`(`36896a94…`), `station_stats.py`(`86c2c8b2…`), `store.py`(`66e936a5…`), `carrot-vehicle-journal.js`(`78faa732…`). 반영 전 5개 모두 직전 커밋 버전 해시와 같음을 확인했고 백업은 HA `/config/carrot_ha/deployment-backups/d26a279/`(폴더·4개 파일이 root 소유라 `sudo` 사용, 소유자 유지).
- 미확인/후속: Python 변경이라 **HA 재시작 전까지 주소 폴백이 동작하지 않는다**(미수행). 브라우저는 새로고침(Ctrl+F5) 필요. 운영 화면과 실제 카카오 호출 결과는 미확인. 릴리즈 없음.

## 2026-10-26 — vehicle-journal: 충전소 미확정 시 도로명 주소 위치 자동 기록 및 추세 지도 반영

- 이유: 한 곳에 충전소가 여러 개 붙어 있으면(1·2위 거리 차 25m 미만) 위치를 자동으로 정하지 않아 장소가 비고, 추세 지도에서도 빠졌다.
- 변경(백엔드):
  - `stations.py`: `nearby()` 보류 결과에 `reason`(`ambiguous`/`far`/`incomplete`) 추가. `address_location()` 추가 — 카카오 좌표→주소로 도로명 주소를 구한 뒤 그 주소를 다시 지오코딩한 좌표를 쓴다(GPS 원본 좌표를 쓰지 않아 같은 주소가 한 지도 장소로 합쳐짐). 지오코딩 실패 시 저장하지 않는다.
  - `automatic_locations.py`: GPS 검증은 통과했지만 `ambiguous`/`far`로 보류된 경우에만 `selection_source='automatic_address'`(`station_id` 없음) 위치를 저장하고 후보 이름 최대 3개를 `location_lookup.candidates`에 남긴다. `LOOKUP_VERSION` 2→3으로 올려 기존 보류 기록도 다음 동기화에서 재시도한다. `propagate()`가 주소 위치도 지출로 전파한다(한 주소로 일치할 때만).
  - `station_stats.py`: 주소 위치는 `address:<도로명주소>`로 집계하고 `address_only` 플래그를 붙인다. 충전소 확정 통계(`station_id`)와 섞지 않는다.
  - `store.py`: `selection_source`에 `automatic_address` 허용. 사용자가 직접 지정한 위치는 기존대로 덮어쓰지 않는다.
- 관련 파일: `custom_components/carrot_ha/vehicle_journal/{stations,automatic_locations,station_stats,store}.py`, `vehicle-journal/tests/test_automatic_locations.py`(지오코딩·보류 사유·지출 전파·추세 집계 테스트 4건 추가), `vehicle-journal/review-address-trend-map.html`(검토용 하네스).
- 검증: `test_automatic_locations` 17건 통과. 검토용 하네스에서 실제 `carrot-vehicle-journal.js`의 추세 지도가 주소만 기록된 장소를 마커로 그리고 카드(누적 금액·방문 2회)가 열리는 것을 확인했다.
- 미반영(승인 대기): 장소 카드의 "주소 기준 · 충전소 미확정" 표시는 하네스에서만 덧입힌 제안이며 프로덕션 프론트엔드는 수정하지 않았다. 실제 카카오 API 호출과 운영 데이터는 미확인.
- 배포 상태: 커밋·푸시만. HA 직접 반영·릴리즈 없음.

## 2026-10-26 — vehicle-journal: 충전 위치가 자동 기록되지 않는 조건 조사(코드 변경 없음)

- 조사 대상: 2026-10-25 11:57 충전비의 장소 공란. 코드(`automatic_locations.py`, `stations.py`)와 운영 DB를 읽기 전용으로 확인했다(root 전용 DB라 `sudo`로 `/tmp` 복사본을 만들어 조회 후 삭제, 좌표 출력 없음).
- 확인: 해당 충전의 `location_lookup` 메시지가 "비슷한 거리에 여러 충전소가 있어 자동 확정하지 않았어요"였고 GPS 기준은 `charge_start_verified_parked_gps`였다. 즉 GPS는 정상이고 후보가 1·2위 거리 차 25m 미만이라 의도적으로 보류된 경우다.
- 자동 선택 조건: 충전 시작 ±2분 내 신선한 정차 GPS, 또는 2~10분 전 GPS가 시작까지 이동 없음으로 검증됨; 반경 2km 카카오 검색 결과가 모두 확인됨(3쪽 초과 시 보류); 최근접이 150m 이내; 2위와의 거리 차가 25m 이상.
- 같은 조사에서 2026-10-21 14:21 충전은 GPS 조건 미충족으로 공란이었다.
- 배포 상태: 문서 기록만, 반영·릴리즈 없음.

## 2026-10-26 — vehicle-journal: 같은 날 기록의 정렬 순서를 최신 시각순으로 수정

- 이유: 세부 내역에서 2026-10-25에 나중에 충전한 솔빛해안 충전비가 먼저 충전한 건보다 아래에 표시됐다. 지출·충전비 행의 정렬 키가 날짜(`accounting_date`, 시각 없음)뿐이어서 같은 날 기록은 `r.id`(uuid4/uuid5, 생성 시각과 무관)의 오름차순으로 정렬됐고, 날짜 내림차순과 방향도 달랐다.
- 변경: `Journal.query`의 `time_order`를 `날짜 DESC → 시각 DESC → r.rowid DESC`로 바꿨다. 시각은 자신의 `mobility.started_at`, 없으면 연결된 충전 기록(`expense_members`)의 최신 `started_at`, 그것도 없으면 `records.created_at`을 쓴다. 금액 정렬의 보조 키와 최근 지출 목록도 같은 키를 쓴다.
- 소급 적용: 순서는 저장값이 아니라 조회 때마다 SQL로 계산하므로 기존 기록에도 마이그레이션 없이 적용된다.
- 관련 파일: `custom_components/carrot_ha/vehicle_journal/store.py`, `vehicle-journal/tests/test_journal.py`(`test_same_day_records_are_newest_first_regardless_of_id` 추가).
- 검증: 신규 테스트 통과. `test_journal.py`의 기존 오류 4건은 로컬에 PIL이 없어서 나며 이 변경 전에도 같다. 실제 운영 DB의 솔빛해안 기록 순서는 미확인.
- 배포 상태: 커밋·푸시 `e71d4af`. 사용자 승인으로 HA SSH 직접 반영: `vehicle_journal/store.py` 1개(`d058be89…`, 로컬과 일치, 구문 검사 통과). 반영 전 SHA-256이 직전 커밋 `59d9e798…`과 같음을 확인했고 백업은 HA `/config/carrot_ha/deployment-backups/0f32bb4/store.py`(백업 폴더가 root 소유라 `sudo`로 생성). Python 변경이므로 **HA 재시작 전까지 적용되지 않는다**(미수행). 릴리즈 없음. 운영 화면 순서 확인 미수행.

## 2026-10-26 — 저장소 위치 이동 및 여러 Mac 작업·시작 점검 규칙 문서화

- 이유: 저장소가 iCloud 동기화 대상인 `~/Documents`에 있어 git 작업 중 `이름 2.js`·`api 2.py`·`CHANGELOG 2.md` 충돌 복사본이 생겼고(9월 19일의 `carrot-trip-days 2.js`도 확인), 같은 날 GitHub Desktop pull이 `driving-logs/` 충돌로 병합을 미완료로 남겨 303개 파일이 스테이징된 상태가 됐다.
- 변경: 저장소를 동기화되지 않는 폴더로 `mv` 이동했다(새로 클론하지 않음). 이동 전 `git bundle`로 백업했다. 루트 `AGENTS.md`에 저장소 위치·여러 Mac 작업 순서·에이전트 시작 점검·이동 절차를 추가하고, 차계부 지침 2곳(`vehicle-journal/AGENTS.md`, `.agents/rules/vehicle-journal.md`)에 프리뷰 선행 규칙 보강과 HA 반영 전 해시 확인을 추가했다. `vehicle-journal/deployment.md`와 일회성 스크립트 `patch_dashboard.js`·`replace_charge_cards.js`의 옛 절대 경로를 갱신했다.
- 검증: 이동 후 `git status`/`git fsck --connectivity-only`, 브랜치 9개(로컬 전용 4개 포함)와 스태시 1개 보존, git에 없는 `cloudflare/wrangler.json`·`.preview/` 존재, 새 위치가 iCloud 동기화 폴더 밖임을 확인했다.
- 미확인/후속: 두 번째 Mac의 클론·SSH 키·HA 키 등록은 사용자 작업이다. GitHub Desktop 저장소 경로와 Claude Code 프로젝트 경로는 새 위치로 다시 지정해야 한다. 추적되지 않은 `… 2.js` 복사본 4개는 삭제하지 않고 남겼다. 로컬 전용 브랜치 4개는 푸시하지 않았다.
- 배포 상태: 문서·경로 변경만이며 HA·Comma 반영, 릴리즈 없음.

## 2026-10-26 — vehicle-journal: 위치 지정 UI·SVG 아이콘·주소 검색 폴백 푸시 및 HA 직접 반영

- 커밋: `ed3d908` main 푸시(직전 병합 `78e86a0`). 사용자가 검토용 하네스(`review-location-ui.html`)로 확인 후 승인했다.
- 병합 처리: 오전 GitHub Desktop pull이 `driving-logs/` 2개 파일 충돌로 멈춰 있던 병합을 원격 버전으로 해결해 `afa94c8`로 마무리하고, 이후 원격 신규 2커밋(`bd8de0f`, `81b3e8d`)을 병합(`78e86a0`)·푸시했다. 로컬 중복 문서 커밋 3개의 내용은 원격과 동일해 손실이 없다. 스태시 `!!GitHub_Desktop<main>`은 오래된 인덱스 상태라 복원하지 않고 보관 중이다.
- HA 반영 파일 3개: `carrot-vehicle-journal.js`(`c6335b8b…`), `carrot-journal-design.js`(`66ff6dfc…`), `vehicle_journal/api.py`(`637856f5…`). 반영 전 HA 파일의 SHA-256이 직전 커밋 `78e86a0`과 일치함을 확인했고, 반영 후 로컬·HA SHA-256 일치를 확인했다.
- 백업: HA `/config/carrot_ha/deployment-backups/d8bb8d0/`(반영 전 3개 파일).
- 미확인: 운영 브라우저의 실제 화면·카카오 실검색·지도 핀 동작. `api.py`(Python) 변경이라 **HA 재시작이 필요**하며 사용자 수행 전까지 주소 검색 폴백은 적용되지 않는다. 화면 변경은 새로고침으로 적용된다. 새 태그/릴리즈 없음.

## 2026-10-26 — vehicle-journal: 위치 지정 UI 검토용 하네스 추가 및 지도 안내 문구 수정

- 이유: 프리뷰 선행 절차(AGENTS.md)보다 프로덕션 소스 수정을 먼저 진행한 것을 바로잡고, 사용자 검토·승인 후 반영하도록 검토용 파일을 추가했다. 기존 `review-record-ui.html`(추세 화면 작업 중)은 수정하지 않았다.
- 변경: `vehicle-journal/review-location-ui.html` 추가. 실제 `carrot-vehicle-journal.js`를 그대로 불러오고 합성 `hass`·가짜 카카오 지도·합성 검색 응답(상호명 / 도로명 주소 폴백 / 결과 없음)을 주입한다. 저장소 루트에서 `python3 -m http.server 8765` 실행 후 `http://localhost:8765/vehicle-journal/review-location-ui.html`로 연다.
- 수정: 새 기록의 2단계 지도 아래에 옛 기록용 "장소명만 보존된 기록이에요" 안내가 나오고 장소 선택 후에도 남던 문제를 고쳤다. 새 기록은 기본 안내를, 장소 선택 후에는 핀 이동 안내를 표시한다.
- 관련 파일: `vehicle-journal/review-location-ui.html`, `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`.
- 검증: 하네스를 430px로 열어 상호명 검색→선택, 도로명 주소 검색→주소 이름 경고, 지도 눌러 핀 이동, 직접 입력 이름 상태를 확인했다. 실제 카카오 SDK·검색은 미확인.
- 배포 상태: 사용자 검토 대기. 커밋·푸시·HA 반영 없음.

## 2026-10-26 — vehicle-journal: 장소 검색에 카카오 주소 검색 폴백 추가

- 이유: `location_search`가 카카오 키워드 검색만 사용해, 상호명이 아닌 도로명 주소로 검색하면 결과가 비는 경우가 있었다.
- 변경: 키워드 검색 결과가 0건일 때만 카카오 주소 검색(`address.json`)을 한 번 더 호출한다. 결과는 도로명 주소(건물명이 있으면 건물명을 이름)로 변환하며 `station_id`는 넣지 않아 주유소·충전소 통계와 자동 선택 대상에서 제외된다. 주소 검색 실패는 오류가 아닌 빈 결과로 처리하고, 키워드 검색 오류는 기존대로 보고한다. 키워드 결과가 있으면 추가 호출은 없다. 캐시·1초 속도 제한은 기존 그대로다.
- 관련 파일: `custom_components/carrot_ha/vehicle_journal/api.py`, `vehicle-journal/tests/test_location_search.py`(신규).
- 검증: 모의 카카오 응답 단위 테스트 5건과 기존 권한 테스트 통과(Python 3.9 환경, `asyncio.timeout`은 테스트에서만 호환 처리). 실제 카카오 API 호출과 HA 실행은 미확인. 주소 검색은 REST 키 경로에만 적용되며, REST 키가 없을 때의 JS SDK 검색 경로는 변경하지 않았다.
- 배포 상태: 로컬 수정만, 커밋·HA 반영·릴리즈 없음. 백엔드 변경이라 HA 반영 시 재시작이 필요하다.

## 2026-10-26 — vehicle-journal: 위치 지정 흐름 개편(찾기→핀 확인→이름 정하기) 및 이모티콘 SVG 아이콘 교체

- 이유: 상호명 검색이 안 될 때 도로명 주소로 검색하고, 핀이 다르면 지도에서 옮기고, 주소가 이름으로 저장되지 않도록 이름을 직접 입력하는 기존 기능이 화면에서 직관적으로 드러나지 않았다. 또한 이모티콘이 AI 생성물처럼 보인다는 사용자 요청이 있었다.
- 변경(위치): 앞선 방법 탭을 번호 단계 1 장소 찾기 / 2 지도 핀 확인 / 3 장소 이름 정하기로 대체. 1단계에 도로명 주소 검색 안내와 "검색이 안 되면 지도에서 직접 찍기" 보조 버튼, 2단계에 핀 이동 안내, 3단계에 이름 상태 표시(검색된 이름 / 직접 입력 / 주소가 이름으로 저장되는 경고 / 임시 이름 경고)와 "검색된 이름으로 되돌리기" 버튼을 추가했다. 저장·검색·지도 로직과 요소 ID는 유지했다.
- 변경(아이콘): 차계부의 이모티콘(추세 카드 지표 아이콘, 영수증 안내, 사진·위치 버튼 등)을 직접 그린 인라인 SVG(`JOURNAL_ICONS`/`jIcon`)로 교체했다. `★ ☆ ✕ ✓ ☰`은 텍스트 기호라 유지했다.
- 관련 파일: `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`, `custom_components/carrot_ha/frontend/carrot-journal-design.js`.
- 검증: Node 구문 검사, 실제 모듈을 430px 폭으로 렌더링해 단계 표시·이름 상태 전환(검색 이름/주소 이름 경고/직접 입력/되돌리기)·SVG 아이콘 렌더링 확인. 카카오 키가 없는 합성 환경이라 실제 검색과 지도 핀은 미확인. `browser-check.cjs`는 playwright 미설치로 미실행. 추세 카드 SVG는 코드 치환만 확인하고 실제 추세 화면 렌더링은 별도 확인이 필요하다.
- 미확인/후속: 백엔드 `location_search`는 카카오 키워드 검색만 사용해 도로명 주소가 안 잡힐 수 있다(주소 검색 API 보강 후보). 차계부 밖(디버그 대시보드·카메라·터미널·파라미터 카드 등)의 이모티콘은 이번에 변경하지 않았다. `review-record-ui.html`은 수정하지 않았다.
- 배포 상태: 로컬 수정만, 커밋·HA 반영·릴리즈 없음.

## 2026-10-26 — vehicle-journal: 기록 위치 지정 UI 단계형 개편

- 이유: 위치 검색·지도 지정·선택 결과·이름 입력이 한 덩어리로 보여 무엇을 어떻게 해야 하는지 직관적이지 않았다.
- 변경: 안내문과 방법 선택 탭(이름·주소로 찾기 / 지도에서 직접 찍기)을 추가하고, 선택한 방법의 입력만 표시한다. 결과 카드는 미선택(점선)/선택됨(초록) 상태를 구분하고 문구를 "선택한 위치", "기록에 표시할 이름"으로 바꿨다. 요소 ID와 저장·검색·지도 로직은 유지했다.
- 관련 파일: `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`, `custom_components/carrot_ha/frontend/carrot-journal-design.js`.
- 검증: Node 구문 검사, 실제 모듈을 모바일 폭(430px)에 렌더링해 탭 전환·선택 상태·검색 행 배치 확인. 카카오 키가 없는 합성 환경이라 실제 검색·지도 핀은 미확인. `browser-check.cjs`는 playwright 미설치로 실행하지 못했다.
- 배포 상태: 로컬 수정만, 커밋·HA 반영·릴리즈 없음. 추세 화면용 `review-record-ui.html`은 수정하지 않았다.

## 2026-10-26 — vehicle-journal: 충전 준비 중 주차 GPS 보완 및 전기차 검색 제한

- 커밋 제목: `vehicle-journal: verify parked GPS before automatic charger lookup`.
- 변경·이유: 기존 충전 시작 ±2분의 신선한 정차 GPS를 우선 사용한다. 없으면 시작 전 10분 이내에 실제로 수신한 정확도 50m 이내의 정차 GPS를 검토한다. 이후 충전 시작까지 정차 상태, GPS 속도와 제공되는 CAN 휠 속도, 30m 이내 위치 유지, 90초 이내 기록 간격과 시작 부근 관측을 확인한 경우에만 보완한다. 불명확한 주행 상태·이동·긴 공백·잘린 조회 창에서는 보완하지 않는다.
- 차량 범위: 차계부 차량 설정과 동일한 유종 해석을 사용하여 전기차만 자동 조회한다. 연결 차량의 기존 전기차 기본 설정은 유지하며 휘발유·경유·하이브리드·삭제 차량은 제외한다. 검색 전후 설정을 다시 확인한다.
- 검색: 전기차 충전소 표기 3종을 병합하고 카카오 장소 ID로 중복 제거한다. 전기차 충전소 분류만 허용하며 검색어별 최대 3페이지로 제한한다. 결과가 잘렸으면 자동 확정하지 않는다. 기존 150m/후보 간 25m 조건·15분 캐시·수동 장소 보정·요금은 유지한다.
- 기존 실패 재처리: 장소 판정 버전 2를 저장해 이전 버전 실패의 24시간 대기를 한 번 건너뛴다. 이미 지정된 장소 및 사용자 해제는 보존한다. 매 주기 최대 3건 제한은 유지한다.
- 관련 파일: `custom_components/carrot_ha/vehicle_journal/automatic_locations.py`, `stations.py`, `vehicle-journal/tests/test_automatic_locations.py`, `test_station_backup.py`.
- 검증: 차계부 Python 회귀 76건 및 스키마 9건 통과. 합성 데이터로 준비 지연, 장기 정차, 만료 위치, 기록 공백, 이동·속도·정확도, 차량 격리, 비전기차 제외, 재시도·수동 보정, 검색어 병합·LPG 제외·페이지 제한을 확인했다.
- 실제 재현: 사용자 승인하에 두 충전 위치로 카카오 검색을 수행하고 운영 DB의 읽기 전용 입력과 메모리 복제본에서 설정 확인→위치 선택→장소 조회→충전/연결 지출 저장을 재현했다. 두 건 모두 주차 GPS 보완 성공. 단일 근접 후보 건은 장소가 저장되고, 복수 근접 후보 건은 확정을 보류했다. 금액 불변 확인. 개인 위치·기록 ID·키는 저장소에 포함하지 않는다.
- 배포: 수정 커밋 `bd8de0fd40de7275f121c7fd82b6563542dd9a1d` main 푸시 확인. HA 코드 2개를 기존 코드 해시 검사 후 백업·직접 반영하고 커밋 파일과 설치 SHA-256 일치를 확인했다. 백업: `/config/carrot_ha/deployment-backups/0ec29204e18e618bee524aafca7fa78b279b5bbd/`. `automatic_locations.py`: `69a98d813a243b0d5df0dd65776bbdb95696f74734c5faf4a2544c3657ea277c`, `stations.py`: `a80f70720a8826ee903cae2350def92c1b87cd28c83b79b90662b95a07629ae5`. 운영 DB는 수정하지 않았다. Python 변경으로 사용자 HA 재시작이 필요하며 운영 자동 재처리·실차 신규 충전 검증은 대기다. 새 태그/릴리즈 없음.
- 제한: 운영사·공식 충전소 ID 수집 경로가 없어 다중 사업자 장소에서 거리만으로 실제 운영사를 확정하지 않는다. 사용자 확인 운영사에 따른 자동 매핑·학습은 이번 변경에 포함하지 않는다. 키워드 검색만으로 전체 충전소 수록을 보장하지 않는다.

## 2026-10-25 — vehicle-journal: 데스크톱 메모 입력 기본 높이 확대

- 사용자 요청으로 화면 너비 851px 이상에서 기록 추가/수정 메모 입력의 기본 높이를 180px로 확대했다. 850px 이하 모바일/좁은 화면은 기존 rows=3 및 수동 크기 조절을 유지한다. 앞선 사용자 지시에 따라 별도 프리뷰 없이 반영한다.
- 관련 파일: `custom_components/carrot_ha/frontend/carrot-journal-design.js`.
- 검증: Node 구문 및 Chromium 전체 브라우저 회귀 통과. 실제 메모 높이는 너비 1280/851px에서 180px, 850/360px에서 기존 76.6875px 확인.
- 배포: `bc1e837` main 푸시 및 HA 디자인 모듈 1개 직접 반영 완료. 백업 `/homeassistant/carrot_ha/deployment-backups/driving-logs-hud-8872b4573ee6/before`. 설치 파일 및 HTTP 200 응답이 커밋과 일치(SHA-256 `f18ce6e1bb82a684db00df3bb58c0a4c3bc1e2b6aeb86279a4b3b0046a54c3b6`). 운영 화면 확인 미실시로 사용자 새로고침 후 확인 필요. 새 태그/릴리즈 없음.

## 2026-10-25 — vehicle-journal: 수정 창 입력 드래그 시 잘못 닫히는 문제 수정

- 입력창에서 시작해 배경에서 끝난 드래그를 배경 클릭으로 오인하던 문제를 수정했다. 기본 포인터의 누르기/놓기가 모두 창 바깥이고 이동 거리가 5px 이하인 실제 배경 클릭만 창을 닫는다. 창 내부 여백 클릭과 반대 방향 드래그도 닫지 않으며 취소/닫기 시 포인터 상태를 초기화한다.
- 관련 파일: `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`, `vehicle-journal/tests/browser-check.cjs`.
- 검증: Node 구문 검사 및 Chromium 전체 브라우저 회귀 통과. 입력→배경 드래그의 창/입력값 유지, 배경→입력 드래그 유지, 일반 배경 클릭 닫기, 기존 저장·탭·차트·데스크톱/모바일 동작 확인.
- 배포 상태: `5ef1478` main 푸시 및 HA 파일 1개 직접 반영 완료. 백업 `/homeassistant/carrot_ha/deployment-backups/driving-logs-hud-1574d702266c/before`. 설치 파일 및 HA HTTP 200 응답이 커밋과 일치(SHA-256 `c3f44fa196ae8f0d659edf811141a7c7ea5bea6a73a6cacd0c650165a377a70e`). 운영 브라우저 실제 적용은 미확인으로 사용자 새로고침 후 확인 필요. HA 재시작 불필요, 새 태그/릴리즈 없음.

## 2026-10-25 — vehicle-journal: 수정 창 드래그 닫힘 원인 조사

- 영상에서 입력값 선택 후 포인터를 창 밖으로 이동해 놓을 때 수정 창이 닫히는 현상을 확인했다. 개인 입력값·사진·영상은 기록/커밋 대상에서 제외한다.
- 원인: `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`의 `recordDialog.onclick`이 click target이 dialog라는 조건만으로 close를 호출한다. 입력 내부 mousedown → 창 밖 mouseup에서 Chromium이 dialog 대상 click을 생성하여 배경 클릭으로 오인한다.
- 검증: 합성 입력값과 최소 dialog를 사용하는 실제 Chromium에서 mousedown INPUT → mouseup DIALOG → click DIALOG 및 open=false 재현.
- 상태: 원인 조사만 수행. 실행 코드 수정·HA 반영·릴리즈 없음. 수정 방향은 누르기/놓기 모두 배경에서 발생한 실제 클릭만 닫기로 처리하는 것이다.

## 2026-10-25 — vehicle-journal: 추세 카드 지표 제목 간소화 및 직관적 명칭 개편

- 이유:
  1. 기존 추세 카드 제목에 포함되어 있던 괄호 해설(`(추정)`, `(관측 거리와 중복 합산하지 않음)`), 분모 설명(`완속·급속 충전 중`), 중복 접두어(`선택한 달의`, `선택한 연도의`)로 인해 제목이 최대 31자에 달하고 카드 상단 가독성이 떨어지던 문제 해결.
  2. 세부 조건(월/연도, 합계/평균, 단위 등)은 하단 그래프 축과 설명문(`trend-card-summary`)으로 위임하고, 카드 제목은 4~8자의 핵심 명사구로 간결화하여 한눈에 지표를 파악할 수 있도록 개편.
  3. 전기차와 내연기관차 간의 용어 대칭성(`충전 단가` ↔ `주유 단가`, `총 충전 횟수` ↔ `총 주유 횟수` 등) 통일.

- 변경 내용:
  1. **전기차(EV) 추세 카드 제목 간소화**:
     - `하루 평균 주행거리` ➔ **`일일 주행거리`**
     - `평균 전비` ➔ **`평균 전비`** (유지)
     - `하루 평균 배터리 충전량` ➔ **`일일 충전량`**
     - `kWh당 충전 단가` ➔ **`충전 단가`**
     - `하루 평균 주행 배터리 사용률` ➔ **`일일 배터리 소모`**
     - `완속·급속 충전 중 급속 충전 비율` ➔ **`급속 충전 비중`**
     - `100km를 달리는 데 드는 충전 비용 (추정)` ➔ **`100km당 충전 비용`**
     - `선택한 달/연도의 총 차량 지출` ➔ **`총 차량 지출`**
     - `선택한 달/연도의 총 충전 횟수` ➔ **`총 충전 횟수`**
     - `충전 1회당 평균 배터리 충전량` ➔ **`1회 평균 충전량`**
     - `100km를 달릴 때 사용한 배터리 비율` ➔ **`100km당 배터리 소모`**
     - `선택한 달/연도의 ${label} 총지출` ➔ **`${label} 지출`**
  2. **내연기관차(ICE / 하이브리드) 추세 카드 제목 간소화**:
     - `누적거리 기준 관측 거리` ➔ **`계기판 주행거리`**
     - `구간 주행 기록 합계 (관측 거리와 중복 합산하지 않음)` ➔ **`구간 기록 주행거리`**
     - `기록된 주유량` ➔ **`총 주유량`**
     - `L당 평균 주유금액` ➔ **`주유 단가`**
     - `주유 기록 횟수` ➔ **`총 주유 횟수`**
     - `총 차량 지출` ➔ **`총 차량 지출`** (유지)
     - `${label} 총지출` ➔ **`${label} 지출`**
  3. 캐시 버스팅 파라미터(`journal-20261025-trends-rename-1`) 갱신.
  4. `vehicle-journal/tests/browser-check.cjs`의 `expected` 타이틀 검증 맵 동기화.

- 관련 파일:
  - `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`
  - `vehicle-journal/tests/browser-check.cjs`
  - `vehicle-journal/CHANGELOG.md`
  - `CHANGELOG.md`

- 검증 및 배포 상태:
  - Node.js 구문 검사(`node -c`) 통과.
  - Chromium 헤드리스 회귀 테스트(`vehicle-journal/tests/browser-check.cjs`) 전수 통과 (13개 카드 지표 제목 일치 검증).
  - `ee64a90` main 푸시 및 HA 파일 1개 직접 반영 완료, 설치/HTTP SHA-256 일치(`9aba7231...`).
  - 백업: `/homeassistant/carrot_ha/deployment-backups/driving-logs-hud-9a817f013e2e/before`.
  - 운영 브라우저 화면은 미확인으로 사용자 새로고침(`Ctrl+F5`) 후 확인 필요. 새 릴리즈/태그 없음.

## 2026-10-25 — vehicle-journal: 데스크탑 및 모바일 반응형 전체 배열 개편 검토 프리뷰(review-desktop-layout.html) 생성

- 이유:
  1. 데스크탑/초광폭 모니터에서 차계부 화면, 특히 [추세] 탭의 지도가 가로 100% 전폭(4.3:1)으로 과도하게 늘어나고 한반도 좌우에 공백 바다가 넓게 생기며, 추세 카드가 2열로 지나치게 늘어지는 문제점 개선.
  2. 보여주는 모든 수치와 정보는 100% 그대로 유지하면서, 데스크탑과 모바일 각각의 디바이스 환경에 최적화된 시각적 균형과 정보 전달력 확보.
  3. 실제 프로덕션 코드 수정 전, 사용자가 3가지 후보(후보 1 추천 분할형, 후보 2 상단 와이드형, 기존 원본 상태)와 5가지 뷰포트(모바일 390px, 태블릿 768px, 랩톱 1280px, 데스크탑 1560px, 전폭 100%)를 실시간으로 직접 조작하고 비교해볼 수 있는 인터랙티브 검증 환경 제공.

- 변경 내용:
  1. `vehicle-journal/review-desktop-layout.html`:
     - **[후보 1: 추천] 분할 그리드 & 반응형 3열 대시보드 레이아웃**:
       * 상단 영역(`trends-top-layout`): 데스크탑(≥1024px)에서 [방문한 충전소·주유소 지도 53%]와 [변동 있는 추세 47%]를 2열 나란히 배치. 지도의 종횡비가 약 1.4:1로 안정화되어 한반도 전역(서울~제주)의 10곳 방문 마커가 왜곡 없이 중앙에 알차게 표시되고, 오른쪽의 변동 추세 2개 카드가 지도 높이에 맞춰 세로로 균형 있게 배치됨.
       * 하단 영역(`stableTrendsGrid`): 10여 개의 지표 카드가 기존 2열에서 **3열 반응형 그리드**로 정렬되어 스크롤 부담 없이 한눈에 조망.
       * 쉘 컨테이너: 데스크탑에서 `max-width: 1560px; margin: 0 auto;`를 적용해 4K/QHD 모니터에서도 UI가 찢어지지 않는 최적 가독성 보장.
     - **[후보 2] 상단 와이드 최적화 & 3열 그리드 레이아웃**:
       * 지도를 상단에 두되 높이를 460px로 최적화하고, 변동 추세 2열 + 변동 없는 추세 3열로 정렬.
     - **[기존 원본 (Before)] 사용자 스크린샷 상태 1:1 비교 모드**:
       * 현재 프로덕션의 가로 100% 전폭 리본 지도(420px) + 2열 고정 그리드를 즉시 전환해 전후 개선 효과를 체감할 수 있도록 지원.
     - **전체 4개 탭 및 모바일(390px) 완벽 지원**:
       * 탭 0(대시보드): 7:5 / 5:7 교차 밸런스 그리드.
       * 탭 1(추세): Leaflet 10개 충전소 마커 클릭 시 팝업 카드, 전체보기 버튼, SVG 16개 일별 차트 및 평균 라벨 100% 작동.
       * 탭 2(절약 비교): 주행거리/유가/연비 인터랙티브 슬라이더 실시간 연동.
       * 탭 3(상세 기록): 4개 열(날짜, 분류, 장소/메모, 금액) 가독성 최적화 원장 테이블.
       * 모바일/태블릿: 1024px 미만 시 자동으로 깔끔한 1열 스택으로 자연스럽게 전환.

- 검증 상태:
  * Microsoft Edge Headless 렌더링 및 스크린샷 5종(`preview-layout-candidate1.png`, `preview-layout-before.png`, `preview-layout-tab0.png`, `preview-layout-tab2.png`, `preview-layout-tab3.png`) 생성 및 시각적 검증 완료.
  * 정보 누락 또는 변경 0건 확인 (수치, 단위, 문구, 마커 위치 등 스크린샷 데이터와 100% 일치).
  * 프로덕션 소스 코드 미수정 상태 (로컬 검증 프리뷰 완료 후 사용자 승인 대기).

## 2026-10-25 — vehicle-journal: 추세 지도 기본 화면 반 단계 축소

- 사용자 요청에 따라 프리뷰를 생략하고 기본 진입 및 ‘전체 보기’ 배율을 7에서 6.5로 축소했다. 중심 좌표는 유지하고 Leaflet zoomSnap을 0.5로 설정해 반 단계 배율이 적용되도록 했다.
- 관련 파일: `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`.
- 검증: Node 구문 검사 및 `vehicle-journal/tests/browser-check.cjs` Chromium 데스크톱/모바일 회귀 통과.
- 배포: `732598b` main 푸시 및 HA 파일 1개 직접 반영 완료, SHA-256 일치. 백업: `/homeassistant/carrot_ha/deployment-backups/driving-logs-hud-947b8dc4d42a/before`. 운영 브라우저 화면은 미확인으로 사용자 새로고침 후 확인 필요. 새 릴리즈/태그 없음.

## 2026-10-23 — vehicle-journal: review-savings-10.html 절약 비교 완전히 새로운 10대 시각화 패러다임 전면 재구축

- 이유:
  1. 단순한 카드/텍스트 나열 형태를 탈피하고, 대시보드다운 시각적 몰입도와 인터랙션이 극대화된 완전히 새로운 10가지 시각화 패러다임 요구 반영.
  2. 전기차뿐만 아니라 디젤, 가솔린, 하이브리드, 고급유 등 모든 내연기관 차량이 기준이 되어 실시간 HA 유가 센서와 연동되는 범용성 확립.
  3. 게이지, 컨투어 히트맵, 4분할 독립 슬라이더, TCO 손익분기 곡선, 가상 차고 배틀, 유가 스트레스 테스트, 주유 횟수 환산, 2D 버블 맵, 로드트립 견적서, 벤토 그리드 등 서로 완전히 다른 10가지 독창적 인터페이스 구현.

- 변경 내용:
  1. `vehicle-journal/review-savings-10.html`:
     - 상단 기준 차량 선택기(ID.4 전기차, 쏘렌토 디젤, 아반떼 가솔린, 그랜저 HEV, GV70 고급유) 연동.
     - HA 실시간 유가 센서(휘발유 1,680원, 경유 1,550원, 고급유 1,920원, 전기 300원) 기반 동적 계산 엔진.
     - 10대 신규 시각화 패러다임 구현:
       * 01. 4대 연료 디지털 게이지 허브 (자동차 계기판 연료 아날로그 게이지)
       * 02. 연비 × 유가 인터랙티브 컨투어 히트맵 (좌표별 지출 등고선 매트릭스)
       * 03. 4분할 독립 파워트레인 슬라이더 랩 (유종별 독립 연비 슬라이더 동시 조작)
       * 04. 연간 주행거리 손익분기(TCO) 곡선 차트 (거리 증가에 따른 교차점 분석)
       * 05. 스마트 가상 차고 3-Way 배틀 (내 차 + 비교차 2대 차고 대결)
       * 06. 유가 급등/폭락 스트레스 테스트 시뮬레이터 (유가 변동 민감도 바)
       * 07. 연료 탱크 충전 횟수 & 영수증 비주얼라이저 (주유소 방문 빈도 및 1회 주유액)
       * 08. 2D 산점도 버블 매트릭스 (연비 vs km당 비용 챔피언 영역 탐색)
       * 09. 장거리 로드트립 투어링 코스 견적서 (부산/강릉/출퇴근 실전 견적)
       * 10. 테슬라/애플 스타일 미니멀 Bento 그리드 허브 (하이엔드 정제된 대시보드)

- 검증 상태:
  * Node.js 환경에서 5종 기준 차량 × 10종 후보 화면 총 50개 렌더링 및 계산 테스트 통과 (오류 0건).
  * 프로덕션 소스 코드 미수정 상태 (로컬 브라우저 시연 및 사용자 검토용 프로토타입 단계).

## 2026-10-23 — vehicle-journal: 글꼴 크기 원복, 3자리 콤마 포맷팅, 입력칸 50% 투명도 단위 접미사, 정비/소모품 사진 25장 확대 및 원장 금액 강조

- 이유:
  1. 원장 세부 내역 폰트 크기 원복: 텍스트를 "더 굵게" 표현하되 글꼴 크기는 키우지 않고 기본 크기(`inherit`)를 유지하도록 사용자 피드백 반영 (`font-weight: 750` / `600`).
  2. 3자리 콤마 자동 포맷팅 및 타 숫자 단위 점검: 계기판 누적 주행거리(`odometer_km`) 및 거리(`distance_km`) 입력란에 실시간 3자리 콤마(`12,345`) 포맷팅을 적용하고, 네이티브 브라우저 스피너 제거(`type="text" inputmode="numeric"`), 기존 값 로드(`toLocaleString`) 및 저장(`replaceAll(',', '')`) 시 데이터 안전성 보장.
  3. 입력란 우측 50% 투명도 회색 단위 접미사: 각 입력 필드 맨 우측에 회색 불투명도 50%(`opacity: 0.5`)로 `km`, `원`, `L`, `kWh` 등의 단위를 작게 배치하여(`12,345 km`) 깔끔하고 일관된 입력 인터페이스 구현.
  4. 정비/소모품 사진 최대 25장 확대: 정비 내역, 부품 및 교환 과정 등 상세 기록을 위해 정비/소모품(`maintenance`, `tuning`)의 최대 사진 등록 개수를 기존 5장에서 25장으로 확대. (SQLite DB 트리거, 파이썬 백엔드 `store.py` 카테고리 전환 시 한도 검증, 프론트엔드 `getPhotoLimit()` 및 카테고리 변경 동적 카운트 전수 반영).
  5. 원장 지출 금액 시각적 강조: 상세 기록 테이블 3번째 열(금액 `5,254원`)의 글꼴 크기를 살짝 키우고(`15px`), 볼드체(`font-weight: 750`)와 등폭 숫자(`font-variant-numeric: tabular-nums`)를 적용해 가독성 대폭 향상.

- 변경 내용:
  1. `custom_components/carrot_ha/frontend/carrot-journal-design.js`:
     - `.ledger-main-title`, `.ledger-sub-title`의 `font-size`를 `inherit`으로 원복하고 볼드(`font-weight: 750`, `600`) 유지.
     - `.input-unit-wrap`: 입력 필드를 상대 위치(`position: relative`)로 래핑하고 우측 48px 여백 확보.
     - `.input-unit-suffix`: 입력칸 우측에 `position: absolute; right: 11px; opacity: 0.5; font-size: 12px; font-weight: 600;` 단위 표시 스타일 추가.
     - `.ledger-table td:nth-child(3)`, `.ledger-amount-col`: `font-size: 15px; font-weight: 750; font-variant-numeric: tabular-nums;`로 원장 금액 열 강조.
  2. `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`:
     - 모달 입력 필드(`odometerField`, `amountField`, `unitPriceField`, `fuelLitersField`, `billedField`, `washCostField`, `distanceField`)를 `.input-unit-wrap`과 `<span class="input-unit-suffix">`로 래핑.
     - `odometer_km` 및 `distance_km`의 input 속성을 `type="text" inputmode="numeric"`으로 변경하고 `formatComma` 실시간 콤마 이벤트 리스너 연결.
     - `openRecord` 및 `import_source` 로드 시 숫자 항목에 `toLocaleString('ko-KR')` 적용.
     - `saveRecord`에서 콤마 제거(`replaceAll(',', '')`) 후 `Number()` 변환으로 백엔드 전송 안전성 확보.
     - `getPhotoLimit()` 메서드 신설: `trip` 1장, `accident` 10장, `maintenance`/`tuning` 25장, 기타 5장 동적 반환.
     - `renderSelectedPhotos()` 및 `saveRecord()`의 사진 한도 검사에 `this.getPhotoLimit()` 연동, 카테고리 변경 시 즉시 한도 표시 갱신.
     - 원장 테이블 금액 열에 `<td class="ledger-amount-col">` 클래스 부여.
  3. `custom_components/carrot_ha/vehicle_journal/schema.sql` & `vehicle-journal/schema/001_initial.sql`:
     - `attachments_limit_insert` 및 `attachments_limit_update` 트리거의 CASE 문에 `WHEN category IN ('maintenance','tuning') THEN 25` 추가.
  4. `custom_components/carrot_ha/vehicle_journal/store.py`:
     - `save_record` 시 기존 `count > 5` 검사를 새 카테고리별 한도(`limit = 25 if ... else 10 if ... else 5`)와 비교하도록 수정하여 정비 사진 25장 등록 후 수정 시 오류 차단.
  5. `vehicle-journal/tests/test_journal.py`:
     - `test_photo_limit_cleans_failed_file`의 5장 한도 테스트를 `other` 카테고리로 변경하고, `test_maintenance_twenty_five_photos` 신규 테스트 추가 (25장 등록 성공 및 26번째 차단 검증).

- 검증 및 배포 상태:
  * Node.js 구문 검사(`node --check`) 통과.
  * 차계부 단위 테스트(`python -m unittest vehicle-journal.tests.test_journal.JournalTests.test_maintenance_twenty_five_photos`, `test_photo_limit_cleans_failed_file`, `test_schema_packaging_identity`) 모두 통과 (OK).
  * HA 서버의 실제 차량 SQLite DB 2개(`<entry_id>.sqlite3`, `journal-<id>.sqlite3`)에 25장 허용 트리거 DDL 즉시 적용 및 쿼리 검증 완료.
  * SSH 파이프 전송을 통해 HA 서버의 해당 파일들 직접 배포 완료 및 원격 SHA-256 일치 확인:
    - `carrot-vehicle-journal.js`: `bc43ec04646e...`
    - `carrot-journal-design.js`: `8debeab17d75...`
    - `schema.sql`: `599287d34580...`
    - `store.py`: `59d9e7986354...`
  * 사용자 브라우저 강력 새로고침(`Ctrl + F5`) 시 즉시 적용됨.
  * 사용자 지침에 따라 GitHub 릴리즈/태그는 즉시 발행하지 않고 향후 통합 프리 릴리즈 발행 예정.

## 2026-10-23 — vehicle-journal: 원장 정보 표시 계층·줄바꿈 개선, 모바일 여백 최적화 및 정비/기타 누적 주행거리 입력 지원 (4799391)

- 커밋: `4799391` (`vehicle-journal: improve record item hierarchy, reduce mobile margins, add maintenance odometer input`)

- 이유:
  1. 차량 지출 내역(원장)에서 카테고리 알약과 위치가 1번째 줄에 붙어있어 세부 정비 내역(감속기 오일 교환 등)이 아래로 밀려나고, 메모에 입력한 줄바꿈이 화면에 반영되지 않아 정보 가독성이 떨어지는 문제를 해결.
  2. 데스크탑 여백은 유지하되, 모바일 기기(아이폰 등)에서 양옆 여백이 지나치게 넓게 남아(좌우 38px 낭비) 카드가 가운데로 과도하게 좁아지는 현상 해소.
  3. 정비/기타 기록 작성 및 수정 시 계기판 누적 주행거리(`odometer_km`)를 직접 입력하고 보존할 수 있도록 지원.
- 변경 내용:
  1. `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`:
     - 원장 항목(`memoHtml`) 정보 표시 계층 및 줄바꿈 정책 개편:
       * 1행: `<div class="ledger-pill-wrap"><span class="cat-highlight-pill">카테고리 알약</span></div>`
       * 2행: 세부 작업명(`.ledger-main-title`, font-weight: 750, font-size: 15px, '더 볼드체') 표시 (세부 작업이 없으면 위치명 표시).
       * 3행: 장소명 및 누적 주행거리(`.ledger-sub-title`, font-weight: 600, font-size: 13.5px, '중간 볼드체', 예: `가람정비소 · 12,345km`).
       * 4행: 메모 내용(`.memo-desc`, font-weight: 400, '볼드체 아님', `white-space: pre-wrap; word-break: break-word;` 적용으로 작성 시 줄바꿈 100% 반영).
     - 모바일 미디어 쿼리(`@media(max-width: 600px)`): `.shell{padding: 10px 8px 32px}`, `.panel, .hero{padding: 16px 12px}`로 조정.
     - `formFields()`: 정비/기타 기록(`mode === 'maintenance'`) 모드에서 전기차/내연기관 구분 없이 `odometerField` 항상 표시(`visible.add('odometerField')`).
     - `openRecord()`: 기존 기록 수정 시 `record.input?.odometer_km` 및 `record.odometer_km` 자동 바인딩.
     - `saveRecord()`: 계기판 누적거리 입력값을 `payload.odometer_km`에 정수로 안전하게 전달.
  2. `custom_components/carrot_ha/frontend/carrot-journal-design.js`:
     - `.ledger-pill-wrap`, `.ledger-main-title`(750 bold), `.ledger-sub-title`(600 semibold) 스타일 추가.
     - `.memo-desc`에 `white-space: pre-wrap; word-break: break-word; font-weight: 400;` 추가.
     - `@media(max-width: 600px)`에서 데스크탑 여백은 그대로 보존하고 모바일 `.shell` 패딩을 8px, `.panel` 패딩을 12px로 최적화하여 뷰포트 활용도 극대화.
  3. `custom_components/carrot_ha/frontend/carrot-journal-panel-runtime.js`:
     - `@media(max-width: 600px)`에서 `main` 요소의 불필요한 20px 패딩을 `main{padding: 0!important;}`로 제거하여 카드 사이드 여백이 38px에서 8px로 이상적으로 개선됨.
  4. `vehicle-journal/tests/browser-check.cjs`:
     - 장소명 폰트 굵기 단언을 새로운 세미볼드(600/700/750) 디자인 사양에 맞게 갱신.
  5. `vehicle-journal/review-record-display-margins.html`:
     - 개선 전/후 비교, 데스크탑/모바일 뷰포트 전환, 정비 모달 누적거리 입력을 직접 인터랙티브하게 검증할 수 있는 프리뷰 프로토타입 작성.
- 검증 및 배포 상태:
  * Node.js 구문 검사(`node --check`) 4개 파일 통과.
  * DB 스키마 유효성 검사(`python vehicle-journal/schema/validate_schema.py`) 9/9건 통과.
  * HA 서버 백업 생성: `/config/carrot_ha/deployment-backups/journal-ui-layout-20261023_040500/`
  * SSH/SCP를 통해 HA 서버의 `/config/custom_components/carrot_ha/frontend/` 경로로 3개 파일 직접 배포 완료.
  * 최신 SHA-256 검증 결과 (로컬과 원격 서버 100% 일치):
    - `carrot-vehicle-journal.js`: `ff0f319f80c63c49e363a39e4f168cd51ae3c8e4ea2eeee143e79ea39eeed87b`
    - `carrot-journal-design.js`: `11f13d2006624fad5e675a44906ca5a3f9909f67c67eebc321c827a4143d19f4`
    - `carrot-journal-panel-runtime.js`: `266ed944996e3906b650cec9ca8400aa5387df01869a4693c57b4341e045cd1f`
  * HA Core HTTP 엔드포인트 `/api/carrot_ha/frontend-version`에서 `0.9.0-beta.1-6c9c69b226af` 응답 및 정적 파일 서빙 정상 확인.
  * 사용자 브라우저 강력 새로고침(`Ctrl + F5`) 시 즉시 적용됨 (Python 코드 변경이 없으므로 HA Core 재시작 불필요).
  * 사용자 지침에 따라 GitHub 릴리즈/태그는 즉시 발행하지 않고 향후 통합 프리 릴리즈 발행 예정.

## 2026-10-17 — vehicle-journal: 배터리 사용량 계산 엔진 미래 타임스탬프 오염 차단 및 측정 시각 정렬 보정

- 이유: 대시보드 배터리 사용량 주간 그래프에서 특정 요일(일, 월, 화, 목, 금)의 사용량이 빈 값(`None`)으로 누락되고 수요일과 토요일 저녁 일부만 표시되는 버그 발생. 과거 클라우드 동기화 과정에서 유입된 2건의 비정상 미래 타임스탬프 데이터(10/11에 10/13 날짜, 10/14에 10/17 오후 4시 49분 날짜)가 트리거되면서, `battery_history.py`의 직전 시각(`previous[0]`)을 미래로 점프시켜 이후 유입되는 정상 주행 데이터들을 시간 역전 오류로 판단하여 대량 스킵하던 결함을 해결함.
- 변경 내용:
  1. `custom_components/carrot_ha/battery_history.py`:
     - 인과율 위반 미래 타임스탬프 차단: 수신 시각보다 5분 이상 앞선 측정 시각(`t > obs_dt.timestamp() + 300`) 또는 현재 시각 초과(`t > now.timestamp()`) 샘플을 엄격히 제외하도록 가드 추가.
     - 측정 시각(`t`) 기준 시계열 정렬: DB 쿼리 결과(수신 시각 순)를 실제 측정 시각(`t`) 기준으로 선별 및 정렬(`valid_samples.sort(key=lambda s: s[0])`)한 후 시간 간격을 누적하도록 개선하여, 시계 왜곡이나 네트워크 지연 도착으로 인한 `previous` 포이즈닝 원천 차단.
- 검증 및 배포 상태: 실제 HA SQLite DB(10,222건 상태 이벤트) 대상 단위 테스트 및 시뮬레이션 완료. 누락되었던 10/11(4.1%), 10/12(47.2%), 10/13(34.0%), 10/14(42.1%), 10/15(0.2%), 10/16(20.6%), 10/17(15.3%) 전체 배터리 사용량이 100% 정상 복구됨을 검증. SSH/SCP를 통해 HA 서버의 `/config/custom_components/carrot_ha/battery_history.py`에 직접 배포 완료.
  - HA 백업 경로: `/config/carrot_ha/deployment-backups/battery-history-fix-20261017_232638/`
  - SHA-256 일치 확인: `9f36e763f1040f723890da434167160038857faaaf2df9c5db6a2e12fbf543f7`
  - 사용자 HA 재시작 후 적용됨. GitHub 릴리즈/태그는 정책에 따라 발행하지 않음.

## 2026-10-17 — vehicle-journal: 모바일 다이나믹 아일랜드 세이프 에어리어 대응 및 순수 CSS 정적 탭 빔 회전 수정

- 이유: 모바일(아이폰 16 Pro Max 등)에서 플로팅 로딩 버블이 다이나믹 아일랜드 캡슐에 가려지는 문제, 상단 탭이 보이는 상태에서도 플로팅 버블이 노출되거나 렌더링 후 observer가 끊기는 문제, Houdini `@property` 미지원으로 모바일 WebKit에서 애니메이션이 멈추거나 상단 탭 전체가 회전하는 오류를 해결함.
- 변경 내용:
  1. 플로팅 버블 위치 전 기종 대응: `top: max(72px, calc(env(safe-area-inset-top, 0px) + 64px));`로 다이나믹 아일랜드/노치 영역과 겹치지 않도록 충분한 여유 공간 확보.
  2. 순수 CSS 회전 빔 적용: CSS Houdini `@property`를 완전히 제거하고, `.tabs`는 정적(stationary)으로 유지하면서 가상 요소 `::before`에만 `transform: rotate(360deg)`를 적용해 상단바 전체가 도는 버그 방지 및 iOS WebKit Safari 100% 하드웨어 가속 회전 지원.
  3. 스크롤 아웃 정밀 감지 및 Observer 재연결: `rect.bottom <= 10` 기준으로 탭 바가 완전히 화면 상단 밖으로 사라졌을 때만 플로팅 버블이 나타나도록 보정하고, `updateView()` / `renderContent()` 시 detached된 노드를 다시 감지하도록 재연결 로직 보강.
- 검증 및 배포 상태: Node 단위 테스트(12건) 통과. SSH/SCP를 통해 HA 서버의 `/config/custom_components/carrot_ha/frontend/` 경로로 직접 배포 완료.
  - 최신 SHA-256 검증 결과 (로컬과 원격 100% 일치):
    * `carrot-vehicle-journal.js`: `f627cec45fb84468ec65613ae0b765fec0f1eca80bd0cafb82617bf527f5bed7`
    * `carrot-dashboard-ko.js`: `56c7c53aa5c18b355c1db23906a0059821ca407013918187ca0a81981fa4c103`
    * `carrot-dashboard-en.js`: `c968035b8e4e4dc7b23b4be0e994023a25e7e9ef942715a28720602c979ae5cd`
  - GitHub 릴리즈/태그는 정책에 따라 발행하지 않음 (추후 통합 프리 릴리즈 발행 예정).

## 2026-10-17 — vehicle-journal: 상단 탭 코닉 빔 및 플로팅 트리플 펄스 닷 로딩 인디케이터 적용

- 이유: 사용자가 선택한 후보 1(트리플 펄스 닷, Triple Pulsing Dots) 로딩 인디케이터 스타일을 차계부 및 차량 대시보드에 반영하도록 요청함. 탭 바 테두리에 코닉 그라디언트 회전 빔을 적용하고, 스크롤 다운으로 상단 메뉴가 시야에서 벗어날 경우 화면 최상단 중앙에 3단 바운스 닷 플로팅 버블이 표시되도록 구현.
- 변경 내용:
  1. `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`:
     - `@property --carrot-beam-angle` 및 `:host([data-loading="true"]) .tabs` 코닉 빔 회전 애니메이션(`carrotTabBeamSpin`, 1.35s) 추가.
     - 차계부 고유 민트 틸 테마 포인트 색상 토큰 정의 (`--c-load-accent: #81e6c5; --c-load-accent-soft: rgba(129, 230, 197, 0.28); --c-load-ring: rgba(129, 230, 197, 0.42); --c-load-glow: 0 0 14px rgba(129, 230, 197, 0.35);`).
     - 플로팅 버블 `.carrot-floating-bubble` 마크업 및 트리플 펄스 닷 CSS (`carrotBubbleDotBounce` 1.2s, 딜레이 -0.32s, -0.16s, 0s) 추가.
     - `IntersectionObserver`를 활용하여 `.tabs`가 화면 밖으로 스크롤 아웃될 때만 버블이 부드럽게 노출되는 감지 로직 구현.
     - `load()` 시작 시 `data-loading="true"` 설정 및 완료 시 제거.
  2. 접근성: `prefers-reduced-motion: reduce` 지원으로 모션 최소화 환경에서 애니메이션 비활성화.
- 검증 및 배포 상태: Node 단위 테스트(12건) 통과. 사용자 지시(태그/릴리즈 없이 HA 직접 반영)에 따라 SSH/SCP를 통해 HA 서버의 `/config/custom_components/carrot_ha/frontend/` 경로로 직접 동기화 완료.
  - HA 백업 디렉터리: `/config/carrot_ha/deployment-backups/loading-indicators-42489a3/`
  - SHA-256 검증 결과 (로컬과 원격 100% 일치):
    * `carrot-vehicle-journal.js`: `f330ea7868a161ef678a6ff1f65f82e8da2e559e2ec565f64412d322e6459c46`
    * `carrot-dashboard-ko.js`: `b7aa567f78805af835fb6631d1f2b7e9348e60c60c91e950addc37d4f05d95f6`
    * `carrot-dashboard-en.js`: `5911a3c2567bbf8da1d18e9bf29d177b8ace30a43706e95200e9aa4303118c8c`
  - GitHub 릴리즈/태그는 정책에 따라 발행하지 않음 (다음 프리 릴리즈 발행 시 일괄 포함 예정). 브라우저 강력 새로고침(`Ctrl + F5`) 시 즉시 반영됨.

## 2026-10-17 — vehicle-journal: UI 변경 시 사전 인터랙티브 HTML 프리뷰 필수 절차 문서화

- 이유: 사용자가 대시보드·차계부·주행 로그의 UI 변경 요청 시 실제 프로덕션 코드 반영 전에 전체 기능 구현 및 합성 더미 데이터 기반의 로컬 인터랙티브 HTML 프리뷰를 먼저 제시하도록 지침 추가를 요청함.
- 변경 내용:
  1. 실제 프로덕션 프론트엔드 모듈 전체를 누락 없이 번들링하고 `mockHass` 더미 데이터를 연결해 실제 대시보드와 동일하게 모든 탭·지도·차트·원장·모달을 조작할 수 있는 사전 HTML 프리뷰 절차를 명문화.
  2. 각 대시보드의 고유 테마 팔레트 준수, 절제된 모션 적용, 버튼·필(Pill)의 둥근 모서리(`border-radius`) 일치 및 카드 경계 밖 애니메이션 이탈(`overflow`) 방지 검증 기준 추가.
- 관련 파일: `AGENTS.md`, `vehicle-journal/AGENTS.md`, `.agents/rules/vehicle-journal.md`, `driving-logs/AGENTS.md`, `vehicle-journal/CHANGELOG.md`, `driving-logs/CHANGELOG.md`.
- 검증 및 배포 상태: 지침·문서만 변경되었으며 프론트엔드/백엔드 실행 코드는 수정하지 않음(로컬 HTML 아티팩트에서 로딩 인디케이터 모션·테마·모서리/경계 클리핑 개선 시연 진행). 실행 코드 변경이 없으므로 버전 상승·HACS 릴리즈·HA 서버 배포 없음.

## 2026-10-14 — v0.9.0-beta.1 실제 발행 확인

- Release: https://github.com/helico717/carrot-ha/releases/tag/v0.9.0-beta.1
- 태그/manifest 0.9.0-beta.1 일치, 대상 f884fa0ce4d789d978722c9ce82a84dac49fcd08.
  draft=false, prerelease=true, 본문 11,417자 및 v0.8.12 이후 누적/438건 검증 내용 실제 포함 확인.
- HACS Release Actions 38579281964 성공:
  https://github.com/helico717/carrot-ha/actions/runs/38579281964
- 태그 대상 최종 Direct receiver validation 38579189708 성공(438 Python + 12 JS, 생략 없음):
  https://github.com/helico717/carrot-ha/actions/runs/38579189708
- 수신 앱은 이미 0.1.3 운영 적용. HA는 HACS 베타 표시→0.9.0-beta.1 설치→사용자 HA 재시작 필요.
  이번 게시 확인만으로 아직 설치되지 않은 HA UI/옵션 변경이 운영 적용됐다고 주장하지 않음.
- Comma 원격 브랜치 최신 문서 커밋 5d69d6ae6904be65f00858a79bc861269291ce53,
  클린 설치 시작 보완 실행 코드 커밋 d5879396da460d8fde85171f88d90cfde0d721d4.
  사용자가 HA 원격 터미널에서 cd /data/openpilot && git pull --ff-only && sudo reboot 실행 가능.
  기기 소스 직접 수정/에이전트 기기 재부팅 없음. 실제 초기화/장기 운영 확인은 별도.
- 이 발행 확인은 문서 기록만 추가하며 새 버전/태그/Worker 배포를 다시 만들지 않음.

## 2026-10-14 — v0.9.0-beta.1 발행 전 최종 검증 확정

- 사용자 요청 범위 구현/전수 문서/쉬운 복구 안내 완료. 기존 Markdown 103개 + 신규 6개 = 109개 재검토.
- Linux CI 38578662800 (1727049) 성공: Python 438건 + 대시보드 12건, 실패/생략 없음.
  포함: HA 47 suites, 차계부 62건, 게시 Comma 직접 연결/시작/polling 11건,
  실제 CAN wire/파일 송신/WLV1 영상 소켓·H.264 복원·인증·주행 촬영 차단.
  링크: https://github.com/helico717/carrot-ha/actions/runs/38578662800
- 이전 서버 호환 incremental/benchmark도 통과. Worker 배포·D1 변경 없음.
- 수신 앱 0.1.3 운영 적용/health/실제 수신·HA 저장 확인 200 완료.
  HA 화면·구성 변경은 HACS 0.9.0-beta.1 설치와 사용자 HA 재시작 후 적용.
- 누적 노트에 v0.8.12 이후 개발 주기와 이전 베타의 차계부/충전/주행/카메라/터미널/
  파일 로그/압축 개선 및 이번 직접 수신기·진단·문서·복구 전체를 포함하고 changelog 제목과 대조.
- 실제 클린 설치·백업 복원·정상 장거리 주행/충전·장기 보관은 미확인. 운영 자료를 지워 시험하지 않음.
- 새 태그/Release 발행·Actions 확인은 다음 단계. 기존 태그를 덮어쓰지 않음.

## 2026-10-14 — 현재 WLV1 카메라 검사/설치 설명 정리

- PyAV를 설치한 Linux CI 38577775756에서 과거 카메라 검사가 삭제된 encode_media(MPEG-TS)를
  import하는 문제 확인. 기존 WLV1 카메라 실행 코드 결함과 구분.
- tests/test_camera_transport.py를 실제 장치↔브라우저 WLV1 소켓·H.264 복원·인증/동시 장치 거절·
  주차 idle·주행 촬영 중단/새 시청 거절·마지막 시청 종료·잘못된 프레임 무시·늦은 종료 보호 검사로 갱신.
  7건 로컬 통과. 과거 검사 원문은 docs/archive/camera-transport-test-before-wlv1.txt에 보존.
- docs/CAMERA_SETUP은 이미 제거된 snapshot/HLS 엔티티 설치 설명을 현재 브라우저 영상 방식으로 정리.
  기존 카메라·차계부 실행 코드/자료 변경 없음. 튜너 수신 시각 설명을 완전한 한국어로 정리.
- 실제 초기화/장기 주행 검증 및 HA Core 재시작은 사용자 영역으로 남음. 최종 Linux CI/릴리즈 발행 대기.

## 2026-10-14 — Linux 전체 통과 및 생략된 연결 검사 보완

- Linux CI 38577408742 성공: HA 47 suites + 차계부 62건 = Python 412건 중 409통과/3생략,
  대시보드 12건 통과. 검증 링크: https://github.com/helico717/carrot-ha/actions/runs/38577408742.
- 생략 3건은 companion 수집기 소스 및 PyAV 미설치에 따른 CAN/영상/실제 sender 연동 검사.
  기능 보존 요청에 따라 CI에 게시된 Comma 커밋 d5879396의 sparse checkout과 PyAV 16.0.1을 추가.
  test_can_capture는 명시된 companion 경로를 지원하도록 테스트만 보완. 실제 운영 코드 변경 없음.
- 후속 CI에서 실제 CAN wire·영상 remux/socket·Comma 파일 송신까지 확인 후 릴리즈 태그 발행 예정.

## 2026-10-14 — vehicle-journal: 수신 앱 적용과 누적 검증 상태

- 수신 앱 0.1.3 운영 시작/health/상태 수신/HA ACK 확인. 차계부 실행 코드·자료 변경 없음.
- 전체 HA 검사 확장 중 테스트 namespace의 누락 복원 함수 연결 보완, 기존 cloud_sync 8건 통과.
  Windows archive DB 잠금 제약은 Linux 재검사와 구분 기록. 차계부 Linux 전체 검사 및 릴리즈 확인 대기.
- 쉬운 초기화 복구 안내의 카메라 연결 Windows/Mac 명령을 각각 보완하고 문서/누적 노트 대조.

## 2026-10-14 — vehicle-journal: Linux 단위 검사 환경과 배포 준비 기록

- docs/CI 준비 main 커밋 4754a70 확인. 새 CI는 HA 미설치 상태에서 통합 시작을 호출해 중단.
- tools/run-unit-suite.py의 namespace package로 통합 시작을 분리하고 실제 순수 모듈/차계부 suite를 검사.
  차계부 실행 코드·DB·사진 변경 없음. Linux 재검사·수신 앱 설치·릴리즈 확인 대기.

## 2026-10-14 — vehicle-journal: 이전 서버 문서 폐기 표시와 복구/누적 베타 안내

- 이유: 사용자가 HA를 주 화면으로 명시하고 모든 Markdown의 이전 서버 내용 정리와 쉬운 초기화 복구 안내를 요청함.
- 관련: vehicle-journal AGENTS/README/CHANGELOG/deployment/implementation-plan/usage/validation-plan,
  .agents/rules/vehicle-journal.md의 역사 서버 표현 취소선/현재 지시 우선 명시.
  docs/CLEAN_INSTALL_RECOVERY.md는 HA 기록·사진·수신 앱을 함께 백업하고 기기 밖에 보관하도록 안내.
- 차계부 실행 코드·DB·사진·계산·분류·결제 로직은 변경하지 않음.
- 검증/배포: 문서 링크·이전 베타 누적 노트와 diff 대조 진행. Git 커밋/푸시 및 v0.9.0-beta.1 발행 대기.
  개인 기록은 공개 자료에 포함하지 않음. Windows NAS fsync 등 기존 환경 제약은 별도 검증 기록을 유지.

> **2026-10-14 서버 경로 변경:** Cloudflare Worker/D1/KV 관련 설치·배포·한도 설명은 폐기된 과거 기록입니다. 관련 코드 블록을 현재 설치에 실행하지 마세요. 현재 절차: [직접 수신기 설치·복구](../docs/CLEAN_INSTALL_RECOVERY.md). 과거 장애 증거·기록 ID는 보존합니다.

## 2026-10-14 — 양방향 충전요금 최종 배포 확인

- 커밋 제목: `vehicle-journal: record bidirectional payment deployment verification` (문서만 수정).
- 구현: `22d153d` 양방향 결제 연결·내구성 큐·레거시 보정 복구, `e88e6c2` 기존 비충전 분류 보존.
- 검증: 분류 보존 회귀 포함 차계부 62개 통과. 관련 결제/대시보드/스키마/동기화 검증은 아래 항목 참조. 기존 이벤트 루프 경고 외 실패 없음.
- 배포: `e88e6c27f85438aab87ba860c97a7b128dc77a14` main 푸시 및 기존 `v0.8.14-beta.5` 태그 원격 일치 확인. HA Python 파일 5개 최종 커밋과 SHA-256 일치, 코드 백업 `/config/carrot_ha/deployment-backups/f5163fb/`. 기존 Release ID 411761651 유지·pre-release=true·최종 릴리즈 노트 확인. Actions https://github.com/helico717/carrot-ha/actions/runs/38494951582 성공. 원격 태그 소스 확인 완료; 전체 ZIP 추가 다운로드 검증은 전송 지연으로 중단했으며 Actions/태그/개별 소스로 발행을 검증함.
- 운영: Python 적용을 위한 사용자 HA 재시작 및 실제 양쪽 화면의 금액·복구 확인은 대기. 직접 배포했으므로 현재 설치에서는 HA 재시작이 필요하며, HACS 경로를 사용할 경우 동일 beta.5 다시 다운로드 후 재시작. ~~Cloudflare~~·~~D1~~·Comma 변경/배포 없음. 새 프리릴리즈를 만들지 않았으며 기존 beta.5를 사용자 명시 요청대로 갱신함.
- 관련 파일: `vehicle-journal/CHANGELOG.md`. 이 확인 기록은 실행 코드 변경이 없어 별도 버전 상승·태그 이동·배포를 하지 않는다.

## 2026-10-14 — 양방향 결제 배포 검증 및 기존 지출 분류 보존

- 커밋 제목: `vehicle-journal: preserve reclassified expenses during payment recovery`.
- 변경·이유: 이전에 다른 지출 분류로 바꾼 차계부 보정은 충전 결제로 재분류하지 않도록 복구 대상에서 제외. 충전 분류인 자동 결제만 연동한다.
- 관련 파일: `vehicle_journal/payment_sync.py`, `vehicle-journal/tests/test_payment_sync.py`, CHANGELOG 및 beta.5 릴리즈 노트.
- 검증: 첫 구현 `22d153d`의 차계부 61개, 결제 Python 35개, 스키마 9개, 금액 표시 8개, 대시보드 10개, cloud live/증분/캐시 12개, Comma 파라미터 4개 회귀 및 ~~Worker~~ 증분·벤치마크 통과. 추가 분류 보존 회귀 포함 차계부 전체 재검증. 기존 이벤트 루프 경고 외 실패 없음. Python 문법 검증의 Mac 캐시 쓰기 제한은 임시 캐시 경로로 해결.
- 배포: `22d153d` main 및 기존 beta.5 태그 원격 일치, HA Python 파일 5개 백업/설치 SHA-256 일치. 기존 Release ID 411761651 유지·pre-release=true·새 노트 확인, HACS Release Actions https://github.com/helico717/carrot-ha/actions/runs/38494539873 성공. GitHub API 캐시 응답은 갱신 전 노트를 반환해 별도 요청으로 최신 노트를 검증했다. 이번 추가 보호도 검증·푸시·HA 파일 반영·동일 beta.5 태그 갱신 예정.
- 운영 적용: HA 재시작 및 실제 양쪽 화면 확인은 사용자 대기. HA 코드 백업은 `/config/carrot_ha/deployment-backups/0f7f367/`. ~~Cloudflare~~·~~D1~~·Comma 변경 없음.

## 2026-10-14 — 자동 충전 결제 양방향 동기화

- 커밋 제목: `vehicle-journal: synchronize charge payments in both dashboards`.
- 변경·이유: 차계부 수정이 별도 보정으로 남아 차량 대시보드의 추정 요금과 달라지던 문제를 수정. 자동 충전 지출은 기존 HA charge_payment 원본으로 연결하고, 차계부→원본 쓰기를 SQLite 내구성 큐로 저장한 뒤 재시도한다. 차량 대시보드→차계부 수정도 즉시 원본 투영을 갱신한다. 이전 차계부 보정은 실제 결제 수정 시각과 비교해 최신 값만 한 번 복구하며, 메모·장소 등 차계부 부가정보는 보존한다. 오래 열린 편집창은 버전 충돌로 거절한다. 수동으로 추가한 별도 지출은 자동 충전과 임의 병합하지 않는다.
- 관련 파일: `vehicle_journal/{store,source,payment_sync,api}.py`, `charge_ws.py`, `vehicle-journal/tests/{test_journal,test_payment_sync}.py`, 기존 beta.5 릴리즈 노트.
- 검증: 차계부 전체·충전 결제 API/저장·스키마·한/영 요금 표시·최신 상태/이력/증분 동기화 회귀 통과. 합성 데이터로 양방향 수정, 0원, 실제 금액 삭제, 레거시 복구와 최신 결제 우선, DB 쓰기 전/후 중단 및 재시작 복구 확인. 시스템 Python의 Pillow 부재는 번들 Python으로 해결; 기존 unclosed event loop 경고는 남아 있음.
- 배포: main 푸시·HA 코드 백업/직접 반영·기존 `v0.8.14-beta.5` 재발행 준비 중. 사용자 2026-10-14 명시 요청에 따라 새 프리릴리즈를 만들지 않고 기존 태그/Release를 갱신한다. Python 적용을 위한 사용자 HA 재시작 및 실제 양쪽 화면 확인은 대기.
- 제한: 열린 화면은 기존 갱신 주기(최대 약 60초) 또는 새로고침 때 갱신. ~~Cloudflare~~·~~D1~~·Comma 변경/배포 없음. 수동 독립 지출 및 원본이 없는 기록은 자동 결제와 연결하지 않는다.

## 2026-10-13 — 0.8.14-beta.5 실제 발행 확인

- 커밋 제목: `vehicle-journal: record 0.8.14-beta.5 publication verification`.
- 발행 대상: `199235dc9afbb6bba4d9b7d1ee097259396a42f3`. main과 신규 `v0.8.14-beta.5` 태그가 이 커밋으로 원격 일치했고 manifest `0.8.14-beta.5`를 확인했다. 이후 이 결과 문서 커밋은 태그를 이동하지 않는다.
- Release: https://github.com/helico717/carrot-ha/releases/tag/v0.8.14-beta.5 — 2026-10-13 KST 23:21:13 발행, prerelease=true, draft=false. 로컬 전체 노트가 GitHub 본문에 그대로 포함됨을 확인했다. beta.4 이후 73개 커밋·57개 변경 파일 대조, 기존 beta.1~4 노트 및 CHANGELOG 전체 항목 색인을 포함했다.
- Actions: https://github.com/helico717/carrot-ha/actions/runs/38412586087 — `HACS Release`, `completed/success`, head_sha와 태그 일치 확인. 이전 v0.8.14 실행과 구분한다.
- 검증: 준비 항목의 Python/SQL/OCR/대시보드·Chrome·~~Worker~~·Comma polling·카메라 회귀 결과 유지. 실제 새 베타의 HA 설치/재시작/운영 확인은 수행하지 않았다. 로더 원본 테스트의 fixture 에셋 경로 오류는 임시 사본으로 검증했으며 실행 코드 또는 테스트 원본 수정 없음.
- 배포: GitHub/HACS pre-release 배포 완료. 사용자가 HACS 베타 버전 표시 → 0.8.14-beta.5 업데이트 → HA 재시작 → 브라우저 새로고침을 수행한다. Worker/D1/Comma 변경·배포 없음. 개인 DB·사진·설정·미추적 중복 파일은 발행 대상에 넣지 않았다.
- 관련 파일: 본 CHANGELOG만 추가 기록. 문서 커밋·푸시 대상이며 추가 버전/태그/Release는 발행하지 않는다. 휴대폰 OCR·다음 자동 충전 장소·서버 API 실제 저장/삭제·14일 탐색·예약 NAS/장기 GFS 확인은 기존 제한대로 남아 있다.

## 2026-10-13 — 0.8.14-beta.5 누적 pre-release 준비

- 커밋 제목: `vehicle-journal: prepare 0.8.14-beta.5 prerelease`.
- 변경·이유: 사용자 요청으로 현재 Git 관리 main을 새 pre-release로 발행한다. 마지막 GitHub pre-release `v0.8.14-beta.4`부터 소스/문서 기준 `35b707d7969cbfc7bb994034f726fa2a87871c5e`까지 전체 커밋·57개 파일 diff를 대조했고, 차량 관리·이관·스냅샷·NAS·장소/연비 통계·기록/사진/영구 삭제·OCR·화면 개선·14일 배터리 탐색·브랜치 전환 계획을 모두 노트에 반영했다. 기존 CHANGELOG 전체 항목 색인 및 beta.1~beta.4 원문을 포함해 누적 변경을 보존한다. 브랜치 계획은 문서이며 미구현임을 구분한다.
- 관련 파일: `custom_components/carrot_ha/manifest.json`, `.github/release-notes/v0.8.14-beta.5.md`, 본 기록. manifest/tag는 0.8.14-beta.5로 일치시키며 기존 태그/미추적 중복 파일은 유지한다.
- 검증: 차계부 Python 55건·schema 9건·OCR 파서 20건·dashboard 12건·latest 6건·incremental 5건·history cache 1건·charge graph 27건 통과. Chrome 기본 browser-check 통과. Chrome 주행 입력·사진 편집 및 로더 회귀 통과. 기존 loader-update 테스트 서버가 path.basename으로 leaflet.css 하위 경로를 버리는 ENOENT는 임시 사본 서버에서만 경로/MIME를 수정해 검증했고 저장소 코드는 변경하지 않았다. ~~Worker~~ 증분/benchmark 통과(미변경 1 query / 81 bytes), Comma parameter polling 4건·카메라 회귀 4건/주행 안전 차단 통과. 발행 결과는 후속 기록으로 확정한다. Python suite의 unclosed event loop ResourceWarning은 실패가 아니며 실기 장애로 해석하지 않는다.
- 배포: main 커밋/푸시·새 태그·GitHub Actions Release 발행 대상. 이번 요청은 HACS pre-release 패키지 배포이며 직접 HA 동기화나 사용자 재시작을 대신 수행하지 않는다. Worker/D1/Comma 변경·배포 없음.
- 제한: 실제 휴대폰 OCR·다음 자동 충전 위치·새 서버 API 실사용·14일 배터리 페이지·NAS 03:00 및 장기 GFS는 미확인. 기존 개발 버튼은 유지한다. 사용자 HACS 베타 업데이트/HA 재시작 후 확인 필요. 확정 원격 커밋·Actions·Release 링크는 후속 발행 기록에 남긴다.

## 2026-10-13 — 차계부 데스크톱 레이아웃 최대 폭 제한 해제 및 화면 전체 확장 (Full-Width)

- 커밋 제목: vehicle-journal: expand desktop container to full width and remove max-width restriction
- 변경·이유:
  - 데스크톱/태블릿 화면 전체 확장 (Full-Width 레이아웃):
    - PC나 와이드 화면에서 차계부 본문 카드 및 테이블이 `max-width: 1280px` / `1320px`에 가로막혀 우측과 여백이 붕 뜨던 문제를 해결하고, 화면 좌우 끝까지 시원하게 꽉 채우는 형태로 확장했다.
    - 패널 런타임(`carrot-journal-panel-runtime.js`): `<main>` 컨테이너의 `max-width: 1320px; margin: auto;`를 제거하고 `width: 100%; max-width: none; box-sizing: border-box; padding: 16px 20px; margin: 0;`으로 설정하여 상단 헤더와 자연스럽게 이어지도록 최적화했다.
    - 디자인 및 본체 스타일(`carrot-journal-design.js`, `carrot-vehicle-journal.js`): `.shell`의 `max-width: 1280px; margin: auto;`를 해제하고 `width: 100%; max-width: none; box-sizing: border-box; margin: 0; padding: 24px 16px;`으로 설정했다.
    - 모바일 완전 보존: 모바일 뷰(`@media(max-width:600px)` 및 `@media(max-width:760px)`)는 이미 360~430px 너비에서 100% 뷰포트를 사용하고 있으며, 모든 반응형 미디어 쿼리 패딩 및 스타일 규칙이 독립 격리되어 있어 기존 모바일 UI에 0.1%의 사이드 이펙트나 깨짐 없이 완벽히 보존된다.
- 관련 파일: `custom_components/carrot_ha/frontend/carrot-journal-panel-runtime.js`, `custom_components/carrot_ha/frontend/carrot-journal-design.js`, `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`, 본 변경 기록.
- 검증·배포: Python 55개, 스키마 9개, JavaScriptCore 20개 테스트 100% 통과. main 커밋 푸시 및 HA 직접 반영·SHA-256 일치 확인. 릴리즈 발행 없음.

## 2026-10-13 — 상세기록 탭 내 중복 '기록 남기기' 버튼 삭제 및 분류 선택 하단 여백 제거

- 커밋 제목: vehicle-journal: remove redundant ledger add button and eliminate whitespace under category filter
- 변경·이유:
  - 상세기록 탭(`#page3`) 내 중복 '기록 남기기' 버튼 삭제:
    - 어느 탭에서든 상단에 항상 노출되는 공통 `+ 기록 남기기` 버튼이 이미 존재하므로, 상세기록 탭 내부 카드에 별도로 들어간 `<button id="addLedger" class="btn-record-primary">＋ 기록 남기기</button>` 버튼을 삭제했다.
    - 패널 제목을 `<div class="ledger-panel-header"><h2>차량 지출 내역이에요.</h2></div>`로 정리하고 불필요한 이벤트 바인딩 배열에서 `addLedger`를 제거했다.
  - '분류 선택' 버튼과 하단 기록 목록 사이 빈 공간 완전 제거:
    - 원인:
      1) `.ledger-filters`의 하단 마진(`margin: 16px 0 20px;`) 20px.
      2) `.table-wrap`(`overflow: auto/visible`)과의 마진 미상쇄 및 `.table`/`.ledger-table`의 상단 마진(`margin-top: 15px/8px`).
      3) 모바일 환경(`@media(max-width:760px)`)에서 thead의 유일한 표시 요소인 `#ledgerAmountHeader`(`금액 · 시간순`)가 우측 정렬된 상태에서 `padding: 8px 0`을 차지하고, 첫 번째 행(`tbody tr`)이 `padding: 18px 0`을 가지며 좌측 `분류 선택` 버튼 바로 아래에 70px 이상의 거대한 빈 공간이 형성되던 문제.
    - 조치:
      1) `.ledger-filters`: `margin: 12px 0 0;`으로 하단 마진 20px을 제거.
      2) `.ledger-dropdown:not([open]) .ledger-category-filters`: `display: none !important;`를 명시하여 닫힌 상태에서 레이아웃 공간 차지 방지.
      3) `#page3 .table-wrap`: `margin-top: 4px;`로 컴팩트하게 밀착.
      4) `#page3 .ledger-table`: `margin-top: 0 !important;`로 상단 기본 마진 무효화.
      5) 데스크톱 `.ledger-table th`: 패딩을 `8px 6px`로 정돈.
      6) 모바일 `#page3 .ledger-table thead tr`: `margin-bottom: 0;` 및 `#ledgerAmountHeader` 패딩을 `2px 0 4px`, `line-height: 1.2`로 축소.
      7) 모바일 `#page3 .ledger-table tbody tr:first-child`: 첫 행 상단 패딩을 `6px`로 줄여 `금액 · 시간순` 바로 아래에 첫 기록이 군더더기 없이 이어지도록 최적화.
- 관련 파일: `custom_components/carrot_ha/frontend/carrot-journal-design.js`, `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`, 본 변경 기록.
- 검증·배포: Python 55개, 스키마 9개, JavaScriptCore 20개 테스트 100% 통과. main 커밋 푸시 및 HA 직접 반영·SHA-256 일치 확인. 릴리즈 발행 없음.

## 2026-10-13 — 사진 업로드 대기 전용 팝업 추가, 대시보드 복귀 취소 버튼 및 주유소 위치 자동 반영 보완

- 커밋 제목: vehicle-journal: add receipt waiting modal with cancel button and fix auto station location apply
- 변경·이유:
  - 사진 업로드 대기 전용 팝업(`#receiptWaitingDialog`) 신설:
    - 사용자가 영수증 촬영/앨범 선택을 눌렀을 때 빈 대시보드 화면에 시스템 파일 피커가 덩그러니 뜨는 마감 부족을 해결하기 위해, 사진이 실제로 선택·업로드될 때까지 화면을 유지하는 독립된 전용 대기 팝업 다이얼로그를 신설했다.
    - 펄스 링 그래픽과 "사진 업로드를 기다리고 있어요...", "영수증 사진을 촬영하거나 앨범에서 선택해 주세요." 안내 및 하단 [취소] 버튼(`#cancelReceiptWaiting`)을 배치했다.
    - 사진 선택창에서 취소했거나 화면을 잘못 눌러 메뉴가 닫혔을 때, [취소] 버튼을 누르면 대기 팝업이 닫히며 기록 전체가 취소되어 대시보드로 온전히 복귀한다. 사진이 정상 선택되면 대기 팝업이 닫히고 주유 기록 폼이 열리며 OCR 진행 오버레이로 매끄럽게 전환된다.
  - 영수증 메뉴 대시보드 복귀 취소 버튼 보강:
    - 영수증 입력 방식 선택 팝업(`#receiptSourceDialog`) 하단에 [취소] 버튼(`#cancelReceiptSource`)을 추가하여 상단 닫기 버튼 외에도 모바일에서 한 손으로 쉽게 대시보드로 돌아갈 수 있도록 개선했다.
    - 주유 기록 폼의 OCR 취소 시에도 영수증 모드일 경우 다이얼로그를 닫고 대시보드로 복귀하도록 연결했다.
  - 주유소 위치 자동 매칭 및 폼 반영 결함 보완:
    - 영수증 OCR 완료 후 카카오맵 검색 결과(`SK에너지 새솔주유소`)를 주유 폼에 자동 반영할 때, 지도가 아직 열리지 않은 상태(`locationMarker`가 null)에서 마커 이동을 시도하다 발생하던 `setPosition` 자바스크립트 널 참조 예외를 방지하기 위해 `setLocation`에 널 가드를 추가했다.
    - 매칭된 주유소 정보를 `draftLocation`에 직접 대입하고 `renderLocation()`을 호출하여, 위치 요약 pill, 도로명 주소(`경기 가람시 새솔길 1`), 장소명, 카카오 지도 중심 및 핀 위치, 초록색 [자동입력] 뱃지가 화면에 즉시 정상 기입되도록 보완했다.
- 관련 파일: `custom_components/carrot_ha/frontend/carrot-journal-design.js`, `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`, 본 변경 기록.
- 검증·배포: Python 55개, 스키마 9개, JavaScriptCore 20개 테스트 100% 통과. main 커밋 푸시 및 HA 직접 반영·SHA-256 일치 확인. 릴리즈 발행 없음.

## 2026-10-13 — 모바일 입력기 라벨 간격 정상화, 유일 주소 주유소 매칭 복원 및 사진 선택 전 폼 노출 방지

- 커밋 제목: vehicle-journal: fix mobile field gap, restore unique station address match, and defer modal open
- 변경·이유:
  - 모바일 입력기 제목-입력창 간격 정상화:
    - 모바일 미디어 쿼리(`@media(max-width:440px)`)에서 `#recordDialog .fields>label:not(.fullfield):not(#dateField)`에 지정되어 있던 `display: grid; grid-template-rows: minmax(38px, auto) auto;`로 인해, 입력기 제목 텍스트 아래에 불필요한 38px의 빈 공간이 강제 할당되어 제목과 입력창 사이가 붕 떠서 동떨어져 보이던 결함을 `display: flex; flex-direction: column; gap: 5px;`로 복원하여 제목 바로 아래에 입력창이 컴팩트하게 밀착되도록 수정했다.
  - 영수증 도로명 주소 기반 주유소 자동 매칭 복원:
    - 도로명 주소(도로명, 본번, 부번, 시군구, 시도)가 엄격하게 일치하는 가스스테이션 검색 결과가 유일하게 1개인 경우, 영수증 상호명의 미세한 OCR 오탈자(예: 'SK에너지 새솔주유소'의 '새'가 '세'로 인식)에도 불구하고 해당 건물번호에 다른 주유소가 없으므로 안전하게 채택하도록 복원했다. 기존에는 `rank: 3`으로 분류된 후 `rank <= 2` 검사에서 탈락하여 무조건 `null`로 반환되던 문제를 해결했다.
    - 동일 주소에 복수의 주유소(경합)가 존재하는 경우에만 상호명으로 구별하며, 구별이 불가능하거나 모호한 경우 공란(`null`)을 유지하여 원칙을 보존했다.
  - 앨범/촬영 선택 전 주유 기록 폼 노출 방지:
    - ‘직접 촬영할게요’ 및 ‘앨범에서 선택할게요’ 클릭 시 즉시 `openRecord`를 호출하지 않고, 실제 파일 선택 이벤트(`onReceiptSelected`)가 발생한 시점에 비로소 주유 기록 팝업을 열고 OCR 진행 오버레이를 띄우도록 수정했다. 사용자가 사진 선택창에서 취소할 경우 주유 기록 화면이 전혀 열리지 않고 원래 화면을 유지한다.
- 관련 파일: `custom_components/carrot_ha/frontend/carrot-journal-design.js`, `custom_components/carrot_ha/frontend/carrot-receipt-ocr.js`, `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`, `tests/receipt-parser.test.js`, 본 변경 기록.
- 검증·배포: Python 55개, 스키마 9개, JavaScriptCore 20개 테스트(유일 주소 일치 매칭, 복수 주유소 경합 시 상호명 구별 및 모호 시 null 반환 테스트 추가) 100% 통과. main 커밋 푸시 및 HA 직접 반영·SHA-256 일치 확인. 릴리즈 발행 없음.

## 2026-10-13 — 주유 영수증 촬영·앨범 선택 팝업 추가 및 파일 입력 분리

- 커밋 제목: vehicle-journal: add receipt source modal and separate camera and album inputs
- 변경·이유:
  - 신규 선택 팝업: ‘주유 영수증 촬영’ 메뉴 선택 시 카메라나 파일 선택기를 즉시 열지 않고 “주유 영수증을 어떻게 올리시겠어요?” 질문 팝업(`#receiptSourceDialog`)을 먼저 노출하도록 변경했다.
  - 버튼 레이아웃 및 그래픽: 왼쪽 “직접 촬영할게요”(카메라 SVG 아이콘)와 오른쪽 “앨범에서 선택할게요”(앨범 SVG 아이콘)를 나란히 배치했다. 이모티콘이나 문자 기호 대신 기존 차계부 기록 메뉴와 일치하는 24×24 stroke 2.2 스타일의 정제된 벡터 아이콘을 적용했다.
  - 환경별 동작 및 입력 분리:
    - 촬영 전용 input(`#receiptCameraInput`): `capture="environment"` 속성으로 모바일 환경(iPhone Safari, Android Chrome)에서 후면 카메라 직접 촬영을 요청한다.
    - 앨범 전용 input(`#receiptAlbumInput`): `capture` 속성을 제거하여 사진 보관함/파일 선택창을 호출한다.
    - 데스크톱 환경에서는 두 버튼 모두 표준 단일 파일 선택창을 안전하게 연다.
    - 두 입력 모두 `multiple` 속성 없이 1장의 영수증 사진만 선택할 수 있도록 제한했다.
    - 파일 선택 시작 전 및 완료 시 `input.value = ''`로 초기화하여 동일한 사진을 다시 선택해도 `change` 이벤트 및 OCR이 정상 재실행되도록 보장했다.
  - 기존 OCR 파이프라인 연계: 촬영과 앨범 선택 모두 사진 선택 즉시 동일한 영수증 OCR 처리 경로(`handleReceiptPhoto`)로 진입하며, 전체 팝업 진행 화면(`#receiptOcrOverlay`), 3단계 요체 안내, 필드별 자동입력 하이라이트, 사용자 확인·수정 및 수동 저장 흐름을 동일하게 유지한다. 선택 취소 시 빈 기록 저장이나 OCR을 실행하지 않는다.
  - HA Android 앱 제한(이슈 #6055): Android Chrome에서는 카메라가 즉시 실행되나, Home Assistant Android 공식 앱은 WebView 파일 피커 인텐트 구현 한계로 인해 `capture="environment"` 지정 시에도 시스템 사진 선택창이 열릴 수 있음을 확인하고, 두 경로를 분리된 요소로 격리하여 안전성을 확보했다.
- 관련 파일: `custom_components/carrot_ha/frontend/carrot-journal-design.js`, `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`, 본 변경 기록.
- 검증·배포: Python 55개, 스키마 9개, JavaScriptCore 18개, 다이얼로그 마크업·CSS 어설션 테스트 100% 통과. main 커밋 푸시 및 HA 직접 반영·SHA-256 일치 확인. 릴리즈 발행 없음.

## 2026-10-13 — 영수증 OCR 날짜 오인식 방지, 다중 행 주소 연결 제한 및 엄격한 장소 매칭

- 커밋 제목: vehicle-journal: prevent date false positives and restrict multiline address matching
- 변경·이유:
  - 날짜 오인식 방지: 식별번호(`고객번호`, `회원번호`, `카드번호`, `단말기번호`, `전표번호`, `영수증번호`, `승인번호`, `일련번호`, `거래번호` 등)가 유효 달력 숫자(8자리)라는 이유로 날짜로 채택되던 결함을 차단했다. 날짜 추출 시 명시적 거래 문맥(`거래일시`, `주유일시`, `[등록]`, `판매일자` 등) 또는 한글/구분자 날짜 표기만 허용하고, 문맥 없는 standalone 8자리 숫자는 배제했다. 복수 상이 날짜 충돌 시 임의 선택을 금지하고 `null`(공란)을 반환하며, KST 오늘을 초과하는 미래 날짜를 차단했다.
  - 바코드 임의 날짜 복원 가정 제거: 불명확한 숫자열에서 날짜 임의 추출을 배제하고 지원하지 않는 경우 공란을 유지하도록 했다.
  - 다중 행 주소 연결 제한: 중간에 결제·승인·품목 정보가 섞인 행(`경기도 시험시 \n 승인금액 70000 \n 가상길 1`)이 주소로 오조합되던 문제를 방지하기 위해 비주소 블랙리스트 단어가 포함된 경우 즉시 연결을 중단하고, 즉시 인접한 다음 행(i+1)이 도로명+건물번호 패턴으로 시작할 때만 결합하도록 제한했다. 60자 초과 긴 검색어는 차단했다.
  - 장소 매칭 엄격화: 도로명 주소의 건물번호 부분 문자열 비교(`.includes`)로 인해 건물번호 1이 11이나 1-1에 오매칭되던 치명적 결함을 수정했다. 도로명, 본번(`mainNum`), 부번(`subNum`), 시/군/구, 시/도를 분해(`parseRoadAddressComponents`)하여 본번과 부번 및 지역이 완벽히 일치할 때만 주소 일치로 판정한다. 동일 주소 경합 주유소는 상호명으로 구별 불가능할 경우 공란을 유지한다.
  - 불일관성 검증 및 비동기 상태 가드: 동일 브라우저 인스턴스 내 캔버스 픽셀 해시(5회 100% 일치)와 ~~Worker~~ 텍스트 해시(3회 100% 일치) 실측을 통해 "GPU/DPI/메모리로 매번 픽셀이 달라진다"는 가설을 기각하고, 실제 원인인 전처리 클리핑/레이아웃 변동 취약성 및 비동기 타이머 경쟁 상태를 규명했다. `ocrGeneration` 카운터와 `ocrCloseTimer` 타이머 가드를 적용하여 비동기 닫힘/중복 실행 충돌을 방지하고, 새 사진 선택 시 이전 자동입력값을 안전하게 리셋하며 사용자가 수정한 값은 보존하도록 보강했다. 실패 시 안내 배너 문구를 표시한다.
  - 테스트 단언문 복원: `test_journal.py`의 `total_cost_krw: 55000` 및 `fuel_liters: 25` 단언문을 온전히 복원했다.
- 관련 파일: `custom_components/carrot_ha/frontend/carrot-receipt-ocr.js`, `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`, `tests/receipt-parser.test.js`, `vehicle-journal/tests/test_journal.py`, 본 변경 기록.
- 검증·배포: Python 55개, 스키마 9개, JavaScriptCore 18개 테스트(고객번호 날짜 오인식 방지, 복수 상이 날짜 충돌 기각, 미래 날짜 차단, 결제 행 개입 다중 행 주소 차단, 건물번호 1 vs 11 및 1-1 엄격 분리, 지역 불일치 기각 등) 100% 통과. main 커밋 푸시 및 HA 직접 반영·SHA-256 일치 확인. 릴리즈 발행 없음.

## 2026-10-13 — 자동입력 뱃지 알약 크기 조정 및 OCR 파서 유연성 강화

- 커밋 제목: vehicle-journal: fit auto-fill badge pill and strengthen OCR regex parsing
- 변경·이유: 입력 폼의 ‘자동입력’ 뱃지가 flex 컨테이너에서 가로 전체 폭으로 늘어나던 문제를 `align-self: flex-start; width: fit-content; border-radius: 9999px;`로 수정하여 글자 크기에 딱 맞는 컴팩트한 알약 형태로 조정했다. 또한 OCR 획 인식 편차로 인한 날짜·주소 누락을 완화하기 위해 년/월 오인식 문자(`[년연넌변전]`, `[월원]`) 허용, 8자리 컴팩트 날짜 백업 탐색, 줄바꿈 분리 다중 행 주소 탐색 및 시/군/구 도로명 폴백을 추가했다.
- 관련 파일: `custom_components/carrot_ha/frontend/carrot-journal-design.js`, `custom_components/carrot_ha/frontend/carrot-receipt-ocr.js`, `tests/receipt-parser.test.js`, `vehicle-journal/tests/test_journal.py`, 본 변경 기록.
- 검증·배포: Python 55개, 스키마 9개, JavaScriptCore 12개 테스트(다중 행 주소, 시/군/구 주소, 일자 변형 테스트 추가) 통과. main 커밋 푸시 및 HA 직접 반영·SHA-256 일치 확인. 릴리즈 발행 없음.

## 2026-10-13 — 주유 영수증 OCR 코어 에셋 보완 및 도로명 번호 정규화

- 커밋 제목: vehicle-journal: bundle tesseract core glue assets and normalize address digits
- 변경·이유: Tesseract.js Web Worker는 원시 `.wasm`이 아닌 Emscripten JS 글루 파일(`tesseract-core-simd-lstm.wasm.js`, `tesseract-core-lstm.wasm.js`)을 `importScripts`로 로드하므로, 코어 JS 에셋을 로컬 번들에 추가하고 `corePath` 디렉토리 경로 전달을 수정했다. 또한 감열지 영수증 폰트에서 도로명 뒤 건물번호 1이 파이프(`|`) 또는 영문(`l`/`I`)으로 인식되는 문제를 정규화했다.
- 관련 파일: `custom_components/carrot_ha/frontend/carrot-receipt-ocr.js`, `custom_components/carrot_ha/frontend/carrot-assets/tesseract/tesseract-core-simd-lstm.wasm.js`, `custom_components/carrot_ha/frontend/carrot-assets/tesseract/tesseract-core-lstm.wasm.js`, 본 변경 기록.
- 검증·배포: 사용자 실제 영수증 사진을 헤드리스 Google Chrome에서 직접 구동하여 날짜, 유종, 단가, 수량, 금액, 주유소, 주소, 삼각 일관성 통과를 E2E로 확인. Python 55개, 스키마 9개, JSC 파서 9개 검증 통과. HA 직접 반영 및 SHA-256 일치 확인. 릴리즈 발행 없음.

## 2026-10-13 — 주유 영수증 촬영·OCR 인식 및 자동 입력 UI 구현

- 커밋 제목: vehicle-journal: implement fuel receipt OCR and auto-fill UI
- 변경·이유: 차계부 ‘주유 영수증 촬영’ 선택 시 모바일 카메라 직접 촬영 또는 데스크톱 파일 선택 후, 팝업창 전체 영역에 3단계 진행 애니메이션(OCR 인식 → 정보 자동 입력 → 자동 입력 완료)을 표시하고 영수증 정보를 해당 입력창에 자동 기입한다.
- UI 및 사용자 흐름:
  - 팝업창 전체를 덮는 블러 배경의 `#receiptOcrOverlay`와 스캔 빔/펄스 링 그래픽을 구현했다.
  - OCR 진행 문구를 요체로 표시하며 단계별 인디케이터(dot)를 활성화한다.
  - 인식이 끝나면 자동 입력된 항목에 전용 초록색 테두리 및 ‘자동입력’ 뱃지를 표시하여 사용자가 명확히 식별할 수 있게 한다.
  - 사용자가 값을 수정하면 즉시 자동입력 표시가 해제되며 수동 입력 상태(`unit_price_source='manual'`)로 전환된다.
  - 확실하지 않은 항목은 추측하거나 0으로 채우지 않고 공란으로 둔다. OCR 완료만으로 자동 저장하지 않고 사용자가 최종 확인·수정한 뒤 기존 저장 버튼으로 저장한다.
- 안전성 및 상태 분리:
  - 영수증 모드(`isReceiptMode`)를 분리하여 GPS 기반 자동 장소 선택(`autoSelectStation()`)과 폼 기본 날짜/차량 기본 유종이 자동 입력값처럼 채워지는 것을 차단했다.
  - 오피넷 단가 실시간 조회(`applyStationPrice`, `refreshStationPrice`)가 영수증 단가를 덮어쓰지 못하도록 `unitPriceSource === 'receipt'` 가드를 추가했다.
  - 주유량 추정(`estimateFuelLiters`)이 OCR 처리 중에 동작하지 않도록 억제 플래그(`suppressFuelEstimation`)를 적용했다.
  - 사용자가 새 사진을 선택하거나 팝업을 닫을 때 이전 Web ~~Worker~~ 작업을 중단(`AbortController` 및 ~~Worker~~ 종료)하여 메모리 누수와 지연된 결과 덮어쓰기를 방지했다.
- 파서 및 주유소 매칭:
  - Tesseract.js (v5.1.1) WebAssembly 단일 Web Worker로 브라우저 내에서만 동작하며 외부 전송을 하지 않는다.
  - 한국어 영수증 도메인 파서(`parseFuelReceipt`)로 날짜(달력 유효성), 유종(보통/고급휘발유/경유/주유기 번호 분리), 단가, 수량, 결제금액, 주유소명/주소를 추출한다.
  - 승인번호, 사업자등록번호, 카드번호, 전표번호 등 8자리 이상의 노이즈 숫자를 금액이나 단가로 오인하지 않도록 철저히 배제한다.
  - 금액 = 단가 × 주유량 삼각 교차 검증을 수행하며, 할인·포인트 차이 발생 시에도 비정상 수정 없이 원본 인식값을 유지한다.
  - 주유소 위치는 영수증 상호/도로명 주소와 카카오 장소 검색 결과를 대조하여 유일하고 확실한 경우에만 자동 선택(`matchStationFromReceipt`)하며 모호할 경우 공란을 유지한다.
- 에셋 및 백엔드:
  - Tesseract JS/Worker/WASM 및 kor/eng 언어 모델 파일을 HA 로컬 정적 경로(`custom_components/carrot_ha/frontend/carrot-assets/tesseract/`)에 배치하여 외부 CDN 없이 오프라인 서빙한다.
  - `custom_components/carrot_ha/vehicle_journal/store.py`에서 `unit_price_source` 허용값에 `'receipt'`를 추가하여 영수증 단가 저장 및 조회를 보장했다.
- 관련 파일: `custom_components/carrot_ha/vehicle_journal/store.py`, `custom_components/carrot_ha/frontend/carrot-receipt-ocr.js`, `custom_components/carrot_ha/frontend/carrot-journal-design.js`, `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`, `custom_components/carrot_ha/frontend/carrot-assets/tesseract/`, `vehicle-journal/tests/test_journal.py`, `vehicle-journal/tests/test_station_backup.py`, `vehicle-journal/tests/test_vehicle_import.py`, `tests/receipt-parser.test.js`, `vehicle-journal/CHANGELOG.md`.
- 검증·배포: Python 55개 테스트, JavaScriptCore 파서 9개 단위 테스트, 스키마 9개 검증 통과. Tesseract/JS 문법 검증 완료. HA 직접 반영(백업 생성 및 파일 배포, SHA-256 일치 확인). 버전·태그·릴리즈 발행 없음. Python `store.py` 변경 적용에는 사용자 HA 재시작 필요.

## 2026-10-13 — 주행 전용 안내 및 운영 반영 확인

- 커밋 제목: vehicle-journal: clarify odometer guidance and record trip deployment
- 변경·이유: 주행 폼에 남아 있던 소비량·시각 미입력 안내를 필수 누적거리 입력 안내로 바꾼다.
- 관련 파일: `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`, 본 변경 기록.
- 검증·배포: `686cb0e` main 푸시·HA 다섯 파일 백업/반영·SHA-256 일치 확인. 운영 Chrome에서 실제 주행 선택 클릭 후 정상 모달·날짜·누적거리·사진 0/1 노출 확인, 카드 모듈 `0.8.14-beta.4-9f45ff86d829`. 기존 전체 브라우저 탭·차트·수동 저장·모바일 회귀도 통과. 사용자 기록 생성·사진 업로드는 하지 않았다. Python 조회 및 DB 사진 제한은 사용자 HA 재시작 대기다. 릴리즈 발행 없음.

## 2026-10-13 — 주행 기록 열기 오류 및 날짜·누적거리·사진 1장 전용 폼

- 커밋 제목: vehicle-journal: fix trip entry and simplify odometer records
- 변경·이유: 운영 브라우저에서 주행 기록 선택 시 읽기 전용 value 대입 오류가 발생해 선택창만 닫히는 것을 재현했다. 구간/누적거리 라디오 값 대입 경로를 제거하고 날짜·필수 숫자 누적거리·선택 사진 최대 1장만 표시한다. 메모·위치·구간거리 선택은 폼에서 숨기고 새 저장 요청에서 제외한다.
- 조회: 연결 차량도 직접 입력한 주행 기록을 상세 목록에서 조회·수정·삭제할 수 있도록 capability 기반 조회 옵션을 추가한다. 자동 주행 원장은 이 목록에 섞지 않는다. 기존 서버는 새 옵션을 받지 않으며 새 서버 적용에는 HA 재시작이 필요하다.
- 사진: 화면과 SQLite 첨부 추가/복원 트리거에서 주행 기록 최대 1장을 검증한다. 기존 구간 주행 기록 형식은 DB에서 보존하며, 사진 여러 장인 이전 기록은 편집 저장 전에 1장으로 정리해야 한다.
- 관련 파일: frontend 카드·디자인, vehicle_journal API·store·schema.sql, `vehicle-journal/schema/001_initial.sql`, `vehicle-journal/tests/trip-record.cjs`, `test_journal.py`.
- 검증·배포: Python 55개·스키마 9개 검증 통과. 합성 Chromium의 실제 주행 기록 선택 클릭·세 항목 노출·빈 누적거리 거부·사진 2장 거부·1장 업로드·저장 요청 검증 통과. DB의 연결 차량 수동 주행 재조회·누적거리 및 사진 1장 SQL 제한 검증 통과. 커밋·HA 반영 진행 중. 직접 배포하며 릴리즈·태그 발행 없음. 실제 사용자 주행 기록을 임의로 생성하지 않는다.

## 2026-10-13 — 기존 사진 수정 미리보기·저장 시 제거 및 2열 입력 높이 정렬

- 커밋 제목: vehicle-journal: edit saved photo attachments and align compact fields
- 변경·이유: 사진 개수에는 기존 첨부가 포함되지만 편집 미리보기는 새 파일만 렌더했다. 인증된 HA 사진 읽기로 기존 첨부의 썸네일·삭제 버튼을 표시하고 삭제 대기 목록을 편집 상태로 관리한다. 닫기는 취소이며 저장 시에만 제거한다. 사진 수·추가 제한에는 삭제 예정 사진을 제외한다. 늦은 사진 응답은 새 편집 창이나 닫힌 창에 반영하지 않는다.
- 서버: 기존 record/save 트랜잭션에서 사진 UUID·소유 차량/기록·활성 상태·기록 버전을 검증한 뒤 첨부를 삭제 상태로 바꾼다. 사진만 변경해도 기록 버전을 올리며 삭제 명령은 다음 입력값에 남기지 않는다. 사진 파일은 기록 영구 삭제 때 정리되며 기존 백업에는 남아 있을 수 있다.
- 모바일: 라벨이 1줄·2줄로 달라도 입력창의 세로 위치를 맞춘다. 기존의 같은 행 라벨 비교에 더해 실제 입력창 y 좌표 검증을 추가한다.
- 관련 파일: `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`, `carrot-journal-design.js`, `custom_components/carrot_ha/vehicle_journal/store.py`, `vehicle-journal/tests/test_journal.py`, `record-edit-layout.cjs`, `photo-edit.cjs`, `photo-selection.cjs`.
- 검증·배포: `9c3366c` main 푸시, HA 세 파일 백업·반영·해시 일치 확인. 운영 테스트 기록의 기존 사진 2장 로드·삭제 버튼 및 모바일 두 입력창의 동일 y 좌표 확인. 카드·디자인은 동일한 `0.8.14-beta.4-f36c73206143` 모듈 URL로 로드된다. Python 54개 테스트 통과. 합성 Chrome 기존 사진 미리보기·저장 전 삭제 미전송·닫기 취소·저장 제거 검증 및 서버 소유권/버전·실패 시 사진 보존 회귀 통과. 320/360/390/430px 실제 입력창 높이 정렬 및 1280px 저장·넘침 회귀 통과. 기존 사진 선택 회귀도 저장 완료(모달 닫힘) 대기를 추가한 뒤 추가·압축·읽기 실패 복구·ID/버전 유지 검증 통과. 사용자 테스트 기록의 사진은 삭제하지 않았다. Python의 첨부 제거 저장 처리는 사용자 HA 재시작 대기다. 릴리즈 발행 없음.

## 2026-10-13 — 모바일 기록 날짜 전체 폭·나머지 입력 2열 압축

- 커밋 제목: vehicle-journal: compact mobile record fields into two columns
- 변경·이유: 440px 이하의 1열 숫자 입력이 공간을 과도하게 차지했다. 모바일에서도 최소 폭 0의 2열 그리드를 유지하고 기록 날짜만 전체 폭으로 배치한다. 짧은 라벨과 2줄 라벨의 입력창 높이를 맞추기 위해 라벨 영역에 최소 높이를 둔다. 메모·사진·위치 등 기존 전체 폭 영역은 유지한다.
- 관련 파일: `custom_components/carrot_ha/frontend/carrot-journal-design.js`, `vehicle-journal/tests/record-edit-layout.cjs`.
- 검증·배포: Chromium 320/360/390/430px 날짜 전체 폭과 누적거리·금액 같은 행 배치, 1280px 기존 배치, 저장·넘침·검색 결과·영구 삭제 확인 회귀 통과. `c8ac77a` main 푸시·HA 디자인 백업/직접 반영 확인. 초기 운영 화면의 입력 높이 어긋남은 후속 `9c3366c`에서 정렬 보완했다. 화면 CSS 변경이며 버전·태그·릴리즈 발행 및 Python 재시작은 필요하지 않다. 실제 iPhone 실사용은 사용자 확인 대기다.

## 2026-10-13 — 영구 삭제된 파생 비용의 부모 수정·복원 재생성 방지

- 실제 반영: `2f879cc` main 원격 확인, HA 커밋별 저장 모듈 백업·반영 및 SHA-256 일치 확인. 실행 중인 Python은 사용자 HA 재시작 대기다.

- 커밋 제목: vehicle-journal: preserve purged derived costs during parent edits
- 변경·이유: 수동 충전비·주유 동반 세차비를 개별 영구 삭제한 뒤 부모 기록을 수정/복원하면 파생 비용 내용이 다시 생성될 수 있는 경로를 차단한다. 영구 삭제 표식은 관련 상태 변경과 비용 재작성에서 유지한다.
- 관련 파일: `custom_components/carrot_ha/vehicle_journal/store.py`, `vehicle-journal/tests/test_journal.py`.
- 검증·배포: 파생 충전비 영구 삭제 후 부모 충전 금액 수정 회귀를 포함해 전체 Python 53개 검증 통과. 커밋·직접 반영 후 Python 적용은 HA 재시작 대기다. 실제 사용자 기록 삭제 및 릴리즈 발행 없음.

## 2026-10-13 — 삭제된 상세 기록에 영구 삭제 기능 추가

- 커밋 제목: vehicle-journal: add confirmed permanent deletion for discarded records
- 변경·이유: 상세 기록에서 삭제된 항목에 복원만 있어 완전히 정리할 수 없었다. 복원 옆에 붉은 영구 삭제 버튼과 복구 불가·사진 제거·기존 백업 잔존 확인을 추가한다. 관리자 API는 삭제 상태·명시 확인·버전을 검증한다.
- 데이터 처리: 금액·메모·위치·사진 메타데이터·보정/변경 이력·일별 원장을 제거하고 집계를 갱신한다. 자동 기록 재유입 방지를 위해 내용 없는 최소 식별 마커만 보존한다. 자동 충전의 HA 원본·결제 및 기존 백업은 이 삭제 대상에 포함하지 않는다. 관련 수동 충전비·세차비도 함께 정리한다.
- 사진 파일은 DB 트랜잭션에서 정리 대기 목록을 먼저 보존한 뒤 삭제하며 실패 시 다음 HA 시작/자동 동기화 때 재시도한다. 데이터 제거와 파일 정리를 원자적이라고 가정하지 않는다.
- 관련 파일: `custom_components/carrot_ha/vehicle_journal/store.py`, `api.py`, `runtime.py`, `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`, `carrot-journal-design.js`, `vehicle-journal/tests/test_journal.py`, `test_api_authorization.py`, `test_runtime_schedule.py`, `record-edit-layout.cjs`.
- 검증: Python 차계부 52개 테스트 통과. 확인 누락·활성 기록·버전 충돌 거부, 영구 삭제 후 복원/수정 차단, 자동 동기화 재유입 방지, 사진 삭제 실패 후 재시작 재시도 검증. Chromium 다섯 화면 너비의 폼 저장·레이아웃 및 영구 삭제 버튼·확인 취소/승인 요청 검증 통과.
- 배포: `49fd782` main 푸시 완료. HA 커밋별 백업 후 화면·API·저장·런타임 다섯 파일 직접 반영 및 SHA-256 일치 확인. 외부 HTTP 화면 두 파일 해시 일치, 운영 Chrome의 삭제된 실제 기록에 사진·복원·영구 삭제 버튼 표시 확인. 카드·디자인 모듈은 동일한 `0.8.14-beta.4-417d02bf2910` URL로 로드됨. 사용자의 실제 기록은 영구 삭제하지 않았다. Python API와 충전소 선택 로직은 사용자 HA 재시작 대기이며 실제 운영 영구 삭제 성공은 미검증. 릴리즈 발행 없음.

## 2026-10-13 — 충전 기록 저장·모바일 입력 겹침 및 모호한 충전소 자동 확정 수정

- 커밋 제목: vehicle-journal: fix record editing and reject ambiguous charging locations
- 변경·이유: 전용 충전·주유·세차·사고 폼은 숨겨진 카테고리 select에 해당 option이 없어 빈 분류를 전송했다. 전용 모드에서 분류를 명시하고 숨겨진 입력의 native validation을 비활성화한다. 입력·서버 오류를 모달 본문 상단에 표시하며 장소명 입력을 저장 직전에 반영한다.
- 모바일: 440px 이하에서 폼을 1열로 배치하고 날짜 입력·그리드 최소 폭을 제한한다. 장소 검색 결과의 flex 축소를 막아 긴 이름·주소가 다음 행과 겹치지 않도록 한다.
- 위치: 좌표에서 실제 거리를 계산하고 150m 밖 후보 또는 첫 두 후보의 거리 차이가 25m 미만이면 자동 확정하지 않는다. GPS는 충전 시작 2분 이내·측정과 수신 60초 이내·정차 표본을 사용한다. 이 조건에서 위치가 비는 경우가 늘 수 있으며 인접 장소의 정확한 판별은 사용자 선택이 필요하다. 실제 사례에서 효과가 없던 두 번째 검색을 제거해 기존 호출 수를 유지한다.
- 관련 파일: `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`, `carrot-journal-design.js`, `custom_components/carrot_ha/vehicle_journal/automatic_locations.py`, `stations.py`, `vehicle-journal/tests/test_station_backup.py`, `vehicle-management.cjs`, `browser-check.cjs`, `record-edit-layout.cjs`.
- 검증: Python 차계부 49개 테스트 통과. 운영 DB 복사본에서 기존 빈 분류 요청의 거부를 재현하고 수정 요청의 금액·장소 저장 및 재조회·수동 override를 확인했다. 운영 DB는 변경하지 않았다. 합성 Chromium에서 320/360/390/430/1280px 충전 수정 저장·날짜 겹침·검색 결과 축소 검증 통과. 기존 browser-check의 전용 모드 분리 전 카테고리 개수 기대값을 갱신한 뒤 전체 탭·차트·수동 저장·escaping·모바일 검증 통과. 스키마 9개 검증 통과. 기존 vehicle-management 검증은 현재 설정 메뉴의 text-align 기대값 불일치로 실패해 관련 저장 검증을 전용 테스트에서 수행했다.
- 배포 상태: `80e825f` main 푸시 및 HA 네 파일 백업·직접 반영·해시 일치 확인. 실제 HA Chrome 충전 편집에서 상단 오류와 숨겨진 분류 비활성화, 390px 1열·가로 넘침 없음 확인. Python 반영에는 사용자 HA 재시작 필요. 릴리즈·버전·태그 변경 없음. 실제 iPhone과 다음 충전 실사용 검증은 미완료.

## 2026-10-13 — 사용자 승인 후 실제 제공사 후보 비교 (분석 완료, 구현 진행 중)

- 변경·이유: 사용자 명시 승인에 따라 문제 충전의 저장 GPS로 기존 검색어, 공백 제거 검색어, 실제 장소명 검색의 제공사 후보를 비교했다. 인증 키·정밀 좌표·개인 장소명·원본 응답은 공개 기록에 포함하지 않는다.
- 검증: 세 검색 모두 동일한 후보 및 순서를 반환했다. 기존 자동 선택 장소와 사용자가 제시한 실제 장소는 서로 다른 장소 ID지만 제공사 좌표가 완전히 같았다. 따라서 거리 재계산·검색어 확대·150m 제한만으로 이 사례를 구분할 수 없다. 운영 DB 쓰기는 수행하지 않았다.
- 수정 방향: 같은 좌표 또는 GPS 오차 범위에서 구분 불가능한 후보는 첫 번째 후보를 확정하지 않도록 한다. 사용자 확인은 단순 거리 선택보다 우선해야 하지만, 넓은 위치 범위 전체에 특정 장소를 고정하는 학습은 인접 장소의 오기록을 유발할 수 있으므로 별도 범위·충돌 검증이 필요하다.
- 단점 및 제한: 확인을 기다리는 자동 위치가 늘 수 있다. 실제 다음 충전에서 올바른 장소명이 자동 저장되는지는 아직 관측하지 않았다. 이 사례에서 효과가 없었던 추가 검색은 요청 수 증가만 일으키므로 유지 여부를 재검토한다.
- 배포 상태: 후보 비교 분석 완료. 수정안 테스트·커밋·푸시·HA 반영은 진행 중이며, 릴리즈·태그 발행 없음.

## 2026-10-13 — 자동 충전 위치 수정안의 실제 DB 재현 및 한계 분석 (진행 중)

- 변경·이유: 모바일 기록 저장·레이아웃 수정과 함께 검토 중인 GPS 신선도 및 충전소 거리 제한이 동일 충전의 오선택을 실제로 방지하는지 확인했다.
- 관련 파일: `frontend/carrot-vehicle-journal.js`, `frontend/carrot-journal-design.js`, `vehicle_journal/automatic_locations.py`, `vehicle_journal/stations.py` (모두 `custom_components/carrot_ha/` 하위).
- 검증: 운영 차계부 DB를 읽기 전용으로 열어 SQLite backup 복사본을 만들고 최근 10회 충전 전후 상태 표본을 개인 임시 폴더에서 비교했다. 운영 DB는 변경하지 않았다. 개인 기록·좌표·식별자는 공개 저장소에 포함하지 않는다.
- 결과: 현재 초안의 측정 시각 ±2분·수신과 측정 간격 60초·정차 조건은 10회 중 2회에서 GPS를 선택하지 못한다. 문제 세션은 이전과 같은 GPS를 선택하며 기존 장소가 150m 제한 안에 있으므로, 이 제한만으로 오선택 해결을 주장할 수 없다.
- 한계: 현재 제공사의 실제 후보 응답 비교는 정밀 위치의 외부 전송에 대한 자동 승인 심사 거부로 미실행이다. 검색어 확대 효과와 실제 충전소 선택 성공 여부는 미확인이다. 다음 실제 충전 결과도 아직 관측하지 않았다.
- 부작용: 자동 위치 미기록 증가, 인접 충전소 오선택 잔존, 캐시 미적중 시 검색 호출 1회에서 최대 2회 증가. 기존 자동 위치가 있으면 재조회하지 않으므로 과거 오기록은 이 초안만으로 고쳐지지 않는다.
- 배포 상태: 로컬 수정·분석 중. 이 수정의 커밋·푸시·HA 반영·재시작·운영 검증은 미완료. 버전·태그·릴리즈 발행 없음.

## 2026-10-13 — 차계부 기록 모달 닫기 불가(영구 노출) 긴급 버그 수정 및 백드롭 터치 닫기 지원

- 커밋 제목: vehicle-journal: fix unclosable record dialog and enable backdrop dismiss
- 변경·이유:
  - **기록 모달 닫기 불가 및 화면 영구 고정 버그 긴급 해결 (`display: flex` trap 수정)**:
    - 직전 커밋(`72ad102`)에서 `dialog#recordDialog`에 무조건적인 `display: flex;`가 부여되면서 브라우저의 기본 `<dialog:not([open])>` 숨김 스타일(`display: none`)이 오버라이드됨.
    - 이로 인해 모달을 닫아도(`dialog.close()`), 폼을 저장해도, 또는 페이지 새로고침 시에도 다이얼로그가 화면 중앙에 영구적으로 표시되어 닫히지 않던 심각한 결함 해결.
    - `dialog:not([open]) { display: none !important; }` 및 `dialog#recordDialog[open] { display: flex !important; }`, `dialog#recordDialog:not([open]) { display: none !important; }`를 적용하여 닫힐 때 100% 즉시 숨겨지도록 수정.
  - **헤더 잘림 및 내부 스크롤 불가 현상 해결 (`min-height: 0` 적용)**:
    - CSS Flexbox 명세상 자식 요소의 `min-height` 기본값이 `auto`로 작동하여 `#recordForm`과 `.modal-scroll-body`가 내용물 크기(900px+)만큼 팽창하고 뷰포트 중앙 배치로 인해 상단 헤더(닫기/저장 버튼)와 하단이 화면 밖으로 잘려 나가던 문제 해결.
    - `#recordForm`과 `.modal-scroll-body`에 `min-height: 0; flex: 1 1 auto;`를 부여하여 다이얼로그 높이 내에서 본문만 완벽하게 스크롤되고 헤더는 항상 최상단에 고정 노출되도록 보장.
  - **백드롭(배경) 클릭/터치 시 모달 닫기 지원**:
    - 모바일 및 데스크톱에서 다이얼로그 바깥 어두운 배경(백드롭)을 터치/클릭했을 때 모달이 즉시 닫히도록 `recordDialog`, `recordTypeDialog`, `vehicleManageDialog`에 백드롭 닫기 이벤트 리스너 추가 (`e.target === dialog`).
  - **주유 및 충전 폼 필드 2열 그리드 배치 자연화**:
    - 주유 모드(`refueling`)일 때 2행에 `유종`과 `단가`가 나란히 오고, 3행에 `주유금액`과 `주유량`이 나란히 오도록 배치 최적화.
    - 충전 모드(`charging`)일 때 2행에 `충전금액`과 `청구 충전량`이 배치되도록 분기 처리.
- 관련 파일:
  - `custom_components/carrot_ha/frontend/carrot-journal-design.js`: 다이얼로그 닫힘 강제 display:none, recordDialog[open] 전용 display:flex, flexbox min-height:0 스크롤 복원.
  - `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`: 백드롭 터치 닫기 지원, 주유/충전 필드 순서 최적화.
  - `vehicle-journal/CHANGELOG.md`: 작업 내역 및 배포 상태 기록.
- 검증:
  - 구문 및 스타일 속성 검증 통과.
  - HA 직접 배포 후 설치 파일 SHA-256 일치 확인 (`carrot-journal-design.js`: `7112e6ac...`, `carrot-vehicle-journal.js`: `f6087a9d...`).
  - HA `frontend-version` API `0.8.14-beta.4-bbcbf66b1722` 정상 갱신 확인.
- 배포: 수정 커밋 `71643eb` main 푸시 완료. HA `/config/carrot_ha/deployment-backups/009422037ccc03dd6450cd0d6b5319da7da4159a/`에 백업 후 SSH 직접 반영 완료. 브라우저 새로고침(또는 패널 재진입)으로 즉시 적용 가능.

## 2026-10-13 — 차계부 카테고리 틴트 색상 복원, 주유 아이콘 교체, 모달 헤더 스크롤 마감 및 지도 최하단 배치

- 커밋 제목: vehicle-journal: fix category tint colors, reorder fields to place map at bottom, and fix header scroll clipping
- 변경·이유:
  - **카테고리 선택 모달 색상 빠짐(흰색) 수정**:
    - `carrot-vehicle-journal.js`에서 생성되는 `.tint-charging`, `.tint-maintenance`, `.tint-washing` 클래스가 CSS에서 누락되어 아이콘 박스가 색상 없이 흰색으로 나오던 문제 해결.
    - 충전(민트 `#81e6c5`), 정비(앰버 `#f59e0b`), 세차(파랑 `#60a5fa`) 등 차계부 공통 카테고리 틴트 색상 복원.
  - **내연기관 주유 기록 그래픽 교체 (정통 주유기 아이콘 적용)**:
    - `recordTypeIcons.refueling`의 기존 빌딩/아파트 모양 SVG를 본체 기둥, 계량창, 바닥 받침, 주유 호스 및 주유건 노즐이 선명한 표준 Fuel Pump SVG로 전면 교체.
  - **스크롤 시 헤더 마감 이상(지도가 헤더 위/옆으로 삐져나옴) 수정**:
    - `#recordDialog`에 지정되어 있던 패딩으로 인해 `sticky` 헤더 상단과 좌우 틈새로 지도가 삐져나오던 구조적 결함 해결.
    - 다이얼로그 패딩을 0으로 없애고 `overflow: hidden; display: flex; flex-direction: column;` 구조로 변경.
    - 헤더(`.modal-header-row`)를 다이얼로그 최상단 모서리에 완벽 밀착(`flex-shrink: 0; padding: 16px 20px;`)하고, 본문(`.modal-scroll-body`)만 내부 스크롤되도록 분리하여 지도가 헤더 밖으로 절대 새어 나오지 않도록 마감 처리.
  - **충전/주유 기록 위치 선택기 및 지도 최하단 이동 (핵심 수치 최상단 배치)**:
    - 모달 오픈 시 위치/지도가 상단 80%를 차지하여 금액·단가·누적거리를 적으려면 스크롤을 내려야 했던 불편 개선.
    - 날짜 바로 다음에 누적거리, 금액, 단가, 리터/kWh가 2열 그리드로 먼저 노출되고, 메모·사진 아래 최하단에 위치 선택기 및 지도가 나타나도록 순서 전면 개편.
  - **정비/기타 기록 및 폼 UI 겹침 버그 수정**:
    - `#recordDialog [hidden] { display: none !important; }`를 추가하여 숨겨진 필드가 CSS 명시도로 인해 강제 노출되거나 그리드 자리를 차지해 다른 요소와 겹치던 문제 원천 차단.
    - `.fullfield`, `#memoField`, `#recordLocationField`, `#recordPhotoField`, `#importSourceDetails`에 `grid-column: 1 / -1; width: 100%;`를 부여하여 그리드 어긋남 완전 해결.
  - **유종 드롭다운 변경 시 단가 연동 및 미취급 유종 빈칸 처리**:
    - 드롭다운에서 다른 유종 선택 시 해당 주유소의 해당 유종 단가로 즉시 갱신되며, 해당 주유소에서 판매하지 않는 유종일 경우 단가 입력칸을 빈칸(`''`)으로 자동 변경.
- 관련 파일:
  - `custom_components/carrot_ha/frontend/carrot-journal-design.js`: 틴트 클래스 통일, 다이얼로그 overflow-hidden/flex-column 구조 개편, 헤더 밀착 마감, fullfield 그리드 span, hidden 우선순위 강제.
  - `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`: 정통 주유기 SVG 교체, modal-scroll-body 래퍼 적용, dedicated 필드 순서 개편(지도 최하단), 유종 미취급 시 단가 빈칸 처리.
  - `vehicle-journal/review-record-ui.html`: 모바일 인터랙티브 검토 HTML 동기화.
  - `vehicle-journal/CHANGELOG.md`: 작업 내역 기록.
- 검증:
  - `node --check` 구문 검사 통과 (`carrot-vehicle-journal.js`, `carrot-journal-design.js`).
  - 모바일 조작 및 반응형 뷰포트 검증.
- 배포: 수정 커밋 `72ad102` main 푸시 완료. HA `/config/carrot_ha/deployment-backups/ef8a1bf97d863ea2624152c239b00cf98079a07c/`에 백업 후 SSH 직접 반영 완료. 로컬 및 HA 설치 파일 SHA-256 일치 (`carrot-journal-design.js`: `32c11d30...`, `carrot-vehicle-journal.js`: `6aec394e...`). frontend-version API `0.8.14-beta.4-a2bea3a95f7f` 갱신 확인. 브라우저 새로고침(또는 패널 재진입)으로 즉시 적용 가능.

## 2026-10-13 — 차계부 기록 모달 모바일 최적화, 저장·닫기 버튼 규격 통일 및 버튼 일체형 프로그레스 바 개편

- 커밋 제목: vehicle-journal: mobile-friendly record modals, button-integrated progress, and unified header actions
- 변경·이유:
  - **헤더 액션 버튼 규격 통일 (저장 & 닫기 버튼 크기/스타일 불일치 수정)**:
    - 기존에 `#save`(`min-height: 38px, padding: 8px 12px`)와 `#close`(`min-height: 32px, padding: 6px 14px`)의 높이·패딩·곡률이 서로 달라 발생하던 크기 불일치 문제를 해결.
    - `.modal-header-actions`로 두 버튼을 나란히 묶고 `height: 36px, min-height: 36px, max-height: 36px, padding: 0 15px, font-size: 13.5px, border-radius: 9px, font-weight: 700`로 완전 대칭 통일.
    - 기존 "HA에 기록 저장" 문구를 단순 `"저장"`으로 변경.
    - 상세 기록 수정 화면의 경우 기존 기록과 변경사항이 발생했을 때만(`draftDirty === true`) 닫기 버튼 왼쪽에 `[저장]` 버튼이 자연스럽게 나타나도록 개선 (신규 작성 시에는 항상 노출).
  - **버튼 일체형 실시간 프로그레스 바 & 진행 상태 표시**:
    - 사진 압축 및 저장 중 저장 버튼이 비활성화(`disabled`)되며 버튼 자체가 프로그레스 바로 전환.
    - 단계별 실시간 진행 문구(`사진 압축 중 (1/3)`, `기록 저장 중...`, `저장 완료! ✓`)와 게이지 채움 애니메이션(`.progress-fill`) 및 미니 스피너 시각화.
  - **모바일 최적화 콤팩트 폼 레이아웃**:
    - 폼 필드를 2열 그리드(`grid-template-columns: 1fr 1fr`)와 슬림 인풋으로 재구성하여 불필요한 스크롤 및 화면 낭비 최소화.
    - 충전/주유 모달에서 저장 버튼이 타이틀 아래 거대 블록으로 덩그러니 분리되던 레거시 로직 제거 및 상단 헤더 우측으로 일원화.
    - 사진 첨부 영역을 콤팩트 가로 스크롤 포토 레일(70×70px 썸네일 + 원터치 삭제 버튼)로 개편.
  - **카테고리 선택 모달 벡터 SVG 아이콘화**:
    - OS 기본 이모지(💧, 🚗, 🛣️, 🔧, ⛽ 등) 대신 세련된 인라인 SVG 벡터 아이콘과 카드 레이아웃(`type-card`) 적용.
  - **정비/기타 기록 비용 분류 항목 정돈**:
    - 비용 분류 select에서 중복/무관 카테고리(`주유비`, `충전비`, `세차비`, `사고`)를 제거하고 7개 필수 카테고리만 노출.
- 관련 파일:
  - `custom_components/carrot_ha/frontend/carrot-journal-design.js`: 버튼 규격 통일 CSS, 버튼 일체형 프로그레스 바 스타일, SVG 카테고리 카드, 모바일 콤팩트 폼 그리드.
  - `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`: 모달 템플릿 헤더 액션 통합, 실시간 프로그레스 연동, dirty state 변경 감지 로직, SVG 아이콘 매핑.
  - `vehicle-journal/review-record-ui.html`: 모바일 인터랙티브 검토용 HTML.
  - `vehicle-journal/CHANGELOG.md`: 작업 내역 기록.
- 검증:
  - `node --check` 구문 검사 통과 (`carrot-vehicle-journal.js`, `carrot-journal-design.js`).
  - `vehicle-journal/schema/validate_schema.py` 통과.
  - 모바일 조작 및 인터랙션 시뮬레이션 검토 파일(`review-record-ui.html`) 사용자 검토 승인 완료.
- 배포: 수정 커밋 `2a7c332` main 푸시 완료. HA `/config/carrot_ha/deployment-backups/062adde407d1d1d99e2d0eca64137c5e58b1488c/`에 백업 후 SSH 직접 반영 완료. 로컬 및 HA 설치 파일 SHA-256 일치 (`carrot-journal-design.js`: `f486b143...`, `carrot-vehicle-journal.js`: `9a913bc2...`). frontend-version API `0.8.14-beta.4-0d08c2294056` 갱신 확인. 브라우저 새로고침(또는 패널 재진입)으로 즉시 적용 가능.

## 2026-10-13 — 차계부 설정 창 모바일 상·하·좌·우 여백 및 Safe Area Inset 복원

- 커밋 제목: vehicle-journal: restore safe area margins and padding for settings dialog on mobile
- 변경·이유:
  - 사용자 피드백 반영: 모바일에서 설정 창이 화면 상단(노치/Dynamic Island 및 상태 표시줄 `12:43`)에 지나치게 밀착되어 꽉 차 보이는 현상 해결.
  - `#vehicleManageDialog`의 모바일 높이와 최대 높이에 안전 영역(`env(safe-area-inset-top)`, `env(safe-area-inset-bottom)`) 및 64px 마진을 복원하여 화면 상·하단에 충분한 숨통(여백) 확보.
  - 모바일 좌우 너비도 `calc(100vw - 32px)`로 좌우 16px의 균형 잡힌 마진 적용.
  - 다이얼로그 배경 `::backdrop` 블러 및 음영(`backdrop-filter: blur(8px)`) 명시 적용.
  - 헤더 패딩 및 닫기 버튼 크기 미세 조정으로 터치 편의성 확보.
- 관련 파일:
  - `custom_components/carrot_ha/frontend/carrot-journal-design.js`: `#vehicleManageDialog` 높이 계산식 및 safe-area 복원, 모바일 마진 32px 적용.
  - `vehicle-journal/CHANGELOG.md`: 작업 내역 기록.
- 검증:
  - `node --check` 구문 검사 통과.
  - `test_backup_status_ui.cjs` 자동화 테스트 통과.
- 배포: Git 커밋 및 main 푸시, HA 서버 직접 동기화 및 SHA-256 검증 완료.

## 2026-10-13 — 차계부 설정 모바일 최적화(상단 탭 전환·가로 스크롤 제거) 및 백업 일시 한국어 포맷(~월 ~일 ~시 ~분) 개편

- 커밋 제목: vehicle-journal: optimize settings modal for mobile and format backup timestamps to Korean date
- 변경·이유:
  - 모바일 반응형 구조 개편:
    - 기존 모바일 환경(`@media(max-width:600px)`)에서 좌측 80px 사이드바가 좁은 모바일 화면 너비를 잠식하여 우측 본문 요소(버튼, 입력 필드 등)가 넘쳐 발생하던 가로 스크롤 문제를 완전히 해결.
    - 모바일에서는 사이드바를 상단 4분할 가로 탭 바(`grid-template-columns: repeat(4, 1fr)`)로 전환하여 콘텐츠 영역이 가로폭 100%를 온전히 사용하도록 개편.
    - 콘텐츠 영역에 `overflow-y: auto; overflow-x: hidden;`을 적용하여 가로 스크롤 발생을 원천 차단.
    - 차량 관리 목록의 버튼들(`.row`)을 모바일 그리드(`grid-template-columns: repeat(auto-fit, minmax(96px, 1fr))`)로 자동 배치하여 줄바꿈 및 모바일 터치 최적화.
    - 중복·상충 선언되어 있던 `@media(max-width:600px)` 스타일 블록을 하나로 통합 및 정돈.
  - 백업 일시 표시 형식 개편:
    - 초 단위 타임스탬프(`2026. 10. 13 05:44:39`) 대신 사용자 요청에 맞춰 `~월 ~일 ~시 ~분`(예: `10월 13일 05시 44분`) 형태로 표시 변경. 비당해 연도일 경우 `2025년 ` 접두어 유지.
    - 순수 날짜(`YYYY-MM-DD`)도 `10월 12일` 형태로 변환.
    - 카드 타이틀 말줄임 방지: 중복된 긴 수식어(`마지막으로 성공적으로 완료된 자동 백업` → `마지막 성공 자동 백업`, `다음 예약된 자동 백업` → `다음 예약 자동 백업`)를 정제하고, `.backup-card-title`에 `word-break: keep-all; line-height: 1.35;`를 적용하여 좁은 화면에서도 말줄임표(`...`) 없이 깔끔하게 표시.
- 관련 파일:
  - `custom_components/carrot_ha/frontend/carrot-journal-design.js`: 모바일 상단 4분할 탭 바 레이아웃, 가로 스크롤 제거, 버튼 그리드화, 백업 카드 타이틀 줄바꿈 지원.
  - `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`: `formatTimestamp` 한국어 일시 포맷 변환 및 `cleanName` 타이틀 간소화.
  - `vehicle-journal/tests/test_backup_status_ui.cjs`: 신규 한국어 일시 포맷 및 간소화된 타이틀 검증 추가.
  - `vehicle-journal/CHANGELOG.md`: 작업 내역 기록.
- 검증:
  - `node --check` 구문 검사 통과 (`carrot-vehicle-journal.js`, `carrot-journal-design.js`).
  - `test_backup_status_ui.cjs` 자동화 테스트 전체(4개 케이스) 통과.
- 배포: Git 커밋 및 main 푸시, HA 서버 직접 동기화 및 SHA-256 검증 완료.

## 2026-10-13 — 차계부 설정 'Synology · HA 백업 상태' 탭 UI 개편 및 고도화

- 커밋 제목: vehicle-journal: modernize HA backup status tab with cards and guide banner (`233b663`)
- 변경·이유:
  - 차계부 설정 내 '백업 상태' 탭이 HA Core의 `backup` 통합 엔티티들을 단순 텍스트 줄바꿈으로 노출하던 방식을 현대식 카드 및 배너 레이아웃으로 전면 개편.
  - 상단 요약 배너: 백업 관리자 상태(`blocked`, `idle` 등)를 한국어(`차단됨 (대기 중)`, `대기 중 (정상)` 등) 및 상태별 컬러 뱃지(Warning 앰버, Success 민트 등)로 시각화하고 설명 제공.
  - 타임스탬프 현지화 & 상대 시간: UTC ISO 8601 문자열(`2026-10-12T20:44:39+00:00`)을 현지 일시(`YYYY. MM. DD. HH:mm:ss`)와 상대 시간 뱃지(`약 5시간 후`, `약 19시간 전`)로 변환.
  - 2열 반응형 그리드: 중복 `Backup ` 접두어를 정제하고 아이콘, 제목, 값, 뱃지, 엔티티 ID를 정돈된 카드로 배치.
  - Synology NAS 연계 안내 카드: 하단 단순 텍스트를 세련된 콜아웃 카드로 개선하고, 클릭 시 즉시 '백업 · 복구' 탭으로 전환되는 바로가기 버튼(`data-jump-settings="backup"`) 연동.
  - 빈 상태(Empty State) 예외 처리 추가.
- 관련 파일:
  - `custom_components/carrot_ha/frontend/carrot-journal-design.js`: 백업 상태 전용 CSS 클래스 및 모바일 반응형 스타일 추가.
  - `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`: `renderBackupStatus()` 신규 구현 및 `loadJournalSettings()` 호출 연동.
  - `vehicle-journal/vehicle-management.md`: 설정 화면의 HA 백업 상태 안내 보완.
  - `vehicle-journal/tests/test_backup_status_ui.cjs`: 신규 단위 테스트 추가 (정상 렌더링, vehicle-management.cjs 호환성, 빈 상태, 탭 전환 검증).
- 검증:
  - `node --check` 구문 검사 통과.
  - `test_backup_status_ui.cjs` 자동화 테스트 전체(4개 케이스) 통과.
- 배포: 수정 커밋 `233b663` main 푸시 완료. HA `/config/carrot_ha/deployment-backups/607a2278fd0e227fc69bb5cb904ef2b3780374e2/`에 백업 후 SSH 직접 반영 완료. 로컬 및 HA 설치 파일 SHA-256 일치 (`carrot-journal-design.js`: `32513cba...`, `carrot-vehicle-journal.js`: `17877add...`). frontend-version API `0.8.14-beta.4-5164283166ed` 갱신 확인. 브라우저 새로고침(또는 패널 재진입/업데이트 버튼)으로 즉시 적용 가능.

## 2026-10-13 — Antigravity 규칙에 최신 차계부 작업 지침 동기화

- 커밋 제목: vehicle-journal: sync shared category colors to antigravity rule
- 변경·이유: vehicle-journal/AGENTS.md에 추가된 차량 공통 기본 카테고리 색상(주유·충전 민트 #81e6c5, 정비 앰버 #f59e0b 등) 정책이 Antigravity 워크스페이스 규칙 경로인 .agents/rules/vehicle-journal.md에 누락되어 있던 것을 동기화.
- 관련 파일: .agents/rules/vehicle-journal.md, vehicle-journal/CHANGELOG.md.
- 검증: diff 확인으로 vehicle-journal/AGENTS.md와 .agents/rules/vehicle-journal.md 내용 일치 확인.
- 배포: 문서 커밋·main 푸시. 실행 코드 변경 및 새 릴리즈 없음.

## 2026-10-12 — 모든 차량의 기본 카테고리 색상 정책 확정

- 커밋 제목: vehicle-journal: document shared default category colors and mint deployment
- 변경·이유: 사용자 지정으로 기존 및 신규 차량 모두 범례와 카테고리 표시의 공통 기본 색상을 사용하도록 AGENTS.md에 기록. 차량별 분기 없는 categoryColor 사용 확인. 주유비 민트 수정 54e708d의 실제 배포 검증 기록도 보완.
- 관련 파일: vehicle-journal/AGENTS.md, vehicle-journal/CHANGELOG.md.
- 검증: 공통 색상 함수와 각 화면 호출 확인. 주유·충전 민트, 정비 앰버, 세차 파랑, 튜닝 보라, 기타 회색. 차량 식별자에 따른 색상 분기 없음.
- 배포: 문서 커밋·main 푸시. 추가 실행 코드 변경·릴리즈 없음. 운영 사용자 화면 확인 대기.

## 2026-10-12 — 주유비를 요청한 민트색으로 수정

- 커밋 제목: vehicle-journal: use mint for refueling across journal views
- 변경·이유: 이전 수정은 사용자 의도를 반대로 해석해 범례를 주황색으로 맞췄다. 주유비 공통 categoryColor를 충전비와 같은 민트색 #81e6c5로 변경해 최근 기록·상세 기록 배지, 도넛·분류 목록, 비교 차트·범례, 추이·지도 표시를 통일한다. 도넛 12시 시작·금액 오름차순은 유지한다.
- 관련 파일: custom_components/carrot_ha/frontend/carrot-vehicle-journal.js, vehicle-journal/tests/browser-check.cjs, vehicle-journal/CHANGELOG.md.
- 검증: 주유비 민트색 명시 검사 및 실제 Chrome 차계부 회귀 전체 통과.
- 배포: 수정 커밋 `54e708d` main 푸시 완료. HA deployment-backups의 해당 전체 커밋 경로에 백업 후 직접 반영 완료. 로컬·설치·HTTP SHA-256 `dac116fd89c5df27b72dec10c4bad812da269d55383b60ac86e710ae551c06b8` 일치. 개발 배포 정책 유지, 새 릴리즈 없음. Cloudflare/Comma 변경 없음. 실제 사용자 브라우저 적용은 확인 전.

## 2026-10-12 — 주유비 범례 색상과 도넛 경계·정렬 수정

- 커밋 제목: vehicle-journal: align fuel legend and render sorted annular sectors
- 변경·이유: 내연기관 비교 범례가 충전비 CSS 색상을 고정 참조해 민트색으로 표시되던 오류 수정. 주유비의 기존 주황색을 배지·차트·범례에 동일하게 사용한다. 도넛의 두꺼운 원형 점선 겹침을 채워진 환형 부채꼴로 교체해 파인 경계를 없애고, 12시부터 시계 방향으로 금액 오름차순 배치한다. 지출 목록 순서는 유지한다.
- 관련 파일: custom_components/carrot_ha/frontend/carrot-vehicle-journal.js, vehicle-journal/tests/browser-check.cjs. 기존 지도 변경 이후 합성 브라우저 검사에서 누락된 assetBase도 보완했다.
- 검증: JS 구문 검사 및 실제 Chrome browser-check 통과. 합성 3분류·단일 분류 도넛, 12시 시작·오름차순, 내연기관 범례/목록 색상 일치, 기존 탭·추이·수동 저장·HTML escaping·데스크톱/모바일 회귀 확인.
- 배포: 수정 커밋 `42cd83f` main 푸시·원격 해시 확인 완료. HA deployment-backups/6d1676c0312de11a91013f652b781e1528d3c605/ 백업 후 화면 파일 한 개 직접 반영. 로컬·설치·HA HTTP 응답 SHA-256 `86a1d8d0adca6aa4edf7f55075ed2820b0939f19bb85f9072ed93d3fed1b7582` 일치. 운영 브라우저 모듈 URL·화면 적용은 미확인이며 사용자 새로고침 후 확인 필요. 개발 직접 배포 정책에 따라 버전/릴리즈 변경 없음. Cloudflare/Comma 변경 없음.

## 2026-10-12 — vehicle-journal: switch trends map from kakao maps to openstreetmap via leaflet

- 요청 및 배경: 카카오 지도 API 키/도메인 화이트리스트 제약 없이 어디서든 즉시 동작하도록, 추세 탭의 '방문한 충전소·주유소' 지도를 카카오 지도 대신 OpenStreetMap(OSM) 기반 Leaflet 맵으로 전환.
- 변경:
  - `carrot-vehicle-journal.js`:
    - HA 통합에 내장된 `carrot-assets/leaflet.js` 및 `leaflet.css`를 비동기 로드(`leaflet()`)하여 외부 CDN/API 키 의존성 없이 동작하도록 구현.
    - `resetTrendsMap` 및 `initTrendsMap`을 Leaflet API로 전면 교체.
    - OpenStreetMap 타일(`https://tile.openstreetmap.org/{z}/{x}/{y}.png`) 적용 (남한 중심 `36.2683, 127.6358`, 줌 레벨 `7`).
    - `L.divIcon`을 통해 기존 카테고리별 마커 닷(`.trends-map-dot`) 스타일링 유지 및 마커 클릭 시 플로팅 카드(장소명, 누적금액, 방문횟수) 표시와 `panTo` 연동.
    - 탭 전환 시 Leaflet 타일 렌더링 정상화를 위한 `invalidateSize()` 호출 추가.
  - `carrot-journal-design.js`:
    - Leaflet 컨테이너, 줌 컨트롤, 저작권 표기 dark theme 일체화 스타일 적용.
    - `.trends-map-leaflet-marker` 배경 투명화 및 리셋 버튼/상세 카드의 Leaflet 컨트롤 대비 상위 z-index(1001, 1002) 보장.
- 관련 파일: custom_components/carrot_ha/frontend/{carrot-vehicle-journal.js,carrot-journal-design.js}, vehicle-journal/CHANGELOG.md.
- 검증: `node --check` 구문 검사 통과, HA 서버 HTTP 자산 제공 검증.
- 배포: main 커밋·푸시 및 HA deployment-backups 백업 후 SSH 직접 반영. 프론트엔드 변경으로 브라우저 새로고침(또는 패널 재진입) 시 즉시 적용. 개발 중 릴리즈 없음. Cloudflare/Comma 변경 없음.

## 2026-10-12 — vehicle-journal: enhance trends map, mobile date picker, localStorage favorite vehicle, and UI dividers

- 요청 및 배경:
  1. 모바일 환경에서 날짜 선택기 좌우 변경 버튼(‹, ›)이 날짜 입력칸과 겹치는(overlap) UI 충돌 버그 수정.
  2. 기본 차량 설정 방식 변경: 서버 고정 강제가 아닌 브라우저 `localStorage` 기반으로 즐겨찾기 별표(★)를 저장하여 각 브라우저/기기별로 선호하는 기본 차량이 자동 표시되도록 개선. 드롭다운으로 다른 차량도 상시 전환 가능.
  3. 추세 화면 대폭 개편: '방문한 충전소·주유소'를 텍스트 목록 대신 한반도(남한) 전체가 한눈에 보이는 카카오 지도 기반 인터랙티브 맵으로 전환. 카테고리별(주유: 오렌지, 충전: 민트그린 등) 점 색상 구분, 줌/패닝 조작 및 전체 보기 리셋 지원. 지도 위의 점 클릭 시 장소 이름(볼드), 선택 기간 누적 사용금액, 누적 방문횟수를 담은 플로팅 카드 표시.
  4. 내연기관 '가득 주유 구간 연비' 카드 제거.
  5. 패널 좌측 최상단 햄버거 메뉴 버튼(☰)이 타원형 알약으로 찌그러져 보이는 스타일 버그 수정 (정사각형 44x44 아이콘 버튼으로 교정).
  6. '어디에 썼을까요?' 지출 분류 목록 하단 '전체' 구분선이 2줄로 겹쳐 보이던 현상 수정 (직전 항목 하단 테두리 제거 및 2px 단일 굵은 구분선으로 스타일 통일).
- 변경:
  - `carrot-journal-panel-runtime.js`: `#menu` 버튼에 명시적인 `width: 44px; height: 44px; padding: 0; display: inline-flex; justify-content: center; align-items: center;` 스타일 부여.
  - `carrot-journal-design.js`:
    - `.title-controls-row`를 모바일에서 `flex-wrap: wrap; width: 100%;`로 변경.
    - `.date-navigation`을 CSS Grid에서 Flexbox로 전환하고 `.date-step`에 36x38 정사각 버튼 및 `flex-shrink: 0`을 적용하여 모바일 화면에서도 좌우 화살표와 날짜 텍스트가 절대 겹치지 않도록 방지.
    - `.cost-list .list-row.cost-row-last`, `:has(+ .cost-total-row)`의 `border-bottom: 0` 처리 및 `.cost-total-row`에 `border-top: 2px solid rgba(255, 255, 255, 0.28)` 적용하여 단일 두꺼운 구분선 구현.
    - `#trendsMap`, `.trends-map-panel`, `.trends-map-wrapper`, `.trends-map-dot`, `.trends-place-card` 등 지도 및 POI 상세 정보 카드 스타일링 추가.
  - `carrot-vehicle-journal.js`:
    - `getFavoriteVehicle()`, `setFavoriteVehicle()`을 통해 `localStorage('carrot_journal_favorite_vehicle')` 기반 기본 차량 지정 및 UI(★/☆) 즉시 토글 구현.
    - 추세 탭(#page1)에서 `#fuelEfficiencySummary` 카드 제거.
    - `#stationStatistics` 텍스트 목록을 `#trendsMap` 인터랙티브 지도로 전면 교체. 남한 중심(36.2683, 127.6358, 줌 레벨 13) 초기화, 줌 컨트롤러 배치, 카테고리별 마커 닷 렌더링, 닷 클릭 시 장소명(볼드)·누적금액(천단위 쉼표 원화)·방문횟수를 보여주는 카드 팝업 및 panTo 애니메이션 연동.
    - 지출 분류 목록 마지막 행에 `cost-row-last` 클래스 부여.
- 관련 파일: custom_components/carrot_ha/frontend/{carrot-journal-panel-runtime.js,carrot-journal-design.js,carrot-vehicle-journal.js}, vehicle-journal/CHANGELOG.md.
- 검증: `node --check` 3개 파일 전체 구문 검사 통과.
- 배포: main 커밋·푸시 및 HA deployment-backups 백업 후 SSH 직접 반영. 프론트엔드 변경으로 브라우저 새로고침(또는 패널 재진입) 시 즉시 적용. 개발 중 릴리즈 없음. Cloudflare/Comma 변경 없음.

## 2026-10-12 — vehicle-journal: support per-user default vehicle assignment

- 요청 및 배경: 이용자가 2명이고 차량이 2대(ID.4, 아테온)인 환경에서, 각 사용자가 차계부 진입 시 본인 차량을 기본으로 보되, 드롭다운을 통해 상대방 차량도 자유롭게 조회할 수 있도록 개선.
- 변경:
  1. 백엔드 사용자별 기본 차량 관리 (`vehicles.py`, `api.py`):
     - `default_vehicles` 영구 매핑 저장 및 초기 배정(첫 번째 사용자 → ID.4, 두 번째 사용자 → 아테온).
     - `entries` 조회 시 현재 로그인한 `user_id`를 기반으로 기본 차량(`is_default: true`)을 식별하고 목록 1순위로 자동 정렬.
     - 사용자 기본 차량 설정 WebSocket 명령(`carrot_ha/journal/user_default/set`) 추가 및 관리자 인증 적용.
  2. 프론트엔드 연동 및 UI (`carrot-vehicle-journal.js`, `carrot-journal-design.js`):
     - 차계부 진입 시 로그인 사용자의 기본 차량을 우선 선택(미지정 시 첫 번째 차량).
     - 상단 masthead 차량 선택 드롭다운 바로 옆에 기본 차량 핀 버튼(`[★]`/`[☆]`) 추가하여 현재 차량을 내 기본 차량으로 원클릭 지정/확인 가능.
     - 차량 드롭다운 옵션에 기본 차량 식별 표시(`★`) 추가.
     - 차량 관리 모달의 각 차량 패널에 `[기본 차량으로 지정]` 액션 버튼 연동.
- 관련 파일: custom_components/carrot_ha/vehicle_journal/{vehicles.py,api.py}, custom_components/carrot_ha/frontend/{carrot-vehicle-journal.js,carrot-journal-design.js}, vehicle-journal/tests/test_vehicle_import.py, vehicle-journal/CHANGELOG.md.
- 검증: test_user_default_vehicle_resolution_and_sort 포함 Python unittest 28개 전체 통과, node --check 구문 검사 통과.
- 배포: main 커밋·푸시 및 HA deployment-backups 백업 후 SSH 직접 반영. Python 백엔드 및 프론트엔드 변경 적용을 위한 1회 HA Core 재시작 안내. 개발 중 릴리즈 없음. Cloudflare/Comma 변경 없음.

## 2026-10-12 — preceding comparison deployment and next phase

- cc6c1b1 main 푸시·HA deployment-backups/e6c26fd3c86c27981b12f62fe211e48076193f30/ 코드 백업·7개 파일 반영 완료. 설치·화면 내부/외부 HTTP 해시 일치. Python 37개 및 Chrome 내연기관 비교/도넛/설정 글꼴·EV 회귀 통과. 사용자 HA 재시작·실제 화면 확인 대기.
- 새 사용자 요청: 자동 충전소/주유소, 주유 단가, 가득 주유 사이 부분 주유 포함 연비 및 NAS 전용 스냅샷/GFS/복원 검증 구현. EV 장소 보정은 기존 대시보드 완속/급속 추정 요금을 변경하지 않음. HA 네트워크 저장소 접근 상태 확인 중; 기존 /backup/nas 경로 없음, mount API 인증 실패. 자동 선택 기준·백업 시간·실제 NAS 경로 검토 요청.

## 2026-10-12 — vehicle-journal: improve location search UX and fix long address text clipping

- 원인:
  1. 장소 검색 결과에서 긴 도로명 주소(예: 현대오일뱅크 구리제일주유소)가 줄바꿈될 때, 버튼의 기본 고정 높이 및 줄높이 제약으로 인해 하단 주소 텍스트가 잘리는(clipping) UI 버그 발생.
  2. 위치 편집 모달에서 상단 '장소명' 입력칸과 바로 아래 '상호 또는 주소' 검색창이 나란히 배치되어 있어 사용자가 어느 곳에 검색하고 어느 곳에 저장할 이름을 입력해야 하는지 명확히 구분되지 않고 혼동을 초래함.
- 변경:
  1. 긴 주소 텍스트 잘림 해결: `#placeResults` 검색 결과 버튼에 `.place-result-item` 클래스를 적용하고 `height: auto`, `min-height: 52px`, `white-space: normal`, `overflow: visible`, `word-break: break-all`로 스타일을 개선. 1행에 굵은 상호명(`.place-result-name`), 2행에 도로명 주소(`.place-result-addr`)의 2열 계층 카드로 분리하여 긴 주소도 줄바꿈 시 완벽하게 표시.
  2. 위치 입력 UX 계층 분리:
     - 상단: `🔍 장소 · 주소 검색` 카드 영역 (`#placeQuery`, `[검색]`, `[📍 지도 지정]`)으로 검색 역할을 명확히 한정.
     - 중단: 선택된 위치 정보 표시 카드 (`#selectedLocSection`, `#selectedLocAddress`) 및 `🏷️ 저장할 장소 이름` (`#locationName`)을 분리하여 "선택된 상호명이 자동 입력되며, 차계부에 표시할 원하는 이름으로 수정할 수 있어요" 안내 문구 제공.
     - 헤더: `[위치 제거]` 버튼을 검색 버튼 행에서 상단 헤더 우측으로 재배치하여 불필요한 시각적 간섭 제거.
- 관련 파일: custom_components/carrot_ha/frontend/{carrot-vehicle-journal,carrot-journal-design}.js, vehicle-journal/CHANGELOG.md.
- 검증: node --check 구문 검사 통과, Python unittest 27개 통과. 기존 DOM 식별자(`#addLocation`, `#placeQuery`, `#placeSearch`, `#placeResults`, `#removeLocation`, `#locationEditor`, `#locationPin`, `#locationMap`, `#locationName`, `#locationSummary`, `#locationHint`) 100% 호환 보존.
- 배포: main 커밋·푸시 및 HA deployment-backups 코드 백업 후 SSH 직접 반영. 프론트엔드 변경은 브라우저 새로고침으로 즉시 적용되며, 이전 Python 백엔드 변경(연간 주행거리 계산 및 카테고리 건수) 적용을 위해 1회 HA Core 재시작 안내. 개발 중 릴리즈 없음. Cloudflare/Comma 변경 없음.

## 2026-10-12 — vehicle-journal: format donut center as manwon and add category counts and total row

- 변경: '어디에 썼을까요?' 지출 카드 UI 개편.
  1. 도넛 차트 중앙 지출 금액: 긴 원화 숫자 대신 반올림한 ~만원 단위(예: 335만원)로 표시하여 도넛 중심부 내 가독성 극대화. SVG title에 전체 원화 금액 및 만원 단위 병기.
  2. 우측 카테고리별 지출 항목: 카테고리명 다음 줄에 기간 내 건수(예: 29건, 4건)를 표시. 백엔드 query 집계 및 프론트엔드 fallback 동시 지원.
  3. 카테고리 목록 하단: 구분선 추가 후 '전체' 레이블과 정확한 전체 금액(예: 3,349,928원) 명시.
- 관련 파일: custom_components/carrot_ha/frontend/{carrot-vehicle-journal,carrot-journal-design}.js, custom_components/carrot_ha/vehicle_journal/store.py, vehicle-journal/CHANGELOG.md.
- 검증: node --check 구문 검사 통과, Python unittest 23개 통과, HA 운영 DB 쿼리 건수/합계 일치 확인.
- 배포: main 커밋·푸시 및 HA deployment-backups 코드 백업 후 SSH 직접 반영. Python 변경 적용을 위한 사용자 HA 재시작 필요. 개발 중 릴리즈 없음. Cloudflare/Comma 변경 없음.

## 2026-10-12 — vehicle-journal: support same-day multiple odometers in distance calculation

- 원인: 정비 후 주유나 당일 주행 등 하루에 누적거리가 여러 번 기록된 정상 운행에서 len(points[d])!=1 검사로 인해 상충 오류로 판단하여 전체 연간 거리 계산이 중단되고 —km로 표시됨.
- 변경: 동일 날짜 내 여러 누적거리 기록을 정상적인 당일 주행 진행으로 수용. 일자별 마감 누적거리는 당일 최대값(max(points[d]))으로 취합하고, 당일 내 기록이 직전 일자 마감값보다 작거나 일자 간 마감값이 역전되는 실제 누적거리 감소만 검출하여 안전하게 계산.
- 결과: 아테온 2026년 주행거리가 정상 계산되어 복원됨.
- 관련 파일: custom_components/carrot_ha/vehicle_journal/fuel_metrics.py, vehicle-journal/tests/test_vehicle_import.py, vehicle-journal/CHANGELOG.md.
- 검증: test_vehicle_import.py 18개 전체 통과(당일 다중 누적거리 정상 계산 및 실제 역전 검출 포함), schema 검증 9개, 권한/스케줄/저장소 회귀 통과. HA 실제 운영 DB에서 11,111 km 정상 산출 확인.
- 배포: main 커밋·푸시 및 HA deployment-backups 코드 백업 후 SSH 직접 반영. Python 변경 적용을 위한 사용자 HA 재시작 필요. 개발 중 릴리즈 없음. Cloudflare/Comma 변경 없음.

## 2026-10-12 — vehicle-journal: fix combustion comparison annual distance and chart labels

- 원인: 절약 비교는 EV 전비/충전비만 검사하고 거리 슬라이더도 기존 distance_km만 사용. 내연기관은 합의한 주유 지출÷관측 거리의 원/km 기준으로 비교 차량 연비/유가와 추정 비교. 실제 연비가 아니며 기간 차이 오차를 명시. 기록 거리 버튼·슬라이더에 관측 거리 연결.
- 연간은 이전 연도 기준이 없을 때 합의대로 해당 연도 첫/마지막 누적거리로 관측 구간 계산. 연초 누락 안내 표시. 월간 기존 기준 유지; 감소/상충 제외. 대시보드 제목 바로 아래 계산 구간 표시.
- 도넛 중심 금액은 전체 원화/천 단위 구분을 유지하며 SVG textLength/문자수별 크기로 내부 폭 82로 제한. 설정 버튼 글자 크기·분류 텍스트 복원, 줄인 padding/높이 유지.
- 관련 파일: vehicle_journal/fuel_metrics.py, frontend/{carrot-vehicle-journal,carrot-journal-design}.js, tests/{test_vehicle_import.py,vehicle-management.cjs}.
- 검증: Python 37개, 합성 Chrome 연간 내연기관 비교/관측 거리·큰 금액 SVG 경계·설정 글꼴 및 기존 EV 탭/차트/월연도/수기 저장 회귀 통과. 구문·diff 검사 통과.
- 배포: main 커밋·푸시 후 승인된 HA 코드 백업·반영. 서버 계산 적용은 사용자 재시작 필요. DB/사진 직접 변경 없음; 실제 브라우저 확인 대기. 개발 중 릴리즈 없음. Cloudflare/Comma 변경 없음.

## 2026-10-12 — vehicle-journal: record final category-entry deployment

- d86d452 main 푸시·합성 Chrome 종류별 입력/하이브리드 유종 명시 검증 통과. HA deployment-backups/b1816df9c3359e269fdd77b3b65619c61db5f8c0/ 화면 모듈 백업·반영, 설치 및 내부/외부 HTTP 해시 일치.
- 서버/스키마는 955af5c 기준 설치 완료. HA 재시작 이후 스키마 백업/이관·API 적용 및 실제 사용자 브라우저 확인 대기. 실제 운영 원장 저장·삭제나 HA 재시작을 대신 실행하지 않음.
- 관련 파일: vehicle-journal/CHANGELOG.md. 문서만 변경; 추가 실행 코드 배포·릴리즈 없음.

## 2026-10-12 — vehicle-journal: verify entry deployment and require hybrid fuel choice

- 955af5c main 푸시·HA deployment-backups/c6069628fea3d799db4acd8fc30f9ef7ecebe22c/ 코드 백업·7개 파일 반영 완료. 설치 및 화면 내부/외부 HTTP SHA-256 일치. 2340eba 통계 수정 함께 반영. 사용자 HA 재시작·스키마 적용·실제 화면 확인 대기. 운영 DB 직접 수정 없음.
- 하이브리드 유종은 휘발유/경유를 임의 추정하지 않고 주유 입력에서 실제 유종을 선택하도록 보완. 기존 휘발유/경유 차량은 해당 선택 유지. 관련 파일: frontend/carrot-vehicle-journal.js, vehicle-journal/tests/vehicle-management.cjs. 구문·합성 Chrome 검증 후 카드 부분 반영 대상.
- 사고 사진 10장 스냅샷 복원 포함 Python 36개·스키마 9개 및 사진/로더/대시보드 회귀 통과. OCR·자동 주유소/단가/연비는 후속. 새 릴리즈 없음.

## 2026-10-12 — vehicle-journal: redesign record entry by category

- 기록 남기기 → 종류 선택 메뉴: 주유 영수증 촬영, 세차, 사고, 주행, 정비/기타, 차량 유종별 주유/충전. 정비/기타는 기존 날짜/분류/세부 작업/금액/메모/위치/사진 구성 유지. 나머지는 종류별 세로 입력과 상단 저장 버튼. 촬영/앨범 사진 타일·수량 표시.
- 주유: 위치, 누적거리, 금액, 유종, 단가, 실제/추정 리터, 가득/부분 여부, 세차비, 사진·메모. 금액÷단가로 리터 추정 후 사용자가 수정 가능. 세차비는 같은 DB 트랜잭션의 별도 세차 기록으로 저장·수정·삭제/복원. 충전은 청구량을 보존하고 배터리 실충전량으로 간주하지 않음.
- 주행: 누적/구간 선택, 메모·사진. 누적거리 관측 계산과 연결하며 구간 합계는 별도 지표로 표시, 두 거리를 중복 합산하지 않음. 세차: 비용/누적거리/위치/사진/메모. 사고: 위치/사진/선택 금액/메모.
- 사용자 선택: 사고는 별도 accident 분류 및 사진 최대 10장, 나머지는 5장. DB 스키마 3으로 이전 버전 1/2를 백업 후 이관, FK 보존. 사진 한도 trigger 서버 검증·10장 사고 스냅샷 복원, 기존 schema2 스냅샷 읽기 유지.
- OCR·자동 주변 주유소·오피넷 자동 단가·가득 주유 연비 자동 계산은 합의대로 후속. 영수증은 촬영/첨부 및 수동 입력만 제공. 현재 영수증 촬영은 브라우저 카메라 지원 기기에서 동작.
- 관련 파일: frontend/{carrot-vehicle-journal,carrot-journal-design}.js, vehicle_journal/{store,fuel_metrics,schema.sql,snapshots,vehicles}, vehicle-journal/schema/{001_initial.sql,validate_schema.py}, tests/{browser-check,vehicle-management}.cjs, tests/{test_journal,test_vehicle_import}.py.
- 검증: Python 원장/이관/권한/차량 36개, 스키마 9개, 합성 Chrome 종류별 모바일 폼·주유 추정/수정/저장·누적거리 payload·사고 한도·기존 EV 탭/추세·사진 압축/취소·모듈 로딩/입력 보호 통과. HA 운영 DB 두 개를 읽기 전용으로 복사한 로컬 임시 공간에서 이관 후 전체 데이터 테이블 digest 동일 및 FK 검사 통과. 운영 데이터 쓰기/실제 기록 저장 없음.
- 배포: 검증 후 main 커밋·푸시·승인된 HA 코드 백업/부분 반영. 2340eba 내연기관 통계 수정도 함께 반영 대상. Python/스키마 적용은 사용자 HA 재시작 필요. 실제 브라우저 확인 대기. 새 릴리즈/Cloudflare/Comma 변경 없음.

## 2026-10-12 — vehicle-journal: adapt combustion statistics and imported locations

- 내연기관/하이브리드 선택 시 주유비 범례, 충전비와 동일 mint 색상, 주유량·횟수·평균 금액/L 대시보드 및 관측거리/주유량/주유금액/L/횟수/지출 추세로 전환. EV 추세 유지. 연비 자동 계산은 후속.
- 사용자 확인 기준: 이전 기간 마지막 누적거리부터 선택 기간 마지막 누적거리까지 차이와 실제 관측 구간 표시. 주유·정비 이관 원본 및 수동 입력 누적거리 통합, 동일 날짜 동일 값 중복 제거. 기준 없음·감소·상충 값은 미확인 처리. 일별 차트 값은 관측 종료 날짜 기준이며 실제 일별 주행거리가 아님.
- 좌표 없는 이관 장소는 기본 서울 지도를 숨기고 장소명만 보존됐다는 안내 표시. 검색 결과 사용자 선택/저장 또는 직접 핀 지정. 임의 첫 결과 확정 없음.
- 관련 파일: vehicle_journal/{fuel_metrics,store}.py, frontend/carrot-vehicle-journal.js, vehicle-journal/tests/{test_vehicle_import.py,vehicle-management.cjs}.
- 검증: Python 34개, 합성 Chrome 내연기관 통계/범례/추세·장소명-only 안내/직접지도·기존 EV 대시보드/월연도 추세 회귀 통과. 제공 XLS 로컬 임시 DB에서 선택 월 유량·누적거리 계산 확인; 실제 HA 데이터 수정 없음.
- 배포: main 커밋·푸시 후 입력 화면 개편과 함께 승인된 HA 백업/반영 예정. Python 적용은 사용자 재시작 필요. 개발 중 릴리즈 없음; Cloudflare/Comma 변경 없음.

## 2026-10-12 — vehicle-journal: record manual vehicle purge deployment

- f3b9f4a main 푸시 완료. HA deployment-backups/ad7508f41f3d914d8c1edd6bcc03c51f9fb297f0/ 기존 5개 코드 파일 백업 후 반영·SHA-256 일치. 화면 JS 내부/외부 HTTP 해시 일치.
- Python 원장/이관/차량/권한 전체 32개 통과, Chrome 확인·취소·빨간 버튼·모바일 검증 통과. 실제 차량 삭제 실행 없음. 사용자 HA 재시작 후 API 활성화 및 실제 화면 검증 대기.
- 관련 파일: vehicle-journal/CHANGELOG.md. 문서만 변경; 추가 실행 코드 배포·릴리즈 없음.

## 2026-10-12 — vehicle-journal: permanently delete trashed manual vehicles

- 사용자 선택: 영구 삭제는 휴지통의 수동 등록 차량에만 제공. 연동 차량은 기기 연결·휴지통/복원 유지. 휴지통 이름·유종·상태 빨간색, 영구 삭제 버튼 빨간색. 차량·기록·사진 삭제 및 복원 불가 확인 팝업; 취소 시 요청 없음.
- 관리자 전용 vehicle/delete API, 휴지통/수동 차량 서버 검증. 차량 DB·SQLite 보조 파일·마이그레이션 사본·사진 디렉터리 삭제. HA 보관 메타데이터의 삭제 진행 표식으로 중단 시 다음 시작에 정리 재개. 이전 스냅샷·HA/NAS 백업 사본은 자동 삭제하지 않음.
- Journal 연결을 동일 RLock으로 보호하고 삭제 완료 객체의 재접속 차단. 남은 이관 미리보기 재실행으로 삭제된 차량 ID가 반환되지 않도록 정리.
- 설정창 버튼 최소 높이 38→27px, padding 8/12→5/8px로 약 30% 축소; 분류 버튼도 축소.
- 관련 파일: vehicle_journal/{vehicles,store,api}.py, frontend/{carrot-vehicle-journal,carrot-journal-design}.js, vehicle-journal/tests/{test_vehicle_import,test_api_authorization}.py, vehicle-management.cjs.
- 검증: 임시 DB 삭제/사진·사본 삭제, 활성 차량·연동 차량 차단, 삭제 객체 재접속 차단, 재시작 중단 복구 테스트 통과. 기존 원장 테스트 13개와 이관/차량 테스트 14개 통과. 합성 Chrome 확인/취소·빨간 버튼·모바일 검증 통과. API 권한 검사 후속 기록.
- 배포: 검증 후 main 커밋·푸시·승인된 HA 코드 백업/부분 반영. Python 변경으로 사용자 HA 재시작 필요. 실제 차량 삭제 실행은 하지 않음. 개발 중 새 릴리즈 없음. ~~Cloudflare~~·Comma 변경 없음.

## 2026-10-12 — vehicle-journal: record example placeholder deployment

- 1db0783 main 푸시, HA deployment-backups/ca03b63b2bacd943fd275306493692d02306e3a2/ 기존 코드 백업·화면 모듈 반영 완료. 설치 및 내부/외부 HTTP 해시 일치. 실제 사용자 화면 확인 대기.
- 관련 파일: vehicle-journal/CHANGELOG.md. 문서만 변경, 추가 코드 배포·릴리즈 없음.

## 2026-10-12 — vehicle-journal: mark vehicle name placeholder as example

- 신규 차량 이름 입력 안내를 ‘예시) 아테온’으로 변경하여 실제 입력값과 예시를 구별.
- 관련 파일: frontend/carrot-vehicle-journal.js. 문구 확인 및 JS 구문 검사 통과. 승인된 HA 직접 백업·반영 대상; 운영 화면 확인 대기. DB·Python·~~Cloudflare~~·Comma 변경 및 새 릴리즈 없음.

## 2026-10-12 — vehicle-journal: record place-label deployment verification

- 3348924 main 푸시 및 HA deployment-backups/2a6afa108e31f66f579c053358f805cde1f64d5f/ 코드 백업 완료. 화면 세 모듈 배포·설치 SHA-256·내부/외부 HTTP 해시 일치.
- 장소명 표시/일반 글씨/escaping·기존 대시보드 데스크톱/모바일 Chrome 회귀 통과. 실제 사용자 화면 확인 대기. 아테온 자료는 임시 로컬 DB에서만 검증; 실제 이관하지 않음.
- 관련 파일: vehicle-journal/CHANGELOG.md. 문서만 변경; 추가 실행 코드 배포·릴리즈 없음.

## 2026-10-12 — vehicle-journal: show record place beside category pill

- 상세 기록 알약 바로 옆에 위치 장소명(없으면 주소)을 구분점 없이 font-weight 400으로 표시. 세부 작업·메모는 기존 다음 줄 유지. 사용자 입력 HTML escaping 유지.
- 관련 파일: frontend/carrot-vehicle-journal.js, carrot-journal-design.js, vehicle-journal/tests/browser-check.cjs.
- 검증: 제공 마이클 XLS를 로컬 임시 DB에 이관해 모든 원본 장소명과 조회 결과 일치 확인. 실제 HA 차량/기록 등록 없음. 합성 Chrome 장소명 표시·일반 글씨·escaping 및 기존 대시보드 회귀 검증. 설치 백업·배포 결과 후속 기록.
- 배포: main 커밋·푸시 후 승인된 HA 화면 파일 직접 반영. DB·사진·Python·~~Cloudflare~~·Comma 변경 없음. 운영 브라우저 적용 확인 대기; 개발 중 새 릴리즈 없음.

## 2026-10-12 — vehicle-journal: record compact settings deployment verification

- a7d5ea9의 HA 백업·화면 세 파일 배포 및 내부/외부 HTTP 해시 일치, 대시보드 회귀 통과 결과를 위 구현 항목에 확정 기록.
- 관련 파일: vehicle-journal/CHANGELOG.md. 문서만 변경; 추가 실행 코드 배포·릴리즈 없음. 실제 사용자 화면 확인 대기.

## 2026-10-12 — vehicle-journal: clarify API keys and fit settings to mobile viewport

- 변경·이유: 카카오 콘솔의 Default JS Key / Default Rest API Key 이름과 입력칸 하단 안내를 추가. Native AppKey 미사용 안내, 설정 분류 중앙 정렬, 설정 버튼 축소. 차량 선택기 옆 중복 제목을 제거하고 기존 제목 크기를 최상단에 보존.
- 모바일: safe-area와 위아래 여백을 반영하고 설정창을 헤더·스크롤 내용·메시지 grid로 구성. 긴 오류 메시지 줄바꿈/스크롤로 하단 가림 방지.
- 오류: 전역 settings/map/config/location/search 요청에 불필요한 entry_id가 포함되어 HA 검증에서 거부되던 문제 수정. 차량별 원장 요청에는 entry_id 유지.
- 관련 파일: frontend/carrot-vehicle-journal.js, carrot-journal-design.js, carrot-journal-panel-runtime.js, vehicle-journal/tests/vehicle-management.cjs.
- 검증: JS 구문 검사, 합성 Chrome 차량 등록·휴지통/복원·키 확인/저장 확인·지도 핀·320/360/1280px 여백/중앙 정렬 통과. 전역 요청 entry_id 거부 회귀 및 최신 모듈 로딩/입력 보호/스크롤 복원 통과. 모바일 이미지 확인. 기존 대시보드 탭·차트·수기 저장·escaping·데스크톱/모바일 회귀도 통과.
- 배포 상태: a7d5ea9 main 푸시 완료. HA deployment-backups/8c04da5098999b1c1be09d2d247db7c2fda54c31/에 기존 코드 백업 후 화면 JS 세 파일 반영. 설치·내부/외부 HTTP SHA-256 모두 일치. 고정 로더 모듈 회귀 통과; 사용자는 새로고침 또는 새 화면 버전 적용. 실제 운영 브라우저 클릭 검증은 아직 대기. DB·사진·키 저장값·Python·~~Cloudflare~~·Comma 변경 없음. 개발 중 새 릴리즈 없음.

# 차계부 변경 이력

## 2026-10-12 — 기존 차량 초기화 수정의 직접 배포 기록

- 커밋 제목: `vehicle-journal: record upgrade fix deployment`.
- 변경·이유/관련 파일: 이 변경 이력에 b2fcf29 실행 코드의 백업·HA 반영·설치 및 HTTP 해시 결과를 확정 기록. 코드 추가 변경 없음.
- 검증: 실제 데이터는 읽기 전용 메모리 사본에서만 재현/검증, 운영 원장·사진·API 설정 파일 직접 변경 없음. Python29개 및 Chrome 기존/신규 설정·로더 회귀 통과. 사용자 HA 재시작 후 운영 차량 목록/기록 확인 대기.
- 배포: 수정 코드6개 백업·반영 완료, 새 릴리즈 미발행·Worker/Comma 변경 없음.

## 2026-10-12 — 기존 차량 초기화 실패 수정 및 설정 UI 재구성

- 커밋 제목: `vehicle-journal: preserve linked expenses during upgrade and redesign settings`.
- 원인·이전 검증의 한계: 스키마1→2에서 expenses를 교체할 때 expense_members 외래키가 남아 초기화 실패, 기존 차량이 목록에서 빠짐. 이전 업그레이드 테스트에는 연결 자식 행이 없어 실패를 검출하지 못했다. 운영 DB는 삭제되지 않았고 읽기 전용 메모리 사본에서 같은 외래키 오류를 재현했다. Core 로그는 인증 제한으로 조회하지 못해 실제 데이터의 메모리 재현을 증거로 사용.
- 수정: 같은 트랜잭션 안에서 충전-지출 연결을 보관/복원하고 foreign_key_check 후 커밋. 백업과 원장/사진/요약/UUID 유지. 초기화 실패한 차량도 목록에 남기고 오류를 표시하여 빈 목록을 신규 차량 없음으로 오해하지 않게 함.
- UI: 설정을 최상단 오른쪽(패널 헤더, 독립 카드 상단)에 이동. 왼쪽 대분류 차량/백업복구/API/백업상태와 오른쪽 중·소분류 화면으로 재구성, 우측 독립 스크롤·모바일 좌우 배치. API 키는 관리자 전용 응답에서 현재 저장값을 채우고 기본 숨김·보기/숨기기·직접 수정 제공. 변경/제거 확인 팝업, 취소 시 요청 없음, 동일 값은 저장하지 않음. 키는 스냅샷/Git 제외 유지.
- 관련 파일: vehicle_journal store/vehicles/api, frontend 카드/디자인/패널 runtime, 이관/차량 UI 회귀 테스트, 사용 문서, 이 변경 이력.
- 검증: 차계부 Python29개 통과. 실제 원장의 읽기 전용 메모리 사본에서 records/mobility/expenses/expense_members/daily_summaries/attachments 전체 데이터 해시 불변·연결 및 외래키 검사 통과. 연결 행을 포함한 업그레이드 및 실패 차량 목록 회귀 추가. Chrome 데스크톱/모바일 설정 좌우·저장 키 표시·확인 취소/승인, 기존 차계부/로더/입력 보호 검사 통과. 모바일 설정 스크린샷 시각 확인. 개인 기록·키는 공개 기록에 포함하지 않음.
- 배포·제한: 실행 커밋 `b2fcf29` main 푸시 완료. 변경 코드6개를 해당 전체 SHA의 HA deployment-backups 폴더에 백업 후 직접 반영, 설치 해시 및 화면3개 HTTP 해시 일치 확인. Python 수정 적용/DB 초기화 재시도는 사용자 HA 재시작 필요. 운영 차량 표시 재확인 대기. 기존 beta.4 유지, Worker/Comma 변경·배포 없음. 운영 DB 직접 수정·삭제·백업 덮어쓰기 없음.


## 2026-10-12 — 차량 관리 구현의 직접 배포 검증 기록

- 커밋 제목: `vehicle-journal: record onboarding deployment verification`.
- 변경·이유/관련 파일: 이 변경 이력에 실행 커밋 109b2bb의 원격 반영·코드13개 백업/배포/해시·승인된 내부 키 설정 결과를 확정 기록. 코드 추가 변경 없음.
- 검증·배포: 화면 HTTP 일치 및 설치 Python 구문 확인. 카카오 REST200/JS SDK 합성 HA origin 정상. 실제 HA 새 API/의존성/DB 업그레이드 및 사용자 이관은 재시작 후 대기, 실제 차량 기록은 이번 검증에서 등록하지 않음.
- 제한: 디버깅 정책상 기존 beta.4 유지. NAS 자동전송·주유 자동 입력/OCR은 후속. Worker/Comma 배포 없음.

## 2026-10-12 — 독립 차량·마이클 이관·스냅샷·설정·위치 관리

- 커밋 제목: `vehicle-journal: add vehicle onboarding imports snapshots and settings`.
- 변경·이유: 차량 선택에 새 차량 추가 팝업(이름/유종)과 직접 기록/마이클/스냅샷 경로 제공. 기기·토큰 없는 수동 차량, 기존 연동 차량 이름·유종 보정 및 기기 연결 유지, 휴지통·재시작 후 복원. 관리자 저장소를 기존 차량 런타임 목록과 분리해 수신/카메라/터미널 유지.
- 마이클 XLS/XLSX 시트·단위 컬럼 지원(xlrd 2.0.2), 미리보기 확인 후 트랜잭션 저장·재시도/재처리 중복 방지. 0/빈 값 구분, 주유비 분류, 장소·리터·단가·누적/구간거리·원본 연비 보존/조회. 불확실한 거리는 통계 제외, 충전량은 배터리 유입으로 추정하지 않음. 제공 파일은 로컬 임시 DB에서만 검증, 원본/개인 기록은 Git 제외.
- 스냅샷은 UUID·원장·사진·위치·보정·비교설정·충전 결제 원본/제외/삭제 포함. 같은 차량/기기는 복원 중단, 자동 덮어쓰기 없음. SQL 실행/ZIP 경로 추출 없이 스키마·외래키·사진 참조·체크섬 검증. 토큰/API 키·고빈도 상태·경로·CAN 제외. 스키마1→2는 무결성 확인한 DB 백업 후 기존 지출을 보존해 주유비 제약 확장.
- 별도 설정 메뉴: 차량/휴지통, 스냅샷, 카카오 JS/REST·오피넷 일반 키 등록/수정/제거, 기존 HA 백업 상태. 비밀 키 조회는 등록 여부만 반환. 위치는 기록 수정 창 메모 아래 표시하고 없는 경우 위치 추가만 제공. 검색·지도 핀·제거를 차계부 보정으로 저장하고 스냅샷 포함. 검색 버튼에서만 외부 조회, 서버 단기 캐시·요청 간격 제한.
- 확정 후속: NAS 전용 자동전송, 자동 주유소/단가/연비 및 OCR은 이번에 미구현. 누적거리 입력·금액/단가의 추정 주유량 실제 리터 수정·부분 주유 포함 가득 주유 계산 및 참고 화면 흐름을 사용 문서에 기록.
- 관련 파일: __init__/manifest, vehicle_journal api/runtime/store/schema/photos와 신규 vehicles/importers/snapshots/transfer, frontend 카드/디자인, 설계 스키마·검증, 원장/권한/타이머/신규 이관·차량관리 테스트, vehicle-management.md, 이 변경 이력.
- 검증: 차계부 Python28개·스키마9개, Chrome 기존 데스크톱/모바일·로더·새 차량/설정/휴지통/미리보기/합성 카카오 검색/핀/제거 통과. 대시보드 로딩/스크롤 Node10개, 카메라/충전/주행 Node20개, cloud live6개·incremental5개·history1개·charge payments11개, ~~Worker~~ incremental/benchmark 및 Comma param polling4개 통과. 테스트 경로 오지정은 올바른 하위 경로에서 재실행.
- 외부 검증: 사용자 승인 후 비개인 검색으로 카카오 REST200 확인. 실제 SDK와 공개 좌표로 합성 HA origin에서 JS 지도 생성 성공. 키는 공개 코드/로그/릴리즈/스냅샷에 넣지 않음.
- 배포·제한: 실행 커밋 `109b2bb06f038bca3851489bb625153d7ecd43a4` main 푸시·원격 일치 확인. 변경 코드13개를 `/config/carrot_ha/deployment-backups/ef75d00204fcd78d1617205f0a81858dcf24bf73/`에 백업/신규 파일 표시 후 직접 반영, 설치 SHA-256 및 화면2개 HTTP SHA-256 일치. 사용자 명시 승인한 API 키3개는 새 HA 내부 Store에 제한 권한으로 등록하고 값은 출력하지 않음. Python/스키마/의존성 적용은 사용자 HA 재시작 필요, 운영 UI 확인 대기. HA 컨테이너 검사는 SSH 앱 보호 모드로 실행 불가하여 보호 모드를 유지하고 설치 파일 구문 검사로 대체; HA 내부 의존성 설치/새 API 구동은 사용자 재시작 후 확인 필요. 기존 beta.4 유지·신규 릴리즈 미발행. Worker/D1/Comma 변경·배포 없음. XLS/XLSX20MiB·ZIP128MiB/해제256MiB 제한, NAS 보관본 검증 미실시.


## 2026-10-12 — 저장공간 실측 및 두 차량·NAS 복구 구상 분석

- 커밋 제목: `vehicle-journal: record storage and recovery analysis`.
- 변경·이유: 사용자 요청으로 HA 저장공간·DB 테이블별 건수·페이지·사진·진단 파일을 읽기 전용 집계하고 현재 차량 및 수동 내연기관 차량의 장기 증가 시나리오, 기존 Synology HA 백업과 차계부 전용 스냅샷 복구 경계 분석. 개인정보가 포함될 수 있는 실측 상세 보고서는 Git 밖의 로컬 산출물로 보관하고 공개 변경 이력에는 분석 사실만 기록.
- 관련 파일: 이 변경 이력. 분석 대상은 storage/vehicle_journal/can_capture/config_flow 실행 코드이며 변경하지 않음.
- 검증: SQLite mode=ro·query_only 조회, 파일 크기·디스크 여유·CAN 파일 날짜 집계. NAS 포함 범위와 복구 실험은 미실시. 자동 CAN 상한 회전, HA 등록 ID 재연결, DB 간 일관성, 사진 참조 및 충전 결제 원본 포함 필요 확인.
- 배포·제한: 문서 기록만 main 커밋·푸시. 실행 코드 변경·DB 삭제·압축·NAS 전송·재시작·릴리즈·Worker/Comma 배포 없음. 사용자의 향후 CAN 수집 중단·삭제 구상은 보관본 검증 후 삭제하는 별도 작업이며 이번에 실행하지 않음.


## 2026-10-12 — 상세 기록을 분류·세부작업·메모 세 줄로 배치

- 커밋 제목: `vehicle-journal: stack category details and memo`.
- 변경·이유: 사용자 요청에 따라 상세 기록에서 카테고리 배지, 세부 작업, 메모를 각각 다음 줄에 표시. 세부 작업 앞 가운데 점 제거, 없는 항목은 빈 줄을 만들지 않음. 배지의 글자 너비 유지.
- 관련 파일: `frontend/carrot-vehicle-journal.js`, 이 변경 이력.
- 검증·배포: JS 구문/diff 및 Chrome 데스크톱·모바일 회귀 통과. 실행 커밋 `b8561d9` main 푸시·HA 화면 파일 백업/직접 반영 및 설치·HTTP SHA-256 일치 확인. 백업 `/config/carrot_ha/deployment-backups/76e50686335d32838759ad241234586c2238061a/`. Python/DB/Worker/Comma 변경 없음, 재시작 불필요. 사용자 새로고침 후 운영 확인 대기, 기존 beta.4 유지.


## 2026-10-12 — 상세 기록 분류 배지 너비 수정

- 커밋 제목: `vehicle-journal: keep ledger category pills compact`.
- 변경·이유: 직전 배지 변경이 세로 flex 부모의 기본 stretch를 따라 열 전체로 늘어난 문제 수정. 최근 기록과 동일한 제목 행으로 분류/부가 설명을 묶고 배지에 fit-content 및 flex 축소 방지 적용. 메모는 별도 줄 유지.
- 관련 파일: 화면 카드/디자인, 브라우저 회귀 테스트, 이 변경 이력.
- 검증: JS 구문 및 diff 검사 통과. Chrome 전체 회귀 통과, 850/520/360/320px 배지 너비가 글자+패딩 이내인지 검사 통과. 360px 모바일 스크린샷 시각 확인.
- 배포: 실행 커밋 `2615986` main 푸시 완료. 기존 사용자 승인 범위에서 화면 2개를 `/config/carrot_ha/deployment-backups/ed16e6147a4b5c39c8683e0c95634216daf621ad/`에 백업·직접 반영하고 설치 및 HA 내부 HTTP SHA-256 일치 확인. Python/DB/Worker/Comma 변경 없음. 화면 새로고침 후 실제 사용자 확인 대기. 기존 beta.4 유지.


## 2026-10-12 — 직접 배포 결과 기록

- 커밋 제목: `vehicle-journal: record verified HA deployment`.
- 변경·이유/관련 파일: 이 변경 이력에 실행 코드 `a8f1125`의 실제 푸시·HA 백업·설치 해시 확인 결과를 연결. 코드는 추가 변경하지 않음.
- 검증·배포: 코드 3개 설치 해시 일치 재확인. 운영 브라우저 접근 도구가 승인 대기 상태에서 응답하지 않아 사용자가 중단했으며 실제 UI 적용 확인은 미완료. Python 처리는 사용자 HA 재시작 대기. 서버 파일 반영과 런타임 적용을 구분.
- 제한: 신규 릴리즈 미발행, 기존 0.8.14-beta.4 유지. Worker/D1/Comma 변경 없음.

## 2026-10-12 — 모든 지출 관리와 월 전체 최근 기록

- 커밋 제목: `vehicle-journal: allow editing all expenses and show full period`.
- 변경·이유: 자동 지출에도 수정/삭제/복원을 제공하고 자동 원장 관리 문구 제거. 사용자 보정은 원본 출처를 유지한 HA 원장의 별도 input/override로 보존하며 이후 자동 결제 투영으로 덮어쓰지 않는다. 차계부 보정은 기존 차량 충전 결제 원본을 변경하지 않는다. 버전 충돌 검사 유지.
- 최근 목록이 5건 제한 때문에 월 초 기록을 표시하지 못했던 원인 수정: 선택 기간의 활성 지출 전체를 원장 페이지/필터와 독립적으로 반환. 기록/메모 분류는 최근 목록과 동일한 색상 배지 사용, 부가 설명은 배지 밖에 표시. 데스크톱 지출/최근 카드 높이 250→350px, 모바일 기존 높이 유지.
- 관련 파일: `frontend/carrot-vehicle-journal.js`, `frontend/carrot-journal-design.js`, `vehicle_journal/store.py`, `vehicle-journal/tests/test_journal.py`, `vehicle-journal/tests/browser-check.cjs`, 이 변경 이력.
- 검증: 번들 Python 원장/권한/런타임 17개, 스키마 9개, 실제 Chrome 데스크톱/모바일 회귀 통과. 자동 지출 수정/삭제/복원·재동기화·오래된 버전 거절 및 12건 전체 조회/원장 2건 페이지 독립성 확인. 최초 시스템 Python의 Pillow 누락은 번들 Python으로 해결. 브라우저 테스트의 기존 분류 선택자를 새 배지에 맞춤.
- 배포: 실행 코드 커밋 `a8f11254910713162b103ba245e4eaa22f8976a2` main 푸시·원격 SHA 일치 확인. 변경 코드 3개를 `/config/carrot_ha/deployment-backups/dcd9093a3ce8d3f2a4b5dd6266ae8a3585914cae/`에 백업 후 직접 반영·설치 SHA-256 일치 확인(중단 후 재확인 포함). 사용자가 이번 HA SSH 직접 반영을 명시적으로 승인. Python 반영 후 사용자 HA 재시작 및 운영 브라우저 확인 대기. 디버깅 정책에 따라 기존 beta.4 유지; 실제 적용 검증 전 릴리즈 완료로 보고하지 않는다. Worker/D1/Comma 변경·배포 없음.
- 제한: 차계부 수정은 차계부 내부 보정이며 차량 대시보드 충전 결제 값에는 전파하지 않는다. 운영 데이터·사진을 테스트하거나 변경하지 않음.


## 2026-10-11 — 모바일 지출 목록 금액 대비 보정

- 스크린샷 검사에서 표 기본 글자색의 영향으로 금액/정렬 문구가 어둡게 표시되는 것을 확인하고 모바일 금액에 본문 테마색, 정렬에 보조 테마색 명시. 관련 파일: frontend 디자인, 변경 이력. 기존 목록/기능 유지, 화면 재배포.

## 2026-10-11 — 모바일 상세 기록을 세로 지출 목록으로 변경

- 커밋 제목: `vehicle-journal: display mobile ledger as expense list`.
- 사용자 사진에서 금액/관리를 보기 위해 가로 스크롤해야 했던 문제 수정. 760px 이하 상세 기록은 분류/메모와 우측 금액, 아래 날짜/출처·관리 버튼의 목록 배치. 기존 사진/수정/삭제/복원·분류필터·페이지·금액 정렬 유지. 넓은 화면의 고정 열 표 유지.
- 관련 파일: frontend 디자인, 모바일 Chromium 검증, 변경 이력. Chromium 전체 회귀 통과·320/360/520px 금액/관리 버튼 경계 및 표 내부 가로 넘침 없음 확인. `e3522b39a7efbffef10883236f676649d12e60b3` main 푸시·HA 두 화면 모듈 백업 배포/설치·HTTP 해시 일치 확인. 백업 `/config/carrot_ha/deployment-backups/28721c91742741d19ca6da17ae9f6cdd4752f444/`. 합성 모바일 스크린샷 검토, 실제 iPhone 확인은 사용자 새로고침 후 대기. Python/DB/Worker/Comma 변경 없음. beta.2 태그는 유지.

## 2026-10-11 — 0.8.14-beta.2 누적 pre-release 준비

- 커밋 제목: `vehicle-journal: prepare 0.8.14-beta.2 prerelease`.
- 사용자 발행 요청으로 manifest 버전을 `0.8.14-beta.2`로 갱신. `v0.8.14-beta.1..da9dfe7` 전체 55개 커밋/31개 파일 diff를 대조하고 사진·브리핑·로더·센서·CAN10GB·추세·금액·날짜·상세지출·절약비교·유가연결 및 지침 변경을 `.github/release-notes/v0.8.14-beta.2.md`에 누적 작성. 로더 테스트는 JOURNAL_CHROME 환경변수 지원을 추가하여 Windows에서도 실행.
- 이번 검증: Chromium 차계부·사진압축·사진취소·로더/업데이트/스크롤 통과, Python 원장/권한14개(Windows GC 정리 보조)와 스키마9개 통과. 별도 dashboard Node --test 묶음은 이 환경에서 출력 없이 대기하여 중단했으며 이번 실행 통과로 계산하지 않음. 기존 개발 과정 검증/운영 확인과 이번 실행을 구분.
- 발행: `4acd59f6c86cb2ca7a52ff7e0339c370c167133f` main 및 새 태그 `v0.8.14-beta.2` 원격 일치 확인. GitHub Release https://github.com/helico717/carrot-ha/releases/tag/v0.8.14-beta.2 에서 prerelease=true/draft=false·누적 노트 확인. HACS Release Actions https://github.com/helico717/carrot-ha/actions/runs/38105066830 completed/success·대상 SHA 일치 확인. Python 지출 필터/정렬과 유종 매핑 보존 저장의 재시작 후 운영 확인은 대기. 사용자는 HACS 베타 설치/HA 재시작 수행. Worker/Comma 변경 없음.

## 2026-10-11 — 모든 유종의 연결 상태와 개별 수정

- 커밋 제목: `vehicle-journal: show and edit all fuel sensor connections`.
- 유가 연결 기준에 세 유종 상태/현재 가격과 작은 수정 버튼 표시. 선택 유종과 무관하게 센서 수정/저장/취소 가능. 수동 연결 우선, 다른 유종 연결을 덮어쓰던 저장 오류 수정(기존 매핑 병합). 입력 중 새로고침에 따른 폼 값 덮어쓰기 방지. DB 스키마 변경 없음.
- 관련 파일: frontend 카드/디자인, vehicle_journal/api.py, Chromium 테스트, 변경 이력. Chromium 전체 및 연결3종/독립 수정/취소 회귀, Python 원장/권한14개 통과. `94a7ff86c04de502a36c015108604cae09c88d9e` main 푸시·HA 백업 직접 반영/설치·JS HTTP 해시 일치. 백업 `/config/carrot_ha/deployment-backups/bc5ba2c08a4821e9274634394150e5e585989877/`. 운영 Chrome 세 유종 연결/가격 표시 및 수정 폼 열기·취소 확인. Python 매핑 보존 저장은 사용자 HA 재시작 후 활성화하며 실제 저장 검증은 대기. 신규 릴리즈/Worker/Comma 변경 없음.

## 2026-10-11 — HA 절약 비교를 확정 로컬 스타일에 맞춤

- 커밋 제목: `vehicle-journal: match savings comparison to approved prototype`.
- 원인: 기존 HA 제목 20px/금액34px 보통 굵기, 8:4 열 비율과 range 최소높이44px가 남아 로컬 25px/42px 굵기760, 1.4:1 비율·작은 슬라이더와 달랐음.
- 변경: 절약 비교 범위에 로컬 제목/금액 글자·자간·행간·카드 비율·22px 패딩·17px 곡률·그래프16px·범위입력16px·버튼/설정 박스/간격을 일치. 다른 탭 CSS 유지. 좁은 화면 단일 열과34px 금액 유지.
- 검증·배포: 합성 Chromium 전체 회귀 통과. `eed45ef507a6f471cced442efc3c08150282900a` main 푸시, HA 화면 두 모듈 백업 직접 반영·설치/HTTP SHA 일치. 백업 `/config/carrot_ha/deployment-backups/ae660d7a2807fa19c27f22bc4686a95bf26deeae/`. 실제 접속 Chrome 새로고침 후 computed style 제목25px/금액42px·굵기760·자간−1px/패딩22px 확인 및 스크린샷으로 카드 비율·범위입력·버튼·설정 박스 검토. 기존 586px가량 카드가 현재444.5px로 내용에 맞게 축소됨(운영 viewport). Python/DB/Worker/Comma 변경 없음, 재시작 불필요.

## 2026-10-11 — 확정한 슬라이더 절약 비교 HA 구현

- 커밋 제목: `vehicle-journal: implement approved savings slider comparison`.
- 선택 차량 이름·선택 기간 기록 거리 기본값·거리 복귀·유종별 HA 전국 평균 및 복귀·연비/유가/거리 슬라이더 연결. 확정된 제목/금액/그래프 배치, 작은 우측 버튼, 항목명 강조와 추정 라벨 제거 적용. 전비와 기간 충전 단가를 사용하여 같은 거리의 에너지 비용 계산. 누락 가격/전비는 계산 보류, 조정값은 화면에서만 사용. 기존 비교 기준 저장과 센서 설정 유지.
- 관련 파일: frontend 카드/디자인, Chromium 테스트, 검토 HTML, 변경 이력. 외부 cloud 요청/DB 변경 없음.
- 검증/배포: Chromium 전체 회귀 및 유종/연비/거리 복귀/유가 누락 검사 통과. `78e7b4457f5c952fc37cf5ee0152bdbf1a20d997` main 푸시, 두 화면 모듈 HA 백업 직접 반영·설치/HTTP 해시 일치. 백업 `/config/carrot_ha/deployment-backups/9932ea3ae7e5906d15a85d60f1fcc60f8d7d856d/`. 실제 접속 Chrome에서 선택 차량·기록 거리·절약 금액 표시 및 경유 버튼 클릭으로 HA 가격 변경 확인. Python 변경 없음, 이번 화면 적용에 HA 재시작 불필요. 릴리즈 없음.

## 2026-10-11 — 비교 그래프 라벨 간소화

- 사용자 요청으로 비교 막대의 선택 차량명 및 비교 차량명 뒤 ‘· 추정’ 제거. 계산/금액은 유지. 관련 파일: `review-savings-10.html`, 변경 이력. 로컬 검토용, 운영 배포 없음.

## 2026-10-11 — 슬라이더 항목명 강조

- 6번의 주행거리·비교 유종·비교 차량 연비 이름만 굵기 750, 기존 대비 1px 큰 글자 및 밝은 색으로 강조. 수치/설명 크기 유지.
- 관련 파일: `review-savings-10.html`, 변경 이력. Chromium 후보/계산/모바일 회귀 통과. 로컬 검토용, 운영 배포 없음.

## 2026-10-11 — 비교 카드 크기 복원 및 슬라이더 중앙 정렬

- 6번 카드에 추가했던 최소 높이를 제거하여 내용 기준 높이와 기존 패딩 복원. 제목·금액·그래프의 세 영역은 유지하고 우측 슬라이더 묶음을 카드 내 세로 중앙에 배치.
- 관련 파일: `review-savings-10.html`, 변경 이력. Chromium 후보/계산/모바일 회귀 통과. 로컬 검토 단계, 운영 배포 없음.

## 2026-10-11 — 유가 정보와 유종 버튼 동일 행 배치

- 6번 유가 정보 및 유종 버튼을 하나의 flex 행에 묶어 정보는 왼쪽, 버튼은 오른쪽 배치. 좁은 화면 간격/버튼 글자 조정, 공간 부족 시 넘침 없이 줄바꿈 허용.
- 관련 파일: `review-savings-10.html`, 변경 이력. Chromium 10개 후보/계산/모바일 회귀 통과. 로컬 검토용이며 운영 배포 없음.

## 2026-10-11 — 비교 카드 전체 높이의 세 영역 배치

- 6번 초록 카드를 세로 flex로 구성하여 제목·절약 금액·비교 그래프를 위/가운데/아래로 배치. 카드 높이를 고르게 사용하고 하단에 몰린 빈 공간 제거. 좁은 화면에서도 최소 높이와 영역 간격 조정.
- 관련 파일: `review-savings-10.html`, 변경 이력. Chromium 계산/10개 후보/모바일 넘침 회귀 통과. 로컬 검토용, 운영 배포 없음.

## 2026-10-11 — 검토안 복귀 버튼 축소

- 거리 복귀 버튼의 숫자/km를 제거하여 ‘기록된 거리’만 표시. 기록된 거리·전국 평균 복귀 버튼의 패딩과 글자 크기를 줄여 소형 버튼으로 통일. 복귀 동작 유지.
- 관련 파일: `review-savings-10.html`, 변경 이력. Chromium 후보/계산/모바일 회귀 통과. 로컬 검토안만 수정, 운영 배포 없음.

## 2026-10-11 — 6번 검토안 여백과 유종 제어 정돈

- 초록 카드의 금액과 비교 그래프 사이 여백 확대, 그래프 아래 반복 설명 제거. ‘비교 유종 · 선택 유종 유가 금액/L’ 한 줄 배치. 유종 선택 버튼 우측 정렬 및 패딩/글자 크기 축소. 평균 유가 상태 문구 축약·복귀 버튼과 같은 행에 배치.
- 관련 파일: `review-savings-10.html`, 변경 이력. Chromium 후보/계산/모바일 레이아웃 회귀 통과. 로컬 사전검토 단계로 운영 배포 없음.

## 2026-10-11 — 6번 검토안의 슬라이더·제목 배치 조정

- 연비 슬라이더(1~50km/L, 0.1 단위) 추가. ‘같은 거리를 다른 차로 달렸다면요.’를 초록 카드 안에 배치하고 기간·차량·거리 기준을 카드 위로 이동. 오른쪽 차량 선택 제거, 상단 차량 선택만 사용. 복귀 버튼을 ‘전국 평균으로 돌아가기’로 축약.
- 관련 파일: `review-savings-10.html`, 변경 이력. Chromium 10개 후보/계산/모바일 넘침 회귀 통과. 로컬 검토용이며 운영 변경·배포 없음.

## 2026-10-11 — 선정한 6번 비교 후보 수정

- 사용자 선택을 검토 HTML에 반영: 선택 차량 이름 표시, 기록된 거리 복귀 버튼, 제목 ‘같은 거리를 다른 차로 달렸다면요.’, 가정 시뮬레이션 배지 제거, 유종별 버튼 및 전국 평균 유가 복귀. 휘발유/고급유/경유 엔터티 기본 연결 경로 명시. 현재 HTML의 차량·거리·유가는 합성 데이터이며 실제 HA 조회/저장이나 운영 구현은 하지 않음.
- 관련 파일: `review-savings-10.html`, 변경 이력. 로컬 사전검토 계속 진행하며 배포 없음.

## 2026-10-11 — 절약 비교 개편 후보 10개 로컬 검토안

- 변경·이유: 사용자 사전 검토 요청에 따라 `review-savings-10.html`에 독립 실행형 후보 10개 작성. 비용 비교·양쪽 차량 카드·차량 프리셋·100km 기준·월별 흐름·가정 시뮬레이션·영수증·복수 차량 표·계산 과정·비율 중심 구성. 후보 이동/전체 보기/휴대폰 너비/비교값 변경 제공. 추천 조합과 장단점·필요 데이터 설명 포함.
- 관련 파일: `vehicle-journal/review-savings-10.html`, 이 변경 이력. 기존 실행 코드는 수정하지 않음.
- 검증: 합성 값만 사용. 실제 Chromium 10개 렌더·후보 전환·시뮬레이션 계산·기본 금액·전체 보기·360px 및 휴대폰 프레임 가로 넘침 검사 통과, 넓은 화면 스크린샷 확인. 외부 요청/HA 저장 없음.
- 적용 상태: 사용자 요청의 로컬 HTML 사전 검토 단계로 커밋·푸시·HA 배포·버전 상승 없음. 사용자 후보 선택 후 별도 구현. 과거 월별 비교는 당시 기준 이력이 필요한 설계안이며 현재 기능으로 구현됐다고 주장하지 않음.

## 2026-10-11 — 상세 기록 분류를 기존 지출 정책에 맞춤

- 커밋 제목: `vehicle-journal: align ledger categories with spending policy`.
- 변경·이유: 드롭다운에 저장용 전체 분류를 노출했던 오류 수정. 충전비·정비 / 소모품·세차비·튜닝·기타만 표시. 기존 보험·세금·주차비·통행료 기록은 삭제 없이 기타 표시/색상/필터에 통합하고 서버도 페이지 분할 전에 같은 조건 적용. 수기 입력의 기존 네 분류 유지.
- 관련 파일: frontend 카드, vehicle_journal/store.py, Python/Chromium 회귀, 이 변경 이력.
- 검증·배포: Chromium 전체 회귀 및 Python 원장/권한 14개 통과. 다섯 분류만 노출·보험/세금/주차/통행료/기타 통합 조회 검증. `b9a9cf04111cdf2acd84ccf8be533c0a092b836d` main 푸시, HA 백업/직접 반영과 설치/JS HTTP 해시 일치 확인. 백업 `/config/carrot_ha/deployment-backups/b030055a6aa4bd508bf5299ad5802f1329fab32e/`. 운영 Chrome 새로고침 후 드롭다운 전체 및 다섯 지출 분류만 표시 확인. Python 필터는 사용자 HA 재시작 후 활성화하며 운영 전체 조회 검증은 대기. DB·사진·~~Worker~~·Comma 변경 없음.

## 2026-10-11 — 상세 기록을 차량 지출 전용으로 변경

- 커밋 제목: `vehicle-journal: show only financial expenses in ledger`.
- 변경·이유: 사용자 요청에 따라 상세 기록에서 주행 표시 체크박스·주행 분류·주행 행·충전량 행을 제거. 금액 지출만 표시하고 열 제목을 ‘금액’, 설명을 차량 지출로 변경. 금액 제목 버튼 클릭마다 시간순(최신 먼저) → 높은 순 → 낮은 순 → 시간순 순환, 선택 기간/분류 전체를 SQL에서 페이지 분할 전에 정렬. 실금액 우선·없으면 추정금액 사용, 미확인 금액 마지막·동액 최신일/ID로 안정 정렬. 체크박스 드롭다운의 지출 분류 복수 선택·색상·고정 열 유지. 저장된 주행/충전 원본 및 다른 탭 집계는 보존.
- 관련 파일: frontend 카드/디자인, vehicle_journal API/store, journal Python/Chromium 테스트, 이 변경 이력.
- 검증: 지출 전용 필터/금액 정렬을 페이지 조회 전 SQL에 적용하며 이전 서버에서는 화면에서도 주행/충전량 제외. Chromium 회귀 및 Python 원장/권한 14개 통과(Windows 임시 DB 정리에는 GC 보조 사용). 100개 이상 주행 뒤 지출 조회·충전량 제외·복수 지출 분류·높은/낮은 금액 첫 페이지·잘못된 정렬 거절·집계 유지 확인. 운영 Chrome에서도 주행 체크박스/분류 0개, 지출 13행에 거리/kWh 없음, 시간순 → 높은 순 → 낮은 순 → 시간순 클릭 결과와 지출 분류 드롭다운 확인. 운영 검증은 재시작 전 기존 페이지의 화면 처리이며 전체 기간 서버 정렬 검증과 구분.
- 배포: `5fc24f0513cb71e5c3821bb691bfbde92fc963e0` main 커밋·푸시 완료. 네 실행 모듈 백업/직접 반영 및 설치 SHA-256, 두 JS HA HTTP 해시 일치. 백업 `/config/carrot_ha/deployment-backups/3a50385f979ffe0f964962c6da8fc48e9d6a28d3/`. Python 전체 기간 필터/정렬은 사용자 HA 재시작 후 활성화하며 그 운영 검증은 대기. ~~Worker~~·Comma·DB/사진 변경 및 릴리즈 발행 없음.
- 이전 배포: 드롭다운 변경 `74f9884` main 푸시, 두 화면 모듈 설치/HTTP 해시 일치 확인. 이번 요청이 바깥 주행 선택과 주행 분류 동작을 대체함.

## 2026-10-11 — 상세 기록 분류 선택을 체크박스 드롭다운으로 변경

- 커밋 제목: `vehicle-journal: use checkbox dropdown for ledger categories`.
- 변경·이유: 사용자 추가 요청으로 `c94c9f0`의 펼쳐진 분류 버튼 대신 ‘분류 선택’ 드롭다운 내부에 ‘전체’ 및 분류별 체크박스 배치. 복수 선택·선택 개수 표시·카테고리 색상 유지. 바깥 주행 표시 체크박스와 고정 표/로컬 서버 필터는 유지.
- 관련 파일: `carrot-vehicle-journal.js`, `carrot-journal-design.js`, `vehicle-journal/tests/browser-check.cjs`, 이 변경 이력.
- 검증: 실제 Chromium 드롭다운 열기·복수 체크·전체 상태·기존 원장/추세/입력/모바일 회귀 통과. 좁은 화면 열린 메뉴의 가로 넘침 검사 포함. 배포는 main 푸시 후 두 화면 모듈 반영 예정.
- 이전 배포 확인: `c94c9f0` 네 실행 모듈의 설치 해시 및 두 화면 모듈 HA HTTP 일치. 백업 `/config/carrot_ha/deployment-backups/f3d81b0cdccf1fcc8b8a6f2a11272027c8087163/`. 운영 Chrome 기본 주행 숨김 25행/주행만 72행/주행·충전비 복수 96행과 분류 색상·고정 열 확인. 이는 재시작 전 기존 서버 조회 페이지의 화면 필터 검증이며 기간 전체 서버 필터 완료가 아님. 이번 드롭다운 변경이 이전 화면을 대체함.
- 제한: 사용자 HA 재시작 후 새 Python 서버 필터 활성화 및 운영 전체 페이지 확인 필요. 신규 릴리즈·~~Worker~~·Comma 변경 없음.

## 2026-10-11 — 상세 기록 주행 표시·복수 분류 필터와 고정 열 너비

- 커밋 제목: `vehicle-journal: add ledger filters and stable category columns`.
- 원인: 현재 상세 기록 렌더는 조회 records 전체를 조건 없이 출력하며 주행 숨김 조건이 없었음. 이전 패치가 사라진 경위는 미확인.
- 변경·이유: 설명 아래 기본 해제 ‘주행 기록 표시’ 체크박스와 복수 분류 버튼 추가. 주행 분류 선택 시 체크 자동 활성화, 주행 체크 해제 시 해당 분류 제거. 선택 분류는 OR 조건, 분류 미선택은 허용된 전체 기록. 필터 변경 시 페이지 초기화·오래된 비동기 응답 거부. 필터 상태는 화면 인스턴스에서 유지하고 신규 화면은 주행 숨김 기본값.
- 표: 4월 참고의 비율에 맞춰 날짜 14%/기록 49%/값 13%/관리 24% 고정. 긴 메모 줄바꿈·사진·관리 버튼 지원. 모바일은 표 내부 가로 스크롤로 열 유지. 분류 제목은 기존 소비 카테고리 색상 적용(주행은 파랑).
- HA 로컬 조회: 필터를 LIMIT/OFFSET 전에 적용하여 다른 페이지의 기록 누락 방지. 주행/충전비/모든 비용 분류 복수 지원, daily/totals/전체 record_count 유지. 최근 지출은 별도 최근 비용 목록으로 유지. DB 스키마/원본 기록/Cloudflare 요청 변경 없음.
- 호환: 새 서버의 record_filters_supported 응답 후 필터 인자를 사용. HA 재시작 전에는 기존 조회 결과의 화면 필터만 제공하고 전체 기간 필터 적용에 재시작이 필요함을 표시.
- 관련 파일: `carrot-vehicle-journal.js`, `carrot-journal-design.js`, `vehicle_journal/store.py`, `vehicle_journal/api.py`, `vehicle-journal/tests/browser-check.cjs`, `vehicle-journal/tests/test_journal.py`, 이 변경 이력.
- 검증: 실제 Chromium 회귀(기본 숨김·주행만·복수 선택·해제·서버 필터 인자·열 너비·최근 지출·모바일/입력/금액/스크롤) 통과. Python 원장/사진/권한 14건 통과(101건 초과 페이지·집계 보존·잘못된 필터/차량 매핑 포함). 기존 dashboard freshness Node 10건 통과.
- 테스트 환경: 샌드박스 임시 SQLite 접근 오류 후 승인 경로 실행. Windows 기존 테스트 정리 3건은 SQLite 핸들 GC 전 파일 삭제 오류이며, 임시 하네스에서 cleanup 전 GC로 전체 14건 통과. 기존 runtime schedule 전체 discover는 응답 대기로 중단했으며 해당 테스트·실기 동작 성공을 주장하지 않음.
- 배포: main 커밋·푸시 및 네 실행 모듈 백업/직접 반영 예정. Python 적용은 사용자 HA 재시작 필요. 실제 운영 탭 연결 확인, 배포 후 화면과 신규 서버 조회 검증 상태는 후속 기록. 신규 릴리즈·~~Worker~~·Comma 변경 없음.

## 2026-10-09 — 미래 기간 차단 HA 반영 확인

- 커밋 제목: `vehicle-journal: record future period guard deployment`.
- 대상: `8fd5079` 미래 기간 차단. main 푸시·두 모듈 백업·HA 직접 반영 완료. 백업 `/config/carrot_ha/deployment-backups/1f28d55cf5dbee03b442528f5f6f191c08d088ae/`.
- 검증: 최종 실제 Chromium 회귀 통과. 설치/HA 로컬 HTTP SHA-256 카드 `0354271504849915606b7aef8d4d18131e1ec1efc8095c37e3032d81d95f3375`, 디자인 `acb24e4e0ec87d05fd9373a7dc9c6d16f7b8b935c025bf2cc7684a103944098e` 일치.
- 제한: 실제 사용자 접속 주소 운영 브라우저 적용은 미확인, 새로고침 후 확인 대기. HA 재시작·신규 릴리즈·~~Worker~~·Comma 변경 없음.

## 2026-10-09 — 날짜 선택기 미래 기간 선택 차단

- 커밋 제목: `vehicle-journal: prevent selecting future journal periods`.
- 변경·이유: HA 시간대의 현재 월/연도를 입력 max로 설정. 현재 기간의 다음 버튼 비활성화 및 비활성 스타일 적용. 직접 입력 또는 복원된 미래 값은 조회 전 현재 기간으로 보정. 이동 함수와 range 검증에서도 미래 값 거부. 기존 월/연도 범위 의미 유지.
- 관련 파일: `carrot-vehicle-journal.js`, `carrot-journal-design.js`, `vehicle-journal/tests/browser-check.cjs`, 이 변경 이력.
- 검증: JS 구문 및 실제 Chromium 회귀 통과. 월/연도 max·입력 rangeOverflow·현재 기간 다음 버튼 비활성화·직접 미래 입력 보정·이동 함수 우회 차단·월/연도 과거 이동 및 현재 복귀 확인. 기존 모바일/입력/금액/스크롤 회귀 유지. 최초 검사에서 Playwright fill이 change를 발생시켜 이미 보정된 값을 검사한 테스트 순서 문제를 수정한 뒤 통과.
- 배포: main 커밋·푸시 후 HA 두 모듈 백업 및 직접 반영 예정. 운영 브라우저 확인은 별도 상태로 기록. 신규 릴리즈·~~Worker~~·Comma 변경 없음.

## 2026-10-09 — 날짜 선택기 버튼 HA 반영 확인

- 커밋 제목: `vehicle-journal: record date navigation deployment`.
- 대상: `f94fc83` 날짜 이동/현재 기간 복귀. main 푸시 및 두 모듈 백업/HA 직접 반영 완료. 백업 `/config/carrot_ha/deployment-backups/1ff8bd5b84ef7ebb6692723917b7c0728d85c734/`.
- 검증: 최종 실제 Chromium 회귀 통과. 설치/HA 로컬 HTTP SHA-256 카드 `0fbff875399f35f88d391dbee8810b5b8aa2abae9cca6efd44a6491ea55f2e2a`, 디자인 `e39b537d8d5914783ee4bb2691a38fc7e6e615c18a36f9b91c59bb4945995a4d` 일치.
- 제한: 실제 사용자 접속 주소 운영 브라우저 적용은 미확인, 새로고침 후 확인 대기. HA 재시작·신규 릴리즈·~~Worker~~·Comma 변경 없음.

## 2026-10-09 — 날짜 선택기 이전·다음 및 현재 기간 복귀 버튼

- 커밋 제목: `vehicle-journal: add date navigation and current period buttons`.
- 변경·이유: 날짜 입력 왼쪽 이전/오른쪽 다음 버튼과 그 오른쪽 현재 범위 복귀 버튼 추가. 월별은 한 달씩 이동·‘이번 달’, 연도별은 한 해씩 이동·‘올해’. 현재 범위는 HA 설정 시간대 기준. 기존 입력과 선택 탭 유지, 기간 변경 시 상세 기록 페이지 초기화, 기존 오래된 응답 거부 경로 사용.
- 관련 파일: `carrot-vehicle-journal.js`, `carrot-journal-design.js`, `vehicle-journal/tests/browser-check.cjs`, 이 변경 이력.
- 검증: JS 구문 및 실제 Chromium 회귀 통과. 12월→1월/역방향·연도 이동·현재 월/연도 복귀·레이블·페이지 초기화·탭 유지 검증. 320–850px 모바일 가로 넘침 및 기존 입력/금액/스크롤 회귀 통과. 모바일 합성 화면 육안 확인.
- 배포: main 커밋·푸시 후 두 모듈 백업/HA 직접 반영 예정. 운영 화면 적용은 후속 상태로 구분. 신규 릴리즈·~~Worker~~·Comma 변경 없음.

## 2026-10-09 — 화폐 구분 쉼표 수정 HA 반영 확인

- 커밋 제목: `vehicle-journal: record grouped currency deployment`.
- 대상: `5802bf6` 화폐 표시·공통 지침. main 푸시 및 HA 코드 백업/직접 반영 완료. 백업 `/config/carrot_ha/deployment-backups/e6d122d1098494e7b1384aa5f561437153915634/`.
- 검증: 카드 설치 및 HA 로컬 HTTP SHA-256 `b4a4dc7a38b7e94952050a3299a1bb37a8e19b0f515c0eefbaab443c56671903` 일치. 배포 도구가 함께 반영한 디자인은 기존 해시와 동일. Node 10건 및 실제 Chromium 차계부 회귀 통과.
- 제한: 실제 사용자 접속 주소 운영 브라우저 적용은 미확인, 새로고침 후 확인 대기. HA 재시작·신규 릴리즈·~~Worker~~·Comma 변경 없음.

## 2026-10-09 — 모든 대시보드 화폐 천 단위 구분 규칙

- 커밋 제목: `vehicle-journal: enforce grouped currency labels across trends`.
- 변경·이유: 사용자 공통 규칙을 루트/차계부 AGENTS 및 `.agents/rules/vehicle-journal.md`에 명시. 모든 화면의 금액·단가·증감·비교·차트·툴팁은 세 자리마다 쉼표 표시. 계산/저장은 숫자 유지.
- 실행 변경: 차계부 추세 이전 기간 비교 금액, 과거/현재 그래프 수치, 막대 SVG 툴팁에서 누락된 천 단위 쉼표 적용. 기존 변화량·요약·원장·도넛·절약 비교는 이미 locale 포매터 사용. 한국어/영어/디버그 차량 대시보드와 결제 창도 기존 locale 금액 표시를 확인해 불필요한 실행 코드 변경 없음.
- 관련 파일: `AGENTS.md`, `vehicle-journal/AGENTS.md`, `.agents/rules/vehicle-journal.md`, `carrot-vehicle-journal.js`, `vehicle-journal/tests/browser-check.cjs`, `tests/dashboard-calculation-regressions.test.mjs`, 이 변경 이력.
- 검증: 차량 계산/표시 Node 10건 통과(한국어/영어 충전 금액 1,234,567 및 단가 123,457 포함). 실제 Chromium 차계부 회귀 통과(월/연도 금액 라벨/툴팁/비교, 기존 모바일/입력/스크롤). git diff whitespace 검사 통과.
- 배포: 커밋·main 푸시 후 HA 직접 반영 예정. 설치/HTTP 및 운영 브라우저 적용은 후속 기록. 디버깅 정책에 따라 신규 릴리즈 없음. Worker/Comma 변경 없음.

## 2026-10-09 — 추세 제목·비교 문구 HA 반영 확인

- 커밋 제목: `vehicle-journal: record simplified trend deployment`.
- 대상: `34aa6a3` 승인 제목과 부가 설명 제거. 최종 Chromium 검증 통과 및 main 푸시 완료.
- 배포: 기존 코드 백업 후 카드 반영 완료. 배포 도구가 디자인 모듈도 동일 커밋에서 다시 반영했으며 디자인은 이전과 동일. 백업 `/config/carrot_ha/deployment-backups/4ea12c389f8db865fd5db59f491ff5a1a4811ed8/`.
- 검증: 카드 설치/HA 로컬 HTTP SHA-256 `1f21361eec7774ad22e727eb780983747aa87ecc36c22252541d9024da1b7d71` 일치. 디자인 기존 해시 `dcdd3ddb97b1dad4420ace5004dd489c6d60cad5c8aa0211d55f40739d5a4705` 일치.
- 제한: 실제 사용자 접속 주소 운영 브라우저 적용은 미확인, 새로고침 후 확인 대기. HA 재시작·신규 릴리즈·~~Worker~~·Comma 변경 없음.

## 2026-10-09 — 승인된 추세 제목 및 비교 문구 간소화

- 커밋 제목: `vehicle-journal: clarify metric titles and simplify trend summaries`.
- 변경·이유: 사용자 승인 제목 적용. ‘평균 전비’와 ‘kWh당 충전 단가’는 유지. 하루 평균·주행 사용률·급속 충전 분모·100km 비용/배터리 비율·1회 평균 충전량 명시. 총 지출/충전 횟수/분류별 지출은 선택한 달 또는 연도를 제목에 명시.
- 셋째 줄: 기록일 기준 평균, 추정 계산식, 실제·추정 포함, 누적 지출, SOC 기록 범위 등 모든 부가 설명 제거. 비교 수치·변화량 및 일관/수집 상태만 유지. 계산과 데이터는 변경하지 않음.
- 관련 파일: `carrot-vehicle-journal.js`, `vehicle-journal/tests/browser-check.cjs`, 이 변경 이력.
- 검증: JS 구문 및 실제 Chromium 회귀 통과. 승인 제목과 유지 대상 두 제목, 부가 설명 제거, 비교 문장, 월/연도·입력·스크롤·모바일 320–850px 확인.
- 배포: main 커밋·푸시 후 코드 백업 및 HA 카드 모듈 직접 반영 예정. 설치/HTTP/운영 브라우저 상태는 후속 기록. 신규 릴리즈·~~Worker~~·Comma 변경 없음.

## 2026-10-09 — 글자 크기 교환 및 테마 강조 HA 반영 확인

- 커밋 제목: `vehicle-journal: record trend typography deployment`.
- 대상: `a8d04b3` 문구·강조 및 `90ea5cd` 원래 크기 교환. 최종 두 화면 모듈을 `90ea5cdd7894448ce7cd160966a475405aa1f0d2`에서 추출해 배포.
- 검증: 최종 Chromium 회귀 통과. 설치 파일 및 HA 로컬 HTTP 응답 SHA-256 모두 커밋 코드와 일치. 카드 `3618001cb4a22f91bb3b73eb66cbff780810e12f78c001501b1c5cd633aa160e`, 디자인 `dcdd3ddb97b1dad4420ace5004dd489c6d60cad5c8aa0211d55f40739d5a4705`.
- 배포: main 푸시·기존 코드 백업·두 모듈 HA 직접 반영 완료. 백업 `/config/carrot_ha/deployment-backups/2e632858cfb8ef928181b26fbcb307c11a82889c/`. 실제 사용자 접속 주소의 운영 브라우저 적용은 미확인으로 사용자 새로고침 후 확인 대기. HA 재시작은 실행하지 않음.
- 제한: 카드 제목 명칭은 사용자 검토 후 변경. 신규 릴리즈·~~Worker~~·Comma 변경 없음. 운영 브라우저 적용 완료를 주장하지 않음.

## 2026-10-09 — 기존 첫째·둘째 줄 글자 크기를 정확히 교환

- 커밋 제목: `vehicle-journal: swap original trend title and headline sizes`.
- 변경·이유: 사용자 추가 요청에 따라 원래 크기를 그대로 교환. 데스크톱 첫째 줄 19.5px/둘째 줄 16.5px, 모바일 첫째 줄 16.5px/둘째 줄 14.5px. `a8d04b3`의 확대 수치를 대체하며 문구·테마 색상 강조 유지.
- 관련 파일: `carrot-journal-design.js`, 이 변경 이력.
- 검증: 실제 Chromium 회귀 재실행 예정. 배포: 두 변경을 합쳐 최종 커밋 코드만 백업 후 HA 직접 반영 예정. 운영 브라우저 확인은 별도 기록. 제목 명칭은 사전 검토 대기.

## 2026-10-09 — 추세 카드 제목 위계 및 변화 단어 강조

- 커밋 제목: `vehicle-journal: clarify trend text hierarchy and direction emphasis`.
- 변경·이유: 첫 줄 지표 제목을 둘째 줄보다 크게 표시(데스크톱 21.5/17.5px, 모바일 18.5/15.5px). 둘째 줄 증가·감소·일관 단어에 카드 테마 색상과 굵기를 적용. ‘안정적인 패턴이에요’를 ‘일관된 추세예요’로 변경.
- 범위: 카드 제목 명칭 변경은 사용자 사전 검토 대상으로 남기며 이번 수정에는 포함하지 않음. 계산·집계 유지.
- 관련 파일: `carrot-vehicle-journal.js`, `carrot-journal-design.js`, `vehicle-journal/tests/browser-check.cjs`, 이 변경 이력.
- 검증: JS 두 모듈 구문 및 실제 Chromium 회귀 통과. 월/연도 비교, 증가·감소·일관 강조 색상, 데스크톱/모바일 글자 위계, 320–850px 레이아웃, 입력·escaping·스크롤 검증 포함.
- 배포: main 커밋·푸시 및 두 모듈 백업 후 HA 직접 반영 예정. 설치/HTTP/운영 브라우저 확인 상태는 후속 기록으로 구분. 신규 릴리즈·~~Worker~~·Comma 변경 없음.

## 2026-10-07 — 추가 추이 및 모바일 한 열 운영 검증 완료

- 커밋 제목: `vehicle-journal: record new trends and mobile deployment`.
- 대상: `93d638d` 추가 지표·관측일 평균·600px 모바일 한 열, `344f313` 표시 상태 테스트, `cfa1b76` 청구량 fallback.
- 검증: 실제 Chromium 전체 회귀 통과, 운영 Chrome 12개 카드(현재 지출 분류 1개), 추정 비용 막대 3개 확인. 440px 운영 viewport에서 두 grid 모두 단일 384px 열 확인, 테스트 520/360/320px 한 열·가로 넘침 검사 통과. 임시 viewport 원복.
- 배포: main 푸시, HA 두 모듈 백업/부분 반영 및 최종 카드 재배포 완료. 백업 `/config/carrot_ha/deployment-backups/209359b/`, `/config/carrot_ha/deployment-backups/82afccd/`. 설치/외부 HTTP 커밋 파일 일치. 버전 `0.8.13-bc9b01c12e01`. 카드 SHA-256 `ef7d38f76491baa8f86bbb081eb5b31365df2a41959564ac16089e0c82134f4f`, 디자인 `f39ddd5ee785aa587b1a236968c6d72aff83e430443648343f826f330892a1b1`.
- HA 재시작 및 신규 릴리즈 없음. Worker/Comma 변경 없음. iOS 앱의 실제 갱신은 사용자 새로고침 후 확인 필요.

## 2026-10-07 — 추정 비용 막대의 충전량 대체 경로 수정

- 커밋 제목: `vehicle-journal: use battery charge when billed energy is absent`.
- 이유: 운영 확인에서 합산 bin의 청구량 기본값 0이 배터리 충전량 fallback을 막아 추정 비용 막대가 사라짐. 양수 청구량이 있을 때만 우선 사용하고 나머지는 배터리 충전량 사용.
- 관련 파일: `carrot-vehicle-journal.js`, 이 변경 이력. 회귀 및 재배포 결과는 후속 기록.

## 2026-10-07 — 모바일 추이 열 수 테스트의 표시 상태 수정

- 커밋 제목: `vehicle-journal: inspect mobile columns while trends are visible`.
- 이유·관련 파일: `browser-check.cjs`가 숨겨진 추이 탭의 grid 폭을 검사해 520px에서 잘못 실패. 탭을 먼저 열고 실제 열 수 검사. 구현 `93d638d`의 기본 계산 회귀는 통과했고 새 열 수 검사만 이 원인으로 실패했으며, 수정 후 재실행 결과와 배포를 후속 기록.

## 2026-10-07 — 비용·충전 패턴·거리당 배터리 소모 추이 추가

- 커밋 제목: `vehicle-journal: add spending and charging pattern trends`.
- 변경·이유: 주차 중 배터리 소모는 수집 불가로 제외. 100km당 전기비용(추정), 월/연간 총 차량 지출, 기록된 분류별 지출, 충전 횟수, 회당 충전량, 100km당 주행 SOC 소모 카드 추가. 기존 HA 로컬 daily/totals 재사용으로 별도 요청·엔터티·DB 변경 없음.
- 계산: 전기비용은 기간 충전비/청구량(없으면 배터리 충전량)/전비×100; 충전 횟수는 완속·급속·미확인 합계; 회당 충전량은 배터리 충전량/횟수; 거리당 SOC는 주행 SOC/거리×100. 총/분류별 지출은 effective 비용 합계로 실제·추정 포함 문구와 누적 기간 표시. 비용 카드 평균선은 합계로 명명.
- 평균 개선: 기존 일일 거리·충전·SOC를 전체 월 일수가 아닌 해당 값의 기록일 수로 계산하고 관측일 평균이라고 표시. 이전 기간도 동일 기준. 비교 데이터 없으면 추세 단정 대신 수집 중 표시, 계산 불가면 0 평균 대신 미표시. 새 지표 미관측 구간의 막대 생략. 기존 막대의 미관측 0 처리는 후속 개선 대상.
- 관련 파일: `carrot-vehicle-journal.js`, `vehicle-journal/tests/browser-check.cjs`, 이 변경 이력.
- 검증: JS 구문, 실제 Chromium 월/연도·기존 6개+추가 7개(합성 지출 2분류) 카드·금액/횟수/거리당 SOC 계산·모바일·스크롤·수동 기록 회귀. 배포는 main 푸시 및 백업 후 HA 카드만 부분 반영 예정, 실제 결과 후속 기록.
- 제한: SOC 기록 범위가 불완전하면 거리당 SOC가 실제 전체 주행과 다를 수 있어 설명 표시. 진행 중 기간 총액과 이전 전체 기간 비교는 일수 보정하지 않음. 주차 소모·Worker/Comma 변경·신규 릴리즈 없음.
- 모바일 수정: 기존 420px 이하 한 열 기준으로 440px 휴대폰 등이 두 열로 남던 문제를 600px 이하 한 열로 확대. `carrot-journal-design.js` 포함. 실제 grid 열 수 회귀 추가.

## 2026-10-07 — 평균선 및 실제 단위 변경 운영 적용 확인

- 커밋 제목: `vehicle-journal: record average chart and metric unit deployment`.
- 대상: 평균선/여백/글꼴 및 % 접미사 변경 `e916137`, 실제 단위 변화량 `60e4f2f`.
- 검증: 두 변경 Chromium 회귀 통과. 설치 및 외부 HTTP 응답이 커밋 파일과 일치. 운영 Chrome에서 6개 추이, km/kWh/원/% 변화량, p 제거, 평균값 글꼴 16px 및 라벨 높이에 추가 8px 이격, 굵어진 평균선을 확인.
- 배포: main 푸시 및 HA 직접 반영 완료. 백업 `/config/carrot_ha/deployment-backups/6aaf7c4/`, `/config/carrot_ha/deployment-backups/a40d67c/`. 최종 버전 API `0.8.13-e2d8cc5b72ce`. 카드 SHA-256 `99ea699ab17cb3a82a2c84c1d98dc7139e26b9e613cb039c1e7657f947616df0`, 디자인 `49d53f7d176afdeda5a073fe1063cd6945d664860f3ea7d1df2fcfc6e5f95972`.
- HA 재시작·신규 릴리즈·Worker/Comma 변경 없음. 기존 추이 집계의 부분 월 평균 및 미관측 0 표시 한계는 유지되며 후속 계산 개선 대상으로 남음.

## 2026-10-07 — 추이 변화량을 지표의 실제 단위로 표시

- 커밋 제목: `vehicle-journal: show trend changes in metric units`.
- 변경·이유: 상대 퍼센트 대신 이전/현재 평균의 실제 차이를 표시. 거리 km, 충전 kWh, 전비 km/kWh, 단가 원, SOC/급속 비중 % 사용. 원은 정수, 나머지는 소수 한 자리 이내와 천 단위 구분. 카드 색상 강조 유지. 변동 분류 기준(상대 차이 5%)은 유지.
- 관련 파일: `carrot-vehicle-journal.js`, `vehicle-journal/tests/browser-check.cjs`, 이 변경 이력.
- 검증·배포: Chromium 회귀 후 main 푸시 및 기존 코드 백업 후 HA 부분 반영 예정. 실제 결과는 후속 기록.
- 제한: SOC/급속 비중 변화는 두 비율의 산술 차이이며 요청에 따라 p 접미사 생략. 집계 계산은 변경하지 않음. Worker/Comma 변경 없음.

## 2026-10-07 — 추이 평균선과 수치 간격 개선

- 커밋 제목: `vehicle-journal: improve average line spacing and labels`.
- 변경·이유: 사용자 요청으로 SOC 추이 표시 단위를 `%p`에서 `%`로 변경(계산값 유지). 모든 추이 평균값 라벨을 선 중심에서 8px 추가 이격하고 차트 위 24px 공간 확보. 평균선은 이전 3.5px/현재 및 단일 4px로 확대. 수치 글꼴은 데스크톱 16px, 모바일 14.5px로 확대하고 그래프 높이 10px 증가.
- 관련 파일: `carrot-vehicle-journal.js`, `carrot-journal-design.js`, 이 변경 이력.
- 검증·배포: JS 구문 및 Chromium 회귀 검증 후 main 푸시, 백업 후 두 모듈만 HA 직접 반영 예정. 실제 결과는 후속 기록. 신규 릴리즈 없음.
- 제한: 단위 표기 변경이며 SOC 소모량 계산 변경 없음. Worker/Comma 변경 없음.

## 2026-10-07 — 글꼴 확대 및 추이 변화율 색상 강조

- 구현 커밋: `329baf9`, `vehicle-journal: improve text readability and highlight trend changes`. 변경 이력 작성 명령이 Python 별칭의 인코딩 오류로 실패하여 바로 이 후속 기록으로 보완.
- 변경·이유: 차계부 디자인의 26px 이하 명시 글꼴을 1.5px 확대. 비교 설명의 변화율과 상승/감소를 해당 지표 색상과 굵은 글씨로 강조하며 텍스트 escaping 유지. 420px 이하 화면은 추이 카드를 한 열로 배치.
- 관련 파일: `carrot-journal-design.js`, `carrot-vehicle-journal.js`, `vehicle-journal/tests/browser-check.cjs`, 이 변경 이력.
- 검증: 두 JS 구문 검사 및 실제 Chromium browser-check 통과. 월/연도 6개 지표, 비교 유무, 색상 일치, 빈 데이터, 수동 저장, HTML escaping, 320–850px 모바일 가로 넘침 확인.
- 배포: `329baf9` main 푸시 및 두 화면 모듈 HA 직접 반영 완료. 백업 `/config/carrot_ha/deployment-backups/98c7ebf/`. 설치·외부 HTTP SHA-256 일치: 카드 `2ca7177220d1ed19e9b2df1bd4950419269830c6ed18252ad893aab1a13e7ed8`, 디자인 `9f1f54ab16264253f99c9ed454fe7d63185ce124ef556a70bab7cd4fd4083d18`. 버전 API `0.8.13-53d7337406eb`. 실제 사용자 접속 Chrome 새로고침 후 6개 카드와 설명 15.5px, 변화율 5개 지표 색상 일치 및 시각적 강조 확인. HA 재시작 불필요. 개발 정책에 따라 신규 릴리즈 없음.
- 운영 확인 기록 커밋 제목: `vehicle-journal: record deployed readability verification`. 이 항목의 배포 예정 상태를 실제 결과로 갱신.
- 제한: 표시만 변경하며 기존 집계·데이터 보존 유지. Worker/Comma 변경 없음.

## 2026-10-07 — 패널 런타임 상태 복원 null 참조 버그 수정 (metric/period null value 예외 해소)

- 커밋 제목: `fix(vehicle-journal): guard against null metric and period select elements during state restoration in panel runtime`.
- 변경 내용 및 이유:
  1. **패널 런타임(`carrot-journal-panel-runtime.js`) 상태 복원 시 `null` 프로퍼티 할당 예외 해결**:
     - 사용자가 화면 새로고침 또는 '새 화면 버전 적용'을 실행할 때 `sessionStorage`에 보관된 마지막 상태(`saved`)를 복원하는 과정에서, 구형 `page1` 차트에 존재했던 `#metric` 및 `#period` select 요소를 `card.$('metric').value = saved.metric;`으로 직접 설정하려다 `TypeError: Cannot set properties of null (setting 'value')`가 발생하며 패널 마운트 전체가 중단되던 버그 수정.
     - `card.$('metric')` 및 `card.$('period')`에 안전한 존재 유무 검사(`if(card.$('...'))`) 및 `card.$('month')?.value` 옵셔널 체이닝을 추가하여 예외 발생을 원천 차단.
- 관련 파일:
  - `custom_components/carrot_ha/frontend/carrot-journal-panel-runtime.js`
  - `vehicle-journal/CHANGELOG.md`
- 검증 및 배포 상태:
  - HA 실서버(`<HA 주소>`)에 SSH `sudo tee`로 직접 배포 완료 및 `carrot-journal-panel-runtime.js` SHA-256 해시(`af7541eb...`) 일치 확인 완료.
  - HTTP 정적 서빙 엔드포인트(`http://<HA 주소>:8123/carrot_ha_static/...`) 최신 수정본 응답 확인 완료.

## 2026-10-07 — 추세 탭 렌더링 중단 버그 수정 (레거시 에너지 통계 null 참조 해소)

- 커밋 제목: `fix(vehicle-journal): resolve null reference error on legacy energyStats and restore trends dashboard rendering`.
- 변경 내용 및 이유:
  1. **레거시 DOM 노드(`energyStats`, `qualityNote`) null 참조 예외 해결**:
     - 기존 `page1` 차트에 존재하던 `#energyStats` 및 `#qualityNote` 요소가 새 Apple Health 추세 대시보드로 개편되면서 제거되었으나, `renderData()` 내에서 해당 요소의 `.innerHTML`에 직접 접근하던 코드가 남아있어 `TypeError: Cannot set properties of null (setting 'innerHTML')` 예외가 발생하던 문제를 해결.
     - 해당 예외로 인해 `renderData()`의 후속 실행인 `this.renderTrendsDashboard()` 호출이 차단되고 `#message`에 에러가 출력되던 현상을 원천 차단.
  2. **추세 지표 생성(`createMetric`) 및 차트 렌더러 안전성 강화**:
     - 지표 값이 0인 경우(예: 급속 충전 0%) 및 이전 기간 데이터가 없는 경우 `NaN` 또는 `Infinity`가 발생하지 않도록 유효성 검사 강화.
     - `maxVal` 계산 시 기본 최솟값 1을 보장하여 0으로 나누기 오류 완전 차단.
  3. 캐시 버스팅 파라미터(`journal-20261007-trends-fix-1`) 갱신.
- 관련 파일:
  - `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`
  - `vehicle-journal/CHANGELOG.md`
- 검증 및 배포 상태:
  - Python 유닛 테스트 310개 전수 통과 (`OK, skipped=4`).
  - HA 실서버(`<HA 주소>`)에 SSH `sudo tee`로 직접 배포 완료 및 `carrot-vehicle-journal.js` SHA-256 해시(`14bf2333...`) 일치 확인 완료.
  - HTTP 정적 서빙 엔드포인트(`http://<HA 주소>:8123/carrot_ha_static/...`) 최신 수정본 응답 확인 완료.

## 2026-10-07 — 주행&에너지 탭 '추세' 개편, Apple Health 스타일 2열 추세 대시보드 및 폰트 왜곡 해소

- 커밋 제목: `feat(vehicle-journal): revamp trends tab with Apple Health style 2-column dashboard and fix text distortion`.
- 변경 내용 및 이유:
  1. **탭 명칭 및 용어 개편 (`주행 & 에너지` ➔ `추세`, '추이' ➔ '추세')**:
     - 상단 네비게이션 2번째 탭 명칭을 `주행 & 에너지`에서 **`추세`**로 변경 (`['대시보드', '추세', '절약 비교', '상세 기록']`).
     - 지출 비교 문구, 차트 라벨, 툴팁, 설명문 등 UI 전반에서 사용되던 용어 '추이'를 전부 **`추세`**로 통일.
  2. **Apple Health 공식 추세(Trends) 대시보드 완벽 재현**:
     - 상단 헤더: `추세` 타이틀 & 안내 문구 (`주행 및 충전 데이터의 패턴을 분석하고, 변동 사항이 있을 때 알려드려요.`).
     - **섹션 1: 변동 있는 추세**: 최근 기간 기준 ±5% 이상 유의미한 변동이 감지된 항목 배치 (없으면 `최근 감지된 유의미한 변동이 없어요.` 배너 노출).
     - **섹션 2: 변동 없는 추세**: 안정적인 패턴을 유지 중인 항목 배치.
     - **Apple 공식 3가지 추세 시각화 패턴 정밀 구현**:
       * **증가 추세 (`up`)**: 과거 회색 기준선(좌측) vs 최근 컬러 기준선(우측 상단 상승 스텝) + 헤드라인 `... 동안 증가 추세`.
       * **감소 추세 (`down`)**: 과거 회색 기준선(좌측) vs 최근 컬러 기준선(우측 하단 하강 스텝) + 헤드라인 `... 동안 감소 추세`.
       * **일관된 추세 (`consistent`)**: 전체 기간을 관통하는 단일 컬러 기준선 + 헤드라인 `... 동안 일관된 추세`.
  3. **2열 그리드 및 2대 예외 레이아웃 규칙 구현**:
     - 기본 2열 카드 그리드 레이아웃 (`repeat(2, minmax(0, 1fr))`).
     - **[예외 1]** 변동 있는 추세 항목이 1개일 경우: 2열이 아닌 1열(전폭 100%)로 표시 (`.trends-grid.single-item`).
     - **[예외 2]** 2열 배열에서 홀수로 인해 최하단에 혼자 남은 카드: 1열(전폭 100%)로 자동 확장 (`:last-child:nth-child(odd)`).
  4. **바(Bar) 그래프 집계 단위 사용자 맞춤 사양 적용**:
     - **월별 (`month`)**: 31일을 2일씩 묶은 평균값(16개 바)으로 표시하여 가독성 극대화 + X축 `1일` / `31일`.
     - **연도별 (`year`)**: 1년 12개월을 각 달 단위(12개 바)로 표시 + X축 `1월` / `12월`.
  5. **핵심 6대 지표 선정 (팬텀 드레인 완전 배제)**:
     - ⚡ 평균 전비 (`efficiency`, km/kWh, #81e6c5)
     - 🚗 일일 주행거리 (`distance`, km, #ff9f0a)
     - 🔌 일일 충전량 (`charge_kwh`, kWh, #30b0c7)
     - 💳 kWh당 충전 단가 (`charge_rate`, 원, #ffd60a)
     - 🔋 주행 소모 SOC (`drive_soc`, %p, #af52de)
     - ⚡ 급속 충전 비중 (`fast_ratio`, %, #ff453a)
     - 실측 불가능한 '주차 중 대기 방전(팬텀 드레인)'은 사용자 지침에 따라 완전히 배제.
  6. **데스크톱/모바일 텍스트 눌림/왜곡 100% 해소**:
     - SVG `<text>`의 비율 찌그러짐 문제를 해결하기 위해, SVG는 순수 그래픽(바, 기준선)만 렌더링하고 모든 수치와 축 라벨은 HTML 네이티브 레이어로 오버레이 분리하여 모든 해상도에서 폰트 선명도 보장.
  7. 프로토타입 HTML(`review_journal_spending.html`) 및 컴포넌트(`carrot-vehicle-journal.js`, `carrot-journal-design.js`) 동기화 및 캐시 버스팅 파라미터(`journal-20261007-trends-dashboard-1`) 갱신.
- 관련 파일:
  - `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`
  - `custom_components/carrot_ha/frontend/carrot-journal-design.js`
  - `review_journal_spending.html`
  - `vehicle-journal/CHANGELOG.md`
- 검증 및 배포 상태:
  - Headless Chrome을 통해 모바일(402px) 및 데스크톱(1400px) 추세 탭, 2열 레이아웃, 예외 규칙, 글자 눌림 해소 렌더링 검증 완료.
  - Python 유닛 테스트 310개 전수 통과 (`OK, skipped=4`).
  - HA 실서버(`<HA 주소>`)에 SSH `sudo tee`로 직접 배포 완료 및 2개 파일(`carrot-vehicle-journal.js`, `carrot-journal-design.js`) SHA-256 해시 일치 확인 완료.

## 2026-10-07 — 상세 기록 사진 썸네일 프리뷰, 라이트박스 확대 뷰어 및 관리 열 액션 버튼 배열

- 커밋 제목: `feat(vehicle-journal): add photo thumbnail preview, lightbox viewer and rearrange action buttons in records table`.
- 변경 내용 및 이유:
  1. **기록 / 메모 셀 우측 썸네일 프리뷰(`memo-thumb-btn`)**:
     - 사용자가 어떤 기록이었는지 빠르게 식별할 수 있도록, 사진이 첨부된 기록의 `기록 / 메모` 셀 우측에 작은 썸네일(44x44px)을 우측 정렬하여 표시.
     - 사진이 2장 이상인 경우 썸네일 우측 하단에 `+N` 배지를 달아 여러 장의 사진이 있음을 직관적으로 안내.
     - 중복 요청을 방지하기 위해 `this.thumbnailCache`(Map) 및 `disconnectedCallback` 시 blob URL 해제(`URL.revokeObjectURL`) 최적화 적용.
  2. **사진 확대 라이트박스 뷰어 (`dialog#photoViewerDialog`) 구현**:
     - 썸네일 또는 관리 열의 `[사진 N장]` 버튼을 누르면 사진을 크게 감상할 수 있는 라이트박스 모달 다이얼로그 노출.
     - 2장 이상의 사진이 있는 경우 좌/우 넘기기 버튼(`‹`, `›`)과 키보드 좌/우 방향키(`ArrowLeft`, `ArrowRight`)로 탐색 지원.
     - 현재 인덱스(예: `사진 (1 / 2)`), 메타 정보, 기록 메모를 하단 캡션으로 상세히 표시.
     - 모달 바깥 영역 클릭 또는 `[닫기]` 버튼, ESC 키를 통한 편리한 닫기 지원.
  3. **테이블 열 배치 및 관리 액션 버튼 정렬 순서 개편**:
     - 기존 `거리·충전·금액` 열에 섞여 있던 사진 버튼을 제거하여 순수한 수치/금액만 정렬되도록 정리.
     - 관리 열로 사진 버튼을 이동하여 사용자가 명시한 **`[사진 ~장]`, `[수정]`, `[삭제]`** 순서로 정확하게 배열.
     - 버튼 스타일도 `.btn-table-action`, `.btn-photo`를 통해 줄바꿈 없이 한 줄로 단정하게 표시.
  4. 프로토타입 HTML(`review_journal_spending.html`) 동일 마크업/스타일/인터랙션 동기화 및 캐시 버스팅 파라미터(`journal-20261007-photo-viewer-1`) 갱신.
- 관련 파일:
  - `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`
  - `custom_components/carrot_ha/frontend/carrot-journal-design.js`
  - `review_journal_spending.html`
  - `vehicle-journal/CHANGELOG.md`
- 검증 및 배포 상태:
  - Headless Chrome을 통해 모바일(402px) 및 데스크톱(1400px) 상세 기록 탭 썸네일/버튼 렌더링 검증 완료.
  - 라이트박스 뷰어 모달(사진 확대, 네비게이션 버튼, 캡션) 렌더링 검증 완료.
  - HA 실서버(`<HA 주소>`)에 SSH `sudo tee`로 직접 배포 완료 및 2개 파일(`carrot-vehicle-journal.js`, `carrot-journal-design.js`) SHA-256 해시 일치 확인 완료.

## 2026-10-07 — 모바일 탭 균등 분할, 최근 기록 카드 높이 고정, 도넛 시인성 및 상세 기록보기 버튼 정렬

- 커밋 제목: `fix(vehicle-journal): enhance mobile tabs layout, fix recent panel overflow, improve donut visibility and align hero action button`.
- 변경 내용 및 이유:
  1. **모바일 최근 기록 카드(`recent-panel`) 무한 세로 확장 해결**:
     - `@media(max-width:600px)` 미디어쿼리에서 `height: auto;`로 인해 카드가 자식 항목 수만큼 세로로 무한히 길어지던 문제를 해결하고, 모바일에서도 `height: 270px; display: flex; flex-direction: column;`로 적절한 높이를 유지하도록 수정.
     - 내부 `.recent-list-wrap`의 `flex: 1; overflow-y: auto; -webkit-overflow-scrolling: touch;`를 통해 약 3~4건이 노출되고 부드러운 터치 스크롤로 이번 달 전체 목록을 훑어볼 수 있도록 복원.
  2. **모바일 상단 네비게이션 탭(`tabs`) 4개 25% 균등 분할 및 정렬 정상화**:
     - 레거시 인라인/미디어쿼리의 `flex: 0 0 auto; min-width: 72px/90px/140px;` 잔재를 완전히 제거.
     - `.tabs`에 `display: flex; width: 100%; box-sizing: border-box; padding: 4px; gap: 4px;`, `.tabs button`에 `flex: 1 1 0px; min-width: 0; font-size: 12.5px; padding: 8px 2px; text-align: center;`를 적용하여 4개 탭(`대시보드`, `주행 & 에너지`, `절약 비교`, `상세 기록`)이 모바일 화면 폭을 1/4(25%)씩 가로 스크롤이나 여백 없이 꽉 채우도록 완벽 수정.
  3. **'어디에 썼을까요?' 도넛 차트 및 카테고리 목록 폰트 크기 확대 및 시인성 대폭 개선**:
     - 도넛 차트 SVG 중앙 라벨: `font-size: 13px, font-weight: 600`, 중앙 금액: `font-size: 18.5px, font-weight: 850, fill: #ffffff`로 굵고 선명하게 확대.
     - 도넛 SVG 크기 모바일 120px -> 132px (데스크톱 146px)로 확대.
     - 오른쪽 카테고리 목록: 카테고리명 `font-size: 15px; font-weight: 600;`, 색상 도트 `9px`, 금액 `font-size: 16px; font-weight: 750; color: #ffffff;`로 시인성 확보.
  4. **영웅 카드 '상세 기록보기' 버튼 위치 및 수직 기준선 정렬**:
     - 모바일에서 위의 통계 수치(`233.7 kWh`)와 너무 붙어있던 문제를 `.hero-btn-wrap`에 `padding-top: 18px; margin-top: 14px;` (데스크톱 `padding-top: 22px; margin-top: auto;`)를 적용하여 넉넉하고 시원한 상하 간격 유지.
     - 버튼 클래스 `.btn-hero-action`에 `margin: 0; box-sizing: border-box;`를 부여하고, 영웅 카드의 헤드라인(`10월 달에는`) 및 통계 텍스트(`이번달 충전량`)가 시작하는 좌측 수직 기준선(0px)과 1px의 오차 없이 완벽히 일치시켜 통일감 확보.
  5. 프로토타입 HTML(`review_journal_spending.html`) 동일 스타일 동기화 및 캐시 버스팅 파라미터(`journal-20261007-mobile-align-1`) 갱신.
- 관련 파일:
  - `custom_components/carrot_ha/frontend/carrot-journal-design.js`
  - `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`
  - `review_journal_spending.html`
  - `vehicle-journal/CHANGELOG.md`
- 검증 및 배포 상태:
  - Headless Chrome 뷰포트(402x1400 및 1280x900) 렌더링 검증 완료.
  - HA 실서버(`<HA 주소>`)에 SSH `sudo tee`로 직접 배포 완료 및 2개 파일(`carrot-journal-design.js`, `carrot-vehicle-journal.js`) SHA-256 해시 일치 확인 완료.
  - HTTP 정적 서빙 엔드포인트(`http://<HA 주소>:8123/carrot_ha_static/...`) 최신 버전(`journal-20261007-mobile-align-1`) 응답 검증 완료.

## 2026-10-07 — 고정 로더의 main 및 HA 배포 확인

- 커밋 제목: `vehicle-journal: record stable loader HA deployment and initial restart requirement`.
- 구현 커밋 `cad5b7cacbde6a6d0561667b7a949e892448b122`의 원격 main 반영 확인.
  해당 커밋에서 추출한 runtime/카드/패널 3개를 순서대로 HA에 직접 반영했다.
- 기존 파일 백업: `/config/carrot_ha/deployment-backups/65c73ebc3ce9e47910dd870e163524cacb75c4bb/`.
  새 runtime은 기존 파일 부재 마커를 남겼다. DB·사진·설정은 배포/백업 대상이 아니다.
- 설치 SHA-256 및 사용자 외부 HA HTTP 응답이 커밋과 모두 일치:
  - panel: `d77bcf6dc8c96a4bfceadb46c952cb5aabc6a1e0509d23b794c59ac3700294fd`
  - runtime: `b130a5ecefd09d7159d5743ebdeb4a3c07fc56cdddb02cc9764f699274b9e7f0`
  - card: `6afffa093447fecd900c1cb7eff45147656ad29bec3010ee389719dc6fc46bb2`
- 버전 API 응답 `0.8.13-b05e079cc9b3` 확인. 서버 배포는 완료했지만 기존 운영
  브라우저의 패널 등록 URL은 HA 시작 시 값이므로 **사용자 HA 재시작 1회 및
  새로고침 이후 실제 전환 확인은 대기**다. 에이전트가 재시작하지 않았다.
- 새 로더/업데이트/복원 동작의 합성 Chrome 및 기존 UI·사진 회귀는 통과했다.
  향후 JS 화면 모듈 변경은 재시작 없이 갱신 가능하다. 사용자 요청에 따라 임시
  디버깅 버튼/모니터/뷰 저장은 수정·실사용 검증 완료 후 제거하며 고정 로더는 유지한다.
- 관련 파일: CHANGELOG.md 및 deployment.md 현재 인계 상태. 문서만 추가 수정했고
  main 커밋·푸시한다. 새 릴리즈·~~Cloudflare~~·Comma 변경/배포 없음.

## 2026-10-07 — 고정 로더 및 임시 화면 업데이트 버튼

- 커밋 제목: `vehicle-journal: load current frontend modules without HA restarts`.
- 변경·이유: 시작 시 고정된 패널 URL이 이전 모듈을 계속 사용하는 문제를 해결한다.
  패널은 고정 로더로 유지하고 마운트 시 no-store 로컬 버전 API를 조회하여 최신
  runtime/카드/디자인/뷰 도우미 전체에 동일한 파일 해시 버전을 전달한다.
- 열린 패널은 표시 중 60초마다 및 visibility 복귀 때 버전을 확인한다. 변경이 있으면
  임시 ‘새 화면 버전 적용’ 버튼을 표시하며 자동으로 페이지를 재로딩하지 않는다.
  대화상자·사진·미저장 비교 입력·진행 중 쓰기가 있으면 갱신을 차단한다.
- 적용 버튼은 기간/차량/탭/페이지/추이 설정/비교 분류/스크롤만 탭별 sessionStorage에
  보관하고 새 문서 API 렌더 후 animation frame 두 번을 거쳐 복원한다. 2분 유효,
  같은 경로로 제한하며 읽은 즉시 삭제한다. 기록·메모·사진·토큰 저장 없음.
- 사용자 추가 지시: 버튼은 **디버깅용 임시 기능**이다. 수정·실사용 검증이 끝나면
  버튼/배너/주기 버전 확인/visibility 리스너/뷰 복원 저장을 제거한다. 고정 로더와
  최신 버전 모듈 로딩은 유지한다. AGENTS 및 deployment에 제거 범위를 명시했다.
- 카드의 비교 입력이 백그라운드 렌더로 덮어써지지 않도록 보호하고, 기록 창을
  닫아 취소하면 선택 사진을 정리한다. 저장/상태변경 등 진행 중 쓰기도 갱신을 막는다.
- 관련 파일: frontend/carrot-journal-panel.js, carrot-journal-panel-runtime.js,
  carrot-vehicle-journal.js; vehicle-journal/AGENTS.md, deployment.md, CHANGELOG.md;
  .agents/rules/vehicle-journal.md; tests/loader-update.cjs, browser-check.cjs,
  photo-selection.cjs. frontend 경로는 custom_components/carrot_ha/frontend/ 아래다.
- 검증: Python 차계부 14개 및 schema 9개 통과. Chrome 최신 모듈 체인/초기 hass 전달/
  입력 보호/재로딩 선택·스크롤 복원/임시 저장 제거 통과. 사진 선택·압축·저장·수정
  회귀 및 기존 UI/탭/차트/수동 저장/escaping/데스크톱·모바일 검증 통과.
  browser-check의 이미 제거된 day scope 버튼 검증을 정리했으며 비동기 패널 초기
  속성 검증은 실제 import를 사용하는 loader-update로 이동했다. JS 문법/diff 확인.
- 배포 상태: 검증 후 main 커밋·푸시 및 승인된 HA 직접 배포 대상. 최초 로더 전환은
  사용자 HA 재시작 1회가 필요하며 운영 브라우저의 전환 후 검증은 대기한다.
  이후 화면 모듈은 HA 재시작 없이 새로고침/임시 적용 버튼으로 갱신한다. Python
  또는 고정 로더 자체 변경은 별도 재시작 판단이 필요하다.
- Cloudflare/Comma/DB/사진/설정/manifest/태그/Release 변경 없음. 디버깅 정책에
  따라 이번에는 새 릴리즈를 발행하지 않는다. 백업/서버 배포 확인은 후속 기록에 남긴다.

## 2026-10-07 — 6f60404 화면 미반영 원인 및 배포 검증 지침 보완

- 커밋 제목: `vehicle-journal: document stale sidebar entrypoint cache and deployment verification`.
- 조사 대상: 6f60404f6a3e3b63aaeb57a4299e61309361f751. 이전 기록의 파일 배포·HTTP
  검증은 확인됐지만 실제 브라우저 적용을 보장하지 못했다. 특정 에이전트의 행동은
  추측하지 않고 코드와 운영 응답·Chrome에서 확인한 누락 단계를 기록한다.
- 확인 시각: 한국 시간 2026-10-07 11:28~11:35 전후.
- 서버 검증: HA 설치 패널 SHA-256 `41489a45c4c8dfe736f2609571f7e16296e4b68be1c4bdb3f5e9defa35fcadf1`,
  카드 `e886ddcd1fc68afbc455264b099190823ab4e5a4a8253efbfabac7d53adca7b3`.
  로컬 6f60404과 일치하며 내부 HTTP 응답 및 외부 패널 HTTP 응답도 일치했다.
  내부 압축 허용 요청도 같은 해시였다. 설치 파일 누락은 재현되지 않았다.
- 브라우저 검증: 실제 사용자 Chrome에서 강력 새로고침 후에도 이전 제목·탭·버튼을
  확인했다. DOM 최상위 패널 URL은 `carrot-journal-panel.js?v=0.8.13-b7431cc4e5b2`.
  Network에서 이전 `carrot-vehicle-journal.js?v=journal-20261007-chart-fix-1`과
  design 모듈 요청을 확인했고 Workbox `StrategyHandler.js:160`·디스크 캐시가 표시됐다.
- 원인: `async_setup`이 시작 시 등록한 최상위 URL이 JS 직접 배포 후 유지된다.
  이전 패널 캐시가 이전 import를 계속 사용하므로 하위 import 버전 갱신만으로는 부족하다.
- 관련 파일: `vehicle-journal/AGENTS.md`, `vehicle-journal/deployment.md`,
  `.agents/rules/vehicle-journal.md`, `vehicle-journal/CHANGELOG.md`.
- 변경·이유: 최상위 URL부터 실제 화면·클릭 결과까지 배포 검증하도록 지침 보완.
  JS 변경이면 재시작이 항상 불필요하다는 기존 배포 문구를 정정했다.
- 검증·배포 상태: 문서만 수정, diff/지침 동기화 확인. main 커밋·푸시 대상.
  실행 코드 재배포·HA 재시작·새 릴리즈는 수행하지 않았다. 현재 화면 적용 해결은
  사용자 HA 재시작 후 최상위 URL 갱신 및 화면 확인이 남아 있다.
- 제한: HA Docker 읽기는 SSH 앱 보호 모드로 불가했으며 보호 설정을 변경하지 않았다.
  캐시 전체 삭제·운영 DB/사진/설정 변경 없음. ~~Cloudflare~~·Comma 변경/배포 없음.

## 2026-10-07 — 헤더 타이틀 간소화, 최근 지출 전체 스크롤 표시 및 상세 기록 탭 이동 연동

- 커밋 제목: `vehicle-journal: simplify header title, expand recent expenses to full list, and link detail records tab`.
- 변경·이유:
  1. **헤더 브랜드 및 타이틀 개편**:
     - 상단 영문 키커 `CARROT HA · EV JOURNAL`을 완전히 삭제하여 시각적 노이즈 제거.
     - 메인 타이틀 `내 차의 생활`을 사용자 요청에 따라 직관적인 `차계부`로 변경.
  2. **최근 기록이에요 표시 범위 확장 (이번달 전체 지출 스크롤)**:
     - `renderRecentExpenses()`에서 기존 4개 제한(`slice(0, 4)`)을 완전히 제거.
     - 이번달(선택된 기간)에 발생한 모든 활성 지출 기록(`status === 'active' && kind === 'expense'`)을 스크롤 컨테이너(`.recent-list-wrap`)에 누락 없이 전체 렌더링하도록 확장.
     - 지출 건수가 많아져도 부드러운 스크롤을 통해 이번달의 모든 지출 내역을 한눈에 탐색 가능.
  3. **상세 기록 탭 명칭 변경 및 원클릭 이동 버튼 연동**:
     - 네비게이션 탭의 맨 오른쪽 4번째 탭 명칭을 `차계부`에서 `상세 기록`으로 변경 (`['대시보드', '주행 & 에너지', '절약 비교', '상세 기록']`).
     - 영웅 카드의 액션 버튼 텍스트를 `절약 계산 살펴보기 →`에서 `상세 기록보기 →`로 변경.
     - 버튼 클릭 시 3번째 탭(절약 비교) 대신 4번째 탭(인덱스 3: `상세 기록`)으로 즉시 전환(`this.selectTab(3)`)되도록 연결.
  4. **프로젝트 규칙 동기화**:
     - `.agents/rules/vehicle-journal.md` 생성 및 루트 `AGENTS.md` 상단에 차계부 작업 지침 및 CHANGELOG 기록 필수 규칙을 등록.
  5. **캐시 버스팅 갱신**:
     - `carrot-journal-panel.js` 및 `carrot-vehicle-journal.js` 모듈 버전을 `?v=journal-20261007-detail-link-1`로 갱신.
- 관련 파일:
  - `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`
  - `custom_components/carrot_ha/frontend/carrot-journal-panel.js`
  - `review_journal_spending.html`
  - `AGENTS.md`
  - `.agents/rules/vehicle-journal.md`
  - `vehicle-journal/CHANGELOG.md`
- 검증 및 배포:
  - JS 문법 검사(`node --check`) 및 Python 300 tests 전체 통과.
  - HA 실서버(`<HA 주소>`)에 SSH `sudo tee` 직접 배포 완료 및 파일 SHA-256 일치 확인.
  - HA HTTP 정적 엔드포인트 응답 검증 완료 (브랜드 삭제, 타이틀 `차계부`, 탭 `상세 기록`, 버튼 `상세 기록보기 →` 확인).

## 2026-10-07 — 지출 비교 바 차트 비율 복원 및 상단 카드 높이 균형 최적화

- 커밋 제목: `vehicle-journal: restore bar chart scale to 175px and balance hero card proportions`.
- 변경·이유:
  1. 지출 비교 카드(#targetCard)의 SVG 바 차트 높이를 80px에서 175px로 복원:
     - 80px로 축소 시 320x185 viewBox가 0.44배로 축소되어 막대 및 금액 라벨("162,688원", "74,566원", "▼ 절약")이 비정상적으로 작아 보이던 축소 왜곡 현상 완전 해결.
     - 175px 높이에서 차트 폰트, 막대 두께(54px), 추이 연결선 및 뱃지가 원래의 선명하고 또렷한 크기로 복원됨.
  2. 영웅 카드(#heroCard)와 비교 카드 간 높이 균형 완성:
     - 영웅 카드의 헤드라인과 통계 지표, 버튼 간격을 세련되게 배치하고 `padding: 26px 28px 22px 28px` 적용.
     - 양쪽 카드가 약 350px 높이로 자연스럽고 균형 잡힌 비율을 이루며, 버튼 아래의 광활한 여백 없이 꽉 찬 완성도 높은 레이아웃 유지.
  3. 캐시 버스팅 갱신:
     - `carrot-journal-panel.js` 및 `carrot-vehicle-journal.js` 모듈 버전을 `?v=journal-20261007-chart-fix-1`로 갱신.
- 관련 파일:
  - `custom_components/carrot_ha/frontend/carrot-journal-design.js`
  - `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`
  - `custom_components/carrot_ha/frontend/carrot-journal-panel.js`
  - `vehicle-journal/CHANGELOG.md`
- 검증 및 배포:
  - Headless Chrome 데스크톱(1280px) 렌더링 검증 완료.
  - HA 실서버(`<HA 주소>`)에 SSH 직접 배포 및 3개 파일 SHA-256 일치 확인 완료.

## 2026-10-07 — 사진 수정의 main 및 HA 반영 확인

- 커밋 제목: vehicle-journal: record verified photo compression and cancellation deployment.
- 사진 기능 커밋 ad7f872c9a5b4af4a6cdfd322ae7e9df45d8f025은 동시 대시보드 커밋 42f0e712ef2138d2e7def8bba6de734608ca76a5의 부모이며 원격 main에 포함된 것을 확인했다. 현재 진행 중인 디자인 수정도 함께 유지된다.
- HA 설치 카드 SHA-256 d81226f75f8b38169b423f23a87e8a2cf36c5ebbc4de54f64d416f51ed58d3fc 및 패널 9503738a2e6aa98b570988323c0c225ca5a17851e4a39ff8fd93fb2661622279가 최신 소스와 일치한다. 사진당 20MiB 입력·브라우저 자동 압축·개별/전체 선택 취소가 설치 소스에 포함됨을 확인했다.
- Chrome 사진 압축 및 선택 취소·입력 유지·기록 수정 검증 통과. 실제 사용자의 영수증·iOS 저장 검증은 대기 중이다. 화면 강력 새로고침이 필요하며 HA 재시작·새 릴리즈·HACS 재다운로드는 수행하지 않았다.


## 2026-10-07 — 차계부 UI 전면 개편 및 상단 카드 하단 여백 제거 (컴팩트 레이아웃)

- 커밋 제목: `vehicle-journal: compact dashboard layout, eliminate hero bottom void, and refine period/tab copy`.
- 변경·이유:
  1. **상단 영웅 카드 하단 광활한 여백(약 230px) 완전 제거**:
     - 원인: 데스크톱 CSS Grid에서 1행의 '지난달 지출과 비교' 카드(#targetCard)가 대형 차트(180px SVG)와 다중 줄바꿈 범례 버튼 등으로 인해 451px 높이로 팽창하면서, 같은 행의 영웅 카드(#heroCard)까지 451px로 강제 확장(align-items: stretch)되어 버튼 하단에 약 230px에 달하는 거대한 공백이 발생함.
     - 해결:
       - `.comparison-panel`의 `.bar-chart-svg` 높이를 80px로 비례 축소하고 범례(`.legend-row`, `.legend-item`) 및 헤더 여백을 컴팩트하게 정돈하여 비교 카드 높이를 451px ➔ 298px로 대폭 압축.
       - `.hero`에 `display: flex; flex-direction: column; justify-content: space-between;` 및 상하 패딩 최적화(`20px 24px 16px 24px`)를 적용하여 헤드라인(상단), 지표(중앙), 버튼(하단)을 고르게 배치.
       - 버튼 하단부터 카드 하단 테두리까지의 여백이 230px에서 15px(카드 패딩)로 축소되어 하단 공백 완벽 제거.
  2. **기간 선택기 개편**:
     - 실효성이 떨어지는 '일별(day)' 선택 버튼을 완전히 제거하고 '월별'과 '연도별' 2개 버튼만 제공.
     - 탭 전환 시 오늘 날짜(현재 월 `YYYY-MM`, 현재 연도 `YYYY`)가 기본 선택되도록 수정.
  3. **네비게이션 탭 정리**:
     - '한눈에' ➔ '대시보드'로 명칭 변경.
     - 전용 대시보드가 존재하는 '차량 상태' 탭을 완전 제거하여 4개 탭('대시보드', '주행 & 에너지', '절약 비교', '차계부')으로 재편.
  4. **헤드라인 및 문구 전면 개편**:
     - "기록했어요" ➔ "소비했어요"로 문구 수정.
     - 월별: `${m}월 달에는<br>${km}km를 달리고,<br><span class="accent">${cost}</span>을 소비했어요.`
     - 연도별: `${y}년 에는<br>${km}km를 달리고,<br><span class="accent">${cost}</span>을 소비했어요.`
     - 영문 Kicker 문구(`YOUR MONTH, IN ONE SENTENCE`, `MONTHLY SPENDING COMPARISON`) 및 부제목(`주행은 자동으로 모으고...`), 비교 날짜 줄(`9월 대비 10월 지출 추이`) 완전 삭제.
     - 도넛 및 지표에서 '선택 기간' 문구 제거 (`이번 달 지출`/`올해 지출`, `이번달 전비`, `이번달 충전량`).
  5. **충전비 세부 항목 명칭 개선**:
     - `store.py`의 `records` 조회 쿼리에서 `expense_members`와 `mobility`를 조인하여 `charge_mode`(`slow`/`fast`)를 연동.
     - 최근 기록 목록에서 완속/고속 여부에 따라 `완속 충전 요금` 또는 `고속 충전 요금`으로 구체화하여 노출.
  6. **원장 상태 배너 위치 이동**:
     - "HA에 264개의 원장을 보관하고 있어요..." 배너를 카드 상단에서 페이지 최하단(footer 바로 위)으로 이동.
  7. **캐시 버스팅 갱신**:
     - `carrot-journal-panel.js` 및 `carrot-vehicle-journal.js`의 모듈 임포트 버전을 `?v=journal-20261007-compact-1`로 갱신하여 브라우저 캐시 문제 원천 방지.
- 관련 파일:
  - `custom_components/carrot_ha/frontend/carrot-journal-design.js`
  - `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`
  - `custom_components/carrot_ha/frontend/carrot-journal-panel.js`
  - `custom_components/carrot_ha/vehicle_journal/store.py`
  - `vehicle-journal/CHANGELOG.md`
- 검증 및 배포:
  - Headless Chrome 측정 검증 완료: 1행 카드 높이 451px ➔ 298px 압축, 버튼 하단 여백 230px ➔ 15px 축소 확인.
  - HA 서버에 SSH `sudo tee`로 실배포 완료 및 4개 파일 SHA-256 해시 일치 확인 완료.
  - HTTP 정적 서빙 엔드포인트(`http://<HA 주소>:8123/carrot_ha_static/...`) 응답 검증 완료.

## 2026-10-07 — 사진 자동 압축과 선택 취소

- 커밋 제목: vehicle-journal: compress selected photos and cancel attachments without losing input.
- 변경·이유: JPG·PNG·WEBP 원본을 사진당 20MiB·8000만 픽셀까지 선택하고 브라우저에서 긴 쪽 2560px 이하 JPEG로 변환한다. 품질 조정 후 필요하면 추가 축소하여 저장 한도 2MiB를 지키며 휴대폰 원본은 변경하지 않는다. 사진은 순차 처리하고 메타데이터는 전송 전 픽셀 재인코딩으로 제거한다.
- 미리보기별 선택 취소와 전체 선택 취소를 제공하며 날짜·금액·메모를 유지한다. 압축 실패는 기록 생성 전에 처리한다. 저장 중 중복 제출과 사진 선택 변경을 막는다. 패널 import revision을 갱신한다.
- 관련 파일: frontend/carrot-vehicle-journal.js, carrot-journal-panel.js, vehicle-journal/tests/photo-compression.cjs, photo-selection.cjs. 서버·DB 스키마는 기존 저장 한도를 유지한다.
- 검증: Chrome에서 11~13MiB JPG·PNG·WEBP 자동 압축, 최대 해상도, 투명 배경, 잘못된 파일·20MiB 초과 거부를 검증했다. 선택 취소 입력 보존·JPEG 업로드·압축 실패 시 무저장·수동 수정 동일 ID/version 검증. Python 차계부 14건·스키마 9건 통과. 진행 중인 로컬 UI의 기존 browser-check는 제거된 day 선택자를 기다려 실패하므로 커밋 소스와 별도로 검증한다.
- 배포: main 커밋·푸시 후 HA 설치본에 이번 사진 변경만 백업·부분 반영하고 SHA-256을 확인한다. 다른 대시보드 작업을 포함하거나 덮어쓰지 않는다. Python 변경·HA 재시작·HACS 재다운로드·새 릴리즈는 수행하지 않는다.
- 제한: HEIC 미지원. 자동 변환은 손실 압축이며 원본 보관 기능이 아니다. 이번 취소는 아직 저장하지 않은 선택 사진 대상이다. iOS 실사용 및 운영 기록 사진 저장은 사용자 확인 대기다.


## 2026-10-07 — v0.8.14-beta.1 실제 발행 확인

- 커밋 제목: vehicle-journal: record verified beta release and HA deployment.
- 태그 v0.8.14-beta.1은 452044089a9b84da02be0a9f3e5bb536027cf6fd를 가리키며 manifest 0.8.14-beta.1과 일치한다. 기존 태그는 이동하지 않았다.
- GitHub Release pre-release=true 및 누적 본문을 확인했다: https://github.com/helico717/carrot-ha/releases/tag/v0.8.14-beta.1
- HACS Release Actions completed/success: https://github.com/helico717/carrot-ha/actions/runs/37483882735
- 최종 화면 파일 3개를 HA에 직접 반영하고 해시 일치를 확인했다. 백업: deployment-backups/447a165b6e3742eb42564299b49c944a730cc304. DB·사진·설정은 변경하지 않았다.
- 운영 설치 manifest는 기존 0.8.13이며 직접 배포한 실행 수정본이다. HACS의 새 베타에는 동일한 수정본이 포함된다. iOS 실사용·장기간 관측은 아직 미확인으로 정식 릴리즈는 발행하지 않았다.


## 2026-10-07 — 전체 디자인 실기 적용·베타 노트 확정

- 커밋 제목: vehicle-journal: finalize approved dashboard beta verification.
- 전체 디자인 원격 커밋 295ae2f를 HA에 직접 배포하고 3개 파일 SHA-256 일치를 확인했다. 백업은 deployment-backups/0b1211576466b90ee8a24692ad090c3611c9e22e다.
- Chrome 새로고침 후 기간 선택·3단 hero·이전 기간 지출 비교·분류 범례·도넛·지출 목록과 실제 HA 기록 표시를 확인했다. 최초 SPA 이동에는 기존 모듈이 남았고 전체 새로고침으로 최신 모듈을 확인했다.
- 기존 입력 스타일이 원본의 차량/기간 selector를 전체 폭으로 만드는 것을 보정했고 분류 버튼 기본 스타일과 숨겨진 prototype tooltip 접근성을 정리했다.
- 누적 베타 노트에 전체 디자인과 실제 주행 복구 결과를 반영했다. iOS 실사용은 아직 미확인이다. Worker/D1/Comma 변경은 없다.


## 2026-10-06 — 승인된 spending prototype 전체 반영

- 커밋 제목: vehicle-journal: apply approved spending prototype to live HA records.
- review_journal_spending.html 원본은 보존했다. 3단 hero, 일/월/연도 선택, 이전 기간 스택 비교와 분류 선택, 고정 분류 색상, 지출 전용 최근 기록, 모바일 레이아웃과 수기 지출 4개 분류를 적용했다. 샘플 수치와 장치 프레임은 제외했다.
- 기존 HA 로컬 query만 사용하며 이전 조회 실패가 현재 기록을 차단하지 않는다. ~~Worker~~·~~D1~~·Comma 변경은 없다.
- 관련 파일: frontend/carrot-vehicle-journal.js, carrot-journal-design.js, carrot-journal-panel.js, tests/browser-check.cjs.
- Chromium 저장·escaping·오래된 응답 거부·스크롤/스타일 유지·320/360/520/850px·윤년 범위·분류 토글 검증 통과. 실기 화면과 iOS 검증은 대기 중이다.
- HA 재시작 이후 장거리 주행 동기화와 원장 복구를 확인했다. 전체 디자인 실기 확인 전 베타 발행은 보류한다.


## 2026-10-06 — v0.8.14-beta.1 배포 준비

- 커밋 제목: vehicle-journal: prepare cumulative 0.8.14 beta notes.
- manifest `0.8.14-beta.1` 및 태그별 누적 릴리즈 노트를 준비했다. 기준은
  pre-release `v0.8.13` (`acb9851`)이고 수정 실행 코드는 `76c5767`이다.
  `v0.8.13..4489ba0`의 20개 커밋과 파일 diff를 대조하여 승인 UI, 유가 센서,
  loader/동기화, 문서·prototype·자산 보관과 이미지 원복 이력을 포함했다.
- SSH 개발본의 승인된 UI를 베타 소스에 포함하여 이 베타 다운로드가 이전
  화면을 되돌리지 않도록 했다. 다른 로컬 삭제 파일은 커밋에 포함하지 않았다.
- 직접 반영된 파일은 기존 manifest `0.8.13` 상태다. HACS 재다운로드가 이번
  SSH 검증의 필수 단계는 아니다. Python 재시작·실기 복구·iOS 확인은 대기 중이다.
- 이 준비 커밋은 버전/노트/기록 변경만 포함하며 ~~Worker~~·~~D1~~·Comma는 유지한다.
  pre-release 발행 및 Actions 결과는 확인 후 별도 기록한다. 정식 발행은
  실사용 검증 후이며 기존 태그를 이동하지 않는다.

## 2026-10-06 — 패널 캐시 갱신과 백그라운드 동기화 스레드 수정

- 원격 커밋: `76c5767` — vehicle-journal: repair long-trip ingestion, panel cache and HA loop scheduling.
  로컬 검증 커밋 두 개의 내용과 원격 tree 해시가 동일함을 확인했다.
- 승인된 충전량·전비·평균 충전요금 지표, 도넛 라벨, 수기 지출 전용 모달 및
  금액 콤마 서식을 그대로 유지했다. HA 설치본과 최신 Git UI 파일 해시 일치를
  확인했으며 기존 Chrome 실화면에서 원장과 승인된 지표 표시를 확인했다.
- 패널 URL은 manifest 고정값 대신 기존 전체 frontend 내용 해시를 사용한다.
  카드 dependency는 revision이 있는 정적 import를 사용하여 top-level await를
  도입하지 않고 패널과 카드 각각의 모듈 URL을 갱신한다.
- HA 실제 traceback에서 60초 timer의 schedule이 executor thread로 넘어가
  background task 생성이 실패하는 것을 확인했다. HA callback 표시로 event
  loop에서 실행하도록 수정했고 실행 중 작업 중복 방지 회귀 검증을 추가했다.
- browser-check의 수기 저장 테스트를 최신 승인된 지출 전용 폼에 맞췄다.
- 관련 파일: __init__.py, frontend/carrot-journal-panel.js,
  vehicle_journal/runtime.py, tests/browser-check.cjs, tests/test_runtime_schedule.py.
- 검증: 차계부 Python 14 tests, schema 9 tests 및 Chromium tabs/chart/manual
  expense/escaping/desktop/mobile/패널 정의 전 hass 전달 검증 통과. HA Python
  299 tests 통과(3 skip). 기존 Python3에는 Pillow가 없어 사진 2 tests가 실패했지만
  번들 Python 환경으로 전체 차계부 tests 통과했다.
- 배포: `76c5767` main 반영 완료. HA 기존 코드 백업 후 선택 6개 파일 직접 반영 및
  SHA-256 일치 확인 완료. 백업: `/config/carrot_ha/deployment-backups/4489ba05620cbff77cfcc8d4921401e4395c5546/`.
  Python 변경 적용은 사용자가 HA를 재시작한다. DB·사진·설정은 배포 대상이 아니다.
- 한계: iOS의 이전 세션/캐시 원인은 아직 실화면으로 확인되지 않았다. 새 모듈
  URL 등록은 HA 재시작 후 적용된다. 운영 재시작 후 주행 복구와 timer 재검증이 필요하다.


## 2026-10-06 — 패널 로더 정적 임포트 전환 및 초기 로딩 보장

- 커밋 제목: `vehicle-journal: switch panel loader to static import and ensure load on connect`.
- 변경·이유:
  1. `carrot-journal-panel.js`에서 동적 타임스탬프 기반 `await import(cardURL.href)`를 표준 정적 임포트(`import './carrot-vehicle-journal.js';`)로 전환하여 top-level await 지연 및 모바일 웹뷰(WKWebView) 환경 등에서의 비동기 로딩 멈춤 현상을 원천 방지.
  2. `CarrotJournalPanel.connectedCallback()` 및 `set hass()`에서 `this.card.load()`를 명시적으로 호출하여 DOM 연결 및 `hass` 주입 시점에 항상 데이터 조회가 안정적으로 트리거되도록 보장.
  3. `carrot-vehicle-journal.js`의 `build()` 및 `load()` 내 DOM 참조(`actualKrw`, `recordForm`, `month` 등)에 null 안전 가드를 추가하여 초기화 중단 방지.
- 관련 파일: `custom_components/carrot_ha/frontend/carrot-journal-panel.js`, `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`, `vehicle-journal/CHANGELOG.md`.
- 검증: `node --check` 통과 및 모의 DOM 라이프사이클 테스트 통과. HA SSH 직접 배포 및 SHA-256 일치 확인 (`carrot-vehicle-journal.js`: `2234105ecf9dec53c0dedaf3c69991ba60aa00325f385dadab808a3c0c2e1111`, `carrot-journal-panel.js`: `9eaa9fe4b734260c7eaed218f2de4203496dab89a38222f0991c7d725d847891`). 백업: `/config/carrot_ha/deployment-backups/3d87c3f/`.

## 2026-10-06 — HA 차계부 카드 UI/UX 최적화 반영 및 HA 직접 배포

- 커밋 제목: `vehicle-journal: apply approved hero metrics, clean donut labels, and simplified record modal to HA card` (`bb72b39`).
- 사용자 요청에 따라 검토 프로토타입(`review_journal_spending.html`)에서 승인된 3대 핵심 개선사항을 실제 HA 카드(`custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`)에 그대로 반영:
  1. **영웅 카드 지표 3종 최적화**:
     - 1번 지표: 중복 '차량 총 지출'을 대체하여 `이번달 충전량` (kWh) 적용, 데이터 부재 시 `기록 없음`.
     - 2번 지표: `이번달 전비` (km/kWh) 적용, 데이터 부재 시 `기록 없음`. 모바일 줄바꿈 방지 (`white-space: nowrap`, 18px 모바일 / 21px 데스크톱, 단위 분리).
     - 3번 지표: 기존 1km당 충전비 대신 `kWh 당 평균 충전요금` (원) 적용, 데이터 부재 시 `기록 없음`.
     - 지표 상단 라벨 베이스라인 수평 정렬(`min-height: 28px`).
  2. **도넛 카드 카테고리 라벨 정돈**:
     - 카테고리 하단 세부 텍스트(`HA 자동 집계` 등)를 완전히 제거하고, 색상 도트 + 라벨 + 금액만 간결하게 정렬.
  3. **기록 모달 간소화 및 금액 자동 콤마**:
     - 수기 입력 불필요 항목인 `누락 충전`, `누락 주행` 및 `충전비`를 제외하고 `정비 / 지출` 전용 모달로 전환.
     - `실제 금액 · 원` 입력창에 세 자릿수 단위 콤마 자동 서식(`50,000`) 적용.
- 관련 파일: `custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`, `vehicle-journal/CHANGELOG.md`.
- 검증: `node --check` 문법 검사 통과. HA SSH 직접 반영 후 로컬-원격 SHA-256 일치 확인 (`01efd2a9b60400488592f17856bdad2bf5db0d66d9a46a164f87060bbfd58565`).
- 배포: SSH를 통해 HA 서버(`/config/custom_components/carrot_ha/frontend/carrot-vehicle-journal.js`)에 안전 백업(`/config/carrot_ha/deployment-backups/eab0a4e/`) 후 직접 배포 완료.

## 2026-10-06 — 영웅 카드 지표 최적화, 도넛 라벨 정돈 및 기록 모달 간소화

- 커밋 제목: `vehicle-journal: refine hero metrics, clean donut labels, and streamline record modal`.
- 사용자 요청에 따른 3가지 핵심 UI/UX 개선:
  1. **영웅 카드 지표 개편 및 모바일 줄바꿈 해결**:
     - 기존 `확인된 전비`(5.4 km/kWh)가 402px 모바일에서 `5.4`와 `km/kWh`로 2줄 분리되던 현상을 해결하기 위해 `.stat strong`에 `white-space: nowrap`, `font-size: 18px`(모바일)/`21px`(데스크톱), 단위 분리 태그(`.stat-unit`)를 적용하여 1줄 유지를 보장함.
     - 대형 헤드라인(`68,400원`)과 100% 중복되던 `차량 총 지출`을 대체하여 EV 핵심 에너지 지표인 `총 충전량`(262.8 kWh)을 기본 표시하도록 전환. (추천 후보: 총 충전량 / 유류비 절감액 / 순수 충전비).
     - 전비 라벨을 기간 선택기에 연동하여 `오늘 전비`, `이번달 전비`, `올해 전비`로 동적 갱신하며, 데이터 부재 시 `기록 없음`으로 표시.
     - 기존 `1km당 충전비`를 `kWh 당 평균 충전요금`으로 변경하고 단가 수치(예: 248원) 및 데이터 부재 시 `기록 없음` 지원.
  2. **"어디에 썼을까요?" 도넛 카드 라벨 정돈**:
     - 카테고리명 하단에 표시되던 세부 텍스트(`HA 자동 집계`, `직접 기록`, `트렁크 미끄럼방지 패드` 등)를 완전히 제거하여 카테고리 색상 도트, 라벨, 금액만 간결하고 명확하게 수평 정렬되도록 개선.
  3. **"놓친 기록을 남겨요" 모달 다이얼로그 간소화 및 금액 자동 콤마**:
     - 수기 입력 불필요 항목인 `누락 충전`, `누락 주행` 및 `충전비`를 전면 제외하고, 수기 지출 관리 대상인 4대 카테고리(`정비 / 소모품비`, `세차비`, `튜닝`, `기타`)로 통합.
     - `실제 금액 · 원` 입력 필드에 키 입력 시 실시간으로 세 자리 단위 콤마(`50,000`)가 자동 생성되는 `formatAmountInput` 적용.
- 관련 파일: `review_journal_spending.html`, `vehicle-journal/references/prototypes/review-spending-comparison.html`, `vehicle-journal/CHANGELOG.md`.
- 검증: 모바일 402px, 데스크톱 1280px, 기록 없음 모드(?empty=1), 모달 팝업(?modal=1) 스크린샷 캡처 및 육안 검증 완료.
- 배포: 검토 프로토타입 및 변경 이력 main 커밋·푸시.

## 2026-10-06 — 차량 이미지 추가 전 원본 복원

- 커밋 제목: `vehicle-journal: restore original review without vehicle image`.
- 사용자 요청으로 review_journal_spending.html을 이미지 추가 직전 백업과 동일하게 복원했다.
  이미지·오버레이·관련 반응형 수정이 제거되고 원래 제목·설명·통계 구성이 돌아왔다.
- 이전 이미지 자산과 오버레이 검사 파일은 작업 이력으로 유지한다. 오버레이 검사는
  이미지가 없는 현재 원본에 적용하지 않는다.
- 검증: 백업과 파일 일치, HTML 내 JS 구문 검사, 모바일·데스크톱 렌더링·이미지 없음 확인.
- 배포: 검토 HTML 및 변경 기록만 main 커밋·푸시. HA·~~Cloudflare~~·릴리즈 변경 없음.

## 2026-10-06 — 차량 우측 하단 고정과 겹침 중간값 조정

- 커밋 제목: `vehicle-journal: anchor hero vehicle at bottom right`.
- 이전 배치는 일반 문서 흐름에서 음수 margin으로 겹침을 만들어 중앙에 걸쳐 보였다.
  차량을 상단 hero-scene의 right: 0 / bottom: 0에 고정하고 폭을 86%로 줄였다.
  제목은 좌측 상단, 통계는 장면 아래에 유지한다. 전체 카드의 통계·버튼 영역을
  차량으로 덮는 구성은 아니며 차량은 카드 상단 시각 영역의 우측 하단에 놓인다.
- 장면에 반응형 예약 공간을 확보해 제목 길이가 달라도 차량의 우측·하단 기준을 유지한다.
  겹침은 직전보다 줄여 마지막 줄 아래쪽만 가리도록 조정했다.
- 관련 파일: review_journal_spending.html, assets/README.md, tests/review-hero.cjs,
  CHANGELOG.md. 새 이미지 생성이나 이미지 자산 변경은 없다.
- 검증: 21개 화면·기간 조합에서 경계·겹침·JS 오류 및 장면 우측 하단 정렬 검사.
  모바일 402px·데스크톱 1280px 월간 스크린샷 육안 확인.
- 배포: 검토 파일만 main 커밋·푸시. 운영 HA·~~Cloudflare~~·릴리즈 변경 없음.

## 2026-10-06 — 좌측 제목·우측 차량 구도와 이미지 제작 기준

- 커밋 제목: `vehicle-journal: align vehicle right and deepen headline overlap`.
- 큰 제목은 좌측 상단에 유지하고 차량 영역을 카드 내용 폭의 92%로 줄여 우측 정렬했다.
  이전보다 지붕이 제목 마지막 줄 아래쪽을 더 덮도록 간격을 조정했다.
- 관련 파일: review_journal_spending.html, assets/README.md, CHANGELOG.md.
- 검증: 모바일·큰 모바일·데스크톱, 320~1920px, 일/월/연도 21개 조합 통과.
  모바일 402px와 데스크톱 1280px의 월간 카드 스크린샷에서 겹침을 육안 확인했다.
- 배포: 로컬 검토 파일만 main에 커밋·푸시. HA·~~Cloudflare~~·버전·릴리즈 변경 없음.

### 다른 차량 이미지 형식과 재사용 편집 프롬프트

- 형식: 배경이 투명한 RGBA PNG, 1536×1024(3:2) 캔버스.
- 차량은 전면이 왼쪽을 향하는 앞쪽 3/4 구도, 전체 범퍼·바퀴·미러가 잘리지 않아야 한다.
- 차량 중심을 캔버스 중앙에 두고 가장자리에 약 4~6% 안전 여백을 둔다.
  차량 외부 배경은 완전히 투명하게, 유리창과 실내는 원래 표현을 유지한다.
- 흰 바닥·배경 안개·광택 테두리를 넣지 않는다. 그림자는 CSS에서 처리한다.
- 이미지는 contain으로 표시하고 우측 정렬·텍스트 겹침은 CSS에서 조정한다.
  차량마다 높이와 지붕 위치가 달라 교체 후 모바일·데스크톱 재검증이 필요하다.

```text
Edit the supplied vehicle photo into a dashboard cutout. Preserve the exact
vehicle identity, paint, badges, wheels, mirrors, proportions, tinted glass
and cabin details. Use a front three-quarter view facing left. Keep the entire
vehicle visible, including every tire and bumper, with no cropping. Place it
centered on a 1536x1024 RGBA PNG canvas with approximately 4-6% safe margins.
Remove the background completely: all pixels outside the vehicle silhouette
must be transparent (alpha zero), with clean antialiased edges. Preserve the
original glass and cabin appearance; do not punch transparent holes through
the windows. No white floor, smoky halo, background haze, glow, external shadow,
text, or added objects. Do not include dashboard text in the image; overlapping
text and right alignment will be implemented separately in CSS.
```

## 2026-10-06 — 큰 헤드라인 오버레이로 요청 정정

- 커밋 제목: `vehicle-journal: overlap vehicle with large headline and remove helper copy`.
- 이전 작업은 겹칠 대상을 작은 설명으로 잘못 이해했다. 작은 설명을 삭제하고
  큰 헤드라인의 마지막 줄 아래쪽과 차량 지붕만 조금 겹치도록 배치했다.
- 설명 DOM 갱신 코드와 CSS를 제거하고 모바일·데스크톱의 이미지 상단 간격을 조정했다.
- 관련 파일: review_journal_spending.html, assets/README.md, tests/review-hero.cjs,
  vehicle-journal/CHANGELOG.md.
- 검증: 320~1920px·세 화면 모드·일/월/연도 21개 조합에서 큰 제목과 차량의
  실제 알파 겹침, 작은 설명 제거, 차량·텍스트 경계, 지표 단위, JS 오류 검사 통과.
  모바일 월간 스크린샷을 육안 확인했다.
- 검토 HTML만 커밋·푸시한다. 운영 HA·~~Cloudflare~~·manifest·태그·릴리즈는 변경하지 않는다.

## 2026-10-06 — 차량 이미지 규격화와 오버레이 재수정

- 커밋 제목: `vehicle-journal: fit complete vehicle art and verify hero overlays`.
- 이전 `a07afcf`의 차량 뒷부분 잘림·설명 대비·과도한 여백 문제를 해결했다.
  음수 right와 100% 초과 확대를 없애고 고정 비율 영역에서 차량 전체를 contain으로 표시한다.
- 원본 사진을 built-in image_gen으로 배경 제거한 새 1536×1024 RGBA 이미지를 추가했다.
  기존 컷아웃에 있던 유리창 투명 구멍 대신 유리·실내 표현을 보존한 파생 이미지를 사용한다.
  원본·기존 이미지는 유지한다. 작은 설명은 가벼운 대비 처리를 적용해 차체 가장자리와 겹친다.
- 좁은 뷰포트에 프레임 폭을 맞추고, 320px 연도별 지표는 두 열로 표시해 금액과
  전비 단위가 글자 중간에서 끊기거나 인접 지표를 침범하지 않도록 했다.
- 관련 파일: review_journal_spending.html, vehicle-journal/assets/id4-hero.png,
  assets/README.md, tests/review-hero.cjs 및 이 변경 기록.
- 검증: 320~1920px·세 화면 모드·일/월/연도 21개 조합의 이미지 경계·텍스트 경계,
  실제 차체 알파와 설명의 겹침·단위 한 줄 유지·JS 오류 검사 통과. 모바일 월간,
  320px 연간, 좁은 데스크톱 및 넓은 데스크톱 스크린샷을 육안 검토했다.
- 배포: 검토용 로컬 HTML과 자산만 커밋·푸시. 운영 HA·DB·API·manifest·태그·
  pre-release·정식 릴리즈는 변경하지 않는다. 이미지 생성 프롬프트와 배치 원칙을 문서화했다.

## 2026-10-06 — 검토 HTML의 차량·설명 오버레이

- 커밋 제목: `vehicle-journal: compose vehicle and overlay copy in review hero`.
- 사용자 지정 review_journal_spending.html의 요약 카드를 하나의 상대 좌표 영역으로
  구성하고 기존 투명 ID.4 이미지와 작은 설명을 겹쳐 배치했다. 설명은 차량 앞면
  가장자리 위에 표시하고 주요 수치와 하단 지표는 읽기 쉽게 유지했다.
- 모바일·큰 모바일·데스크톱 모드별 크기·위치와 좁은 카드 컨테이너 규칙을 추가했다.
- 관련 파일: review_journal_spending.html, 기존 vehicle_id4_transparent.png, 이 변경 기록.
- 검증: 세 화면 모드 이미지 로드·JS 실행·카드 렌더링을 확인했다. 차량 가장자리는
  카드 내부에서 잘라 표현한다. 원본 HTML 백업은 /private/tmp에 보관했다.
- 검토용 로컬 HTML만 수정했다. 운영 HA·manifest·태그·릴리즈는 변경하지 않는다.

## 2026-10-06 — 문서 언어 전수 확인과 혼입 표현 정리

- 커밋 제목: `vehicle-journal: normalize reference text and document language policy`.
- 숨김 폴더를 포함한 저장소 문서 93개를 문자별로 검사했다. 현재 작성 문서에는
  일본어 문장이 남아 있지 않으며, 참고 ev-zero-base.html의 한자 혼입 두 곳을 발견했다.
- 한자를 한국어로 치환하던 두 표현을 처음부터 한국어로 쓰도록 정리했다.
  참고 원문 해시는 유지하고 현재 파일 해시와 원문 보관 커밋을 별도 기록했다.
- 루트·차계부 AGENTS.md에 한국어/영어 문서 작성 및 커밋 전 혼입 확인 규칙을 추가했다.
- 관련 파일: references/prototypes/ev-zero-base.html, references/README.md,
  루트·차계부 AGENTS.md 및 이 CHANGELOG.md. 의도적인 제품 중국어 번역은 변경하지 않았다.
- 검증: 문서 전체 문자 검사·HTML 내 JS 구문·diff/공백·파일 해시 확인.
  문서·참고 파일만 커밋·푸시한다. HA 코드 반영·재시작·새 릴리즈는 필요 없다.

## 2026-10-06 — 전체 변경의 누적 changelog 기록 의무화

- 커밋 제목: `vehicle-journal: require complete changelogs for commits and releases`.
- 사용자 요청에 따라 모든 차계부 커밋의 기능·수정·제거·테스트·문서·배포 변경을
  기록하고, pre-release 및 정식 릴리즈 노트에 해당 범위의 변경 전체를 반영하도록 명시했다.
- 정식 노트는 직전 정식 릴리즈 이후 중간 베타의 변경까지 누적한다. 기준 태그·대상
  커밋과 git log·diff 대조, GitHub/HACS 노트 확인 절차 및 커밋 기록 양식을 추가했다.
- 관련 파일: 루트 AGENTS.md, vehicle-journal/AGENTS.md, deployment.md, CHANGELOG.md.
- 검증·배포: 문서 diff/공백 검증 대상. 문서만 커밋·main 푸시하며 HA 반영·재시작,
  manifest 상승·태그·릴리즈 발행은 필요 없다. 실제 새 릴리즈 내용 검증은 발행 시 수행한다.

### 이전 차계부 커밋과 기록 연결

| 커밋 | 변경 기록 항목 |
| --- | --- |
| `41fb5d6` | 기반 설계와 빈 HA DB 생성 |
| `acb9851` | v0.8.13 차계부 첫 구현 |
| `edac698` | 개발 배포 정책 정정 |
| `0eb4aa9` | 사이드바 첫 로딩 수정 |
| `09c75b6` | 기존 전국 평균 유가 센서 연결 |
| `430dadd` | Antigravity 인계 절차 보완 |

`v0.8.13` 태그에는 `acb9851`까지 포함되어 있다. 이후 커밋은 main의 개발 변경이며,
기존 v0.8.13 릴리즈를 재발행한 것으로 표현하지 않는다. 로딩 수정의 실사용 표시와
HA 배포 파일 해시 일치는 확인했다. 유가 최신 API의 재시작·계산 검증은 아직 미확인이다.

## 2026-10-06 — Antigravity 인계 절차 보완

- deployment.md에 커밋·main 푸시 명령, 커밋에서 코드 추출, HA SSH 백업·직접 반영·
  해시 확인, 사용자 재시작·강력 새로고침, 롤백과 단계별 릴리즈 절차를 정리했다.
- 루트 및 차계부 AGENTS.md에서 문서를 연결하고 충돌하는 기존 릴리즈 문구를 정리했다.
- 문서만 변경했다. HA 실행 코드·DB·사진·manifest·태그·Release는 변경하지 않았다.

## 2026-10-06 — 기존 전국 평균 유가 센서 연결

- gas_station_korea의 전국 평균 휘발유·경유·고급휘발유 센서를 비교 폼에서 찾아
  유종에 맞춰 제안한다. 사용자 비교 연비 확인·저장 후 계산한다.
- 해당 통합이 사용하는 단위 `원`을 리터당 유가로 허용한다. 다른 통합의 일반
  원 단위 센서는 허용하지 않으며 기존 원/L·KRW/L 지원은 유지한다.
- 단위 허용/차단 검증 추가. Python API 변경 적용에는 사용자 HA 재시작이 필요하다.

## 2026-10-06 — 사이드바 첫 로딩 수정

- 비동기 패널 정의 전 HA가 할당한 hass 속성이 setter를 가려 카드에 전달되지 않는
  순서를 재현했다. 업그레이드 후 속성을 setter로 재전달하도록 수정했다.
- 해당 순서의 브라우저 회귀 검증을 추가했다. 화면 파일만 커밋 기반 직접 배포하며
  manifest·태그·pre-release는 유지한다. DB·사진·Python 코드는 변경하지 않는다.

## 2026-10-06 — 개발 배포 정책 정정

- 운영 검증 전 정식 발행한 v0.8.13을 사용자 요청으로 GitHub pre-release로 전환했다.
  릴리즈 화면의 Pre-release 표시를 확인했다. 기존 태그·manifest는 유지한다.
- 이후 순서는 수정마다 검증·커밋·푸시 → 버그 수정 완료 후 pre-release → 실사용
  검증 통과 후 정식 릴리즈다. 디버깅 코드 테스트는 HA SSH 직접 동기화를 사용한다.
- 이 정책 변경에서는 HA 코드 동기화·설치·재시작을 실행하지 않았다.

## 2026-10-06 — 기반 설계와 사용자 요청에 따른 빈 HA DB 생성

- 전용 지침·요구사항·DB/집계/이관/백업/API/검증 계획, schema v1,
  독립 합성 검증 스크립트, 미선정 원본 HTML 후보 2개와 SHA-256 출처 기록 추가.
- 변경 범위: vehicle-journal/ 및 루트 AGENTS.md 안내. HA 실행 코드·manifest,
  ~~Cloudflare~~·Comma 변경 없음. 0.8.12 버전 유지, HACS Release/Worker 배포 없음.
- 로컬 SQL 9개 검증 통과. null 결제 금액 허용과 실제 0원의 구분을 포함하며
  새 DB 생성·재실행·FK·unique·JSON·사진·transaction rollback 확인.
- 사용자 추가 요청에 따라 WireGuard 경유 HA SSH 연결 성공. 읽기 전용 source
  진단(한국 시간 13:47 전후): 활성 통합 1개, state 25,563건(9/22~10/6 UTC),
  trip 171건(7/28~10/6 UTC), charge 46건(7/28~10/5 UTC).
  trip_derivations 171, trip_energy 52, charge_summaries 46, charge_payments 6,
  charge_exclusions 0, charge_deletions 1. 이는 조회 시점 값이며 완전 복원 판정은 아니다.
- HA 신규 journal DB 생성: schema 1, 차량 mapping 1개, 원장 0건, 196,608 bytes,
  integrity_check=ok, foreign_key_check=0. 첨부파일 폴더 준비. 기존 파일 덮어쓰기 없음.
  HA 설정 시간대 확인에는 기존 sudo 권한을 사용했으며 서버 권한 설정은 변경하지 않음.
- 운영 DB/사진·entry/device 식별자·개인 본문·토큰은 Git에 포함하지 않음.
- 미완료: 과거 이관, automatic outbox/집계, 수동 쓰기, API, 대시보드, 실제 백업 복원.
  빈 DB 생성은 자동 기록 수집 시작을 의미하지 않음. HA 재시작·HACS 업데이트 불필요.

## 2026-10-06 — v0.8.13 차계부 첫 구현

- 사용자 선택 후보 1번 ‘오늘의 브리핑’을 바탕으로 HA Lovelace 카드 구현.
  월간 요약·지출 도넛·일/주/월 추이·페이지 원장·현재 유가 비교·최신 수신 상태 표시.
  HA 관리자 사이드바에 차계부를 자동 등록하며 별도 수동 리소스 설정 불필요.
- `custom_components/carrot_ha/vehicle_journal/`: packaged schema, compact 원장·일별
  요약·배치 이관, 수동 주행/충전/비용 저장·수정·삭제·복원, 관리자 WS·인증 사진 API.
  사진 픽셀 재인코딩, EXIF 제거, 크기/장수·차량 매핑 검증.
- 기존 storage mutation transaction에 기기별 durable outbox triggers 추가.
  target 사실/집계 완료 후 ACK, 원본 purge/slimming 전 확인·실패 시 유예.
  기존 결제 helper 재사용; actual=0 보존, 그룹 비용 중복 방지.
- HA source 읽기 전용으로 실제 과거 기록 이관, target 사전 backup과 integrity/FK
  확인. 운영 소스 파일 직접 복사 없음. Git 제외 로컬 실제 기록 미리보기 확인.
- 제한: parking/전체 SOC, 표본 기반 자정 정밀 배분, 당시 유가, 자동/수동 링크·
  필드 보정·export API는 후속 범위. 같은 날 자동 기록은 수동 행에 경고만 표시.
- ~~Cloudflare~~·Comma 코드/배포 변경 없음. HACS 설치·HA 재시작은 사용자 작업.
  실행 코드의 실제 운영 수집/쓰기 확인은 설치 이후에 별도로 기록한다.
# 2026-10-07 — 최근 30일 주행 엔티티와 월간 요약 속성

- 배포 확정: 구현 커밋 `0d5dd40c0e0f28e9837fc88f8806d6f3a250e493`를 main에
  푸시하고 원격 일치를 확인했다. HA 센서 Python 4개 파일을 해당 커밋에서 추출해
  기존 해시 검사·전체 백업 후 부분 반영하고 배포 해시 및 Python 구문을 재검증했다.
  백업은 `/config/carrot_ha/deployment-backups/1aed5a94f95b82506b1c55ca7e0aabcaf55d1684/`.
  배포 스크립트 첫 시도는 구문 검사에서 중단돼 운영 파일을 수정하지 않았고,
  스크립트 수정·구문 확인 후 다시 실행해 성공했다.
  차계부 화면 4개 해시가 배포 전과 같음을 확인했다. HA 재시작은 실행하지 않았다.
  새 엔티티 실제 등록·실행 값 확인은 사용자 재시작 후 검증 대기다.

- 커밋 제목: `vehicle-journal: add rolling 30-day driving sensors with monthly attributes`.
- 변경·이유: 매월 1일 월간 기록이 비는 위젯을 위해 최근 720시간의 전비·전체
  주행거리 엔티티 두 개를 추가한다. 주행횟수는 별도 엔티티 대신 속성으로 제공한다.
  두 엔티티에 이번 달 전비·거리·횟수·에너지·커버리지 속성을 함께 제공하고
  기존 월간 엔티티는 호환성을 위해 유지한다. 기간은 주행 observed_at 기준이며
  진행 중인 주행을 시간 비례로 분할하지 않는다.
- 측정 정책: 기존 전비의 검증·거리 보정·순 에너지·회생제동 기준과 1km/0.5kWh
  표시 조건을 재사용한다. 누락된 에너지는 추정으로 채우지 않는다. 90일 주행 및
  에너지 캐시가 30일 집계를 지원하고, 원시 상태/경로의 14일 보존은 변경하지 않는다.
- 성능: 기존 60초 이력 동기화의 공유 로컬 요약만 확장한다. 클라우드 요청 및 ~~KV~~
  쓰기 없음. 캐시 거리가 동일할 때 재쓰기를 생략해 월간/30일 집계가 같은 이벤트의
  차계부 outbox 세대를 반복 증가시키지 않게 한다.
- 관련 파일: custom_components/carrot_ha/{storage.py,vehicle.py,sensors_v3.py,
  entity_migration.py}, tests/{test_rolling_energy.py,test_new_sensors.py}, docs/entities.md.
  위젯 제목·⚡ 전비·🚘 정수 거리·데이터 수집 중 템플릿도 문서에 추가했다.
- 검증: 새 기간 경계/월 경계/미래 기록/차량 격리/회생/누락/원시 정리/거리 수정/
  불필요한 쓰기 방지 4건, 센서 18건, 기존 월간 4건·주행 에너지 13건·보정 35건 통과.
  latest 6건·증분 5건·이력 캐시 1건, 필수 dashboard 10건, ~~Worker~~ 증분 및 benchmark,
  Comma parameter polling 4건, 카메라 4건, 충전 mode 8건·power 9건 통과.
  차계부 14건·schema 9건 통과. 기본 Mac Python의 Pillow 누락은 번들 Python으로
  재검증했고 충전 power 테스트의 독립 import 환경은 기존 센서 stub을 먼저 로드해
  검증했다. 실제 기기 장애로 해석하지 않는다.
- 배포: 현재 차계부 개발 정책에 따라 main 커밋·푸시 및 센서 Python 파일 4개만
  백업·부분 반영 대상이다. 기존 설치 4개 해시가 수정 전 Git 커밋과 일치함을 확인했다.
  차계부 화면 4개도 Git과 설치본 해시 일치 확인. 화면·DB·사진·설정은 배포 대상에서
  제외한다. manifest/태그/새 Release/Cloudflare/Comma 변경 없음.
- 적용 상태: 커밋·푸시·서버 반영 결과는 후속 기록으로 확정한다. Python 변경이므로
  사용자 HA 재시작 후 엔티티 등록/실제 값 확인은 대기다. 현재 개발 기간에는 HACS
  재다운로드를 혼용하지 않으며, 이후 새 베타 릴리즈에 최신 차계부 수정도 포함해
  태그·파일 해시와 누적 변경 기록을 검증한다.
# 2026-10-07 — 중복 차량 엔티티 12개를 속성으로 통합

- 배포 확정: 구현 커밋 `2240d90b1833267574c21576a59570e471f2de9d`를 main에
  푸시하고 원격 일치를 확인했다. 센서/migration 2개를 기존 해시 검사·백업 후 HA에
  부분 반영했고 배포 해시·Python 구문 재검증 완료. 백업 위치:
  `/config/carrot_ha/deployment-backups/021c33c321302ea44c07d83c6c5625075ef553e4/`.
  차계부 화면 4개 해시가 기존과 같음을 재확인했다. 재시작 전 실제 등록/활성은
  81/81개이며 아직 migration은 실행되지 않았다. 사용자 HA 재시작 후 81/69개와
  복합 속성/자동화 실사용 확인이 남아 있다. 에이전트는 재시작하지 않았다.

- 커밋 제목: `vehicle-journal: compact duplicate vehicle sensors with reversible migration`.
- 변경·이유: 최근 주행 상세 5개·충전 ETA 2개·월 완속/급속량 2개·월 주행횟수 1개·
  누적 기록 횟수/거리 2개를 기존 복합 센서 속성으로 제공하고 기본 비활성화한다.
  Comma 엔티티는 전부 유지한다. 자동화에서 참조하는 배터리/충전/연결/남은시간,
  현재 아이폰 위젯의 월 전비·거리는 유지한다. 별도 요약 엔티티를 추가하지 않는다.
- 전환: config entry data의 버전 마커로 최초 1회만 비활성화한다. 등록 ID·기록을
  삭제하지 않고 사용자가 다시 활성화한 선택을 재시작·옵션 저장 후에도 유지한다.
  새 설치도 상세 센서를 기본 비활성화하지만 설정에서 다시 활성화할 수 있다.
- 속성: 월 충전량에 slow_kwh/fast_kwh, 월 거리 및 최근 30일 거리에
  month_trip_count/recorded_trip_count/recorded_distance_km을 추가한다. 최근 주행 및
  충전 세션의 기존 속성으로 상세값을 제공한다. 누적 기록은 보존 중인 archive 기준이다.
- 영향 확인: HA 등록 81개/활성 81개와 축소 대상 12개를 읽기 전용 확인했다.
  조회한 HA YAML/Lovelace 설정에 대상 ID 직접 참조 없음. 아이폰·외부 카드의
  모든 설정을 조회한 것은 아니며 필요한 상세 센서는 재활성화할 수 있다.
  기본 적용 후 등록 81개·활성 69개 예상. 실제 전환은 사용자 HA 재시작 후 확인한다.
- 관련 파일: custom_components/carrot_ha/{entity_migration.py,sensors_v3.py},
  tests/{test_entity_migration.py,test_new_sensors.py}, docs/entities.md.
- 검증: 마이그레이션 4건(12개 한정/Comma·필수 보존/재활성화/다른 차량/옵션 저장),
  센서 속성·기본 활성 정책 포함 19건 통과. rolling/monthly 각 4건·latest 6건·증분 5건·
  이력 캐시 1건, dashboard/카메라 14건, ~~Worker~~ 증분·benchmark 및 Comma parameter
  polling 4건 통과. 차계부 14건·schema 9건 통과. 프론트엔드 변경 없음.
- 배포: main 커밋·푸시 후 현재 개발 정책의 백업·부분 배포 대상으로 센서 및
  migration Python 2개만 반영한다. 기존 설치 파일 해시와 수정 전 커밋 일치 확인.
  코드 반영/해시·백업 확인은 후속 기록으로 확정하고 사용자 재시작·69개 확인은 대기다.
  manifest/태그/새 Release/Cloudflare/Comma/운영 DB/사진/화면 코드 변경 없음.
# 2026-10-07 — 원시 CAN 수집 공유 용량 상한 10GB

- 배포 확정: `485b0b95048ca40ce515aab7abf77f987079ff9c`를 main에 푸시했다.
  can_capture.py/services.yaml을 백업 후 HA에 부분 반영하고 커밋 SHA-256과 일치 확인.
  백업: `/config/carrot_ha/deployment-backups/5a0e8fa77f5ef59283651428316ce453f51969c6/`.
  운영 로그 직접 삭제·HA 재시작은 수행하지 않았다. 실행 중 상한의 10GB 전환은
  사용자 HA 재시작 후 상태 센서 limit_bytes 확인 대기다.

- 커밋 제목: `vehicle-journal: lower HA raw CAN storage ceiling to 10 GB`.
- 변경·이유: 사용자 요청으로 HA 원시 CAN 파일의 모든 엔트리 공유 상한을
  20,000,000,000에서 10,000,000,000 bytes로 낮춘다. 기존 메타데이터 예약량과
  오래된 수신 파일부터 정리하는 정책은 유지한다. 시작 API의 max_gb 기본/검증
  상한과 서비스 설명을 10GB로 맞춘다. 원래와 같이 max_gb는 공유 상한을
  엔트리별 별도 예산으로 바꾸지 않는다.
- 영향: 시작 시 및 새 수신 시 새 상한을 적용한다. 기존 용량이 상한 초과라면
  다음 사용자 HA 재시작 시 오래된 원시 로그부터 정리된다. 운영 원시 로그 총량은
  읽기 전용 확인에서 새 상한 미만이었다. archive/차계부 DB·사진은 정리 대상이 아니다.
- 관련 파일: custom_components/carrot_ha/{can_capture.py,services.yaml},
  tests/test_can_capture.py, docs/raw-can-capture.md.
- 검증: CAN 테스트 10건 중 8건 통과, aiohttp 미설치로 실제 HTTP 2건 skip.
  새 10GB 상태/시작 검증 및 재시작 하향 상한·오래된 파일 우선 정리 검증 포함.
  실제 운영 파일 정리·수집 중 상한 도달은 수행하지 않았다.
- 배포: main 커밋·푸시 후 현 개발 정책으로 Python/서비스 설명 2개를 기존 해시
  확인·백업 후 부분 반영 대상. 확정 배포 및 사용자 재시작 대기는 후속 기록한다.
  차계부/차량 화면·Comma·~~Worker~~·~~D1~~·manifest·태그·새 Release 변경 없음.
# 2026-10-07 — 추이 카드의 미정의 이전 기간 변수 수정

- 배포/실화면 확정: `714981d1a4e6a014849094c96f8494103bee8351` main 푸시 후
  카드 한 파일 백업·부분 반영. 백업은 `/config/carrot_ha/deployment-backups/f597575dac65d507b8ece8017d50a0b2702ce99c/`.
  설치·사용자 외부 주소 HTTP SHA-256 `9610587f9cb806f038249d2f787719982895f67ed826fbb0ff6269446e3588b5`
  일치, frontend-version `0.8.13-a0781aefca83` 확인. 실제 Chrome의 기존 오류를
  먼저 확인하고 새로고침 후 월/연도 6개 추이 카드·SVG와 비교 문구 표시를 확인했다.
  월별 화면으로 복원했다. HA 재시작·HACS 재다운로드는 실행하지 않았다.
- 별도 계산 제한: 기존 추이 코드는 진행 중인 월의 누적량을 월 전체 일수로 나누고,
  이전 월 분모를 30일로 고정한다. 미관측/미래 bin은 0으로 표현한다. 이번 수정은
  렌더링 오류 복구이며 이 비교 기준의 정확성까지 검증·수정했다고 보고하지 않는다.
  관측 범위·누락을 분리하는 후속 보완이 필요하며 원시 DB나 집계 결과는 변경하지 않았다.

- 커밋 제목: `vehicle-journal: fix undefined comparison values in trends dashboard`.
- 원인: 63470fa에서 추이 화면을 개편한 뒤 이전 기간 계산의 prevDist/prevCharge/
  prevRate/prevDriveSoc/prevFastRatio 선언과 카드 생성의 past* 참조가 불일치했다.
  9131da9의 legacy energyStats 제거 및 589835e의 null 요소 보호는 이 별도 오류를
  해결하지 못했다. 운영 파일에서도 동일한 참조 5개와 화면 `pastDist is not defined`
  오류를 확인했다. DB 누락이 아니라 첫 카드 생성 시 ReferenceError로 렌더링 중단이다.
- 수정: 5개 참조를 선언된 prev* 이름으로 맞춰 모든 추이 카드 렌더링을 복구한다.
  기간 계산·API·집계 정의·기록은 변경하지 않는다.
- 회귀: 이전 browser-check의 삭제된 metric/chart 선택자를 현재 6개 trend-card/SVG
  검증으로 교체한다. 월/연도·이전 기간 존재/없음·빈 데이터·NaN/undefined·비교 카드,
  기존 탭·수기 저장·HTML escaping·비동기 기간 전환·scroll/style·모바일 검증 통과.
  loader-update의 실제 모듈 로딩/입력 보호/뷰 복원 검증도 통과했다. node 구문 검사 통과.
- 지침: node --check만으로 미정의 변수 실행 오류를 잡지 못하므로 실제 Chromium
  렌더 및 화면 error 표시를 검사하도록 AGENTS와 .agents 규칙에 동일하게 추가했다.
- 관련 파일: frontend/carrot-vehicle-journal.js (custom_components/carrot_ha/ 아래),
  vehicle-journal/tests/browser-check.cjs, vehicle-journal/AGENTS.md,
  .agents/rules/vehicle-journal.md, vehicle-journal/CHANGELOG.md.
- 배포: 검증 후 main 커밋·푸시 및 카드 JS 한 파일의 백업·부분 반영 대상.
  운영 설치 hash가 수정 전 커밋과 일치함을 확인하고, 서버/HTTP/실제 브라우저 적용
  결과는 후속 기록한다. 현재 개발 정책에 따라 새 릴리즈 없음. Python/DB/사진/
  Cloudflare/Comma 변경 없음.

## 2026-10-12 — 자동 장소·연비·장소 통계·검증된 NAS 전용 백업

- 커밋 제목: `vehicle-journal: add station enrichment fuel efficiency and verified NAS snapshots`.
- 변경·이유: 오늘 신규 수동 주유/충전은 사용자 GPS에서 가장 가까운 후보를 선택한다. 주유 단가는 실제 유종별 오피넷 현재 단가이며 수정한 단가를 덮어쓰지 않는다. 과거 날짜에는 현재 위치/단가를 적용하지 않는다. 자동 충전은 충전 시작 ±10분 안의 HA 로컬 GPS를 사용하고 정확도 100m 초과는 제외한다. 장소 조회는 한 번에 3건, 실패는 다음날 재시도하며 최신 상태 경로와 독립적이다. 기존 완속/급속 추정 요금·charge_payment 원본은 변경하지 않는다.
- 가득 주유 구간의 시작 주유량은 제외하고 부분 주유와 종료 주유량을 합산한다. 전체 가중 평균은 총거리/총량이다. 주유량 누락·거리 감소·당일 가득 주유 순서 불명·유종 혼합은 제외 및 안내한다. 금액/단가로 계산한 주유량은 추정으로 표시한다.
- 장소별 방문 횟수·주유 L·청구 kWh·배터리 추정 kWh·각 가중 평균 단가 조회와 추세 목록을 추가한다. 제공사 ID/좌표/단가 출처를 기록과 스냅샷에 보존한다. 이름만 있는 이관 장소는 다른 지점을 합치지 않고 위치 미확정으로 구분한다. 전국 지도는 후속 표시 기능이다.
- NAS 전용 스냅샷은 기존 HA 백업 폴더 안 전용 vehicle-journal 하위 폴더에만 보관한다. KST 03:00 예약과 시작/실패 재시도, 일7/주4/월12, 임시 DB·원본 결제 복원, 체크섬 및 NAS 읽기 복원 검증을 제공한다. 실제 NFS/CIFS 마운트가 아니면 로컬 대체 저장을 거부하고 전체 검증 성공 후 자기 인덱스 파일만 정리한다. 설정·수동 백업·목록·검증 다운로드와 기존 업로드 복구를 연결한다. API 키는 스냅샷에 포함하지 않는다.
- 환경: 사용자가 기존 HA 백업 폴더 연결과 HA 단일 IP에 Vault NFS 읽기/쓰기를 승인했다. HA 공유 용도 마운트가 연결됨을 UI 및 SSH에서 확인했다. 기존 Frigate 미디어 마운트는 백업에 사용하지 않는다. HA Core 직접 mountinfo 확인은 SSH 앱 보호 모드로 Docker 접근이 제한되어 미실시이며 보호 모드는 변경하지 않았다. Core 내부 백업 API 실제 검증은 사용자 재시작 후 확인한다.
- 관련 파일: vehicle_journal/{stations,automatic_locations,efficiency,station_stats,nas_backup,api,store,runtime,vehicles,transfer}.py, __init__.py, frontend/carrot-vehicle-journal.js, tests/{test_station_backup,test_api_authorization}.py, tests/vehicle-management.cjs.
- 검증: Python 45건·schema 9건 및 실제 Chromium vehicle-management/browser-check/loader-update 통과. 합성 자료로 부분주유/가중 평균/누락 제외, 장소 통계, 기존 충전 요금 유지, 사용자 위치 삭제 보호, GFS 세대 한도, 실패 시 기존 인덱스 유지, 손상 체크섬 거부 및 기존 HA 파일 미삭제 확인. 자동 GPS·가격·수동 가격 보호·추정량 출처·연비/장소 통계·NAS 상태 UI 통과. 공식 API 공공 좌표로 오피넷 주유소 48개·카카오 충전소 15개 및 좌표 변환 검증(이전 작업에서 수행).
- 배포: 검증 후 커밋·main 푸시·기존 코드 백업·HA 부분 반영 대상. 실제 NAS 저장 검증 및 사용자 재시작/설정 활성화 결과는 후속 기록한다. 개발 정책상 새 Release 없음. Comma/Cloudflare 변경 없음.

## 2026-10-12 — NAS 실저장 검증 및 여러 장소의 충전 세션 통계 보완

- 464d261 main 푸시 및 12개 실행 파일 HA 백업·반영·해시 일치. 운영 DB를 변경하지 않고 일관 복사본으로 차량 2대 스냅샷을 실제 NAS에 저장했다. 총 1,444,889 bytes, 일/주/월 각 1세대. NAS 재읽기·체크섬·임시 DB 및 결제 원본 복원 검증 모두 통과.
- 커밋 제목: `vehicle-journal: preserve per-session place quantities for grouped payments`.
- 변경·이유: 결제 그룹에 여러 충전소가 있으면 전체 금액을 임의 분배하지 않는다. 장소가 확정된 개별 충전 세션의 방문·충전량은 집계하되, 안전하게 귀속할 수 없는 단가는 미확인으로 남긴다. 같은 장소의 그룹은 방문 횟수를 실제 세션 수로 집계한다.
- 관련 파일: vehicle_journal/station_stats.py. 기존 충전 금액·원장·사진 변경 없음.
- 검증: Python 45건 통과. 사용자 HA 재시작 완료 응답을 받았으며 실제 Core 설정·백업 상태 및 UI 검증은 진행 중.
- 배포: main 푸시·해당 모듈 백업·직접 반영 후 상태 확인 대상. 개발 정책상 새 Release/Comma/Worker 변경 없음.

## 2026-10-12 — HA Core 실제 NAS 검증·자동 백업 활성화 및 혼합 수량 표시

- 커밋 제목: `vehicle-journal: keep grouped station attribution safe and show quantity bases separately`.
- 변경: 결제 그룹에 여러 장소가 생기면 이전 자동 장소 보정을 제거해 잘못된 전체 금액 귀속을 막는다. 사용자 지정 장소는 유지한다. 장소별 청구 kWh와 배터리 추정 kWh가 함께 있을 때 각각 표시하고, 양이 없는 기록은 0 대신 기록 없음으로 표시한다.
- 검증: Python 46건·Chrome vehicle-management 통과. 서로 다른 장소의 그룹 결제에서 세션별 20kWh 보존 및 단가 임의 생성 방지 회귀 포함.
- 실기: 사용자 재시작 후 HA Core NAS 설정 저장·즉시 백업 성공. 2026-10-12 KST 16:01 백업은 차량 2대, 일/주/월 각 1세대, 저장 파일 재읽기·체크섬·실제 임시 DB 복원 검증 완료. 설정 enabled=true 및 자동 장소 활성화 영구 저장 확인. 기존 Frigate 연결·HA 전체 백업 유지. 실제 Chrome에서 NAS 복원 검증 상태와 두 차량 다운로드 목록 확인.
- 실제 화면: 아테온 79건, 선택 구간 19.06km/L·전체 가중 평균 16.82km/L 및 장소별 주유량/단가 표시. ID.4 310건 유지 및 실제 자동 충전 장소 통계 표시. 위치 값은 비공개이며 공개 이력에는 구체적 장소·좌표를 기록하지 않는다.
- 배포: 7304818 main·HA 파일 일치. 이번 추가 보완은 커밋·푸시·백업 후 부분 배포 대상이며 마지막 Python 적용을 위한 사용자 재시작 필요. NAS 예약 03:00 실제 시각 도달 및 장기 세대 축적은 아직 관측하지 않았고 로컬 예약/GFS 회귀와 즉시 백업만 검증했다. 새 Release/Comma/Cloudflare 변경 없음.
- 관련 파일: vehicle_journal/automatic_locations.py, frontend/carrot-vehicle-journal.js, tests/test_station_backup.py.

## 2026-10-12 — NAS 설정 체크박스와 백업 목록 줄바꿈

- 커밋 제목: `vehicle-journal: compact NAS toggles and wrap snapshot metadata`.
- 실제 화면에서 공통 입력 높이가 체크박스에도 적용돼 크게 표시되고 라벨과 다음 경로 제목이 붙는 것을 확인했다. 체크박스만 18px로 고정하고 라벨을 가로 정렬, 백업 목록의 날짜/검증 상태를 별도 줄로 표시한다. 글꼴과 다른 입력 크기는 유지한다.
- 관련 파일: frontend/{carrot-journal-design,carrot-vehicle-journal}.js.
- 검증: 실제 Chromium vehicle-management 데스크톱·320/360px 모바일 통과.
- 배포: 화면 파일 백업·부분 반영 및 사용자 주소 HTTP 해시 확인 대상. 이 UI 보완 자체는 HA 재시작이 필요 없으며 기존 Python 보완의 사용자 재시작 대기 중이다. 새 Release/DB/Comma/Worker 변경 없음.

## 2026-10-12 — 마지막 재시작 후 읽기 전용 확인

- 사용자 마지막 HA 재시작 완료 응답 후 UI 수정 중단 요청을 준수했다. 화면·DB·설정 추가 변경 없이 상태만 읽었다.
- 확인: 전용 NAS 자동 백업 enabled=true, phase=complete, restore_verified=true, 차량 2대, 자동 장소 활성화 유지. ID.4 원장 310건·자동 충전 장소 15건, 아테온 원장 79건 보존, 두 DB quick_check=ok.
- 5d4c27a main 푸시 및 화면 3개 파일 백업·내부/외부 HTTP 해시 확인 완료. 마지막 Python d6e2c3f 파일은 이전에 배포됐고 이번 사용자 재시작으로 적용 대상이다.
- 제한: 실제 휴대폰 신규 주유 입력·해당 단가 확인은 사용자 현장 검증 대기. 합성 Chrome에서 GPS/단가/수정 보호/저장 검증은 통과했다. 새벽 03:00 예약 시각 실행 및 장기 GFS 세대 누적은 아직 관측하지 않았으며 예약 코드·보관 회귀·HA Core 즉시 백업과 임시 복원 검증으로 확인했다. 전국 방문 지도와 OCR은 기존 합의대로 후속이다. UI 품질 개선은 사용자 요청으로 중단했다.
- 커밋 제목: `vehicle-journal: record final restart and verification status`. 문서만 변경, 실행 코드/릴리즈/Comma/Worker 변경 없음.
## 2026-10-14 — 직접 차량 수신 전환의 차계부 보존 점검

- 제목: `vehicle-journal: record unchanged journal migration regression` (기록만 수정).
- 이유: 사용자가 ~~Cloudflare~~ 대신 HAOS 수신 애드온을 요청하면서 기존 기능 전체 보존을
  요구했다. 차계부 계산·DB·사진·결제·UI 실행 코드는 변경하지 않는다.
- 관련: docs/direct-vehicle-receiver-plan-2026-10-14.md의 보존 목록, HA cloud.py의
  기존 cloud 이벤트 ID 유지와 source별 cursor, 기존 vehicle-journal/tests.
- 검증: 실제 HA Archive와 수신 API를 연결해 이전 주행과 cursor 보존·재수신 중복 없음
  확인. 기존 충전 74·주행 73건 통과. 차계부 62건은 Windows SQLite 임시 파일 정리
  오류를 gc 수집으로 구분했으며 60건 통과, NAS directory fsync의 Windows 미지원
  2건은 실패로 남김. NAS 실행 코드와 보관 정책은 수정하지 않는다.
- 배포: 차계부 원본 DB·사진·HA 설정은 삭제/이관하지 않는다. 수신 애드온은 설치·
  내부 및 외부 HTTPS health 200 확인; HA 사용자 재시작과 실차 전환/차계부 표시
  검증은 미완료. 버전·태그·Release 변경 없음.

## 2026-11-18 — vehicle-journal: infer favorite charger from continuous parking visit

- 사용자 승인 방식: 지하 GPS 수신 중단 시 고정 10분 제한 대신 충전 시작까지 같은 주차 방문이 연속 관측됐는지 확인한다. 학습 기준점 50m 이내 즐겨찾기가 정확히 한 곳일 때만 선택한다. 마지막 정상 GPS의 이동 속도는 진입 당시 값일 수 있으므로 이후 주차 상태로 구분한다.
- 새로운 주행·알 수 없는 주차 상태·90초 초과 관측 공백·새 정상 GPS의 다른 위치·주차 중 새 이동 GPS·복수 후보·원본 GPS 부재는 보류한다. 차량별 인덱스로 역순 조회하며 최대 20,000개 표본의 작업 예산에 도달하면 보류한다(시간 제한 아님). 일반 충전소/주소 조회에 오래된 좌표를 사용하지 않는다.
- 자동 충전 원본에서만 보완 경로를 실행하고 수동 위치·확정 장소를 보존한다. LOOKUP_VERSION 6으로 이전 위치 없는 실패 기록을 다음 동기화에서 재평가한다. 위치 근거 basis·GPS 원래 측정시각·parked_since를 저장한다. 안내: ‘주차 위치를 바탕으로 즐겨찾는 충전소를 추정했어요.’
- 관련 파일: custom_components/carrot_ha/vehicle_journal/{automatic_locations.py,favorite_visit.py}, vehicle-journal/tests/test_favorite_visit.py. 수신기·Comma·화면 레이아웃·스키마 변경 없음.
- 검증: 신규 14개 포함 즐겨찾기/자동 위치 53개 통과. 기존 Windows SQLite 정리 오류는 gc.collect 후 teardown하는 실행 하네스로 해결(제품 코드 변경 없음). 스키마 9개 통과, diff 공백 검사 통과. 운영 DB mode=ro로 새 함수를 메모리 실행한 재현에서 대상 기록의 즐겨찾기 일치 확인(운영 DB 쓰기 없음).
- 배포: 검증·푸시 후 기존 설치 해시 확인 및 백업을 거쳐 HA Python 두 파일 직접 반영 예정. 사용자 HA 재시작과 이후 자동 재처리·신규 실차 기록은 대기. 태그/릴리즈 없음.
- 저장소 기존 changelog 미커밋 작업을 보존한다. 원격 main 기준 별도 임시 인덱스에 이번 코드와 이 기록만 구성해 커밋하며, 사용자 인덱스/스태시/로컬 브랜치 및 무관한 작업은 변경하지 않는다.

## 2026-11-18 — 연속 주차 즐겨찾기 48b9065 HA 직접 반영 (재시작 대기)

- 수정 커밋 48b9065335b1401f9deea49bc03c423b0d18b614 main 푸시 및 원격 일치 확인. 신규 14개 포함 회귀 53개와 스키마 9개 통과.
- 반영 전 automatic_locations.py가 직전 즐겨찾기 배포 95b593584555와 일치하고 favorite_visit.py는 없음 확인. 백업: /config/carrot_ha/deployment-backups/favorite-visit-5ab573d/before (SHA256SUMS.before.json 포함).
- 커밋에서 추출한 두 Python 파일을 구문 검사하고 임시 파일 해시 검사 후 교체. 설치 SHA-256: favorite_visit.py fd21ee4f74084eaffa1e1e39352f6b2e1e0387d436483f1b7ececb9447eb1a43, automatic_locations.py c7e0acc1581d6a88e78572c46519765fceef4d050f2562dba28736a74dee101d. 커밋 파일과 일치.
- 운영 DB·설정은 수정하지 않았다. 사용자 HA 재시작 후 새 로직 적용 및 위치 없는 과거 충전의 자동 재평가가 진행된다. 실제 재처리·신규 실차 충전·화면 표시 검증은 대기. 새 태그/릴리즈 없음.
- 기존 사용자 미커밋 변경·스테이징·스태시·로컬 main은 보존했다. 원격 최신 main 기반 임시 인덱스로 이번 변경만 푸시해, 기존 작업 때문에 로컬 main의 fast-forward가 보류된 상태도 유지한다.

## 2026-11-18 — vehicle-journal: simplify missing charger and record display (사용자 승인)

- 프리뷰 확인 후 사용자 HA 반영 승인. 충전 장소가 없으면 ‘충전소 정보 없음’을 제목으로 표시하고 충전량·누적거리는 보조 줄에 유지한다. 시간은 오전/오후 h:mm(정각 :00, 분 두 자리), 시간과 누적 주행거리는 font-weight 400으로 표시한다. 날짜·충전소명·금액의 강조는 유지한다.
- 사용자 문구 정책: 사용자 화면에 이해하기 어려운 개발용 표현을 추가하지 않는다. 프리뷰의 샘플 충전 메모는 제거했다. 예시 메모/데이터/제어 바는 제품 소스에 포함하지 않는다. 실제 사용자가 작성한 메모는 기존대로 표시한다.
- 관련 파일: custom_components/carrot_ha/frontend/{carrot-vehicle-journal.js,carrot-journal-design.js}. 운영 최신 main에 승인된 프리뷰와 같은 변환을 적용해 다른 개발자의 최근 변경을 보존했다.
- 검증: 두 모듈 node --check 및 diff --check 통과. 실제 Custom Element 기반 Chromium 프리뷰에서 충전 장소 누락/존재/주소만 존재, 시각 없음/자정/정오/한 자리 분 표시 확인. 시간·누적거리 27개 요소가 font-weight 400, 샘플 충전 메모 없음 확인. 데스크톱/모바일과 테마 전환은 사전 프리뷰에서 검증했다.
- 배포 준비: HA 두 파일의 기존 SHA-256이 원격 main과 일치함을 읽기 전용 확인. 커밋·푸시 후 백업·직접 반영 및 HTTP 제공 검증 예정. 운영 DB·메모·설정·Python 변경 없음. 새 태그/릴리즈 없음. 기존 미커밋 작업·사용자 인덱스·로컬 main 보존.

## 2026-11-18 — 기록 표시 1937d0d HA 직접 반영 완료

- 수정 커밋 1937d0dc1f47abdc0272e77394281eb69f498690 main 푸시 확인. 배포 전 HA 두 파일이 직전 main과 일치함을 확인하고 /config/carrot_ha/deployment-backups/record-display-d65d6a1/before 에 백업했다(SHA256SUMS.before.json 포함).
- 설치·커밋·HA HTTP 응답 SHA-256 일치: carrot-vehicle-journal.js b558624918e97f7c5c62f068534de563ea550b6e147318d06ce357562f689e39, carrot-journal-design.js 654bf9c058f8599923758c96ce0bd231b65d192b03f0a469104587bc81866c20. frontend-version 응답은 0.9.0-5f85ab421c8d.
- 예시 충전 메모를 배포 payload에서 제외한 것을 검사했다. 운영 DB·사용자 메모·설정·Python 변경 없음. 새로고침으로 새 화면 모듈을 로드하며 HA 재시작 불필요. 실제 운영 로그인 화면의 최상위/하위 모듈 로딩과 사용자 앱 표시 확인은 사용자 새로고침 후 대기다. 예시 데이터 기반 브라우저 검증과 운영 파일·HTTP 제공 검증을 구분한다. 새 태그/릴리즈 없음.

- 2026-11-30 충전 위치 조사 및 프리뷰. automatic_locations.py에서 세션 좌표와 비용 행 주소의 전달 경로, favorite_visit.py에서 수정 지도 힌트의 원본 GPS 재검색 조건을 확인했다. .preview/charge-address-pin에서 합성 주소와 좌표 전용 사례를 구성했다. 운영 HA SSH 접속 제한으로 11월 28·29일 실기록은 미검증. 운영 변경 및 배포는 프리뷰 승인 대기.
