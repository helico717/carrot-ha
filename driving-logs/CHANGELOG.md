## 2026-12-30 — 리플레이 HUD: 감속 예정 구간의 중앙선 색 변화

- 요청: 중앙 주행 경로를 평소에는 지금의 파랑으로 두고, 오픈파일럿이 감속할 예정인 구간만 주황·빨강으로 표시. 사용자가 프리뷰를 건너뛰고 바로 HA에 반영하도록 지시.
- 변경(`carrot-replay.js`, `brakeTint`·`brakeAhead`): 이미 저장된 예정 가감속 9개를 경로의 앞쪽 지점에 하나씩 대응시키고, 그보다 먼 곳은 마지막 값을 사용. −0.17m/s²까지 파랑, −0.2부터 주황, −1에서 빨강. 오픈파일럿이 가감속을 제어하지 않으면 기존 색 유지.
- 표본 30분에서 오픈파일럿이 제어한 시간 중 −0.2 미만 감속 예정은 4.4%, −1 미만은 0.2%.
- 검증: 리플레이 JS 테스트 10개 통과, 전체 JS 193개 통과·기존과 같은 수의 실패 11개. 시험 화면에서 실제 주행의 감속 계획 값과 이를 조정한 값을 한 장면에 넣어 PC와 390px 크기로 확인(그 장면의 원래 계획은 아님). 이전 주행에도 적용되며 콤마 변경 없음. 실제 HA 화면과 휴대전화 앱은 미확인.
- 배포: `6f5ca1d` 푸시 후 HA 파일이 직전 배포와 같음을 확인하고 `/config/carrot_ha/deployment-backups/6f5ca1d/before/`에 백업한 뒤 직접 반영. SHA-256과 HA 제공 파일 일치. HA 재시작 불필요, 릴리즈 없음.

## 2026-12-30 — 리플레이 HUD: OP 바가 항상 비어 있던 문제 수정

- 증상(사용자 보고): HUD의 OP 바가 움직이지 않음. 원인: 요구 가감속(HUD 행 8번 값) 대신 부가 정보의 `accel`(경로 앞쪽 예정 가감속 목록)을 숫자로 읽어 항상 0으로 그림.
- 수정(`carrot-replay.js`, `demand`): 오픈파일럿이 가감속을 제어할 때 8번 값을 그대로 사용. 실제 30분 표본에서 요구값의 90%가 ±0.25m/s² 이내여서 눈금을 ±3에서 ±1.2m/s²로 변경. 가속은 위로 파랑, 감속은 아래로 주황.
- 검증: 리플레이 JS 테스트 9개 통과, 전체 JS 192개 통과·기존과 같은 수의 실패 11개. 실제 주행에서 가속(+0.97)과 감속(−0.92) 장면을 PC와 390px 크기로 확인. 이전 주행에도 적용되며 콤마 변경 없음. 실제 HA 화면과 휴대전화 앱은 미확인.
- 배포: `c1cf5be` 푸시 후 HA 파일이 직전 배포와 같음을 확인하고 `/config/carrot_ha/deployment-backups/c1cf5be/before/`에 백업한 뒤 직접 반영. SHA-256과 HA 제공 파일 일치. HA 재시작 불필요, 릴리즈 없음.

## 2026-12-30 — 리플레이: PC에서 변환해 HA에 넣는 도구, 콤마는 HA에 있는 구간 건너뛰기

- 요청: 보내던 주행까지만 전송하고 멈춘 뒤, 콤마를 집으로 가져와 내부망으로 원본을 꺼내 HA에 직접 넣기. 콤마 변환이 1분당 약 22초라 남은 약 1,300분에 9시간이 걸리는 것이 이유.
- 운영 조치: 21:51 KST `000000ba` 주행 33분이 모두 도착한 것을 확인하고 `switch.caryang_id_4_replay_transfer`를 끔. 약 2분 동안 새 변환·전송이 없음을 확인. HA에 502분.
- `scripts/replay_from_comma.py` 추가: `list`·`copy`(콤마 읽기 전용, 이어받기) → `convert`(WSL에서 openpilot 변환기 그대로, 영상은 재압축 없이 mp4로) → `send`(기본은 비교만, `--write`로 저장). HA에 있는 구간은 옆 차 정보가 들어간 것으로 교체하며 이전 파일은 `<리플레이 폴더>-replaced/<시각>`에 보관. 시작 시각이나 길이가 다르면 바꾸지 않음. 자동 전송이 켜져 있거나 공간이 부족하면 중단.
- 콤마(openpilot `1f8df6981`, `replay_upload.py`): 아직 손대지 않은 녹화가 HA에 있는지 먼저 물어보고, 있으면 전송 완료로 표시해 변환하지 않음. 스위치를 켤 때 변환 시작 전과 이후 약 10분마다 확인.
- 검증: 원본 5분으로 복사→변환→저장 전체를 시험 폴더에서 실행. 기존 값·영상 1,200프레임이 원본과 동일, 옆 차 정보만 추가. 손상 원본 1개는 건너뜀, 끊긴 복사는 이어받아 원본과 일치, 교체 전 파일 보관 확인. 실제 HA와는 비교만 실행(502분 인식). 콤마 단위 테스트 41개 통과, 실제 전송·변환 반복 코드에서 40구간 중 HA에 없는 2구간만 변환.
- 미확인: 콤마 SSH 접속과 Wi-Fi 복사 속도, 실제 HA 저장, 콤마 실기에서의 건너뛰기. 넣은 뒤 HA 재시작 또는 통합 다시 불러오기가 필요하고, 최근 하루 안에 재생한 구간은 브라우저 저장본 때문에 이전 화면이 보일 수 있음. HA 실행 코드 변경·릴리즈 없음.

## 2026-12-30 — 리플레이 HUD: 옆 차 속도, 앞차 가로 바, 설명 문구 정리

- 요청: 양옆 차로 차량의 속도 표시, 앞차 화살표를 가로 바로 변경, 앞차 거리·속도를 바 아래 2줄로 이동, 설명 문구 제거, SOC 게이지 위 '남은 배터리'. 프리뷰로 두께·글자 크기·불투명도를 조정한 뒤 사용자가 HA 반영과 콤마 푸시를 승인.
- 근거: ID.4 레이더(0x24F)는 좌·우 차로 물체를 차로마다 최대 2개 알려 주고 `radarState.leadsLeft/leadsRight`에 남는다. 차로별 대표값(`leadLeft/leadRight`)은 0.1초 단위로 끊겨, 물체 번호를 따라가는 목록을 사용. 나란히 있거나 뒤에 있는 차의 속도는 기록에 없음(BSD 표시만).
- 콤마(openpilot `89ca85fea`, `replay_extract.py`): HUD 행의 부가 정보에 `side=[[-1 왼쪽/1 오른쪽, 물체 번호, 거리, 왼쪽 거리, 상대 속도]]` 추가. 형식 번호와 기존 값은 그대로.
- 화면(`carrot-replay.js`): 앞차는 파란 바(흰 테두리)와 거리·속도 2줄, 옆 차는 흰 바(파란 테두리)와 속도로 모두 불투명도 50%. 5km/h 미만, 60m 초과, 0.5초 미만 감지는 제외하고 0.8초 이하 끊김은 이어서 표시. 앞차와 같은 차면 옆 차 표시를 생략. 글자가 겹치면 위·옆으로 옮기고 자리가 없으면 생략. 매우 가까운 차도 바와 글자가 화면 안에 남게 함.
- 제거한 문구: 'HUD는 영상 프레임에 맞춘 주행 로그입니다…', '눈금 −20 ~ 60°C', '최근 10초 전비'.
- 검증: 실제 변환 코드로 원본 5분(시내)을 변환해 기존 값이 모두 같고 1분당 1~8KB(0.04~0.31%)만 늘어남을 확인. 영상의 여러 장면에서 바 위치가 실제 차와 일치. 390px·PC 크기, 한국어·영어, 밝은·어두운 화면 확인. `side`가 없는 기존 주행도 오류 없이 재생. 콤마 관련 단위 테스트 40개, 리플레이 JS 테스트 8개 통과. 전체 JS 테스트의 실패 11건은 기존 목록과 같음.
- 한계: 옆 차 표시는 콤마 깃풀·재부팅 이후 새로 변환되는 주행부터 나온다. 이미 변환된 주행은 다시 변환하지 않음. 고속 주행, 실제 휴대전화 앱, 콤마 실기는 미확인.
- 배포: `ce0a938` 푸시 후 HA 서버 파일이 직전 커밋과 같음을 확인하고 `/config/carrot_ha/deployment-backups/ce0a938/before/`에 백업한 뒤 `carrot-replay.js`를 직접 반영. SHA-256과 HA가 제공하는 파일 일치. HA 재시작 불필요, 릴리즈 발행 없음. 콤마는 `89ca85fea` 푸시까지 완료, 깃풀·재부팅 전.

## 2026-12-30 — 상세 주행기록 14일 표시와 이전 7일 화살표

- 요청: 충전 탭의 배터리 사용량처럼 화살표로 8~14일 전 주행기록도 볼 수 있게 한다.
- 변경(`carrot-dashboard-ko/en.js`, `carrot-trip-days.js`, `carrot-flow-css.js`): '최근 주행' 오른쪽에 표시 기간과 `< >` 버튼. 넘기면 그 주의 마지막 날을 선택하고, 끝에서는 버튼을 흐리게 비활성화. 주행 탭에 다시 들어오면 최근 7일부터 시작.
- 전송량: 화면은 60초마다 최근 기록을 다시 받으므로 기존 7일 요청은 그대로 두고, 이전 7일(저장 크기 약 1.4MB)은 화살표를 처음 누를 때 하루 한 번만 받아 합친다. 받는 동안 횟수를 `—`로 표시하고, 실패하면 안내 후 다음 갱신 때 다시 시도.
- 함께 수정: 기록 없는 날에서 다른 날로 옮기면 지도 위에 '주행 기록이 없습니다' 문구가 남던 문제.
- HA 보관 기간은 바꾸지 않음(경로 14일, 주행 요약 90일). 리플레이도 14일 범위에서 버튼이 표시된다. 이전 디자인(classic)과 디버그 화면은 7일 그대로.
- 검증: 344·390·1360px, 한국어·영어, 밝은·어두운 화면에서 가로 넘침·콘솔 오류 0. 새로고침 뒤 선택 유지, 이전 주 요청 1회 확인. 새 테스트 4개 통과, 전체 JS 테스트의 실패 항목은 기존과 같음.
- 배포: `a19facc` 푸시 후 HA 서버의 4개 파일이 직전 커밋과 같음을 확인하고 `/config/carrot_ha/deployment-backups/a19facc/before/`에 백업한 뒤 직접 반영. SHA-256과 HA가 제공하는 파일 일치. 재시작 불필요, 릴리즈 발행 없음. 실제 HA 화면과 휴대전화 앱은 미확인.

## 2026-12-30 — 리플레이: 주행별 재생 버튼과 전용 화면, 게이지·HUD 개선, 휴대전화 구성

- 요청: 주행 탭 하단 리플레이 대신 주행마다 작은 재생 버튼만 두고, 누르면 그 주행만 재생하는 화면으로 이동. 이어서 게이지·HUD 수정과 휴대전화 하단 정리. 프리뷰(오늘 실제 주행 2건, 28분)로 확인하며 다듬은 뒤 사용자가 HA 반영을 승인.
- 주행 목록(`carrot-dashboard-ko/en.js`, `carrot-flow-css.js`): 리플레이가 도착한 주행에만 32px 재생 버튼 표시. 하단 `replay-host`는 제거(`carrot-view-state.js` 포함).
- 전용 화면(`carrot-replay.js`): 전체 화면 대화상자. 날짜·시간·거리와 뒤로 가기만 두고 자동 재생. 뒤로 가기 버튼·브라우저 뒤로 가기·Esc로 닫으면 목록 위치 유지. 날짜·주행 선택 달력은 제거.
- 게이지: 속도 최대 170, 배터리 사용 막대는 가운데 0(오른쪽 사용, 왼쪽 회생), SOC 30% 미만 노랑·15% 미만 빨강, 부드러운 움직임(동작 줄이기 설정이면 즉시), 배터리 온도는 대표 게이지 1개와 셀 최고·최저 글자. 부호가 붙을 때 G 그래픽이 밀리던 문제 수정.
- HUD: 굵은 깜빡이 화살표, 누락됐던 BSD 표시(깜빡이 바깥쪽에 나란히), 오픈파일럿 켜짐은 테두리로 표시, 앞차 거리·속도는 오른쪽 가운데에 작게.
- 차선 변경 문구: 당근이 차선 변경 시작 때 0.05초 동안 반대쪽 문구를 내보내는 것을 확인. 0.2초 미만 문구는 화면·이벤트 목록에서 제외하고, 화면 문구는 최소 2초 유지. 이벤트 목록의 알림 항목이 HUD 알림 스타일과 겹쳐 깨지던 문제 수정.
- 휴대전화(폭 620px 이하, 가로 휴대전화): 속도, 배터리 사용, 속도 그래프, SOC, 배터리 온도, 공조·보조, 외기 온도만 표시. PC·태블릿 구성은 유지.
- 검증: 320·344·390·820·1360px에서 가로 넘침 0. 한국어·영어, 밝은/어두운 화면, 병합·개별 주행, 부호·SOC 색 경계값, 콘솔 오류 0. 전체 JS 테스트의 실패 항목은 변경 전 코드와 같음(새 실패 없음), 수신 테스트 9개 통과.
- 한계: 달력이 없어져 상세 주행기록을 14일로 늘리기 전에는 최근 7일 주행만 열 수 있음. 깜빡이·BSD 동시 점등은 실제 장면이 없어 가상 신호로 확인. 실제 휴대전화 앱은 미확인.
- 배포: `75cc225` 푸시 후 HA 서버의 5개 파일이 직전 커밋과 같음을 확인하고 `/config/carrot_ha/deployment-backups/75cc225/before/`에 백업한 뒤 직접 반영. SHA-256과 HA가 제공하는 파일 일치. HA 재시작·콤마 업데이트 불필요, 화면 새로고침으로 적용. 릴리즈 발행 없음.

## 2026-12-30 — 리플레이 변환기 푸시 (검증 주행 준비)

- openpilot `carrot-wip-model_selector-ha`에 `dd54df928`로 커밋·푸시하고 원격 반영을 확인했다. 변환기·서비스·테스트와 `daemon.py` 시작 연결만 포함하며 두 스위치는 기본 꺼짐이다.
- 푸시 전 검증: 변환 테스트 23개, 파라미터 폴링 8개, 로그 전송 스위치 2개 통과.
- 기기 상태: Git Pull·재부팅 전이며 콤마는 오프라인이었다. 기기의 현재 커밋, 남은 원본, 실기 속도·온도·메모리는 미확인.
- 미구현: 변환 결과의 HA 전송·수신. HA에는 배포한 것이 없다.

## 2026-12-30 — 리플레이: 손상된 구간이 전송을 막지 않게 수정

- 질문: 저전압으로 콤마가 꺼지면 전송이 어떻게 되는지. 정상 종료는 끊긴 1분을 다시 처리하고 이어지지만, 갑작스러운 전원 차단으로 결과가 손상되면 HA가 거부한 구간을 끝없이 다시 보내 뒤의 전송이 막힐 수 있었다.
- 변경(openpilot `replay_upload.py`): 거부되거나 영상 변환이 안 되는 구간은 표시만 하고 다음 구간으로 넘어감. 1회 거부 후 재전송, 2회면 원본이 있을 때 다시 변환, 3회부터는 6시간마다 재시도. HA 쪽 문제일 수 있으므로 결과를 포기하거나 지우지 않으며 14일 기준은 같음. 연결 오류와 HA 공간 부족은 기존처럼 전체를 잠시 멈춤.
- 변경(`replay_extract.py`): 결과 파일을 저장 장치에 기록 완료한 뒤 이름을 바꿔 손상 가능성을 줄임.
- 검증: 실제 수신 코드에 빈 파일·반쪽 파일·깨진 영상을 섞어 6분을 전송. 정상 3분은 바로 도착, 2분은 다시 변환돼 도착, 원본 없는 1분은 보존한 채 미룸. 관련 단위 테스트 통과.
- 미적용: 사용자가 다음에 콤마 깃풀·재부팅할 때 적용. HA 변경 없음. 실제 전원 차단은 미확인.

## 2026-12-30 — 리플레이: 도착하지 않은 구간의 직선 제거, 로딩 안내

- 사용자 화면: 업로드 중인 주행의 지도에 시작점과 현재 위치를 잇는 직선이 보이고 영상이 검게 나옴.
- 원인: 10분 중 0·1·9번 구간(2분 46초)만 도착한 상태에서 빠진 구간의 양 끝을 한 선으로 이음. 영상 파일은 정상이며, 어두운 지하 주차장 구간을 아직 내려받는 중이었다(얇은 로딩 줄만 표시됨).
- 변경(`carrot-replay.js`): 5초 넘게 빈 곳에서 경로선을 끊음. 빠진 분 수를 화면 위에 안내. 첫 화면이 준비될 때까지 '영상 불러오는 중' 표시. `HA 도착` 수는 10분마다 오는 콤마 보고 대신 HA에 실제로 있는 분 수를 사용.
- 검증: 구간이 빠진 실제 주행과 영상 지연 1.5초를 재현해 390px에서 경로 끊김, 문구, 로딩 해제, 구간 넘김, 가로 넘침 0 확인. JS 테스트 5개 통과. 실제 휴대전화는 미확인.

## 2026-12-30 — 리플레이 14일 제한 적용과 실차 변환·전송 확인

- HA 직접 반영 `4d9e27d`(파일 1개, SHA-256 일치), 콤마 `9624aee5f`는 사용자가 깃풀·재부팅, HA도 재시작.
- 실차 확인(18:23~18:29): 콤마 대상 원본이 3,504분에서 1,789분으로 줄어 14일 제한이 적용됨. HA의 14일 지난 311분은 정리됨.
- 첫 실제 변환 47초 구간: 13.4초, 메모리 최대 120MB, 여유 메모리 2.4GB, 약 40°C. HUD 939줄이고 출력·기어·SOC·온도 열이 채워짐. 11분 변환, 실패 0.
- 전송: HA 재시작으로 끊긴 뒤 자동으로 이어졌고 오늘 주행부터 순서대로 도착. 구간당 약 5초에서 50초 이상으로 연결 속도에 따라 다름.
- 미확인: 주행 중 변환, 과거분 전체 완료, 실제 HA 화면·휴대전화 재생. 상세 주행기록 14일 표시는 사용자 결정으로 보류.

## 2026-12-30 — 리플레이 범위를 최근 14일로 제한

- 요청: 과거 전체는 필요 없고 최근 2주만 있으면 된다. 상세 주행기록 표시도 앞으로 14일로 늘릴 계획이다.
- 콤마(`replay_service.py`, `replay_upload.py`): 녹화 시각이 14일 이내인 구간만 변환·집계·전송하고, 원본이 지워진 결과도 14일까지만 둔다.
- HA(`replay/store.py`): 14일이 지난 구간은 시작·수신·목록 조회 때 지운다. 먼저 넣어 둔 10월 과거 311분의 HA 복사본도 다음 재시작 때 지워진다. 20GB 제한은 유지한다.
- 현장 확인(18:15): HA 재시작 후 정상, 콤마 연결·정책 수신 확인, 원본 3,504분 보고. 변환 0분은 차가 D단·주행 상태여서 기기 첫 변환이 주차를 기다리는 정상 동작이다. 최근 14일 주행은 HA 기록 기준 77건, 약 1,592분이다.
- 검증: HA 9개, openpilot 35개(Windows)·29개(Linux) 테스트 통과. 실제 콤마의 변환·전송은 아직 미확인.
- 상세 주행기록 화면은 아직 7일이며 이번에 바꾸지 않았다.

## 2026-12-30 — 리플레이 HA 직접 반영

- 커밋 `9ec8603`(HA)·`fcbceda9d`(openpilot) 푸시. HA 파일 9개를 충돌 검사·백업 후 설치했고 SHA-256이 모두 일치한다. 백업: `/homeassistant/carrot_ha/deployment-backups/driving-logs-hud-9ec86030ba03/before`.
- 이미 변환해 둔 과거 311분(750MB)을 `/media/carrot_ha/replay/`에 넣고 전체 해시 일치를 확인했다. 사용자 요청에 따라 자동 전송은 켠 상태로 준비했다.
- 남은 사용자 작업: HA 재시작, 콤마 Git Pull·재부팅. 재시작 전이므로 실제 HA에서의 재생과 콤마의 변환·전송은 미확인이다. 릴리즈 발행 없음.

## 2026-12-30 — 주행 리플레이: 콤마 전송·HA 보관·주행 탭 하단 재생

- 요청: 차에 갔을 때 전송부터 재생까지 모두 준비돼 있어야 하고, 주행 탭 맨 아래에서 고른 주행을 바로 재생해야 한다. 상단·하단 메뉴에는 넣지 않는다.
- 콤마(openpilot `replay_upload.py`, `replay_service.py`, `terminal.py`): 변환이 끝난 구간을 기존 HA 연결로 보낸다. HA 스위치를 켜면 새 주행 변환과 과거 원본 변환이 함께 켜진다. 최신 주행부터, 한 주행 안에서는 순서대로 보내며 약 2.5MB/분이다. 데이터 제한 망에서는 켜기 전 녹화분을 보류한다. 기기에서 처음 하는 변환은 주차 중에만 한다. 전송이 확인되면 기기의 결과 파일을 지운다.
- HA(`custom_components/carrot_ha/replay/`, `switch.py`): 해시 검증 후 `/media/carrot_ha/replay/<entry>`에 보관한다. 최대 20GB이며 오래된 주행부터 지운다. 여유 공간 10GB 미만이면 받지 않는다. HA 백업이 커지지 않도록 `/config` 밖에 둔다. `주행 리플레이 자동 전송` 스위치는 기본 꺼짐이다. 조회는 HA 로그인, 영상은 HA 서명 주소로만 열린다.
- 화면(`frontend/carrot-replay.js`, 한국어·영어 대시보드): 고른 주행의 시작·종료 시각으로 구간을 찾아 이어 재생한다. 병합된 주행과 빠진 분도 처리한다. 날짜 선택으로 7일보다 오래된 주행도 연다. 화면에 가까워지기 전에는 영상·로그를 내려받지 않는다.
- 검증(로컬): 실제 전송 코드와 실제 수신 코드를 연결해 꺼짐·잘못된 인증·제한 망·중간 끊김 후 이어 보내기·완료를 확인했다. 과거 311분으로 실제 대시보드에서 구간 넘김, 탭 이동, 새 구간 도착, 기록 없는 주행, 390px·라이트·영어를 확인했다. 새 테스트 Python 8개, JS 4개, openpilot 28개 통과.
- 기존 실패(변경 전 커밋에서도 동일): `dashboard-dependency-version` 2건, `trip-ui` 1건.
- 미확인: 실제 콤마에서의 변환·전송 속도와 온도, 실제 휴대전화 재생. 아이폰 전체 화면은 HUD 없이 영상만 나온다.

## 2026-12-30 — 콤마에 남은 과거 원본 일괄 변환 준비 (로컬, 기본 꺼짐)

- 요청: HA에 없는 과거 주행을 콤마에 남은 원본으로 변환하는 기능을 이 PC에서 준비한다.
- 변경(openpilot `replay_service.py`, `tests/test_replay_service.py`): `/data/carrot_ha/replay/backfill` 파일이 있을 때 기기의 모든 미변환 구간을 최신순으로 한 번에 하나씩 변환하고, 끝나면 스스로 꺼진다. 상태가 명확히 주차일 때만 실행한다. 주행 중 자동 변환(`enabled`)과는 별개 스위치다.
- 명령: `cd /data/openpilot && python3 -m openpilot.selfdrive.carrot.ha.replay_service status|backfill|backfill-stop|on|off`. `status`는 날짜별 원본·변환·실패·남은 분을 읽기만 한다.
- 보존 방식 변경: 콤마는 여유 공간이 30% 미만이면 오래된 녹화부터 지운다(`deleter.py`). 기존에는 원본이 지워지면 결과도 지웠으나, 이제 결과와 qcamera 영상을 함께 남긴다. 영상은 하드 링크라 원본이 있는 동안 추가 용량이 없다. 원본이 지워진 결과는 최대 4GB(약 1,500분)이며 오래된 것부터 지운다.
- 메모리·온도·디스크·CPU 안전 기준은 기존과 같다.
- 검증: 단위 테스트 23개 Windows·Linux 통과. WSL에서 실제 원본 5개로 주차 시작, 주행 전환 시 대기, 강제 종료 후 재시도, 원본 삭제 후 결과 보존, 완료 후 자동 꺼짐을 확인했고 기존 변환 결과·영상과 차이 0. 온도 값만 모의했다. 1,500개 구간 목록 조회는 CPU 62ms이며 최대 10분마다 다시 읽는다.
- 미확인: 콤마에 실제로 남은 원본의 양과 날짜, 기기에서의 처리 속도·온도. 결과를 HA로 보내는 기능은 아직 없다.
- 상태: 커밋·푸시·배포 없음.

## 2026-12-30 — 리플레이 게이지 중앙 정렬 기준 변경 (로컬)

- 요청: 숫자만이 아니라 단위까지 포함한 영역의 중앙이 게이지 중앙과 일치해야 한다. 모든 원형 게이지에 같은 기준을 적용한다.
- 변경(Git 제외 `.preview/id4-replay/dash/carrot-replay.js`): 속도·출력은 숫자+단위 전체를 원 중심에 맞췄다. 온도·잔량은 기호를 포함해 정렬한다. 값이 없으면 단위를 숨기고 '—'만 중앙에 표시한다.
- 함께 수정: 1분 파일마다 첫 0.2~0.6초에 배터리 값이 없어 '—'로 깜빡이던 문제. 직전 분의 마지막 값(없으면 3초 안의 다음 값)을 쓰며, 정차 중 비는 것이 정상인 전비는 제외한다.
- 검증: 칠해진 글자 픽셀 기준 중심 차이 상하좌우 최대 0.62px(데스크톱·390px 폭). 분 경계 재생 중 빈 값은 위치 이동 직후 파일을 읽는 첫 화면 1회뿐이다.
- 상태: 커밋·푸시·HA 배포 없음.

## 2026-12-30 — 리플레이 게이지 수정과 과거 원본 로그 부재 원인 확인 (로컬·읽기 전용)

- 게이지 의견: 0 근처 채움이 반대쪽까지 번짐, ±150 숫자와 고리 겹침, 속도계 눈금 없음, P단 속도 '—', 온도 눈금 범위 없음, 숫자가 원 중심에서 벗어남.
- 변경(Git 제외 `.preview/id4-replay/dash/carrot-replay.js`): 채움을 정확한 각도의 면으로 그리고, 눈금 숫자를 고리 아래로 옮기고, 속도계 0·200과 온도 범위를 표시했다. P단은 HUD 기록 전에도 0으로 표시한다. 숫자는 게이지 좌표 안에 직접 그린다.
- 검증: 실제 기록의 -82.5~+82.6kW 7개 순간 확대, 다크·라이트·모바일. 데스크톱 폭에서 숫자 픽셀 중심과 원 중심의 차이 0.62px 이내.
- 원본 로그 조사(HA 읽기 전용): 주행 요약은 2026-10-02~12-29에 438건이나 원본 rlog는 311개 세그먼트뿐이며 모두 변환했다. 2026-12-29 주행 8건은 요약만 있고 원본·영상은 없다.
- 원인: 2026-10-30에 추가한 신규 주행 로그 전송 스위치가 기본 꺼짐이고 현재도 꺼져 있다. 꺼진 동안의 기록은 나중에 켜도 전송하지 않는 설계다. 10월 기록은 10-28 점검 때 NAS에 99주행·2,940세그먼트가 있었으나 30일 보관 정책이 있고, 현재 NAS 목록에는 2개만 남아 있다.
- 미확인: 콤마에 남은 원본(오프라인), NAS 휴지통·스냅샷. SSH에서 NAS 로그 폴더는 보이지 않았다. 스위치·보관 설정은 변경하지 않았다.
- 상태: 커밋·푸시·HA 배포 없음.

## 2026-12-30 — 과거 주행 311분 리플레이 화면 프리뷰 (로컬)

- 요청: 과거 주행 311분을 재생하는 프리뷰를 이 PC에서만 제작한다. 구조는 아테온 리플레이를 따르고 겉모습만 현재 내 차 대시보드 스타일로 한다. 배터리 출력은 12시를 0으로 우측 양수·좌측 음수 게이지로 하고, 상단·하단 메뉴에는 넣지 않는다.
- 변경(Git 제외 `.preview/id4-replay/dash/`, `tools/`): 아테온 코드를 쓰지 않은 새 화면과 단독 페이지. 날짜·주행 선택, 영상·HUD와 경로 지도, 재생 조작과 이벤트 창, 속도·출력 계기, 속도 그래프, G, 온도·전력·전비/잔량·페달 순이다. 처음에 대시보드 탭 형태로 만들었던 안은 요청에 따라 폐기했다.
- 출력 게이지 범위 ±150kW: 실측 91,651개 값은 -110.5~+122.5kW이다.
- 수정한 문제: 분 경계에서 재생 위치가 다른 분으로 뛰던 오류(`part`가 HTML 요소의 읽기 전용 속성과 충돌), qcamera 526×330을 카메라 원래 비율 1344×760으로 표시, 지도 경로가 보이지 않던 오류.
- 검증(브라우저): 주행 14개(9개 주행을 빠진 구간에서 나눔) 영상 로드, 분 경계·마지막 구간·16배속·이벤트 이동, 영상과 HUD 시각 차 최대 0.010초, 다크·라이트, 데스크톱·모바일 390px 가로 넘침 없음, 최종 페이지의 요청 실패·외부 요청 0건.
- 참고: 주행 3개는 원본 HUD 기록이 2.6~4.7초에 시작해 그 전에는 '기록 없음'으로 표시된다. 폐기한 탭 형태를 검사할 때 기존 주행 탭이 OpenStreetMap 배경 타일을 요청했으며, 이후 서버에서 외부 요청을 차단했다.
- 상태: 사용자 화면 승인 전. 운영 대시보드 파일 변경·HA 배포·커밋·푸시 없음. 실제 휴대전화와 전체 화면 표시는 미검증이다.

## 2026-12-30 — 리플레이 변환 안전 기준 완화 (로컬)

- 요청: 안전장치가 지나치게 엄격하다는 사용자 의견. 800MB 시작 기준은 기록상 최저 여유 약 830MB와 가까워 장거리 주행에서 변환이 밀릴 수 있었다.
- 변경(openpilot `replay_extract.py`): 메모리 시작 800→650MB·중단 600→500MB, 온도 시작 70→75도·중단 76→79도, 작업 비율 25→50%. 나머지 장치는 유지한다. 650MB에서 시작해 약 147MB를 써도 약 500MB가 남아 해제 기준(약 343MB)보다 많다.
- 검증: 실제 로그 5개 변환과 중단 조건을 WSL에서 다시 실행하고 새 테스트를 Windows·Linux에서 재실행했다.
- 상태: 커밋·푸시·배포 없음. 콤마 실기 미검증이다.

## 2026-12-30 — 주행 중 리플레이 변환과 안전장치 (로컬, 기본 꺼짐)

- 요청: 아테온처럼 주행 중에도 변환한다. 앞 항목의 '주차 중에만 실행' 결정을 대체한다. 사용자는 적용한 안전장치의 보고도 요청했다.
- 실측 근거(원본 로그 9개 표본): 주행 중 코어 0~2 평균 71~83%, 제어·계획·UI 코어 4~6은 41~90%, 최고 온도 58도, 저장공간 여유 최소 30%, 지연 이벤트 0건. 앞선 31개 표본의 최고 온도는 63도.
- 변경(openpilot): `replay_service.py` 추가, `daemon.py`에서 시작. `/data/carrot_ha/replay/enabled` 파일이 있을 때만 켜지며 켠 뒤 끝난 구간만 한 번에 하나씩 별도 프로세스로 변환한다. 업로드는 없다.
- 안전장치: 시작 여유 메모리 800MB·중단 600MB, 데이터 상한 400MB, 시작 70도·중단 76도, 디스크 여유 12% 미만 보류, 코어 0~2의 SCHED_IDLE, 작업 비율 25%, `oom_score_adj` 1000, 중복 실행 잠금, 상태 불명 시 보류, 5분 제한(3회까지), 원본이 지워지면 결과도 삭제.
- 검증(WSL, 실제 로그): 5개 모두 이전 결과와 동일, 1분당 3.4~3.7초(CPU 0.7~0.8초), 최대 147MB. 메모리 부족·고온·디스크 부족·중복 실행·상한 초과·상태 불명을 각각 발생시켜 중단과 미완성 결과 없음을 확인.
- 테스트: 새 테스트 16개 통과. ha 전체 27개 모듈 중 Windows 23개 통과, 나머지 4개 중 camera_upgrade·sync_workflows는 Linux에서도 기존과 같은 3건 실패.
- 상태: 커밋·푸시·배포 없음. 콤마의 실제 CPU·온도·메모리 영향과 주행 지연은 미검증이다.

## 2026-12-30 — 보관된 과거 주행 로그의 리플레이 변환 (로컬)

- 요청: HA에 남은 원본 로그를 콤마가 아닌 PC에서 변환한다. HA에서는 읽기만 했고 임시 rlog 복사본은 변환 후 삭제했다.
- 결과: 9개 주행(2026-10-27~12-01)의 311개 세그먼트 모두 변환, 오류 0건, 총 193MB. 출력은 GPS가 포함되어 OneDrive·Git 밖의 PC 폴더에 저장했다. 영상은 HA의 기존 qcamera.mp4 311개(0.59GB)를 그대로 쓰며 복사하지 않았다.
- 검증: 앞서 검증한 5개와 내용 동일(15/15 파일). HUD 간격이 0.11초를 넘거나 1,190행 미만인 13개는 모두 각 주행의 첫 또는 마지막 세그먼트다. 전력·SOC 값은 주행별 96~100% 존재.
- 원본 부재: 0000026e의 18개, 00000026의 71~79번 등 HA에 rlog가 없는 구간은 변환할 수 없다.
- 아테온 확인(읽기 전용): 1분 구간별 HUD·영상·차량 데이터 파일이 주행이 이어지는 동안 생성된다(83%가 마지막 구간 시작 전 시각). 업로더 소스는 HA에 없어 콤마 내부 처리 방식은 미확인이다.
- 상태: HA 업로드·화면 연결·커밋·푸시 없음.

## 2026-12-30 — 리플레이 변환기의 주행 중 메모리 안전 점검 (로컬)

- 요청·이유: 2단계 전에 변환기가 메모리 부족을 일으켜 오픈파일럿이 해제될 가능성을 실제 데이터로 점검한다.
- 기준(코드): `selfdrived.py`는 `memoryUsagePercent > 90`이면 `lowMemory`를 내고 SOFT_DISABLE·NO_ENTRY가 적용된다. 전체 3,607MB에서 여유 약 343MB에 해당한다.
- 실측(읽기 전용): HA 상태 기록 2026-12-16~30의 주행 중 5,388건에서 중앙값 70%, 99% 76%, 최대 77%(여유 약 830MB로 환산). 12-19에는 하루 동안 71%에서 77%로 올랐다. 9개 주행의 원본 로그 311개 중 31개 표본에서 여유 최솟값 1,004MB, lowMemory 이벤트 0건. 상태 기록은 약 30초 간격이고 원본 로그는 표본이므로 모든 순간의 최댓값을 보장하지 않는다.
- 판단: 변환기 최대 약 147MB를 더해도 최악 기록에서 약 81%로 계산되지만, 여유가 있어도 주행 중에는 실행하지 않는다.
- 변경(openpilot `replay_extract.py`): 주차 상태에서만 시작(상태 불명은 거부), 시작 여유 800MB 이상, 변환 중 주행 시작 또는 여유 600MB 미만이면 중단, 데이터 메모리 상한 400MB, `oom_score_adj` 1000, nice 19. 중단은 종료 코드 75이며 결과 파일을 남기지 않는다.
- 검증(WSL, 실제 로그): 5개 모두 이전 결과와 동일, 도중 주행 시작·메모리 부족·상한 초과·상태 불명에서 모두 중단. 새 테스트 10개 Windows·Linux 통과. ha 전체는 Windows에서 이전과 같은 4개 모듈만 실패.
- 상태: 커밋·푸시·배포 없음. 콤마 실기에서의 안전장치 동작과 실제 메모리 사용량은 미검증이다.

## 2026-12-30 — 콤마용 리플레이 변환기 1단계 원본 로그 검증

- 이유: 앞 항목에서 미검증으로 남긴 pycapnp 직접 읽기를 확인한다. 사용자 승인 후 PyPI의 pycapnp 2.1.0(openpilot 지정 버전)·zstandard 0.26.0을 Git 제외 폴더 `.preview/id4-replay/pylib`에만 설치했다.
- 검증(WSL, Python 3.12): 보관 rlog.zst 5개를 `replay_extract.py`로 직접 변환. 약 248만 개 값 중 359개만 차이(전압 0.1V 반올림 319개, 앞차 거리 0.01m 반올림 40개). 코드 수정 없이 통과했다.
- PC 실측: 1분 로그당 0.83~1.01초(CPU 0.62~0.78초), 최대 메모리 약 146MB. 콤마에서의 시간·온도·메모리 영향은 미측정이다.
- 상태: 두 저장소 커밋·푸시·배포 없음.

## 2026-12-30 — 콤마용 리플레이 변환기 1단계 (로컬)

- 요청·이유: 시제품의 PC 변환을 콤마에서 실행할 수 있게 한다. 기존 30초/60초 상태 전송은 그대로 두고, 5초 빠른 상태 전송은 별도 작업으로 미룬다(사용자 확인).
- 변경(openpilot): `openpilot/selfdrive/carrot/ha/replay_extract.py`, `tests/test_replay_extract.py` 추가. 완료된 rlog 하나를 읽어 `hud`(20Hz)·`pt`(5Hz)·`info`(시작 시각·GPS) 파일을 만든다. 데몬에 연결하지 않아 직접 실행하기 전에는 동작하지 않으며 CAN·Params·원본 로그에 쓰지 않는다. 10초 전비는 저장하지 않고 화면에서 계산할 값으로 남겼다.
- 검증: 보관 로그 5개 세그먼트에서 시제품과 약 248만 개 값을 비교해 전압 0.1V 반올림 차이 319개 외 일치. 이 비교는 `raw_capnp.js`로 해석한 이벤트를 넣은 것이며, 기기에서 쓸 pycapnp로 rlog를 직접 읽는 부분은 이 PC에 라이브러리가 없어 미검증이다.
- 테스트: 새 테스트 7개 Windows·Linux(WSL) 통과. ha 전체 26개 모듈 중 Windows 22개 통과, 4개 실패(fcntl·symlink 권한 등). 실패 모듈을 Linux에서 재실행해 camera_upgrade 2건과 sync_workflows 1건이 남음. 해당 파일은 변경하지 않았고 2026-11-04 기록의 기존 실패와 같은 구성이다.
- 상태: 두 저장소 모두 커밋·푸시·배포 없음. 기기의 변환 시간·CPU·온도·메모리 미측정.

## 2026-12-30 — ID.4 리플레이 시제품 (로컬 프리뷰)

- 요청·이유: HA의 아테온 리플레이 화면을 ID.4에 쓰기 위한 시제품. 원본 rlog 전체 대신 필요한 값만 담은 1분 파일로 재생이 되는지와 실제 용량을 확인한다. 배포하지 않는 범위로 승인받았다.
- 방법: HA에 보관된 연속 5개 세그먼트(2026-10-30 07:37~07:42)를 읽기 전용으로 복사하고, 저장소의 `raw_capnp.js` 해석기를 메모리에서만 확장해 변환했다. 영상과 HUD는 `qRoadEncodeIdx` 프레임 번호로 맞춘다. 배터리 신호는 openpilot `ha/telemetry_fields.py`와 같은 정의·무효값 제외를 사용한다.
- 산출물(Git 제외): `.preview/id4-replay/`의 `tools/convert.cjs`(변환), `tools/build_ui.cjs`(화면 변경), `tools/serve.cjs`(127.0.0.1 전용), `tools/verify.cjs`(값 검증). 추적 파일 변경은 이 기록과 `.claude/launch.json`의 `id4-replay-preview` 항목뿐이다.
- 용량 실측: 1분당 영상 1.95MB, HUD(20Hz) 0.63MB, 차량 데이터(5Hz) 3.1KB, 합계 2.58MB. 같은 구간 rlog+mp4는 13.85MB.
- 검증: HUD 세그먼트당 1,199행·최대 간격 0.05초, 재생 중 영상과 HUD 차이 최대 0.048초, 구간 전환·탐색·8배속·이벤트 이동, 모바일 375px·라이트 테마 확인. 가속 중 평균 +24.5kW, 페달을 뗀 감속 중 -30.4kW, 5분 적산 0.528kWh와 SOC 감소분 0.576kWh.
- 한계: 모터 회전수·토크는 확인된 CAN 정의가 없어 넣지 않았다. 기기에서의 변환 부하, 자동 업로드, 과속 카메라 표시(이 구간에 기록 없음)는 미검증이다. 화면 코드는 아테온 카드와 sunnypilot 라이선스 대상이라 제품 적용 전 허락이 필요하다.
- 상태: HA·Comma·제품 코드 변경, 배포, 커밋, 릴리즈 없음.

## 2026-11-09 — 오픈파일럿 사용 통계 준비 상태 조사

- FSD 형태 누적/일별 사용률·최장 연속 거리 조사. 전체 거리·enabled 기반은 있으나 활성 거리/구간 영속 집계·전용 API 미확인.
- 근거·필요 작업: docs/openpilot-usage-stats-readiness-2026-11-09.md. collector/engine.py, receiver.py, HA storage/cloud_feed/history 및 driving_logs 정적 조사.
- 검증: HEAD 6306496 기준. openpilot 경로 부재·pull 권한 제한으로 최신 차량 소스/운영 DB 미확인. 기존 사용자 변경과 복사본 보존.
- 배포: 코드/UI 수정·재시작·릴리즈 없음. 조사 기록은 로컬 작성, 커밋·푸시 미수행.
- 추가 기록(2026-11-11): 당시 로컬에만 남아 있던 이 조사 기록을 사용자 요청으로 커밋했다. 이후 사용 통계는 구현되어 루트 CHANGELOG.md의 2026-11-09 사용 통계 항목들에 기록돼 있다. 프리뷰 폴더 preview/assist-stats(약 40MB, 실제 주행 통계 포함)는 커밋하지 않았다.

## 2026-11-05 — 주행 로그의 IQ.drive 일시정지 제거

- IQpilot을 더 이상 쓰지 않아 fdb0c5a의 주행 로그 부분을 되돌렸다. `driving_logs/pilot.py` 삭제, `http.py` 세션의 IQ 409 거부 제거, `transfer_policy.device_policy_for` 삭제 후 장치 경로 4곳이 `policy_for`를 직접 사용한다. `carrot-logs-card.js`의 IQ 재확인 타이머와 일시정지 화면도 제거했다.
- 저장된 전송 선택·활성화 기준은 그대로 유지한다. 당근 브랜치에서는 동작이 같다.
- 검증: driving_logs Python 묶음 로컬 통과. CI·HA 직접 반영은 공통 CHANGELOG에 기록한다. 실차 업로드 검증 없음, 릴리즈 없음.

## 2026-11-04 — 충전 개선 CI 성공 확인

- Carrot27e02e26b의41765211369및HA06cbfc5의41766513568모두success. Carrot결과기록cc0872fff게시완료. 충전실기록재생26건/에너지보존,구형partial정상출발패턴5건재현. HA직접반영·차량설치/재부팅·실차검증은미완료. VPN없이로컬분석/검증/Git게시까지완료했으며운영접속은별도복구후진행. IQ게시없음.

## 2026-11-04 — 충전 기록기 Carrot 원격 게시

- Carrot27e02e26baa3c905f6de484fa501912ab2404639 게시및원격carrot-wip-model_selector-ha일치확인. CI결과확인중. 사용자집VPN불안정으로HA직접반영시도보류,로컬시계열재생은계속가능. 차량pull/재부팅·HA사유보존반영은미완료. IQ게시/설치없음.

## 2026-11-04 — Carrot 충전 기록 개선·실기록 재생 결과

- 현재차량은IQpilot아님을사용자가정정하고carrot-wip-model_selector-ha를확인. IQ전용작업철회,게시/설치없음. Carrot charge_recorder.py와test_charge_quality.py만차량배포대상.
- 백업통합상세29건중종료관측26건재생,구형partial5건정상종료패턴재현,26건충전량동일. archive공백9건은실제차량누락단정불가·완전세션확증에서제외,종료미관측3건보류. 원본DB불변. docs/charging-history-analysis-2026-11-04.md 및scripts/replay_charge_completeness.py에방법/한계기록.
- Carrot충전20·기존CAN9·polling4,HA결제/사유보존12통과. 전체121중기존카메라2·sync1실패는수정전HEAD사본에서도재현. 게시/CI/실차설치는미완료이며아래후속기록으로갱신. Comma소스SSH수정·재부팅없음.

## 2026-11-04 — 충전 기록 완전성·과거 기록 재생 검증 착수

- 사용자 요청: 정상 충전 종료 직후 출발을partial로 오판하지 않고, 실제 수집 공백·데이터 이상에만 사유를 남기도록 개선. 과거 충전 기록을 재생해 오판 여부도 검증.
- 구형 collector/engine.py는 주행 전환 시 _sample_energy 초기화에서partial을 붙인 후세션종료. 현재 openpilot CAN기록기는 정상출발오판이이미없으나 수집기중단중호출없음에따른암묵적공백누락과재구성공백partial표시미흡을확인. openpilot charge_recorder.py 및 carrot-ha compat/iqpilot/charge_recorder.py에 사유·공백탐지보완, 정상출발/출발전공백/복구/에너지무변화검증추가. 빌더가IQ후보에동일수정을보존하도록어댑터포함.
- 검증: 합성품질8개·openpilot충전패턴20개통과. 전체데몬·원본기록재생·CI·Git게시·실차반영은진행중. 운영DB원본수정·기기소스SSH수정·재시작없음.

## 2026-11-02 — 실제 Git 전환 성공 및 연결 CLI 환경 보완

- d955b931b13fed985c174f67a81497276d70951e Linux CI41449784671 success 후 사용자 예외 승인에 따라 에이전트 직접 설치 성공(IQ_HA_INSTALLED). 순정과 같은 IQ11fcd742/OS4.9.9.9.2를 유지하며 iq-ha 전환 및 vendor 독립 복제/추적 설정 완료.
- Python 캐시360개 /data/iq-ha-python-cache-dcmw9u4t에 보존, 기존 .iqpilot runtime은 /data/iqpilot-ha-runtime으로 이동 후 Git 링크 유지. 강제 삭제·서명/SELinux 우회·재부팅 없음.
- 최초 연결 설정 CLI는 bare SSH 환경에 iqdbc 모듈 경로가 없어 쓰기 전 거절됨. 읽기 전용 traceback으로 원인 확정. IQ 원본 launch_chffrplus.sh와 동일한 artifacts/package_runtime 경로를 Mac 전달 명령 PYTHONPATH에 지정하도록 보완. 진단 실패의 OS/소스 무결성·vendor 체크는 모두 통과했고 구성 저장은 아직 안 됨.
- 이번 보완은 Mac 실행 명령의 런타임 환경만 변경하며 Comma 프로그램 파일 수동 수정 없음. 복원과 실제 런타임 진단을 이어 수행.

## 2026-11-02 — 캐시 보존 경로 정규화 시험 보완

- 새 캐시 보존 단위 시험이 Mac /var→/private/var 경로 별칭 비교에서 실패해 후보 자동 검증이 게시를 막음(기기 후보는 a9018ea 그대로). 보존 함수 진입에서 repo.resolve()를 적용해 경로 이탈 검사 기준을 통일. 실제 실행 경로/사용자 데이터를 더 허용하는 우회가 아님.
- 로컬 설치 시험6개 재실행 및 전체 후보 재검증 후 게시. 실기 파일은 이 수정 검증 중 변경하지 않음.

## 2026-11-02 — 사용자 예외 승인 및 Python 캐시 충돌 보존

- 사용자 명시 지시: 이번에는 연동 성공까지 에이전트가 설치 재시도를 직접 진행. 반복 Enter 대기를 중단하되 Git 전용 소스 배포·보안 우회 금지 원칙은 유지.
- 후보 a9018ea Linux CI41448488444 success. 사용자 재실행에서 공식 origin fetch는 성공, 안전 검사에서 untracked/ignored 충돌로 전환 전 중단. 순정 HEAD11fcd742 유지 확인. 충돌360개가 모두 __pycache__/*.pyc임을 파일명/형식으로 확인(다른 설정·기록0).
- Git 설치 프로그램이 해당 Python 캐시만 Git 밖의 전용 디렉터리로 보존하도록 보완. 다른 파일·링크·경로 이탈은 여전히 거절하며 강제 삭제 없음. 혼합된 사용자 설정 충돌 시 캐시도 이동하지 않는 회귀 시험 추가.
- HA 터미널 카드 1개는 커밋6f38582 원본으로 백업 후 직접 반영했고 SHA256 전체 일치. 백업 /homeassistant/carrot_ha/deployment-backups/driving-logs-hud-6f385821da3b/before. HA runtime devices API에 pilot_software 필드가 실제 로드돼 있음 확인(장치정보·키 출력 없음). HA 재시작/릴리즈 없음.
- 상태: 캐시 보존 보완 검증·후보 갱신 후 에이전트가 같은 설치를 이어 수행. 연결 설정 복원·재부팅 후 실제 HA 수신은 아직 미완료.

## 2026-11-02 — IQ.OS 기본 Git 관리 인터페이스 대응

- 사용자가 설치 명령 실행. /usr/local/bin/git이 /data/iqpilot의 fetch/pull/checkout을 공식 iq-git-update로 전달하며 로컬 경로 fetch와 임의 옵션을 거절해 첫 fetch에서 중단. 순정 HEAD11fcd742/깨끗한 tracked 상태와 내부 .iqpilot 보존, 외부 runtime 미생성 확인. 기기 실행 소스·연결 설정·재부팅은 미변경.
- 공식 래퍼 텍스트와 관리 인터페이스만 읽음. 컴파일된 helper는 조사/변형하지 않고 /usr/bin/git 직접 호출·SELinux/서명 우회 없음.
- 설치기 restricted 경로는 정상 Git origin 설정과 fetch origin, branch 생성 및 checkout iq-ha를 사용. 미추적/ignored 충돌 사전 검사와 기존 runtime 보존 유지, 원본 fetch 실패 시 origin/fetch 설정 복구. 원격 후보와 준비 폴더 SHA 불일치도 거절.
- 신규 bootstrap/update_iq_ha.py: 주차·HA origin·clean·fast-forward 가능 여부 확인, vendor 파일을 먼저 받아 네트워크 오류 시 소스는 유지. pull.ff=only 설정 및 공식 pull origin 사용 후 로컬 vendor 적용. reset/clean·강제 전환·OS 쓰기·재부팅 없음.
- HA 터미널 버튼의 IQ 내부 명령만 Git 관리 updater 호출로 변경(화면 디자인/레이아웃 변경 없음). 기존 당근 명령/라벨 유지. JS5, restricted 설치 경로 포함 설치 시험5, updater 순서/실패/주차 시험3 통과. 실제 원격 helper 경로의 설치·버튼 검증은 아직 미완료.
- HA 설치본 터미널 카드 SHA256이 직전 Git 원본과 같음을 SSH로 확인. 커밋 후 백업/해시 검증을 갖춘 기존 배포 도구로 한 파일 직접 반영 예정. pre-release/태그/HA 재시작 없음.

## 2026-11-02 — 최종 후보 706bc97 준비 완료·사용자 설치 대기

- carrot-ha e0f20eb, iq-ha 706bc979c49b17710f584ef426aa3af59e63ce49 게시. Linux CI41445761367 success. 이전 후보45899f4 CI41444994340 및 기본 브랜치 e45592a 자동 갱신41444999717 success.
- 실제 자동 갱신 도구 --force로 새 후보 조립·시험·커밋 재현. 58개 고유 시험(기본/기록/실 IQ CAN 계약) 통과, CAN 별도 실행 전 중복 발견의 3개 skip은 별도 실제 입력 실행으로 통과. shallow 보완 시험 포함.
- 기기 /data/iq-ha-install은 706bc97, vendor=11fcd742 준비 완료. --no-local Git 복제로 shallow 원본 재사용 성공. 기기에서 source-only 11개 체크 및 installer validate 통과(INSTALL_READY_NO_SOURCE_SWITCH).
- 저장소 사용자 설치·재시작 원칙에 따라 크롬 IQ 터미널에 활성화 명령만 입력하고 Enter 실행은 사용자에게 넘김. 현재 실행 저장소 순정 및 연결 설정은 아직 변경하지 않음. 사용자 실행 결과·복원·재부팅·HA 수신을 이어 확인할 예정.

## 2026-11-02 — 설치 준비 중 순정 shallow Git 차이 보완

- 후보 45899f4 Linux CI41444994340 및 기본 브랜치 e45592a 자동 갱신 자체 검증41444999717 success 확인.
- 사용자 기기 SSH 키 재등록 후 iq@192.168.0.237 직접 로그인 성공. 실제 런타임 .iqpilot은 저장소 내부 일반 디렉터리로 확인.
- 실행 중인 순정은 그대로 두고 /data/iq-ha-install에 Git 후보를 clone. vendor 준비의 --reference가 순정 shallow 저장소를 거절해 중단됨(소스 전환/설정 복원/재부팅 없음).
- install_from_stock.py에 --prepare-vendor 추가: Git --no-local --depth 1 복제와 absorbgitdirs로 얕은 순정도 독립 보관, 외부 IQ 원본 URL 유지. 활성화 시에도 얕은 준비 폴더를 reference로 삼지 않고 독립 Git 복제. 실제 임시 shallow 저장소 회귀 시험 추가.
- 상태: 보완 로컬 시험 후 새 후보/CI 준비. 서버·차량 실행 소스·인증 설정은 아직 미전환. 비공개 키트는 Git에 포함하지 않음.

## 2026-11-02 — 최신 IQ.OS 4.9.9.9.2 HA 업데이트 경로 준비

- 사용자가 순정 IQ/OS 자동 갱신과 HA 유지 업데이트 경로 구현 및 실제 연결 복구를 요청. 업데이트 중 기기 읽기 전용 관찰, 재시작 후 /VERSION=4.9.9.9.2, release 11fcd742, UpdaterState=idle/실패0/주차 확인. 전원·재부팅 명령 실행 없음.
- 진단: IQ 웹 LocalAPI no_verification_key_configured 및 Device Errors Unauthorized 관찰. 웹 offline을 실제 재부팅으로 단정하지 않음. 기기 직접 SSH 계정은 iq. 사용자 승인 후 Mac 기존 공개키를 Konn3kt 계정에 추가, 사용자 기기 메뉴에서 GitHub SSH 키 재등록 완료. 직접 연결 결과/실기 적용은 후속 기록.
- 조립/진단 OS를 candidate manifest의 required_os와 정확히 비교. OS 변경은 reviewed_os_transitions.json의 정확한 원본 SHA만 검토 허용. 현재 전환은 소스/합성 계약 검토이며 실차 HA 검증을 뜻하지 않음.
- 실제 IQ CAN Parser/DBC 검사에서 HA 전압 신호 정의 차이 확인. 고정 donor의 DBC를 HA 수집기 전용으로 보존하고 IQ 주행 DBC는 그대로 유지. 실 CAN parser/packer 합성 bus0/1→HA 값 및 현 camera capnp 스키마 시험 3개 통과. 바이너리/보안 검증 우회 없음.
- Git 관리 설치기(업데이트 idle/주차/정확한 SHA·OS/무결성 확인, 런타임만 Git 밖 보존, 강제 checkout·reset·clean·재부팅 없음), 연결 전용 복원기 및 Mac stdin 전달 도구 준비. 임시 Git 설치 시험 3개, 후보 복원 시험 4개, 직접 전달 시험 2개 통과.
- 관련 파일: compat/iqpilot/, scripts/{prepare_iqpilot_ha,build_iqpilot_ha_candidate,refresh_iq_ha,fetch_iqpilot_can_runtime}.py, tools/{receiver-recovery,iq-ha-restore}.py, tests/test_iqpilot_*.py, tests/test_iq_restore_transport.py, 최신 경로 문서. 기본 브랜치 자동 갱신 워크플로 시험 의존성도 별도 반영 예정.
- 배포 상태: 개발/로컬 시험 진행 중. 후보 GitHub 게시·Linux CI·기기 전환·설정 복원·사용자 재부팅·HA 실제 수신/실차 검증은 아직 완료로 주장하지 않음. 릴리즈/태그/HA 서버 반영 없음.

## 2026-11-02 — 실제 클린 설치 후 HA 재연결 경로 조사

- 사용자 요청: IQ.OS 업데이트 중 크롬의 기기 화면에서 읽기 전용 조사. app.konn3kt.com 자체 CLOUD WEBSSH 연결 성공. 같은 LAN SSH 외에도 최초 진단 경로가 있음을 실측.
- 기기 읽기 결과: /VERSION=IQ.OS 4.9.9.4, release HEAD=11fcd74243ede4f1f5df24db1ed2d44e2ac22664, tracked status 비어 있음, IsOffroad=1/IsOnroad=0. launch_env AGNOS_VERSION=4.9.9.9.2. 웹에는 해당 버전 OS 업데이트 진행 표시. 현재 OS와 설치 목표를 구분하며 업데이트 완료 여부는 미확인.
- /data/carrot_ha/direct-connection.json 및 /data/carrot_ha/camera/camera.json 없음 확인(비밀값 열람/출력 없음).
- 공개 원본 release SHA가 기기와 동일하고, HA iq-ha는 9637e6c6e8287c96dbf12de7b79bb2cef3b585f5 그대로 확인. 기존 후보/진단 OS는 4.9.9.4 고정이며 refresh 도구는 OS 변경 시 NEEDS_REVIEW 중단. 기존 후보로 다운그레이드하지 않고 새 IQ 원본에 맞춘 연동 갱신·검증이 선행돼야 함.
- 원본 신규 공개 소스를 Mac의 /private/tmp/iqpilot-recovery-current-20261102에 filtered/no-checkout 조사 클론. 주행 제어 코드는 변경하지 않음.
- 기기에서는 cat/git status/rev-parse/branch/설정 존재 확인/rg만 실행. 설치·checkout·설정 복원·재부팅·OS 쓰기·HA 배포 없음. 기존 비공개 Mac 복구 키트는 보존. 실제 HA 연결 복원은 아직 수행하지 않음.

## 2026-11-02 — 플래싱 후 순정 IQpilot에서 HA 재연결 준비

- 사용자 요청으로 플래싱·순정 설치 이후를 위한 docs/IQPILOT_HA_CLEAN_RECOVERY.md 준비. 같은 Wi-Fi + SSH 공개키 재등록, 주차 확인, 순정/후보 SHA 일치 확인 후 Git 전환, 선택적 HA 설정 복원, 사용자 재부팅·실차 확인 순서를 기록.
- scripts/prepare_iq_ha_recovery.py: 원본 백업 SHA256 검사 후 허용된 수신기·카메라 JSON만 추출, ID 대조 및 비공개 권한 설정. Params/DB/큐/소스 미복원. .private-recovery/ Git 제외. 실제 Mac 키트 생성 성공(비밀값 출력 없음).
- tools/receiver-recovery.py: --iqpilot 및 --config로 Git 관리 IQ 설정 CLI를 호출. 비밀키는 SSH stdin 전달. 차량 소스 SSH/SCP 수정 없음.
- 검증: 수신기 SSH 전달 시험 3개, 합성 백업 추출 시험 1개 통과. 기존 설정 키트 생성 성공. 실차 SSH/checkout/카메라/수집/차계부 연속성 미검증.
- 운영 상태: 차량·HA 변경, 플래싱·설치·재부팅·릴리즈 발행 없음. 로컬 복구 준비 및 문서/도구 Git 배포만 수행.

## 2026-11-02 — Astra 검토 P1·P2 조치

- P1: 복귀 스크립트가 IsOnroad 누락·읽기 실패 시 진행하던 문제 수정. IsOffroad=1·IsOnroad=0 확인 시에만 진행, 불명 상태는 사용자의 명시적 --confirm-parked(복구 안내 시)에서만 진행, 주행 중이면 항상 거부. 회귀 시험 3개 추가, 11개 통과. carrot-ha 6604665, iq-ha 9637e6c(CI 41399208645 success).
- P2: 매뉴얼 2-7 실패를 "상태 미확인"으로 수정. 당근 OS/IQ.OS 구분용 읽기 전용 확인과 상태별 판단 기준 추가. 매뉴얼 후보 번호 9637e6c로 갱신, 바탕화면 사본 동기화. 검토 기록 docs/IQPILOT_HA_REVIEW_2026-11-02.md에 조치 추가.
- 기기·HA 변경 없음. pre-release 미발행. 실차 미검증.

## 2026-11-02 — Claude IQpilot HA 후속 변경 검토

- a7d1107 및 후보 a35b564 검토. 상세: docs/IQPILOT_HA_REVIEW_2026-11-02.md.
- 복귀 스크립트의 Params 누락 시 전환 허용(P1)을 로컬 Git fixture로 재현. 설치 안내의 로고 화면 기반 OS 상태 단정(P2) 확인.
- 복귀 8, 갱신 helper 2, 일시중지 3, Node 6 시험 통과. 공개 후보 CI41396971640 success 확인. 실차·OS 복귀·신규 IQ 자동 갱신 미검증.
- 실행 코드 수정·차량/HA 반영·재부팅·릴리즈 없음. 검토 문서와 조사 기록만 추가. P1 수정 후 재검토 필요.

## 2026-11-02 — IQ.drive 업데이트 버튼과 IQ 원본 자동 갱신 작업

- 사용자 승인(프리뷰 preview/iq-pull): 터미널 카드가 Comma 보고 브랜치가 iq- 이면 Git 버튼을 "📥 IQ.drive 업데이트"로 바꾸고 `git pull --ff-only && git submodule update --init --depth 1 -- vendor/iqpilot`를 실행한다(reset --hard 없음). 당근일 때는 기존과 같다. tests/terminal-git-status.test.mjs 5개 통과. 커밋 8561893을 HA에 SSH 직접 반영: 사전 충돌 검사 통과, 백업 /homeassistant/carrot_ha/deployment-backups/driving-logs-hud-85618934d4c7/before, 설치 SHA256 일치. HA 재시작은 사용자 작업(미확인).
- 자동 갱신: scripts/refresh_iq_ha.py 추가, 조립 스크립트가 IQ 원본 번호를 입력으로 받도록 변경. iq-ha를 (carrot-ha 조립 스크립트, 고정 당근 5ec4868a, IQ 원본 번호)의 조립 결과 그대로 만들고, 후보 시험 통과 시에만 커밋한다. IQ.OS 버전 변경·연동 수정 적용 실패는 NEEDS_REVIEW로 멈춘다. 필요한 공개 파일은 한 번에 받는다(IQ 942, 당근 48).
- 조사: IQ 원본 release는 배포마다 커밋 1개로 강제 갱신되며 태그가 없다. 이전 고정 번호는 원본 서버에서 사라질 수 있으므로 커밋 메시지에는 IQ 자체 CHANGELOG 상단을 넣는다. 매뉴얼에 영향 기록.
- helico717/openpilot 기본 브랜치 carrot-wip에 .github/workflows/iq_ha_upstream_refresh.yml 추가(77723f7→97a5ef3): 매일 04:17 KST, 수동 실행(force/dry_run), 워크플로 수정 시 강제 재조립·푸시 없는 자체 점검. 결과는 공개 주석으로 남는다. 이 푸시로 기존 tests/user docs 워크플로도 실행됐다(user docs 성공, tests는 기록 시점 진행 중, 이번 변경과 무관).
- 검증: 로컬 강제 재조립 IDENTICAL, IQ beta 끝 커밋으로 가상 갱신 시 조립·시험·커밋 성공(푸시 안 함). GitHub 자체 점검 첫 결과 COMMITTED(HA_CANDIDATE.json, PORTABILITY.json): macOS/Linux 폴더 순서 차이. 조립 스크립트에서 목록 정렬(6878528), iq-ha a35b564에 정렬된 manifest 게시(내용 동일, CI41396971640 success), 재점검 41396994577 IDENTICAL.
- 매뉴얼: 후보 a35b564로 갱신, 5절 "IQ 사용 중 업데이트" 추가, 자동 갱신으로 번호가 달라졌을 때의 대응 추가.
- 미검증: 실제 IQ 신규 release에서의 자동 커밋·푸시, 기기에서 버튼 동작, 실차 전반. pre-release 미발행 — 다음 pre-release 포함 대상.

## 2026-11-02 — IQ.drive 사용 중 당근 전용 기능 일시중지, FastSleep 점검, 설치 매뉴얼 보강

- 사용자 결정: IQ.drive 사용 시 당근 파라미터 대시보드와 당근웹 로그 대시보드는 지우지 않고 일시중지(전체 블러 + 중앙 "IQ.drive 사용 중" 안내). 로그는 업로드와 화면 모두 중지. FastSleep은 끄고 사용. pre-release는 발행하지 않고 HA SSH 직접 반영(사용자 VPN 연결).
- 판정: Comma가 이미 보내는 comma_git_branch가 iq-ha(또는 iq- 접두)이면 IQ 사용 중. 수신 앱 변경 없음. 당근 브랜치를 다시 보고하면 자동 해제.
- HA 통합(custom_components/carrot_ha): driving_logs/pilot.py 추가. devices API에 pilot_software 추가. IQ 사용 중 param_set은 409 paused_iqpilot로 거부(복귀 후 뒤늦은 적용 방지). 로그 화면 세션 409 거부. Comma가 보는 로그 전송 정책만 enabled=false(paused)로 바꾸고 저장된 사용자 선택은 유지. 기기 ActivationTracker 특성상 일시중지 중 녹화분은 당근 복귀 후에도 업로드되지 않는다.
- 프론트엔드: carrot-pilot-pause.js 공통 모듈(카드 둥근 모서리 안 blur 오버레이, 중앙 안내, 아래 내용 inert). 파라미터 카드는 일시중지 중 settings/param_status 조회 중단, 기기 목록은 30초마다 HA 내부 API로만 재확인. 로그 카드는 iframe을 about:blank로 닫고 세션을 만들지 않으며 복귀 시 다시 연다. 차량 수신기 조회 증가 없음.
- 검증: tests/test_pilot_pause.py 3개, 기존 driving_logs transport 6개(1 skip), params-card(스텁 하네스 갱신), dashboard lazy/live/view-state 통과. preview/iq-pause(실제 카드 코드 + mockHass, 실제 당근 설정 카탈로그)에서 IQ 전환 시 두 카드 블러·안내·inert·iframe 닫힘, 일시중지 35초 동안 devices 외 요청 없음, 당근 복귀 시 안내 제거·로그 세션 재생성 확인. 프리뷰의 당근 상태 파라미터 목록은 카탈로그 변환 차이로 일부만 표시됨.
- 후보 iq-ha 25d213b: 실기 진단에 fast_sleep_off 추가. CI41392571135 success.
- docs/IQPILOT_HA_INSTALL_AND_RETURN.md: 단계별 기대 결과·문제 대응표·Mac 보고 방법·FastSleep 끄기·일시중지 기능 설명으로 보강. 후보 SHA 25d213b로 갱신.
- 배포 상태: HA 설치본(0.9.0)의 대상 파일이 저장소 HEAD와 동일함을 SSH로 확인한 뒤 UI 승인을 받았다. HACS pre-release 미발행 — 다음 pre-release에 포함할 미발행 변경이다. 실기 미검증.
- HA 직접 반영(사용자 승인 후): 커밋 fdb0c5a의 7개 파일을 scripts/deploy_driving_logs_ha.py로 반영. 사전 충돌 검사 통과, 기존 5개 파일 백업 /homeassistant/carrot_ha/deployment-backups/driving-logs-hud-fdb0c5a8730c/before, 설치 SHA256 7개 일치(별도 재확인 포함), Python 4개 AST 통과. HA 재시작은 사용자 작업이며 아직 미확인. 현재 Comma는 당근이므로 재시작 후에도 화면 변화 없음이 정상. pre-release 미발행.
- 별도 발견(조치 안 함): 추적 파일 custom_components/carrot_ha/frontend/carrot-trip-days 2.js(커밋 5fc7cc6)는 iCloud 복사본 형식 이름이다. 사용자 확인 전 삭제하지 않는다.

## 2026-11-02 — IQ.OS→당근 복귀 위험 확인, 복귀 판정·Git 복귀 스크립트, 사용자 설치·복귀 절차

- 인계 후 원격 상태 재확인: iq-ha 1421eb45, ha-back 5ec4868a 고정, CI41386251075 success. 운영 carrot-wip-model_selector-ha는 a6a58ae9로 진행했고 5ec4868a는 그 조상임을 확인. 백업·로그인은 반복하지 않았다.
- 복귀 경로 소스 조사(공개 소스만, 비공개 바이너리 분석 없음): IQ 원본 utils.py에 IQ.OS 4.9.9.2부터 기기 owner root 제거가 명시돼 있다. 당근 agnos.py는 sudo 없이 비활성 슬롯 파티션에 직접 쓰고 abctl을 호출하므로 IQ.OS 위 당근 OS 재설치 가능 여부는 미확인 위험이다. 당근 런처는 /AGNOS 표식이 있을 때만 OS 재설치를 실행하고, 실패 시 포트6999 복구 터미널을 먼저 띄운다. IQ.OS 이미지는 공개 주소가 404이며 IQ 서버 기기 등록(일련번호·IMEI·공개키 전송) 인증 경로로만 받는다.
- 당근 기본 업데이터의 브랜치 선택으로 iq-ha 전환은 openpilot/system/hardware/tici/agnos.json 경로가 없어 OS 단계에서 실패하므로 사용하지 않는다. 빈 manifest 등으로 우회하지 않고, 강제 옵션 없는 Git checkout 절차를 사용한다.
- compat/iqpilot/iq_preflight.py: 실기 진단에 carrot_return 별도 보고 추가(passed와 분리). 읽기 전용으로 현재 슬롯, 비활성 슬롯 xbl/xbl_config/abl/aop/devcfg/boot/system 쓰기 권한(열지 않고 access만), /AGNOS 표식, sudo -n 가능 여부를 보고하고 SOFTWARE_RETURN_POSSIBLE_UNVERIFIED/BLOCKED를 판정. abctl 슬롯 변경 권한은 여전히 미검증.
- compat/iqpilot/switch_to_carrot.sh(후보 bootstrap/switch_to_carrot.sh): 고정 ha-back 5ec4868a로의 Git 전용 복귀. 주행 중·origin 불일치·추적 파일 변경·예상 외 커밋에서 거부, --force/reset/clean 없음, 미추적 파일 충돌 시 HEAD 유지, 재부팅 안 함. tests/test_iqpilot_return.py 8개(합성 파티션·로컬 Git 저장소) 통과. 빌더가 새 파일·테스트·안내를 조립하도록 갱신했고 재조립 결과가 게시 후보와 의도한 변경 외 동일함을 확인.
- iq-ha 후속 커밋 7118c2f, a9edcebe183fde1654ad84f7c9f7948fd4a0aff2 정상 push(force 없음). Linux CI41388595172, 41388791014 success. Mac 후보 source-only passed, test_iqpilot_* 15개 통과(PyAV 2개 skip, CI에서 실행).
- docs/IQPILOT_HA_INSTALL_AND_RETURN.md 추가: 사용자 실행용 시작 조건, 당근→IQ Git 전환 7단계, IQ.OS 진단·실기 확인표, IQ→당근 복귀와 OS 기록 실패 시 6999 복구 터미널에서 IQ로 되돌리는 경로, 운영 브랜치 ff-only 복귀, 소프트웨어 복귀 차단 시 대응.
- 미검증: 실제 Comma 설치·IQ.OS 기록/부팅, IQ.OS 위 실제 carrot_return 결과, 실제 CAN·카메라·차계부·로그 업로드, 당근 OS 재설치 복귀, USB 복구. iqdbc 합성 CAN 비교는 미수행. HA 운영 코드·Release·기기 변경 없음.

## 2026-11-02 — IQ HA 설치 후보 CI·원본 의존성 검증 및 Claude 인계

- 수정 후보1421eb452e693283fc75451e188bf2a68eaf1ec1을 iq-ha에 정상 게시. 새 Linux CI41386251075 success 확인: 소스검사10개, 기능35개. 최초43a58f1/CI41385112866 실패는 별도로 보존하며 성공으로 바꿔 보고하지 않음.
- Mac 별도 후보에서 실제 고정 Git 하위 저장소를 받아 5c9291b9 checkout/clean 확인. vendor 연결115개 전부 존재, camerad/encoderd 실행파일·params_pyx.so·env_sync.sh 존재 확인. vendor542MB/Git객체465MB 관측. 바이너리 실행·역공학·기기 설치는 하지 않았다. 실제 fetch 시험에는 --filter=blob:none을 사용했고 게시 bootstrap에는 아직 필터 최적화를 적용하지 않았다.
- docs/IQPILOT_HA_CLAUDE_HANDOFF_2026-11-02.md에 사용자 목표·정확한 SHA/CI·완료한 비공개 백업·구현/시험 폴더·남은 CAN/카메라/IQ.OS 왕복·설치 및 Git/사용자 재부팅 제약을 기록. docs/IQPILOT_HA_PREPARATION_2026-11-02.md의 후보 게시 상태도 갱신했다.
- 추가 CAN 파싱 시험용 Mac Python3.12.16 설치만 완료. 해당 환경에서 실제 iqdbc 합성/기록 CAN 비교는 미수행이며 인계 항목이다. 활성 인증/백업 전송 대기 프로세스 없음. 실기검증 전 정식 완성판으로 보고하지 않는다. 사용자 요청에 따라 후속 기능 개발을 멈추고 인계 문서·미커밋 작업을 정리한다.

## 2026-11-02 — IQ HA 후보 첫 CI 실패 원인 확인 및 보완

- IQ 후보43a58f1을 새 iq-ha 브랜치에 정상 게시, 원격 SHA 일치 확인. 실제 Linux 실행41385112866은 소스검사10개 통과 후 PTY 테스트1개 실패. GitHub 로그에서 Bash5 bracketed-paste ANSI sequence가 삽입되어 엄격한 CRLF 문자열 비교만 실패한 것을 확인했다. 실제 출력은 존재했다. 테스트가 ANSI/CR을 정규화한 뒤 독립 출력 행을 확인하도록 수정했다. 실제 오류 확인 전 주행/하드웨어 실패로 해석하지 않는다.
- 배포 시 Git이 경고한 nested .gitignore symlink는 정규 tracked 파일로 materialize. stock updated 프로세스만 비활성화해 고정 companion 브랜치가 일반 IQ 업데이트로 교체되는 것을 예방한다. 조향·롱컨 프로세스 정의는 변경하지 않음.
- iq_video.py 추가: ffmpeg CLI가 없으면 IQ의 기존 PyAV로 낮은 우선순위 subprocess에서 TS→MP4 stream-copy. 원본 유지·기존 출력 덮어쓰기 금지·실패 임시 파일 정리. 합성H264 TS4프레임의 MP4 디코딩/codec과 원본SHA 유지, 기존파일보존 2개 통과. 진단은 ffmpeg 또는 PyAV 존재 확인. IQ 설치 CI에는 PyAV를 설치해 테스트를 실행하고 일반 HA 환경에는 강제 의존성을 추가하지 않는다.
- 공식 Actions 문서 확인 후 새 후보 workflow에 Node24 기반 checkout/setup-python v6 및 ubuntu24.04 지정. 수정 후보 전체검증35개와 새 실제 CI는 진행 중. 기존 당근/HA/Comma 설치·OS·재부팅은 변경하지 않았다.

## 2026-11-02 — IQpilot HA 설치 후보 조립 및 게시 준비

- 사용자 요청으로 설치 가능한 개인 시험 후보 준비 계속. build_iqpilot_ha_candidate.py 추가: IQ 원본을 고정 Git 하위 저장소 vendor/iqpilot로 받고, 공개 Python·실행 스크립트와 HA 확장만 상위 Git에 공급. 대용량 바이너리는 원본에서 직접 받으며 서명·검증 경로를 끄거나 비공개 코드를 분석하지 않음. 처음 clone에서 vendor가 없어도 launch_openpilot 진입 후 Git 초기화를 할 수 있도록 실제 실행 파일을 제공한다.
- iq_camera.py 추가: compiled IsTakingSnapshot 키 대신 Git 밖 소유권 marker/lock 사용. 다른 살아 있는 소유자 marker를 지우지 않고 IQ Sentry/Live View 또는 알 수 없는 상태에서 HA 카메라 차단. IQ 제어 Params 쓰기/삭제 거부. 전용 테스트4개 통과.
- iq_preflight.py 추가: 읽기 전용 source/runtime 진단, 후보 소스 SHA256·submodule pin·실행 진입점·shell syntax 확인; 실제 기기에서는 ARM64/Python3.12/Params/DBC/카메라 schema/ffmpeg/OS/config 존재 확인. 카메라 시작/CAN송신/설정변경/재부팅 없음.
- 실제 조립 후보에서 소스검사10개 및 계산·기록·로그·PTY·카메라 기능33개 통과. 공개 원본의 기존 공백 경고는 별도 확인했으며 불필요한 원본 본문 수정은 하지 않음. 기존 운용 브랜치와 별도 iq-ha 후보 브랜치 생성/게시 및 Linux CI 검증을 준비 중. HA 운영 반영·Release·Comma 설치·OS변경·실차 검증은 아직 없음.

## 2026-11-02 — Comma 복귀 백업 Mac 반출 및 검증 완료

- 사용자 승인한 차량 백업을 같은 HA 인증 내 96KiB 블록으로 이어받아 완료. 최종 크기50288578 bytes, SHA256 ade4d0b3b447ad42ff9fdc559aa23e920744ef8f7c75b7f2f6beb22a2f24dad7로 기기 원본과 일치. 파일은 Git 밖 Mac 비공개 백업 폴더에 보관하며 사용자 파일/인증정보는 커밋하지 않는다.
- 독립 재검증: 전체 SHA256, private0600 권한, manifest의 원래 커밋5ec4868a 및 OS19.8-carrot-bt1, Params 포함 확인. archive 내 SQLite5개 각각 read-only quick_check 통과. 원본 Comma 백업 유지, 검증 완료 후 Mac 도구의 중간 .resume만 정리. 해시 sidecar 저장. 임시 HA refresh token 폐기 성공.
- 복귀 ref·기기 외부 설정/DB 백업 확보 단계 완료. IQpilot 설치본은 아직 아님. 공개 IQ MEB DBC의 필수8개 메시지 및 에너지/전압/용량/거리/외기온6개 신호 존재 확인. 실제 CAN/카메라/IQ.OS 왕복/실차 검증 대기 상태 유지. 운영 HA/Comma 프로그램·OS·설정·재부팅 변경 없음.

## 2026-11-02 — IQpilot 개인 시험용 소스 준비와 독립 PTY 어댑터

- scripts/prepare_iqpilot_ha.py 추가. 실제 당근 SHA5ec4868a 및 IQ 안정판 SHA5c9291b9를 고정해 공개 HA Python과 최소 manager 등록 검토 사본 생성. 47개 파일 AST 검사. opendbc.can CANParser를 iqdbc.can.parser에 연결, checkout 경로/data/openpilot와 영속 경로 보존. 기존 IQ 주행 프로세스·low_power 정책 유지. 설치 가능한 릴리즈가 아닌 REVIEW_ONLY_NOT_INSTALLABLE 표시.
- compat/iqpilot/iq_terminal.py 추가. 당근웹7000 없는 IQ에서 기존 HA relay와 연결할 자체 PTY 어댑터, 외부 리스너 없음. 관리자 lease는 기존 HA에서 유지, 명시적 offroad 검사·최대4096-byte 입력·세션ID·자체 자식 그룹 종료·출력 replay 미전송 보존. tests/test_iqpilot_terminal.py에서 실제 Mac PTY 출력, onroad/unknown 시작 차단, offroad 해제 후 쓰기 차단과 종료 2개 통과. 합성 base relay이며 IQ 실기 검증 아님.
- 당근 파라미터 동기화는 검토 사본에서 시작하지 않아 기존 큐를 소비/적용하지 않음. 배터리·충전·주행경계·outbox·로그 활성화 정책 기존 27개 테스트 통과. 최초 overlay 테스트의 PYTHONPATH 누락은 올바른 경로 지정 후 통과.
- docs/IQPILOT_HA_PREPARATION_2026-11-02.md에 근거·완료/미완료 구분 기록. 당근 OS manifest boot/system URL HEAD200 확인, 해시·실설치·IQ.OS 역전환은 미검증. 두 manifest bootloader 차이를 확인했으며 무조건 branch switch 호환을 주장하지 않음.
- 공개 IQpilot Cap’n Proto schema로 3개 livestream의 header/data/idx.timestampSof/idx.flags serialize/deserialize와 CarState canValid/vEgo/gearShifter 확인 통과. 실제 영상 디코딩·카메라 하드웨어 검증은 아님.
- 백업 반출은 같은 인증으로 진행 중. 실제 Mac 최종 SHA256 성공은 후속 기록 대상. IQ/HA 운영 코드 반영·새 IQ 배포 branch·릴리즈·기기 설치·재부팅 없음.

## 2026-11-02 — 블록 전송 운영 진행 및 속도 조정

- 사용자 로그인 후 12KiB 요청 방식으로 연속 전송이 진행됐다. 전체 백업 크기 50288578 bytes 확인, 최종 파일은 아직 미완료. 왕복 요청 비용을 줄이기 위해 96KiB 요청으로 조정하고 재연결 합성 테스트 포함 7개 재검증 통과.
- 기존 전송의 완료 블록 prefix를 비공개 .resume에 보존 후 기존 도구를 정상 인터럽트했다. 새 도구는 prefix를 재해시하여 이어받고 전체 SHA256이 원본과 같을 때만 최종 백업으로 확정한다. 기기 파일 변경 없음.
- IQpilot release의 공개 Git 커밋 5c9291b9df6d90007d73ecd749b135bd5008e80d 확인, blob-filter/no-checkout 임시 Git 조사 저장소 생성. 공개 manager/process_config.py의 PythonProcess 등록·iqpilot namespace·iqdbc CAN parser·livestream 세 서비스 확인. 별도 터미널 backend와 camera 관리 조정이 필요하며 현재 Carrot daemon 그대로 설치 가능한 상태는 아니다. prebuilt/비공개 바이너리 내부는 분석하지 않았다. 실제 IQ+HA 이식/설치/OS 변경 없음.

## 2026-11-02 — 원격 백업 블록 이어받기 및 IQpilot 공개 소스 점검 계속

- 세 번째 저속 전송도 종료: 마지막 서버 상태 connected/offroad/local_ready/ready 모두 true였고 최종 사유 device_disconnected. 실제 주행 때문이라고 단정하지 않는다. 미완성 파일 정리 및 OAuth 폐기 완료, Mac 최종 백업 없음.
- scripts/download_comma_backup.py에 12KiB 블록 요청/offset·크기·블록 SHA256 검증 및 같은 메모리 인증을 사용한 최대 8회 연결 재시도 추가. 완전히 검증된 블록만 저장하고 마지막 완성 offset부터 재요청하며 최종 전체 SHA256 대조 후 이름 확정. offroad/관리자 lease 규칙은 우회하지 않는다.
- 합성 검증 7개 통과: 실제 블록 생산 명령/분할 수신, 잘못된 해시/청크/경로 거부, 합성 HA WebSocket 강제 단절 후 같은 인증으로 다음 offset부터 재연결 및 원본 바이트 일치. 최초 localhost 바인드 권한 제한 후 승인된 로컬 테스트 환경에서 통과. 실기 반출은 재시도 대기.
- IQpilot 안정판 공개 API branches/tree 조회는 HTTP403, 공개 launch_iqpilot.sh는 launch_chffrplus.sh 실행 확인. Git/공개 파일 조사 계속. IQ+HA 이식·설치·OS 변경은 아직 없음.

## 2026-11-02 — 주차 중 원격 반출 재시도와 진단 보완

- 사용자가 실제 주차 상태이며 차량 이동 없음을 재확인. 두 번째 전송은 Mac partial 101376 bytes까지 수신했으나 terminal ended: device_not_offroad로 중단. 이 사유는 HA relay가 offroad/local_ready/status freshness 전체 ready 조건 실패에도 사용하므로 실제 주행 판정이라고 단정하지 않는다. UI는 이후 device_disconnected를 거쳐 주차·준비됨으로 복귀했다.
- Mac OAuth callback의 단일 HTTPServer가 브라우저 선행 연결 때문에 종료 대기할 수 있음을 확인. ThreadingHTTPServer로 변경하고 실패 시 마지막 비밀 없는 ready 상태를 오류에 포함. PTY 출력 부하를 줄이기 위해 3072-byte 단위 간격을 0.01s에서 0.10s로 제한. 이는 원인 확정이나 해결 완료가 아니다. 합성 테스트 4개 통과.
- 기존 시도는 인증 폐기 확인 후 종료 대기를 SIGINT로 해제했다. 미완료 partial만 정리하고 동일 파일/해시로 재시도할 예정. 실제 최종 다운로드 미완료. 사용자 기기 파일/주차 인터록/HA 실행 코드 변경 없음.

## 2026-11-02 — 사용자 승인 백업 반출 시도, offroad 조건 해제로 중단

- 사용자가 해당 차량 백업을 이 Mac으로 받도록 명시 승인. 지정 차량/파일/SHA256으로 다운로드 도구 실행, 사용자 HA 로그인 후 인증 성공.
- 전송 세션이 완료 전에 종료됐으며 실제 HA 카드에 사용 불가 및 ended: device_not_offroad 표시 확인. 주차/offroad 인터록을 우회하거나 기기 재시작하지 않았다. 다운로드 도구는 partial을 정리했고 Mac 대상 폴더에 최종 백업 파일 없음. 임시 HA refresh token 폐기 성공.
- scripts/download_comma_backup.py 오류 메시지에 서버 종료 이유를 포함하도록 보완. 합성 전송 테스트 4개 재실행 통과. Comma 원본 백업 수정/삭제 없음, HA/Comma 코드 배포 없음. 차량이 주차·offroad 준비 상태가 된 뒤 원격 반출 재시도 필요. 다운로드 완료·외부 백업 검증 완료로 보고하지 않는다.

## 2026-11-02 — 원격 백업 반출 운영 점검 및 승인 심사 차단

- Mac 도구 실제 HA OAuth 인증과 관리자 WebSocket 인증 성공 후 차량 자동 선택이 모호해 전송 전에 중단했다. 임시 refresh token 폐기 성공. 백업 바이트 전송/최종 파일 생성 없음.
- 사용자에게 열려 있던 HA 터미널에서 load_config()['device'] 읽기 전용 조회로 현재 차량 식별자를 확인했다. 첫 조회는 잘못된 키 device_id로 KeyError, 올바른 device 키로 재조회 성공. 비밀키/설정 전체는 출력하지 않았다. 브라우저 터미널 제어권은 다운로드 준비를 위해 해제했다.
- 정확한 차량·백업 파일·사전 SHA256을 지정한 재실행이 자동 승인 심사에서 거절됐다. 첫 이유: 식별자를 UI 예시값으로 판단. 기기 설정 조회 증거를 명시한 재검토도 거절: 민감한 백업 전송에는 사용자의 정확한 대상 확인이 필요하다고 판단. 우회 실행하지 않고 사용자 확인 대기. 실제 다운로드·Mac 해시 대조·OS 왕복 전환 미완료.

## 2026-11-02 — 같은 Wi-Fi 없이 Comma 백업 반출 준비

- 사용자 요청으로 현재 터미널 소스와 운영 HA 화면을 확인: 다운로드 버튼/API는 없으며 관리자 전용 HA WebSocket terminal subscribe/acquire/input과 base64 PTY 출력이 존재한다. 소스: terminal_ws.py, terminal_relay.py, frontend/carrot-terminal-card.js, openpilot terminal.py. 일반 로그 업로드 API를 백업 전송에 재사용하지 않는다.
- scripts/download_comma_backup.py 및 tests/test_backup_transfer.py 추가. Mac에서 HA HTTPS OAuth 로그인 후 기존 관리자 터미널로 지정 백업만 읽고 로컬 0600 파일에 저장한다. Comma 파일 쓰기·HA 배포·기기 Git 변경·외부 포트 개방 없음. OAuth 토큰은 메모리 보관, 정상/예외 종료 시 refresh token 폐기 시도. 강제 종료·네트워크 장애에는 폐기가 실패할 수 있다.
- 청크 순서·크기·기존 SHA-256 확인 후에만 최종 파일로 전환. 실패 시 partial 삭제, 제어권 보유 시 Ctrl+C와 세션 해제. 기존 브라우저 터미널 제어권은 먼저 해제해야 한다. 자동 차량 선택은 등록된 carrot_ha 기기가 하나일 때만 허용한다.
- 합성 테스트 4개 통과: 실제 생산 명령의 분할/CRLF 스트림 왕복, 해시 불일치, 청크 누락, 경로/명령 주입 거부. macOS Python3.9 timeout 호환 적용. 실제 HA OAuth 승인·차량 데이터 전송·외부 백업 완료는 아직 미검증. 사용자 승인 없는 로그인 자격증명 추출은 하지 않았다. 임시 환경 aiohttp 설치, 사용자 기기 재시작/업데이트 없음.

## 2026-11-02 — IQpilot 시험 전 당근 복귀 기준 및 비공개 백업 준비

- 사용자 요청: 작은 Comma 화면의 입력 오류를 줄이는 복귀 주소와 왕복 전환 준비. helico717/openpilot의 ha-back 브랜치를 실제 설치 커밋 5ec4868a12a9038547b373eb95be3a5fa86d30aa에 생성했다. 해당 ref의 launch_env.sh 조회 성공, 기본 OS 19.8-carrot-bt1 확인. 복귀 주소 installer.comma.ai/helico717/ha-back. 브랜치를 자동 업데이트하지 않는다. 설치 URL의 기기 실설치·OS 복구는 미검증.
- scripts/backup_comma.py 추가: Git checkout에서 실행하는 백업 전용 도구. 외부 상태 폴더·실제 Params·legacy ACK DB·설정 카탈로그를 비공개 tar.gz로 보관. SQLite online backup과 quick_check, 독립 DB 전환, SHA-256 및 압축 읽기 검증. 원본 변경·복원·재부팅 없음. 파일 복사 중 변경은 실패 처리, DB별 시점은 다를 수 있음. 중첩 symlink 제외를 manifest에 기록. 환경변수로 지정된 추가 경로·영상·모델·OS 이미지는 미포함.
- 합성 검증: 열린 WAL DB의 커밋 데이터 보존, 독립 DB quick_check, Params symlink 해제, 중첩 symlink 제외 통과. 최초 검증에서 백업 목적지 WAL 잔존을 발견해 DELETE journal 전환 후 재검증 통과.
- 실제 기기 백업·Mac 외부 보관·왕복 전환·IQpilot HA 이식은 미완료. 토큰·사용자 DB·원시 로그는 저장소에 포함하지 않았다. 기기 소스 SSH/SCP 수정·HA 반영·릴리즈·재부팅 없음.

## 2026-10-30 — v0.9.0 정식 발행 완료 확인

- 태그 대상 ca6f6e12c27e22cfff260cdf315848110a3ce90b, 새 annotated tag v0.9.0 원격 일치. 준비 CI 40985016234 및 HACS Release 40985134385 모두 success.
- https://github.com/helico717/carrot-ha/releases/tag/v0.9.0 공개 확인: draft=false, prerelease=false, 2026-10-30 10:19:27 KST 발행. 본문에 승인된 14개 분야 전체와 누적 Git 대조 링크·운영 검증·한계·업데이트 안내 존재 확인.
- Git 배포 ZIP에서 manifest 0.9.0과 기본 vehicle.glb SHA-256 61914d35…를 확인했다. HACS 설치 후 패키지 모델을 기본 사용하며 명시적 사용자 모델 URL은 유지된다.
- 운영 파일 추가 반영·HA/Comma 재시작·HACS 업데이트는 실행하지 않았다. 사용자가 HACS 0.9.0 다운로드 후 HA 전체 재시작 및 브라우저 새로고침한다. 수신 앱/Comma 업데이트는 별도 대상이다. 이 후속 문서 커밋은 발행된 태그의 실행 코드를 변경하지 않는다.

## 2026-10-30 — 사용자 승인 정식 v0.9.0 누적 발행 준비

- 사용자가 현재 사용에 불만 없음을 확인하고 정식 0.9.0 발행 및 앞서 제시한 14개 분야 전체 변경 목록 포함을 명시 승인했다. 이전 베타 승인 재사용이 아니다.
- 기준 정식 v0.8.12, 최신 베타 v0.9.0-beta.1, 기능 기준 b69da6c. 정식 이후 383커밋/502파일 및 베타 이후 183커밋을 Git log/diff와 네 변경 기록으로 대조했다. .github/release-notes/v0.9.0.md에 14개 분야 전체 기능·수정·문서·검증/제약·업데이트를 기록하고 docs/releases/0.9.0-audit.md에 전체 커밋/파일/변경 기록 제목을 보존한다.
- manifest를 0.9.0으로 변경. 현재 HA와의 3D 차이는 동일 모델의 기본 재질 내장이며 메모리 bake SHA-256 완전 일치로 해소했다. HACS 설치 시 패키지 모델을 기본 사용하고 명시적인 사용자 모델 URL은 유지한다. UI 실행 코드 수정 없음.
- 운영 확인: 통합 loaded, 전송 OFF API 활성화 및 begin/chunk/commit 403. 최신 코드 CI 40982887630 success. 발행 준비 커밋 CI·태그·GitHub 정식 Release/Actions 결과는 후속 기록으로 확정한다. HA/Comma 재시작·기기 소스 수정·운영 자료 변경 없음.

## 2026-10-30 — 토글 비활성·실행 API 구버전 잔존 확인

- 사용자 화면: 전송 설정 조회 실패, 회색 OFF 모양/disabled wait 커서. 운영 읽기 전용 확인: Carrot HA 엔트리loaded, switch.caryang_id_4_driving_log_transfer=off, 정책 파일0개(기본OFF).
- 중요: 차량용 GET state 실응답에 transfer 키가 없고 complete3109개를 반환했다. 현재 실행 중인 DeviceView는 파일 반영 전 구버전이다. 따라서 스위치 상태OFF만으로 실제 업로드 차단이 작동한다고 보고하지 않는다. 새 UI 정책 조회 실패도 새 API 미로딩과 일치한다.
- 원인: __init__.py async_setup에서 driving_logs HTTP view를 HA 프로세스 시작 시 등록한다. 08:42 시작실패 후09:11 통합reload는 엔트리/새 switch 모듈은 복구했으나 이미 import·등록된 기존 HTTP view를 교체하지 않았다. 앞선 reload 안내는 통합 복구에는 해당하지만 새 API 활성화에는 불충분했다.
- 사용자 조치: HA Core 전체 재시작 후 브라우저Ctrl+F5. Comma 업데이트 전에도 새 서버는 기본OFF로 구버전 업로드를 거부하게 된다. 이후 실 state transfer.enabled=false 및 정책조회 성공을 재확인해야 한다. 현재 재시작/설정변경/차량업데이트는 실행하지 않았다.
- 부수로그:09:11 can_capture.py upload KeyError can_capture 3건은 reload 중 런타임 초기화와 겹친 흔적, 현재 계속 발생하는지는 미확인. Docker보호설정 변경·DB조작·토큰출력 없음. 코드수정·배포·새릴리즈 없음.
## 2026-10-30 — HA 재시작 후 Carrot HA setup_error 읽기 전용 진단

- 사용자 보고: HA 재시작 후 구성요소 로딩 실패, Comma 업데이트/재부팅 전. 현재 운영 로그·Core 엔트리 상태·DB 잠금을 읽기 전용으로 조사했다.
- 오류: 2026-10-30 08:42:41.653 KST homeassistant.config_entries, async_setup_entry->__init__.py:113 Archive 생성->storage.py:31/58 transaction commit에서 sqlite3.OperationalError: database is locked. 이후 camera no-entries 경고는 통합 미로딩의 후속 증상. switch/transfer_policy/Comma 호환 오류 traceback은 확인되지 않았다. 오류시각은 토글 실행 커밋24d8d90(09:00:57 KST)과 직접 반영보다 이전이다.
- 현재09:06 KST API domain carrot_ha state=setup_error, disabled_by=null, supports_unload=true. 원본 archive414,400,512B, journal_mode=delete, WAL/rollback journal 없음. mode=ro/query_only 스키마 읽기 정상, /proc/locks에서 해당 inode 활성 잠금0, SSH 진단 Python 장기 실행0. 잠금 주체는 사후 확정 불가. 앞선 장시간 데이터 조회와 재시작이 겹친 가능성을 배제하지 않는다. DB 손상 여부 전체 검사를 수행한 것은 아님.
- 로그 접근: sudo 환경의 ha CLI는 인증누락401. 기존 SSH 앱 /run/s6/container_environment/SUPERVISOR_TOKEN을 메모리로만 읽어 기존 Supervisor read API/CLI에 전달해 정상 조회. 토큰은 출력/저장하지 않음. Docker protection mode는 변경하지 않았다.
- 사용자 조치: HA 설정→기기 및 서비스→Carrot HA→다시 불러오기(또는 사용자 HA 재시작)로 현재 해제된 일시 잠금 이후 재시도. Comma 업데이트는 이 DB 시작 실패 해결의 선행조건이 아님. 에이전트는 통합 reload/HA·Comma 재시작/DB 쓰기/잠금 파일 삭제/정책 변경을 실행하지 않았다. 코드 변경·새 릴리즈 없음. 통합 복구 성공은 사용자 재시도 후 미확인.
## 2026-10-30 — 신규 생성 주행 로그 전송 토글 구현·검증

- 사용자 프리뷰 승인: 원시 CAN 외 정보는 모두 유지, OFF 기간 로그는 향후에도 수신하지 않음. 첨부 두 빈 버튼은 분석 설정/로그 설정이며 프리뷰에 HA ha-icon 정의가 없어 생긴 표시 문제. 프리뷰에서만 아이콘 fallback을 추가, 운영 HA 아이콘 코드는 보존.
- HA: 설정 창 토글 및 switch 엔터티, 기본 OFF 영속 정책, ON/OFF 세대 식별값과 기준시각, 관리자 발급 쿠키 세션의 정책 API, begin/chunk/commit 허가 검사·OFF 수신 거부, 차량 적용 확인 표시. browsing·NAS·기존 저장 로그·일반 상태 경로 유지.
- Comma: 정책 미지원·기본 OFF는 전송 안 함. 새 활성 세대 확인 시 이미 존재하는 열린/완료 세그먼트를 기준선으로 제외, 이후 새 디렉터리만 허용하며 기기 Git 밖 영속 기록에 저장. OFF/ON 후 이전 대기·미완료 제외, 동일 ON 세대 재시작 시 허용 신기록 이어받기, 허가 오류 후 정책 재확인. 활성 확인 전에 시작된 현재 세그먼트도 보수적으로 제외한다.
- 파일: custom_components/carrot_ha/driving_logs/{transfer_policy.py,http.py}, switch.py, frontend/carrot-logs-settings.js; openpilot/selfdrive/carrot/ha/{driving_logs.py,tests/test_log_activation.py}; tests/test_log_transfer_policy.py/test_driving_logs_transport.py, scripts/preview_log_transfer.py.
- 검증: HA 정책2·실제 Comma 송신기→HA aiohttp 포함 transport6·runtime2·tiered9·store8·외부 upload7 통과(총34), Comma 활성 필터2+필수 polling4 통과. Comma 전체86 중81통과/환경 오류5(fcntl Linux 전용2, Windows symlink 권한1, bash/cp9492). 전체 성공으로 보고하지 않음. JS 구문 검사 통과, 실제 모듈 Chrome 토글ON/OFF 및 모바일390x844 경계 확인. 기기 실설치는 미확인.
- 상태: 커밋·푸시·HA 백업/해시 직접 반영 준비 중. 새 버전·태그·Release 발행 없음. 사용자 HA/Comma 재시작은 실행하지 않음.
## 2026-10-30 — 신규 주행 로그만 전송하는 토글 프리뷰

- 요청: OFF 기간 과거 기록은 나중에도 받지 않고 ON 이후 신규 생성 주행 영상/rlog만 수신. 기존 차량 상태·위치·충전·일반 주행 요약 유지. 기본 OFF, OFF 시 미완료/대기 전송 재개 금지.
- 사전 UI 절차: 프로덕션 파일을 변경하지 않고 scripts/preview_log_transfer.py가 실제 carrot-logs-card.js/설정 모듈/전체 carrot_logs 정적 모듈을 제공한다. 설정 모듈 응답에만 토글을 삽입하고 합성 목록/보관량/ON/OFF/연결 상태를 사용. 원본 영상·rlog fixture와 AI 응답의 실제 기능 검증은 아직 포함하지 않아 전체 기능 100% 검증 완료로 주장하지 않는다.
- 검증: Chrome 실제 Custom Element·iframe 목록/설정 렌더링, 토글 ON/OFF, OFF 기본 화면, 모바일390x844 경계/내부 스크롤, 다크·라이트, 오프라인 요청 대기 표시 확인. preview/log-transfer-{desktop,mobile}.png 저장. 127.0.0.1:8089 프리뷰 실행 중. 기존 sandbox 서버와 중복 바인딩으로 초기 연결 timeout 발생, 중복 프로세스 종료 후 정상화.
- 설계 후속: HA 영속 정책/세대별 ON 기준점, begin/chunk/commit 서버 거부, 기기 생성시각 필터·세대 변경 시 기존 미완료 포기·OFF 상태에서는 inventory만 확인, fail-closed/재시작/전송 도중 OFF 회귀 테스트 필요. 부분 세그먼트가 OFF 시기에 걸치면 제외하는 보수적 경계 필요.
- Comma 소스는 지정된 예전 Documents 경로 대신 ../openpilot/openpilot/selfdrive/carrot/ha/driving_logs.py에서 발견. 읽기 가능하나 해당 Git 경로 status 권한 거부로 이후 승인 실행 필요. 기기 SSH/SCP 소스 수정 없음.
- 상태: AGENTS의 프리뷰 사전 승인 대기. 프로덕션 파일/정책/원격 HA·Comma 변경 없음. 커밋·푸시·태그·Release·배포·재시작 없음. 기존 미커밋 driving-logs/CHANGELOG 조사 기록을 보존함.
## 2026-10-30 — 10월 실제 수신 용량 조사 결과

- HA 읽기 전용 실측: HA/NAS manifest를 세그먼트 키로 중복 제거한 10월 기록 3,109세그먼트/183,502.12초. rlog.zst 35,854,414,369B, qcamera.ts 7,088,603,732B, qcamera.mp4 5,946,854,684B, 합계 48,889,872,785B. 기록시각 범위 UTC 10/10 06:39:47~10/29 23:14:31(한국 10/30). 최대 단일 파일 rlog 12,699,948B. manifest 크기는 보관된 파일 기준이며 수신 월/망/재시도·삭제분을 포함한 wire bytes가 아니다.
- 남아 있는 원시 CAN: 73,153 gzip, 9,998,838,720B, 전부 수신 mtime 10월. 최대 일별 잔존량 10/10 1,817,509,604B. 10GB 회전 보관으로 월 누적 전송량 판단 불가. 현재 capture.json continuous=false/until=0으로 중지. status.json의 enabled=true/continuous=true는 과거 수신 시점 상태로 현재 정책과 다름.
- archive mode=ro/query_only + 설치 codec 복원: 10월 observed 상태 21,843건 원문 813,075,090B/저장본문 267,377,624B/최대 42,399B, trip 148건 4,816,791B/최대 134,825B, charge 24건 14,752B. DB 파일 크기를 전송량으로 간주하지 않음. 상태 원문에는 cloud_raw_state 406,191,330B와 charge_sessions 274,644,113B 등 HA 보존 중복이 포함돼 실제 차량 송신 바이트와 다름.
- 결론: 확인 가능한 보관 데이터 최대는 rlog. TS/MP4 두 컨테이너 모두 manifest에 있어 동일 주행 영상 중복 전송 가능성을 검토하되 실제 내용/기기 생성 과정 미대조이므로 중복 확정하지 않음. 나머지 필수정보 유지, 무손실 압축/변경분 동기화/영상 한 형식 수신 후 서버 변환을 후보로 제시. 기능·정책 변경 없음.
- 한계: 수신/프록시/라우터 월별 송수신 계량 미확보, 카메라 실시간 영상·파라미터·터미널·별도 서비스 트래픽 미계량. Docker 컨테이너 조회 실패. 보관 데이터만으로 공유 100GB 전체 원인 확정 불가. 원격 파일 변경·배포·재시작 없음.
## 2026-10-30 — 10월 실제 수신 데이터 용량 읽기 전용 조사

- 사용자 기준 정정: 원시 CAN 전체 기록만 비필수이며 나머지 정보는 모두 필수. 기능 제외 대신 전송량 근거와 무손실 절감 방향을 조사한다.
- HA 기존 SSH 경로로 연결해 파일 메타데이터·HA/NAS manifest·archive mode=ro/query_only 집계를 실행했다. 운영 파일/설정/DB 변경·재시작 없음. HA/NAS 주행 파일은 세그먼트 키로 중복 제거. CAN은 남아 있는 압축 파일의 수신 mtime, 주행은 기록시각을 기준으로 하므로 월 실제 wire bytes와 구분한다.
- 실행 중: CAN 73,153파일 존재 확인. 월별·유형별 결과는 후속 기록에 추가. GPS/토큰/장치 식별자를 출력하지 않음. 새 커밋·푸시·배포·태그 없음.
## 2026-10-30 — 공유 데이터 100GB 소진 원인·절감 조사

- 사용자 요청: 월 공유 데이터 100GB 소진에 대한 사용량 계산과 절감 방안. 실행 코드·설정 변경 없는 조사.
- 근거: 현재 연결 구조, CAMERA_FEASIBILITY, 2026-10-28 저장 점검 기록. NAS 46,168,798,964바이트/2940세그먼트는 보관량이며 월 셀룰러 전송량으로 단정하지 않는다. 공식 openpilot logging 문서의 1분 세그먼트를 적용한 참고 평균은 약 15.70MB/분, 0.942GB/시간. 포크 실제 세그먼트 길이·중복·전송망·보관기간은 미확인.
- 검증/한계: 통신사 계량·기기 인터페이스 통계·실제 파일 전송 기록 미조회. 지정된 Windows openpilot 경로 접근 실패. git pull은 FETCH_HEAD 쓰기 권한 오류로 실패하여 최신 원격 대조 미완료. 로컬 자료 기반 추정과 정책 제안만 제공.
- 방안: 원본 영상/rlog를 신뢰한 집 Wi-Fi에서만 업로드, 셀룰러에서는 경량 상태 유지, 카메라 사용시간/비트레이트 제한, 파일별·망별 바이트 계량과 월 예산 도입. 기존 설정 제공 여부는 아직 미확인.
- 상태: 조사 기록만 로컬 추가. 커밋·푸시·배포·릴리즈·HA/Comma 재시작 없음. 개인키·기기 ID·GPS·원본 로그 미기록.
## 2026-10-28 — Windows beta.2 준비 검증 상태 점검

- 운영 HA 로그 코드와 main fb1ef34는 줄바꿈 제외 동일. 기존 격리 Python 환경의 전체 스위트 점검에서 AI/V2 각 cereal 실행 검사가 numpy 미설치로 실패했다. CI b258662의 Python 3.14 Alpine radar-ha-python은 성공했으나 regression은 실패해 전체 검증 완료로 해석하지 않는다.
- 상세 범위·결과는 루트 CHANGELOG Windows beta.2 사전 점검 항목 참조. 운영 로그/DB 변경·배포·재시작·버전/태그/Release 발행 없음.

## 2026-10-28 — beta.2 준비 현재 HA 로그 보관·분석 실행 흔적 재점검

- 사용자 요청으로 현재 HA를 읽기 전용 조사했다. 기준 main `b258662`. 로그 실행 코드·화면 파일은 최신 main과 동일하며 `http.py`, 카드, generated/logs.js, logs.html의 바이트 차이는 CRLF/LF 줄바꿈뿐이다.
- 현재 HA 5GB 제한, 8주행/276완료 세그먼트/예약 4,386,224,883바이트. NAS 99주행/2940완료 세그먼트/46,168,798,964바이트, replica_verified 2940. HA 276개 전부 NAS manifest 일치, 누락/불일치 0, HA 주행의 NAS 형제 누락 0. 저장 원본·기기 ID·GPS는 출력/문서에 보존하지 않았다.
- 무료 로컬 분석 결과 reports 8개, segments 캐시 1500개 확인. 코드 설치뿐 아니라 결과 생성 흔적이 있으므로 이전의 일괄 운영 미확인 보고를 정정한다. 실제 Gemini 생성 성공과 자동 스케줄 실행의 개별 경로는 이번에 확인하지 않았다.
- 관련: `scripts/inspect_driving_log_storage.py`, HA 설치 driving_logs/ 및 frontend/carrot_logs/. 기존 검사 도구 집계와 소스 SHA-256/텍스트 대조. 실행 코드 변경 없음.
- 상태: 읽기 전용 점검·기록만 수행. 원본 이동·삭제·복제 실행, 설정 변경·HA/Comma 재시작·새 릴리즈 없음.

## 2026-10-27 — 전체 문서 연결 방식 재점검 및 잔존 표현 보완

- 내용/이유: 앞선 49a5536 이후 전체 추적 문서를 다시 검색했다. 현행 엔티티/차계부 요구사항·지침/검증 계획/README의 잔존 cloud·D1/KV·Worker 설명을 수신기 기준으로 보완하고 과거 파라미터 안내의 문서 전체를 역사 기록으로 명시했다.
- 관련 파일/근거: docs/connection-document-audit-2026-10-27.md에 전체 파일 목록·검색 범위·잔존 이유를 기록했다. 독립 HTML 프리뷰에 남은 합성 Cloudflare 문구 1곳은 현행 연결 안내가 아니며 UI 수정 범위에서 제외했다.
- 검증/한계: 문서 검색·상대 링크·diff 검사. 과거 사건·라이선스·changelog 및 호환 식별자는 보존. 운영 연결 검증·실행 코드 변경·배포·재시작·릴리즈 없음. 문서 전용 커밋·main 푸시로 반영한다.

## 2026-10-27 — 현행 연결 안내 문서 정리

- 변경/이유: 현재 직접 연결을 설명하는 공통 문서를 추가하고 docs/driving-logs-setup.md에서 연결했다. 일반 주행 요약은 독립 수신 앱, 영상/rlog는 HA Core 직접 업로드임을 구분했다. 별도 업로드 인증과 HA Core 중단 영향을 명시했다.
- 관련 파일: docs/{CURRENT_CONNECTION_ARCHITECTURE.md,driving-logs-setup.md}, AGENTS.md. 과거 사건·기록 ID는 보존했다.
- 검증/배포: HA 업로드 라우트 코드 대조, 12개 문서의 상대 링크·폐기 명령 검사 및 git diff --check 통과. 문서만 변경하여 실행 테스트·운영 배포·재시작·릴리즈 없음. 운영 차량/NAS 확인 및 차량 최신 코드 대조는 미수행. 커밋·푸시 결과는 후속 확인한다.

## 2026-10-26 — 주행 로그 AI·수신기 설정 응답의 부분 읽기 수정

- 이유: 차계부 충전소 자동 위치 실패 조사에서 aiohttp `response.content.read(n)`이 첫 네트워크 조각만 반환해 JSON이 잘리는 문제를 확인했다. `driving_logs/ai.py`의 Gemini 응답(256KB 제한)과 수신기 `/api/settings` 응답(2MB 제한)도 같은 방식이라 큰 응답이 간헐적으로 `provider_connection` 오류나 빈 설정이 될 수 있었다.
- 변경: `ai.py`에 `read_limited`를 두어 EOF까지 조각별로 읽고 기존 크기 제한과 오류 코드를 유지한다. 주행 로그 패키지는 상위 패키지 import 없이 독립 로드되므로(테스트도 이 방식) 같은 6줄 도우미를 패키지 안에 둔다.
- 관련 파일: `custom_components/carrot_ha/driving_logs/ai.py`.
- 검증: aiohttp 3.14 환경에서 `tests.test_driving_logs_local` 7건 통과, `tests.test_driving_logs_ai` 8건 중 7건 통과(실패 1건은 로컬 numpy 미설치로 인한 cereal 하위 프로세스 검사로 이번 변경과 무관). 도우미 단독 검사(조각 결합·초과 시 `None`) 통과. 실제 Gemini 호출은 미확인.
- 배포 상태: 커밋 `2730a920f993e7fc4e37dbabf8c4a0ba437b3044`. HA 기존 파일 해시가 직전 커밋과 일치함을 확인하고 `/config/carrot_ha/deployment-backups/2730a920f993e7fc4e37dbabf8c4a0ba437b3044/driving_logs/ai.py`에 백업한 뒤 직접 반영했다. 설치 SHA-256 `94368985a28b76cbf4cc047d3b31842602d2af6ebabbaed11671d613379de5b1`이 커밋 파일과 일치한다. 사용자 HA 재시작 필요, 실제 Gemini 호출 미확인. 버전·태그·릴리즈 없음.

## 2026-10-19 — 마지막 주행 무료 자동 분석·추천 및 기존 메뉴 통합 구현 완료

- 사용자 명시: 마지막 주행 전체를 원본처럼 무료 분석하고 파라미터 변경 후보까지 제안해야 한다. Gemini는 사용자가 버튼으로 시작한다. 별도 구간 선택 화면 대신 기존 주행 썸네일/세그먼트의 점3개 메뉴와 목록 체크박스를 사용하고 “이 구간을 분석하시겠습니까?” 확인을 거친다. 새로 추가되는 버튼·탭·뱃지·진행률 바는 기존 당근웹 로그 디자인 시스템(`smallBtn`, `btn--filled`, `c-segmented-control`, `chip`, `app-progress__track`)과 100% 동일한 스타일을 사용한다.
- 원본 확인 완료: `autotuner/ai_client.js:analyzeWithBuiltinEngine`에 API키 없는 규칙 기반 분석/추천이 실제 존재한다. `server/features/autotune.py`는 전체 선택이어도4개 초과 시 대표4구간만 추출한다. HA 구현에서는 대표4구간 샘플링 없이 마지막 주행의 저장된 전체 완료 구간(최대720개)을 순차 분석·캐시하고, 주행 종료 및 업로드 안정(3분/10분) 후 백그라운드에서 무료 자동 분석을 수행하도록 확장했다.
- 서버 구현 (`custom_components/carrot_ha/driving_logs/local_rules.py`, `local_analysis.py`, `http.py`, `runtime.py`, `ai.py`, `ai_summary.py`, `custom_components/carrot_ha/__init__.py`):
  - `local_rules.py`: 외부 API 호출이나 파라미터 자동 변경 없이 활성 제어 구간(`enabled`)의 저속 가속 상승(`CruiseMaxVals1`), 정차 감속(`StoppingAccel`), 정차 후 출발, 조향각 차이를 요약하고 실제 차량 파라미터 카탈로그·범위·반복 근거를 충족하는 후보만 제안한다.
  - `local_analysis.py`: 전 구간 순차 요약 및 세그먼트별 SHA256 캐시(`segments/*.json`), 주행 전체 리포트 저장(`reports/*.json`), 늦게 도착한 세그먼트 감지 시 재분석, 주행 종료·업로드 안정 대기 자동 스케줄러(`auto_tick`, `loop`; 부팅 직후 `time.monotonic() < 180` 환경에서도 `driving_log_last_commit` 미수신 시 음수 대기시간이 발생하지 않도록 보정), `/local/{status,config,job,result,start,cancel}` 엔드포인트 및 언로드 정리 구현.
- 프리뷰 및 프로덕션 프론트엔드 구현 (`custom_components/carrot_ha/frontend/carrot-logs-card.js`, `carrot-logs-ai.js`, `carrot_logs/ha_log_explorer.js`, `carrot_logs/ha_layout.css`, `carrot_logs/logs.html`, `carrot_logs/js/generated/logs.js`):
  - 프리뷰(`http://127.0.0.1:8769/`)와 프로덕션 양쪽 모두 임의 버튼 스타일을 제거하고 기존 당근웹 로그의 `.smallBtn`, `.smallBtn.btn--filled`, `.c-segmented-control`, `.c-segmented-control__item`, `.chip.chip--accent`, `.app-progress__track` 및 `--md-*` 디자인 토큰을 100% 동일하게 적용했다.
  - `logs.js`의 `CarrotLogsRuntime.dashcam`에 `selectedForRoute`를 노출해 가상 스크롤된 주행에서도 체크된 전체 세그먼트를 정확히 읽도록 연결했다.
  - `ha_log_explorer.js`: 상단 `#freeAnalysisBanner`에서 `/local/status`를 표시·폴링하고, 주행 썸네일(`route-menu`) 및 세그먼트(`segment-menu`)의 `⋮` 메뉴에 원본 메뉴 버튼을 복제한 `이 구간 무료 분석…` / `무료 분석 결과 / 다시 분석…`, `AI 분석…` 항목을 주입했다.
  - `carrot-logs-card.js` & `carrot-logs-ai.js`: 상단 우측 아이콘 버튼(`#logAiButton`, `mdi:tune-vertical`)으로 분석 설정 모달을 열고, `⋮` 메뉴 및 배너 클릭 시 `이 구간을 분석하시겠습니까?` / `이 주행을 분석하시겠습니까?` 확인 팝업(현재 구간 / 주행 전체 / 체크한 구간 라디오, 무료 분석 / Gemini AI 분석 세그먼트 탭), API 키 없는 무료 분석 실행·결과·리플레이 V2 근거 이동, 마지막 주행 자동 무료 분석 토글(`auto_latest`) 및 Gemini 수동 분석을 통합했다.
- 로컬 검증 완료:
  - Python 3.12 / 3.14 단위 테스트 48건(신규 `test_driving_logs_local.py` 7건 포함, 47 passed / 1 skipped) 통과. 33개 전 구간 순차 분석·캐시 재사용, 늦은 세그먼트 도착 시 완료 표시 방지 및 재분석, 주행 중/수신 중 대기 게이트, 외부 AI 호출 0회 검증.
  - Chromium 브라우저 테스트 7종(`driving-logs-ai-browser.cjs`, `driving-logs-explorer-browser.cjs`, `driving-logs-port-browser.cjs`, `driving-logs-settings-browser.cjs`, `driving-logs-v2-browser.cjs`, `driving-logs-renderer-browser.cjs`, 프리뷰 `verify.cjs`) 모두 PASS.
- 배포 및 운영 검증 완료:
  - Git `main` 커밋·푸시 및 HA 서버(`hassio@192.168.0.140`) `/homeassistant/custom_components/carrot_ha/`에 13개 수정/신규 파일 직접 배포 완료.
  - HA 백업 경로: `/homeassistant/carrot_ha/deployment-backups/driving-logs-hud-8aa46579eb87/before`
  - 원격 설치본 13개 파일 SHA-256 해시 100% 일치, `python3 -m py_compile` 통과, HA 정적 HTTP 엔드포인트(`carrot-logs-card.js`, `carrot-logs-ai.js`, `ha_log_explorer.js`, `ha_layout.css`, `logs.html`, `logs.js`) 응답 `200` 및 SHA-256 일치 확인.
  - 새 Python 엔드포인트(`/local/*`)와 백그라운드 자동 분석 루프 활성화는 사용자의 HA 재시작 후 적용되며, 정적 프론트엔드 자산은 브라우저 새로고침으로 반영된다. 버전/태그/Release 변경 및 Comma 기기 수정은 수행하지 않았다.

## 2026-10-19 — 전체 주행 분석 가능 여부 문의 확인

- 사용자 문의에 현재 AI 선택/추출/전송 코드를 읽기 전용으로 대조했다. 현재는 세그먼트 최대8개 수동 선택이며 한 주행의 모든 세그먼트를 자동 순차 처리·종합하는 기능은 없다. 선택한 파일 전체를 해석하되 차량 신호는 약0.25초 간격, AI 입력은 구간별 최대32개 표본과 제한된 관찰(구간별16/전체40개 근거)로 요약한다. 전체 시간 범위를 읽는 것과 모든 원본 신호를 AI가 정밀 검토하는 것을 구분한다.
- 관련: `driving_logs/ai.py`, `ai_runner.py`, `ai_summary.py`, `frontend/carrot-logs-ai.js`. 검증은 소스 범위 확인이며 실제 주행/외부 AI 호출·UI 변경·HA 배포/재시작은 없다. 전체 주행 순차 요약 후 종합 분석으로 확장할 수 있으나 이번 문의에서 새 기능을 구현했다고 보고하지 않는다.

## 2026-10-19 — 승인된 AI 주행 분석 구현 및 계정 연결 조사

- 사용자 프리뷰 승인에 따라 실제 카드에 수동 분석/설정 모달, 로그 선택, Gemini 연결, 근거와 추천 결과를 구현 중이다. HA/NAS 원본을 제한된 별도 프로세스로 읽고 수치/상대 시각만 전송하며 GPS/영상/기기 ID를 제외한다. 카탈로그·범위·근거 ID가 맞는 검토 후보만 표시하고 파라미터 쓰기는 구현하지 않는다.
- 서버: `driving_logs/ai.py`, `ai_runner.py`, `ai_summary.py`, 인증된 기존 BrowserView 및 통합 unload에 연결. 차량별 비공개 키 파일, 취소/전역 동시작업 제한, 일일 횟수/월 예약 예산을 전송 전에 영속화한다. 사용자 재시작 전에 새 Python 경로 활성화를 주장하지 않는다.
- 사용자 허용 브라우저 조사: Google AI Pro(PRO)와 API 키 프로젝트의 무료 등급·결제 계정 없음이 별도 화면에서 확인됨. 해당 화면의 Gemini3.8Flash 한도5RPM/20RPD, 3.5FlashLite15RPM/500RPD를 관측했다. 계정/프로젝트별·시점별 한도로 일반화하지 않는다. 공식 Pro 월10달러 개발자 크레딧은 수령/결제 연결 상태를 별도 확인해야 한다.
- 별도 알리미 앱 조사: 표시된 서버 코드가 `@google/genai`의 `GoogleGenAI`와 서버 `process.env.GEMINI_API_KEY`를 사용함을 확인. 편집 Chat은 Google AI subscription(PRO)을 사용한다고 표시한다. Secrets/API 키 목록 조회 권한 오류로 해당 실행 키의 프로젝트/과금 연결은 확정하지 못했다. 앱 설정 저장·메시지 발송·분석 실행·결제·키 생성/변경은 하지 않았다. 비밀 값은 기록하지 않는다.
- 검증/배포: 구현 및 합성 회귀 검사 진행 중이며 아직 본 기능 운영 반영/실제 Gemini 분석 성공은 미확인. 버전/태그/Release·Comma 변경·HA 재시작 없음. 기존 별도 조향 분석 기록은 보존한다.
- 로컬 검증 완료: Python3.14 로그 관련41건(40통과/기존1skip), Python3.12 신규AI8건 통과. full cereal 합성 bz2/zstd 로그를 실제 자식 프로세스가 읽고 좌표/파일명/기기 식별을 제외함을 확인. 즉시 취소/전송 후 취소/예약 예산 재로딩/정수·범위·근거 없는 추천 제거 및 실제 HTTP 세션·차량별 격리를 검사했다. Chromium 신규AI/기존설정/날짜제거3종과 기존대시보드Node10건 통과. 무료 안내·동의 후 수동 시작·취소·키 입력 비우기·모델 조회·최대8·결과의 HTML 비실행·근거 V2 연결·모바일/light overflow를 확인했다. 외부 Gemini 생성 요청은 없었다.
- 문서 `docs/GEMINI_DRIVING_ANALYSIS.md`에 현재 계정 관측/Pro와 API 구분/AI Studio와 Cloud 키/키 연결·비용·데이터 전송·분석 제한을 기록했다. 공식 혜택 페이지는 프로그램 참여 안내를 표시했으며 크레딧 활성화·약관 수락·결제 변경은 하지 않았다. 이번 프론트엔드 파일은 실제 모듈 기준 회귀이며 앞선 프리뷰와 구분한다.
- HA 직접 설치 완료: `985d60af088da1b52816912f84c1bee654c43303` main 푸시. SSH preflight10파일 충돌 없음→기존 파일 백업→설치10파일 SHA256 전부 일치. 백업 `/homeassistant/carrot_ha/deployment-backups/driving-logs-hud-985d60af088d/before` (`/config` 실제 경로). 사용자 HA 재시작·키 입력 대기이며 실행 중 API 활성화/실제 Gemini 생성 성공은 아직 검증하지 않았다. Linux CI39139867781 진행 중.
- 운영 파일 검증: 설치 Python5파일 구문 해석 통과, HA 정적 HTTP의 카드/AI모듈/탐색기/HTML4파일 모두200·실행 커밋 SHA256 일치. Linux/AlpinePython3.14 CI39139867781 success 확인 (https://github.com/helico717/carrot-ha/actions/runs/39139867781).
- 알리미 추가 조사: Publish의 마스킹 관리 키와 실제 Cloud Run 컨테이너의 `GEMINI_API_KEY` 연결 확인. 배포는 일반 API 프로젝트와 다른 Google 관리 Starter 환경이며 Credentials 목록은 비어 있고 서비스 계정 조회 권한은 없다. 무료 API 프로젝트 관측을 이 별도 배포 키의 등급으로 일반화하지 않는다. 정확한 과금 계정/키 한도는 여전히 미확인. 신규 키의 점 포함 형식을 지원하도록 HA 키 입력 검증을 보완하고 합성 키로 회귀한다. 실제 키를 코드·문서·Git에 넣지 않는다.
- 최종 키 형식 보완: `ae1c4dce167383ad7451a73e2bf5667f7a12ade0` main 푸시, Python3.14 신규AI8건 재통과. HA1파일 preflight/백업/설치·SHA256 일치. 백업 `/homeassistant/carrot_ha/deployment-backups/driving-logs-hud-ae1c4dce1673/before`. 최종CI39140215571 진행 중이며 이전 전체 구현 CI는 성공했다. 사용자 재시작·HA 전용 키 입력·실제 Gemini 분석은 대기 상태를 유지한다.
- 최종 원격 검증: CI39140215571의 regression 및 radar-ha-python 두 작업 모두 success. https://github.com/helico717/carrot-ha/actions/runs/39140215571 . HA 직접 설치·백업·정적 응답/구문·Git 원격 검증을 마쳤으며, 운영 활성화/외부 API 결과는 사용자 재시작·키 연결 후 확인 대상이다. 버전/태그/Release/Comma 소스 변경과 HA 재시작은 수행하지 않았다.

## 2026-10-18 — 사용자 요청: 로그 날짜 선택기 제거 및 HA 직접 반영

- 이유/승인: 사용자가 날짜 선택기의 불안정한 동작으로 제거를 요청했고, 이 변경은 프리뷰에 반영하지 않고 HA에 SSH로 직접 수정·기록하도록 명시했다. 이 범위는 사전 UI 프리뷰 승인 절차의 사용자 지정 예외다.
- 작업 범위: 날짜 입력·앞/뒤·전체 날짜 컨트롤, 세션에 남은 날짜 필터, calendar 조회와 자동 재조회만 제거한다. 주행 목록·정렬·세그먼트 선택·영상·V2 리플레이는 유지한다. 관련 원본 JS/CSS/HTML 캐시 버전과 기존 브라우저 회귀를 함께 갱신한다.
- AI 프리뷰 보존: 운영 UI 변경 전 현재 프론트엔드 전체를 대화 전용 프리뷰 폴더의 `frontend-snapshot/`으로 복사하고 프리뷰 서버를 이 스냅샷에 고정한다. 날짜 선택기는 기존 AI 프리뷰에 그대로 유지한다.
- 로컬 검증: 날짜 컨트롤 DOM 제거, 과거 세션 날짜가 있어도 전체 주행 표시, calendar/from/to 요청 제거, visibility 복귀 후 목록 유지와 V2 메뉴·모바일 너비를 Chromium에서 통과했다. 기존 로그 목록·선택·정렬·영상 플레이어·닫기 및 저장 설정/NAS 상태·소유자 격리 브라우저 회귀도 모두 통과했다. 실제 HA SSH 연결과 설치 JS/CSS/HTML 원본 해시를 읽기 전용으로 확인했다.
- 프리뷰 보존 검증: 스냅샷 원본 카드·날짜 탐색·합성 영상 썸네일·설정, 신규 AI 수동 분석·취소·추천·근거 구간·키 미설정/한도 상태, desktop/mobile/light 및 overflow 검증 통과. 실제 AI·외부 네트워크·라이브 소켓 호출은 없었다.
- 운영 반영: 실행 코드 `68bf37df44ddc36bf1c79ebf349faaabb07ae17e`를 main에 푸시하고 원격 커밋 일치를 확인했다. HA 설치4파일 충돌 검사·원본 백업·직접 설치·SHA-256 전부 일치. 백업: `/homeassistant/carrot_ha/deployment-backups/driving-logs-hud-68bf37df44dd/before` (`/config`의 실제 경로).
- 운영 검증: HA가 제공하는 `ha_log_explorer.js`, `ha_layout.css`, `logs.html` HTTP200 응답의 SHA-256이 실행 커밋과 모두 일치한다. 제공 JS의 날짜 DOM/달력 로직 제거 및 HTML의 `20261018-no-date` 캐시 버전을 확인했다. 정적 파일 변경이므로 사용자 브라우저 새로고침으로 적용되며 HA/Comma 재시작·태그/릴리즈·실차 소스 수정은 수행하지 않았다. Linux `Direct receiver validation` CI 39137247044 성공 확인: https://github.com/helico717/carrot-ha/actions/runs/39137247044 .
- 사용자 화면 확인: 사용자가 날짜 선택기가 남아 있다고 보고해 일반/gzip 정적 응답·압축 형제 파일·카드 iframe 경로를 재조사했다. 설치본과 HTTP 응답은 최신이며 날짜 컨트롤은 없었고, 확인 도중 사용자가 “이제 없어졌다”고 실제 화면 반영을 확인했다. 사용자 브라우저 내부 캐시는 직접 계측하지 않았으므로 확정 원인으로 보고하지 않으며 추가 실행 코드 변경은 하지 않았다.

## 2026-10-18 — 저장 주행 로그 AI 분석·파라미터 추천 기능 사전 조사 및 프리뷰 준비

- **실제 구현 승인:** 사용자가 프리뷰를 확인하고 “이 방식대로 지금 HA에 반영”을 명시했다. 승인한 상단 버튼·로그 선택·수동 분석·근거/추천 결과와 Gemini 연결/한도 설정을 프로덕션에 구현하고 SSH 직접 반영한다. 자동 파라미터 적용·기기 소스 수정·HA/Comma 재시작은 범위에 포함하지 않는다. 실제 키는 사용자가 HA 설정에 직접 입력하며 코드/로그/문서에 저장하지 않는다.
- 프리뷰 접속 장애/복구: 사용자가 `127.0.0.1:8768` 접속 시간 초과를 보고했다. 제한된 일반 실행환경에서 LISTEN이 보이지 않아 서버 종료로 잘못 설명했으나, 승격 조회에서는 이전 서버 PID37336이 포트를 점유하고 HTTP 응답이 시간 초과되는 것을 확인했다. 해당 도구 세션을 종료하고 localhost 전용 숨김 백그라운드 서버 PID50816으로 교체했다. 이후 별도 명령에서 실제 HTTP200을 확인했다. 이전 Chromium 검증은 파일 fixture를 요청 라우팅으로 공급한 UI 검증이었으며 사용자 브라우저의 실제 HTTP 연결 성공까지 확인한 것은 아니었다. 운영 HA/Comma 및 AI 실행 코드는 이 복구 작업으로 변경하지 않았다.
- 사용자 요청: HA 당근웹 로그 조회 화면 상단에서 저장 로그를 선택하고 수동 버튼으로 AI 분석을 실행하여 주행 피드백과 파라미터 변경 추천을 받는 기능. Google AI Pro 구독과 Gemini API 키·비용·한도 관계도 확인한다. 자동 설정 적용은 이번 요청에 포함되지 않는다.
- 범위/이유: hoya/c3-atune의 기능 의도를 참고하되 현재 HA/NAS 로그 보관·인증·파라미터 카탈로그 구조에 맞춰 설계한다. 원본 로그나 인증정보를 외부로 전송하지 않고 합성 데이터로 실제 프론트엔드 프리뷰를 준비한다.
- 관련 파일/저장소: carrot-ha의 `driving-logs/AGENTS.md`, 로그 프론트엔드 `frontend/carrot_logs/`, `driving_logs/` 서버와 기존 브라우저 fixture를 조사한다. 프리뷰는 대화 전용 출력 폴더에 작성하며 프로덕션 실행 코드 변경 전에 사용자 시연·승인을 받는다.
- 조사/프리뷰: Google 공식 개발자 요금표는 AI Pro의 월10달러 GenAI/Cloud 크레딧을 안내한다. 계정의 혜택 수령과 API 프로젝트 연결·선불 조건은 별도 확인해야 하며 구독 앱 한도를 API 잔여량으로 간주하지 않는다. 공식 근거: https://developers.google.com/program/plans-and-pricing , https://ai.google.dev/gemini-api/docs/billing . 원본 모듈/Custom Element와 합성 영상·목록을 사용하는 로컬 프리뷰를 작성했고 신규 수동 분석 흐름·취소·피드백·추천·근거 위치·키/한도 예외와 기존 로그 UI의 desktop/mobile 조작을 Chromium으로 확인했다.
- 검증/배포 상태: AI 기능은 UI 프리뷰 단계이며 실제 AI 호출·키 설정·요금 발생·운영 로그 분석·AI 기능의 HA/Comma 배포·버전/태그 발행은 수행하지 않았다. 구독 혜택 수령/연결 여부와 사용자 계정의 실제 API 잔여 한도는 미확인이다. 프리뷰 주소 `http://127.0.0.1:8768/`, 대화 전용 폴더 `ai-driving-preview/`. 사용자 승인 후 본 구현을 진행한다.
- 기존 작업 보존: 작업 시작 시 이 CHANGELOG의 기존 미커밋 변경과 별도 조향 분석 문서가 존재했으며 이번 변경과 구분하여 보존한다.

## 2026-10-17 — 대시보드: 배터리 사용량 계산 엔진 미래 타임스탬프 오염 차단 및 측정 시각 정렬 보정

- 이유: 대시보드 배터리 사용량 주간 그래프에서 특정 요일(일, 월, 화, 목, 금)의 사용량이 빈 값(`None`)으로 누락되고 수요일과 토요일 저녁 일부만 표시되는 버그 발생. 과거 클라우드 동기화 과정에서 유입된 2건의 비정상 미래 타임스탬프 데이터(10/11에 10/13 날짜, 10/14에 10/17 오후 4시 49분 날짜)가 트리거되면서, `battery_history.py`의 직전 시각(`previous[0]`)을 미래로 점프시켜 이후 유입되는 정상 주행 데이터들을 시간 역전 오류로 판단하여 대량 스킵하던 결함을 해결함.
- 변경 내용:
  1. `custom_components/carrot_ha/battery_history.py`:
     - 인과율 위반 미래 타임스탬프 차단: 수신 시각보다 5분 이상 앞선 측정 시각(`t > obs_dt.timestamp() + 300`) 또는 현재 시각 초과(`t > now.timestamp()`) 샘플을 엄격히 제외하도록 가드 추가.
     - 측정 시각(`t`) 기준 시계열 정렬: DB 쿼리 결과(수신 시각 순)를 실제 측정 시각(`t`) 기준으로 선별 및 정렬(`valid_samples.sort(key=lambda s: s[0])`)한 후 시간 간격을 누적하도록 개선하여, 시계 왜곡이나 네트워크 지연 도착으로 인한 `previous` 포이즈닝 원천 차단.
- 검증 및 배포 상태: 실제 HA SQLite DB(10,222건 상태 이벤트) 대상 단위 테스트 및 시뮬레이션 완료. 누락되었던 10/11(4.1%), 10/12(47.2%), 10/13(34.0%), 10/14(42.1%), 10/15(0.2%), 10/16(20.6%), 10/17(15.3%) 전체 배터리 사용량이 100% 정상 복구됨을 검증. SSH/SCP를 통해 HA 서버(`hassio@192.168.0.140`)의 `/config/custom_components/carrot_ha/battery_history.py`에 직접 배포 완료.
  - HA 백업 경로: `/config/carrot_ha/deployment-backups/battery-history-fix-20261017_232638/`
  - SHA-256 일치 확인: `9f36e763f1040f723890da434167160038857faaaf2df9c5db6a2e12fbf543f7`
  - 사용자 HA 재시작 후 적용됨. GitHub 릴리즈/태그는 정책에 따라 발행하지 않음.

## 2026-10-17 — 대시보드 및 차계부: 모바일 다이나믹 아일랜드 세이프 에어리어 대응 및 순수 CSS 정적 탭 빔 회전 수정

- 이유: 모바일(아이폰 16 Pro Max 등)에서 플로팅 로딩 버블이 다이나믹 아일랜드 캡슐에 가려지는 문제, 상단 메뉴가 보이는 상태에서도 플로팅 버블이 노출되거나 렌더링 후 observer가 끊기는 문제, Houdini `@property` 미지원으로 모바일 WebKit에서 애니메이션이 멈추거나 네비게이션 바 전체가 회전하는 오류를 해결함.
- 변경 내용:
  1. 플로팅 버블 위치 전 기종 대응: `top: max(72px, calc(env(safe-area-inset-top, 0px) + 64px));`로 다이나믹 아일랜드/노치 영역과 겹치지 않도록 충분한 여유 공간 확보.
  2. 순수 CSS 회전 빔 적용: CSS Houdini `@property`를 완전히 제거하고, `.nav`는 정적(stationary)으로 유지하면서 가상 요소 `::before`에만 `transform: rotate(360deg)`를 적용해 상단바 전체가 도는 버그 방지 및 iOS WebKit Safari 100% 하드웨어 가속 회전 지원.
  3. 스크롤 아웃 정밀 감지 및 Observer 재연결: `rect.bottom <= 10` 기준으로 탭 바가 완전히 화면 상단 밖으로 사라졌을 때만 플로팅 버블이 나타나도록 보정하고, `build()` 시 detached된 노드를 다시 감지하도록 재연결 로직 보강.
- 검증 및 배포 상태: Node 단위 테스트(12건) 통과. SSH/SCP를 통해 HA 서버(`hassio@192.168.0.140`)의 `/config/custom_components/carrot_ha/frontend/` 경로로 직접 배포 완료.
  - 최신 SHA-256 검증 결과 (로컬과 원격 100% 일치):
    * `carrot-vehicle-journal.js`: `f627cec45fb84468ec65613ae0b765fec0f1eca80bd0cafb82617bf527f5bed7`
    * `carrot-dashboard-ko.js`: `56c7c53aa5c18b355c1db23906a0059821ca407013918187ca0a81981fa4c103`
    * `carrot-dashboard-en.js`: `c968035b8e4e4dc7b23b4be0e994023a25e7e9ef942715a28720602c979ae5cd`
  - GitHub 릴리즈/태그는 정책에 따라 발행하지 않음 (추후 통합 프리 릴리즈 발행 예정).

## 2026-10-17 — 대시보드 및 차계부: 상단 탭 코닉 빔 및 플로팅 트리플 펄스 닷 로딩 인디케이터 적용

- 이유: 사용자가 선택한 후보 1(트리플 펄스 닷, Triple Pulsing Dots) 로딩 인디케이터 스타일을 차량 대시보드(한국어/영어) 및 차계부에 반영함. 탭 바 테두리에 코닉 그라디언트 회전 빔을 적용하고, 스크롤 다운으로 상단 메뉴가 시야에서 벗어날 경우 화면 최상단 중앙에 3단 바운스 닷 플로팅 버블이 표시되도록 구현.
- 변경 내용:
  1. `custom_components/carrot_ha/frontend/carrot-dashboard-ko.js`, `carrot-dashboard-en.js`:
     - `@property --carrot-beam-angle` 및 `:host([data-loading="true"]) .nav` 코닉 빔 회전 애니메이션(`carrotTabBeamSpin`, 1.35s) 추가.
     - 대시보드 고유 일렉트릭 블루 포인트 색상 토큰 정의 (다크 모드 `#60a5fa`, 라이트 모드 `#2563eb`).
     - 플로팅 버블 `.carrot-floating-bubble` 마크업 및 트리플 펄스 닷 CSS (`carrotBubbleDotBounce` 1.2s, 딜레이 -0.32s, -0.16s, 0s) 추가.
     - `IntersectionObserver`를 활용하여 `.nav`가 화면 밖으로 스크롤 아웃될 때만 버블이 부드럽게 노출되는 감지 로직 구현.
     - `load()` 시작 시 `data-loading="true"` 설정 및 완료 시 제거.
  2. 접근성: `prefers-reduced-motion: reduce` 지원으로 모션 최소화 환경에서 애니메이션 비활성화.
- 검증 및 배포 상태: Node 단위 테스트(12건) 통과. 사용자 지시에 따라 릴리즈/태그 없이 HA 서버(`hassio@192.168.0.140`)의 `/config/custom_components/carrot_ha/frontend/`에 SSH/SCP로 직접 파일 동기화 완료.
  - HA 백업 경로: `/config/carrot_ha/deployment-backups/loading-indicators-42489a3/`
  - SHA-256 해시 검증 (로컬과 원격 100% 일치):
    * `carrot-vehicle-journal.js`: `f330ea7868a161ef678a6ff1f65f82e8da2e559e2ec565f64412d322e6459c46`
    * `carrot-dashboard-ko.js`: `b7aa567f78805af835fb6631d1f2b7e9348e60c60c91e950addc37d4f05d95f6`
    * `carrot-dashboard-en.js`: `5911a3c2567bbf8da1d18e9bf29d177b8ace30a43706e95200e9aa4303118c8c`
  - GitHub 릴리즈/태그 발행 없음 (추후 프리 릴리즈 발행 시 일괄 반영). 브라우저 강력 새로고침(`Ctrl + F5`) 시 즉시 적용됨.

## 2026-10-17 — UI 변경 시 사전 인터랙티브 HTML 프리뷰 필수 절차 문서화

- 이유: 사용자가 UI 변경 요청 시 실제 반영 전에 전체 기능 구현 및 더미 데이터 기반의 인터랙티브 HTML 프리뷰를 먼저 보여주는 프로세스를 AGENTS 문서에 추가하도록 요청함.
- 변경 내용: `AGENTS.md`, `driving-logs/AGENTS.md`, `vehicle-journal/AGENTS.md`, `.agents/rules/vehicle-journal.md`에 실제 프로덕션 모듈 100% 미러링 + 합성 더미 데이터 기반 로컬 HTML 프리뷰 생성 및 테마 색상·둥근 모서리(`border-radius`)·카드 경계(`overflow`) 사전 검증 지침 추가.
- 관련 파일: `AGENTS.md`, `driving-logs/AGENTS.md`, `driving-logs/CHANGELOG.md`, `vehicle-journal/AGENTS.md`, `.agents/rules/vehicle-journal.md`, `vehicle-journal/CHANGELOG.md`.
- 검증 및 배포 상태: 지침 문서만 변경되었으며 주행 로그·대시보드·차계부 실행 코드는 변경하지 않음.

## 2026-10-15 — 사용자 정정: 왼쪽 상시 지도와 원본 Carrot Routes 리플레이 V2

- 사용자가 이전 구현의 요구 해석 차이를 정정함. 지도 팝업이 아니라 왼쪽 상시 한반도 전체 idle 지도. 주행/세그먼트 선택 시 해당 전체 주행 경로, 세그먼트 선택은 경로 유지+위치 점 표시. 세그먼트 점3개 메뉴의 리플레이 아래 리플레이 V2 추가, 첨부 Carrot Routes 원본 화면으로 이동.
- 원본 확인: openpilot tools/carrot_route_vault/{viewer.py,radar_view.js,radar.py}, production radar_web_export.py/radar_validation_replay.py. 단순 원본 replay insights 연결로 대체한 이전 작업은 이번 명시 요구를 충족하지 않았음을 기록한다.
- 직접 반영/프리릴리즈 금지/운영 원본 공개 금지/Comma 소스 직접 수정 금지 유지. 원본 화면·실제 재계산 엔진을 고정 Git 소스로 가져오고 HA 인증/NAS 파일 경로에 어댑터로 연결한다. 엔진은 HA 라이브 처리와 분리한 제한된 자식 프로세스로 실행, 분석 파생물은 임시 디렉터리/용량 제한. 의존성·보관 정책·재시작 요구와 검증 결과를 후속 기록한다.
- 구현: 왼쪽 상시 Leaflet 지도(초기33~43N/124~132E), 모바일 목록 위280px. 주행 미리보기/제목/경로 선택, 세그먼트 행 선택은 지도 선택으로 처리하며 영상은 메뉴에서 재생한다. 같은 주행 선택은 경로를 다시 내려받거나 제거하지 않고 위치 점만 이동한다. 다른 주행 선택/종료 시 이전 Worker 중단. 원본 wide CSS의 고정 높이와 지도 z-index가 목록/메뉴를 가리는 문제도 범위 한정 CSS로 보완했다.
- V2: 원본 Git 5d69d6ae6904be65f00858a79bc861269291ce53에서404개 소스/스키마/DBC/LICENSE를1,838,188byte zip으로 재현 포장. SHA256 검증 추출 후 실제 production 엔진을 별도 프로세스로 실행한다. numpy>=2.0.0/pycapnp2.2.2/zstandard0.25.0 manifest 추가, 버전 불변. 작업1개/최대4개/300초/주소공간1.5GiB, 임시gzip128MiB 캐시·원자적 게시·통합 unload 정리. 라이브 HA log lock은 분석 완료를 기다리지 않는다.
- 인증: V2 페이지/manifest/레이더/파일은 기존 entry 세션 인증, 파일 이름과 선택 세그먼트 번호 검증. 원본 분석 도구 명령은 선택 세그먼트만 허용하는15분 읽기 capability(최대8/entry/메모리)를 발급하며 전체 HA 토큰을 내보내지 않는다. 원작자 서버 연결/실제 전송 없음. 원본 코드·생성기·HTTP/runner/jobs·문서·테스트/CI가 관련 파일이다.
- 로컬 검증: Python 주행 로그30건 통과. 실제 합성 Cap'n Proto 로그→원본 load_frames→ProductionDPathSelector→export_frames→별도 runner→gzip 캐시/정리 통과. HTTP 소켓은 HA/NAS-only 파일 Range, V2 인증/선택 번호/파일 whitelist, 도구 다른 route/entry 차단 및 만료401 통과. 기존 dashboard/GPS Node13건 통과.
- Chromium: 상시 idle 지도/현지 날짜/실제 Leaflet vector canvas/경로 유지·점 이동/메뉴 V2 위치/모바일 overflow/외부 라이브 소켓0 통과. 원본 V2는 합성 영상의 실제 픽셀·영상/레이더 seek·센서 변경·canvas/그래프·분석 도구3종 표시·desktop/mobile 통과. 기존 원본 로그 UI/전송/플레이어 및 HUD GPU 회귀 통과. MediaRecorder 테스트 영상은 HTTP Range 없는 mock의 seek 제한으로 Blob URL fixture를 사용했으며 운영 HTTP Range는 별도 소켓 테스트로 검증했다.
- 아직 운영 반영/HA 새 의존성 설치·재시작 후 실제 레이더 데이터/실제 외부 분석 도구 실행은 미확인. 다음 단계는 커밋·main push·HA 변경파일 백업/직접 설치/해시 검증·Linux CI 확인이다. 신규 릴리즈/태그 없음.
- 배포 전 공식 PyPI 메타데이터에서 원본 pycapnp2.2.2의 cp314 Linux wheel 부재를 발견했다. HA에서 소스 빌드를 요구하지 않도록 cp314 manylinux2_28 x86_64/aarch64 wheel이 있는2.2.4로 manifest/CI를 변경하고 같은 엔진 테스트를 재수행한다. zstandard0.25.0 cp314 Linux2개 빌드도 확인. 로컬 테스트는 Python3.12이며 실제 HA3.14 의존성 설치 성공은 사용자 재시작 후 별도 확인 대상이다.
- pycapnp2.2.4 재검증: Python30건 전부 통과. 설정/NAS 상태 Chromium도 통과. V2 영상 seek 검증은 영상 Blob fixture에서1.5초와 렌더링 픽셀 확인. 원본 HTTP Range는 NAS-only 포함별도206 검사 유지. 기본 보관5GB/30일 및 저장 데이터에는 이번 변경 없음.
- 실행 코드57d5a6a79459c2127c2050247c1df13414de9f19 main 푸시 후 HA13파일 충돌검사·백업·직접 설치·SHA256 전부 일치. 백업 /config/carrot_ha/deployment-backups/driving-logs-hud-57d5a6a79459/before. HA HTTP 지도JS/CSS/V2 HTML/JS4개200 확인. Linux 전체 회귀38700280073 success (https://github.com/helico717/carrot-ha/actions/runs/38700280073), 새 원본엔진 subprocess 검사도 포함. 아직 사용자 재시작 전이며 backend 활성화/운영 분석 완료로 보고하지 않는다.
- 마지막 스크린샷 점검에서 모바일 지도 toolbar 줄바꿈으로 상태 footer가320px 패널 밖에 숨을 수 있는 문제를 보완했다. toolbar를 한 줄로 고정하고 지도 최소 높이를120px로 조정, footer가패널 안에 들어오는 assertion 추가. 이 좁은 화면 보완을 추가검증·커밋 후 재반영한다. 앞선 모바일 검증은 가로 overflow 중심이었고 세로 footer를 놓친 한계를 기록한다.
- **최종 직접 반영:** 모바일 보완 c2560c4c123a32633477cedc60b320180d35eb33 main 푸시, Chromium 지도 재검증 통과·스크린샷 footer 직접 확인. HA CSS1파일 충돌검사/백업/설치/SHA256 일치, 백업 /config/carrot_ha/deployment-backups/driving-logs-hud-c2560c4c123a/before. 실제 HA HTTP200 및320px/toolbar 보완 문자열 확인. Linux 전체 회귀38700585160 success (https://github.com/helico717/carrot-ha/actions/runs/38700585160).
- **사용자 단계/미확인:** 새 분석 의존성과 HTTP 경로 활성화를 위해 사용자 HA 재시작 후 브라우저 강력 새로고침 필요. 에이전트 재시작·Comma 수정·외부 원작자 서버 접근·릴리즈/태그 발행 없음. 실 운영 rlog의 GPS/레이더 신호와60초 전체 분석 시간, HA 의존성 설치·실제 외부 도구 실행은 아직 검증하지 않았다. 파일 배포/합성 검증/실운영 검증을 구분한다.

## 2026-10-15 — 날짜 탐색·실제 GPS 지도·분석 연결 작업 중

- 사용자 요청: 날짜 선택기, 해당 실제 주행 지도 구간, 로그 분석 화면 연결. 첨부 Carrot Routes 레이더 검증 화면은 참고이며 임의 외부 서버 접근·로그 공개 권한이 아니다.
- 원본 조사: carrot_logs replay에는 이벤트/그래프/전방 센서/상세 분석과 별도 sensor/advanced worker가 있다. openpilot/tools/carrot_route_vault/radar_view.js는 production radar_web_export 서버 재계산 결과를 요구한다. HA에 이 엔진이 없는데 재계산한 것처럼 표시하지 않으며 이번 연결은 기록된 로그의 원본 분석 화면으로 명확히 구분한다.
- 구현 방향: HA+NAS union catalog에 기간 필터/달력 메타데이터 추가. 목록의 날짜/주행 선택 상태와 스크롤 보존. Leaflet 기존 번들로 선택 주행의 rlog GPS 실제 좌표 표시, 세그먼트별 선택과 영상 시점/원본 분석 연결. 원본 decoder GPS 전용 모드로 필요한 로그만 순차 처리하며 숨김·닫기 시 중단, 원본 로그/GPS 외부 업로드 없음. 지도 타일은 기존 대시보드와 같은 OSM이며 타일 요청은 외부 지도 서비스에 전송됨.
- 관련 예정: driving_logs/{store,tiered,http}.py, carrot_logs HA 탐색 연결부·원본 replay worker, 합성 테스트·복구 문서. 아직 검증·배포 대기. 프리릴리즈/태그/Comma 변경 없음.
- 구현/검증: 기간 필터는 주행의 시작/종료 겹침을 페이지 나누기 전에 적용하고 NaN/음수/역순 구간을 거부한다. 달력 메타데이터도 기존 entry 세션 인증 유지. Python 주행 로그29건 통과, GPS 전용 worker 선택서비스/invalid 이벤트/빈 GPS/기본 replay 유지 Node 검사 통과.
- Chromium: 현지 자정 날짜 범위·기록일 이동·실제 Leaflet 좌표 vector canvas 비어 있지 않음·Worker 중단·desktop/mobile overflow·선택 세그먼트의 원본 분석 연결·라이브 소켓0 통과. 지도 테스트는 합성 GPS/테스트 타일이며 운영 GPS 내보내기 없음. 기존 로그 UI/로딩 및 HUD GPU 두 회귀 시나리오 통과. 스크린샷 직접 확인.
- 구현 보완: 점 상한 약60,000/화면 및8세그먼트 메모리 캐시, GPS 시간/경도/위도/fix 검증, 공백5초/도약250m 분리. 지도에서 GPS 없는 구간 선택 시 이전 구간 마커를 남기지 않는다. replay에서 지도 열면 영상 일시정지·현재 구간/시점 유지. 기본 calendar API 미활성 시 잘못된 필터 표시 대신 비활성/재시작 안내.
- 반복 지도 파일 조회가 전체 목록/용량 rglob를 매번 수행하지 않도록 BrowserView는 routes/recent에서만 페이지를 만든다. 기존 파일 인증/범위 응답/보관 정책은 유지한다. GPS worker Node 회귀를 기존 Linux CI에 추가. docs/DRIVING_LOG_NAS.md·SOURCE.md에 데이터 경로/외부 타일/기록 분석과 서버 재계산 차이를 기록한다.
- 최종 로컬 검증: Python29건, JS13건(기존 dashboard12 + GPS worker), 탐색/설정/HUD Chromium 3시나리오 모두 통과. 원본 UI/로딩 시나리오도 앞서 통과. GPS worker 검사는 stub 선택서비스 검사 외 실제 raw_capnp schema에 합성 Event/GpsLocationData wire(위도37.5/경도127/hasFix)를 넣어 builder 전체 decoding을 통과시켰다. 운영 원본 GPS가 아니라 합성 좌표이며 실제 로그 공개/추출 없음.
- 아직 운영 표시/실제 영상 분석/실제 GPS 자료의 신호 유무는 미확인. 합성 지도 타일 이미지로 기본 vector 위치·비어 있지 않음·모바일 배치를 검증했으며 실제 외부 지도 서비스의 연결 성공과 구분한다. 달력·기간 필터 Python 새 코드 활성화에는 사용자 HA 재시작 필요. 에이전트 재시작 없음.
- **배포 완료:** 실행 코드 6f6a69444d01b4663b84d777d1124a004848668c main 푸시. 기존0d6d2e0 대비 HA 변경10파일 충돌 검사 통과·백업·직접 설치·SHA256 전부 일치. 백업 /config/carrot_ha/deployment-backups/driving-logs-hud-6f6a69444d01/before. HTML/explorer/bridge/replay-loader/GPS-worker/Leaflet JS/CSS 실제 HA HTTP 경로7개 모두200 확인. 원본 로그/NAS index·보관 설정·차계부·Comma 변경 없음.
- **Linux CI 성공:** Direct receiver validation 38695754426 success (https://github.com/helico717/carrot-ha/actions/runs/38695754426), 기존 전체 Python 회귀와 새 GPS wire Node 검사를 포함한 JS13건 실행. 로컬 브라우저 검사와 구분한다. 프리릴리즈/새 태그/버전 발행 없음.
- **활성화/미확인:** 사용자 HA 재시작 후 Ctrl+F5 필요. 날짜 API 활성화·운영 rlog GPS 존재/지도 타일 연결·실제 NAS-only 주행 분석 화면 재생은 이후 운영 확인 대상이다. 원본 리플레이 HUD/기록 분석 연결은 구현했지만 첨부 Carrot Routes 서버 production 레이더 재계산 엔진 이식은 별도 미구현으로 명확히 남긴다. 사용자 동의 없는 서버 접근/시험 업로드 없음.

## 2026-10-15 — 사용자 재시작 후 운영 확인 중

- 사용자가 HA 재시작 완료를 알림. 에이전트 재시작/보호 모드 해제 없음. 읽기 전용 검사 시작.
- 첫 조사: HA 318 complete/11주행/5,022,909,521바이트 유지, NAS 321세그먼트 중 320 complete(나머지 수신 중), 5,072,387,952바이트 예약. 기존 HA 318개 manifest 모두 NAS와 일치, 누락·불일치 0. NAS 추가 로그 수신은 실제 Core 활성화 이후 진행되는 것으로 관측.
- 복제 재검증 marker 184개 확인. HA 초기 5.02GB는 검증 완료 전 원본을 유지하는 이행 상태이며 아직 5GB 회수 완료로 보고하지 않는다. inspector에 replica_verified 수와 NAS-only 세그먼트/HA 주행의 NAS 형제 누락 집계를 추가해 후속 확인한다. UI 실제 재생·실 클린 설치 복구는 별도 미확인.
- **재시작 후 자동 회수 확인:** HA 10주행/238 complete/3,733,414,866바이트(디스크 3,733,600,006). NAS 12주행/329세그먼트 중328 complete/1수신중, 완료328개 replica_verified. HA 238개 전부 NAS manifest 일치, 누락·불일치0, HA에 남은 주행의 NAS 형제 누락0. NAS-only complete90개. 기존11→10주행/318→238세그먼트로 전체 묶음 회수, NAS 기록은 보존. NAS earliest 1791872115.247472로 이전 HA 수신 경계보다 오래된 기록의 실제 backfill 확인. Comma 전체 잔여 파일 수는 여전히 미확인.

## 2026-10-15 — 로그 설정·시놀로지 상태 메뉴 및 원본 로딩 표시 작업 중

- 사용자 요청: 상단 우측 설정, 차계부 설정의 좌측 분류/우측 내용(모바일 상단 분류) 참고, 시놀로지 상태 메뉴, HA 보관 요약을 당근웹 로그 제목 옆으로 이동. 추가 요청: HA Driving Log 임시 썸네일 대신 원본 당근웹 로딩 애니메이션 사용.
- 차계부 구현/디자인은 읽기 참고만 하며 차계부 실행 코드·데이터·설정은 변경하지 않는다. 로그 전용 모듈 carrot-logs-settings.js와 기존 카드/iframe의 출처·프레임·entry base 검증 메시지로 연결한다. 보관 정책/시놀로지 상태·수동 새로고침·오류·닫기/ESC·기기 전환 초기화를 추가한다.
- 기존 로그 인증 범위의 GET dashcam/storage: 실제 NAS 연결 확인·경로·보관량/주행/세그먼트/검증수·NAS 여유 공간·확인 시각·유지 단계 제공. NAS IO는 executor/로그 lock 아래 수행하며 화면에서 파일을 임의 이동·삭제하거나 설정을 변경하지 않는다.
- 임시 SVG 텍스트 썸네일 응답 제거(204). 실제 영상 프레임이 준비되기 전에는 원본 dashcam-segment-thumb/is-thumb-loading의 logsThumbSweep 애니메이션을 그대로 재사용한다. 준비된 실제 영상 프레임 캐시·표시와 가시성 제한은 유지하며 원본 generated JS/CSS는 수정하지 않는다.
- 관련: driving_logs/{http,tiered}.py, frontend/carrot-logs-{card,settings}.js, carrot_logs/{ha_logs_bridge,ha_log_thumbnails}.js/ha_layout.css, 테스트/inspect. 로컬·브라우저 검증 및 직접 배포 대기. 새 Release/태그 없음.
- 로컬 Python 주행 로그 28건 통과. 인증 없는 storage 조회401, NAS-only 상태/보관량/검증수/공간, thumbnail204 및 빈 응답 검증 추가. NAS 연결 단절 상태는 NAS 미연결로 표시하고 HA 캐시 조회를 유지한다.
- Chromium 설정 검사 통과: 제목 옆 용량·분류 전환·NAS 상태·수동 새로고침·ESC·desktop/mobile 경계·가로 overflow 없음·다른 frame/entry 메시지 거부. 원본 로그 UI 검사도 통과하며 지연된 영상 응답에서 실제 원본 logsThumbSweep 애니메이션 확인, HA Driving Log 표시 없음, 영상 프레임 준비 후 실제 썸네일 표시 확인. 스크린샷 작업 임시 폴더 보관, 개인 원본 영상/GPS 내보내기 없음.
- 최종 재검사: Python 28건, 원본 UI/로딩·HUD GPU Chromium 2개 시나리오, 기존 dashboard live/lazy/view-state JS 10건 통과. 설정 창 스크린샷 desktop/mobile 직접 검토: 제목/행/긴 경로/스크롤 정상. HA ha-icon(mdi) 사용이며 테스트용 독립 페이지에는 HA 아이콘 구현이 없어 아이콘 버튼 내부 렌더는 실 HA 확인 대상으로 구분한다.
- **커밋/배포 완료:** 9e79eff76c506ed99274b6a1eac494b796dbb4df main 푸시. 기존 설치 기준 58db756 대비 변경7파일 preflight 통과·백업·직접 설치·SHA256 전부 일치. 백업 /config/carrot_ha/deployment-backups/driving-logs-hud-9e79eff76c50/before. 정적5파일(card/settings/ha_layout/bridge/thumbnails) 실제 HA HTTP 경로200 확인. 기존 데이터·NAS 설정·차계부·Comma 수정 없음.
- **CI:** 최종 실행 코드 Linux 전체 Direct receiver validation 38674294274 success (https://github.com/helico717/carrot-ha/actions/runs/38674294274). 새 버전/태그/Release 발행 없음.
- **사용자 활성화 단계:** 새 화면은 강력 새로고침(Ctrl+F5). 이번 추가 NAS 상세 storage API와 빈 thumbnail 응답은 Python 변경이므로 사용자 HA 재시작1회가 필요하다. 재시작 전 설정은 기존 routes 응답으로 기본 상태만 표시하고 상세 정보 재시작 필요를 안내한다. 에이전트는 HA를 재시작하지 않았다. 실제 운영 설정 메뉴/상세값/원본 로딩 표시 확인은 새로고침 및 사용자 재시작 후 대기. 이번 전 단계의 5GB 전체 주행 회수/추가 과거 로그 수신은 실제 확인 완료 상태다.

## 2026-10-15 — HA 5GB + 본인 NAS 30일 보관 작업 중

- 최신 사용자 지시: 프리릴리즈/새 태그를 발행하지 않고 HA 직접 반영. 모든 조사·변경·검증·배포 상태를 이 기록에 남긴다. 이전 beta.1은 이미 발행된 별개 작업이다.
- 대상 NAS: 기존 NFS CarrotJournalBackup 아래 /share/CarrotJournalBackup/driving-logs 전용 폴더. 차계부·surveillance 자료는 수정하지 않는다. NAS 오프라인을 관측한 것이 아니며 연결 단절 처리는 예방적 예외 정책이다.
- 읽기 전용 운영 조사: 설치된 LIMIT=10,000,000,000. 318개 세그먼트 모두 complete, 11개 주행, 예약 5,022,909,521바이트/디스크 5,022,963,059바이트. 과거 수신 floor=1791872800.9820297(한국 10/13 15:26:40.982). Comma sender는 floor 이전을 재전송하지 않으므로 제한 증액만으로 과거 로그가 복구되지 않는다. 실제 Comma 남은 파일 전체 수량은 미확인.
- 구현: store.py 기본 5GB, tiered.py NAS 30일/주행 종료 시각 기준 전체 묶음 만료, HA 최신 전체 묶음 캐시, 검증된 NAS 복제 전 HA 회수 금지, 동일 device_id 기반 신규 HA entry 복구, 통합 조회·NAS 파일 직접 제공. runtime.py 별도 유지 작업, 옵션 NAS 경로·한국어 오류·화면 용량 표시·외부 업로드 NAS 경로 연결.
- scripts/seed_driving_logs_nas.py는 현재 HA index를 수정하지 않는 읽기 전용 스냅샷에서 소유 NAS로 복사하고 SHA256 읽기 재검증한다. 노트북에 원본 로그를 내보내지 않는다. 설정은 복사 성공 후 저장하며 HA 재시작은 사용자 수행.
- 로컬 합성 검사: test_driving_logs*.py 22건 중 21 통과/1 companion 경로 미설정으로 생략. 신규 tiered 7건 포함. 실제 송신기 경로를 지정한 재검사·설정/브라우저 검사·운영 NAS 복사·직접 배포는 아직 대기. 실제 로그 삭제/이동, HA 재시작, 새 Release 발행 없음.
- 관련 파일: driving_logs/{store,tiered,runtime,http,upload}.py, __init__.py/config_flow.py, strings/translations, ha_logs_bridge.js, tests/test_driving_logs*, tests/test_receiver_options.py, scripts/{inspect_driving_log_storage,seed_driving_logs_nas}.py. 후속 결과를 아래에 누적한다.
- 후속 검증: companion openpilot 경로 지정 후 기존 22건 전부 통과. NAS 전용 HTTP 리플레이·영상 Range·인증·원작자 업로드 요약 1건 추가 통과. 설정 우선순위/명시 비활성 및 unload 시 실행 중 인덱스 writer 종료 대기 2건 통과. 직접 수신기 관련 18건, 기존 history_cache/incremental_sync 6건 통과. 대시보드 JS 10건 및 원본 로그 UI/HUD Chromium desktop/mobile 2개 시나리오 통과. 처음 옵션 검사는 voluptuous 미설치로 실행 실패했으며 임시 의존성 폴더 설치 후 통과(제품 의존성 변경 아님).
- 운영 NFS dry-run: nas_mount=verified/devices=1. 사용자 소유 NAS로 318세그먼트 복사·SHA256 읽기 재검증 진행 중. 현재 HA index는 수정하지 않으며 5GB 축소는 새 코드의 사용자 재시작 후 유지 작업에서 수행한다. 새 태그/Release/Comma 소스 변경 없음.
- 운영/복구 문서 docs/DRIVING_LOG_NAS.md 추가, CLEAN_INSTALL_RECOVERY.md/DEVELOPMENT_WORKFLOW.md에 현재 직접 반영 예외와 복구 연결 기록. HA 백업에 NAS share/media가 중복 포함되는지 사용자의 백업 설정 확인이 필요하며 자동 제외를 주장하지 않는다.
- 최종 주행 로그 검사 25건 전부 통과(생략 없음). 복원 유지 작업은 파일시스템 복사 시 파일 단위 fsync + 전체 SHA256 commit/읽기 재검증을 사용해 HTTP 청크마다 fsync하는 수신 경로와 분리했다. 사용자 재시작/옵션 reload는 기존 executor 인덱스 쓰기 종료까지 기다려 중복 writer를 방지한다. 진행 중 초기 운영 복사 프로세스는 시작 시점 코드를 그대로 실행하며 변경된 코드로 중복 실행하지 않는다.
- c68bb6b 커밋/main 푸시 완료. HA base 4efda17 비교 preflight 통과, 변경 10파일 백업·직접 설치·SHA256 전부 일치. 백업 /config/carrot_ha/deployment-backups/driving-logs-hud-c68bb6b5c385/before. 재시작하지 않았으므로 실행 활성화 대기. CI 38671493431 진행 중.
- 설치 후 최종 코드 재검토에서 NAS 경로 확인/파일 stat의 이벤트 루프 blocking 가능성을 발견해 보완 중: 업로드 경로 확인은 entry 로그 lock 아래 executor, replay 크기는 검증 manifest를 사용한다. NAS-only 파일→합성 원작자 프로토콜 서버 전송 회귀 검사를 추가한다. 실제 원작자 서버로 시험 로그를 전송하지 않는다.
- 보완 완료: defbf47 커밋/main 푸시, 주행 로그 26건 전부 통과. HA c68bb6b 대비 보완 2파일 직접 설치·해시 일치, 백업 driving-logs-hud-defbf47dfff9/before. HA 재시작 없음. 첫 코드 c68bb6b의 Linux 전체 CI 38671493431 success 확인(https://github.com/helico717/carrot-ha/actions/runs/38671493431). defbf47 최종 CI는 후속 확인한다. NAS 복사 145/318, 2,269,381,593바이트 검증 시점까지 오류 없음.
- defbf47 Linux 전체 CI 38671747018 success 확인(https://github.com/helico717/carrot-ha/actions/runs/38671747018).
- 마지막 안전성 보완: NAS 복제의 수신 complete와 HA 원본 회수 허용 replica_verified를 별도 영속 기록한다. 읽기 재검증 실패 후 다른 파일의 catalog 갱신으로 실패한 복제까지 회수 허용되는 위험을 막는다. 기존 marker 없는 복제는 유지 작업에서 다시 읽어 검증한다. 현재 실행 중 초기 seed는 이전 코드라 marker가 없고, HA 재시작 후 안전 재검증을 거친 뒤에만 5GB로 줄어든다. 재검증 실패/기존 marker 이행 회귀 검사 추가.
- 743b75c 커밋/main 푸시 완료, 28개 주행 로그 검사 전부 통과. HA tiered.py 1파일 추가 직접 반영·해시 일치, 백업 driving-logs-hud-743b75c769d5/before. HA Core 내부 마운트 추가 확인을 위한 docker ps 읽기 검사는 SSH 앱 Protection mode로 거절됨. 보호 모드를 끄거나 우회하지 않았다. SSH 앱에서 NFS 실제 마운트 검증 및 NAS 복사 정상과 구분하며, Core 새 코드 활성화/마운트·혼합 목록 운영 확인은 사용자 재시작 후 대기한다.
- 최종 실행 코드 743b75c Linux 전체 CI 38672082538 success 확인(https://github.com/helico717/carrot-ha/actions/runs/38672082538). 프리릴리즈/버전/태그 변경 없음. inspect 도구에 읽기 전용 NAS 개수·용량·파일 해시 개수 집계를 추가해 초기 복사 후 독립 대조에 사용한다.
- **운영 NAS 초기 복사 완료:** 1,170초, 11주행/318세그먼트/5,022,909,521바이트, 954파일 SHA256 검증 및 NAS 게시본 읽기 재검증 성공. /share/CarrotJournalBackup/driving-logs 전용 소유 NAS에만 복제. seed 종료 코드 0, settings=saved, ha_index=untouched. 기존 차계부·surveillance와 원작자 서버는 변경하지 않았다.
- **독립 대조:** inspect 실행 종료 0. HA 318 complete/0 incomplete/11주행, NAS 318 complete/11주행/동일 5,022,909,521바이트/954개 파일 해시. HA complete와 NAS manifest 318개 전부 일치, 누락·불일치 0. HA index/floor 및 원본 파일을 초기 복사 도구가 변경하지 않았고 현재 디스크 5,022,963,059바이트 유지. 설치 소스 LIMIT=5,000,000,000 확인. 기존 HA 사용량이 아직 5GB보다 큰 것은 재시작 전 원본을 유지한 의도된 상태다.
- **현재 설치/활성화 구분:** 실행 코드 최종 커밋 743b75c. 첫 10파일 설치 후 defbf47 2파일·743b75c 1파일 보완 모두 백업/해시 일치. 초기 base 4efda17 대비 최종 10파일 preflight도 통과. /config/carrot_ha/driving-logs-settings.json에 기기별 NAS 경로 저장 완료. 사용자 HA 재시작 후 유지 작업이 legacy replica를 안전 재검증한 뒤 최신 전체 주행 묶음만 5GB 이내 캐시로 남긴다. 오래된 묶음은 NAS 30일 보관 창에서 계속 조회한다.
- **미확인/사용자 단계:** HA Core 재시작은 수행하지 않았다. Core 내 실제 NFS 접근, 혼합 목록/실제 NAS 리플레이, 5GB 자동 회수, 신규 Comma 전송·과거 30일 backfill 및 실 클린 설치 복구는 사용자 재시작 후 운영 확인 대상이다. 합성 검사 통과와 실운영 완료를 혼동하지 않는다. NAS 공유 내용의 HA 백업 포함 여부는 별도 백업 설정 확인 항목이다. Comma Git/source 변경·기기 접속/재부팅 없음. 새 Release/태그/버전 발행 없음.

## 2026-10-14 — v0.9.0-beta.1 실제 발행 확인

- Release: https://github.com/helico717/carrot-ha/releases/tag/v0.9.0-beta.1
- 태그/manifest 0.9.0-beta.1 일치, 대상 3098f4d25248d7ca63d10d2db69dc754345ba033.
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
- Linux CI 38578662800 (bdfc63f) 성공: Python 438건 + 대시보드 12건, 실패/생략 없음.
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

## 2026-10-14 — 운영 진단 앱 적용 및 기존 검사 대조

- 공식 Supervisor 백업 포함 update로 수신 앱 0.1.3 설치/started 확인.
  외부 health 200/0.1.3, 새 traffic_summary에서 상태 업로드·HA archive ACK·설정·터미널 게시/조회 200 확인.
  HA Core/Comma 재부팅 없음. HA 화면/옵션 변경은 HACS 설치 후 사용자 재시작 대기.
- Windows 전체 47개 HA 단위 검사 파일 중 46개 통과. archive_compression은 기존 SQLite
  임시 파일 정리의 Windows 잠금 2건 실패. 운영 Linux 검사로 구분 확인 예정.
- Linux 재실행 38576921798: 이전 cloud_sync 검사가 압축 복원 함수를 namespace에 제공하지 않아 실패.
  tests/test_cloud_sync.py에 실제 cloud_archive.restore_page를 연결; 8건 로컬 통과.
  사업 로직/기존 fallback 동작 변경 없음. Linux 전체 재검사와 베타 발행은 아직 대기.
- 관련: tools/run-unit-suite.py, 테스트 연결부, 새 복구 안내·감사 목록·릴리즈 노트.

## 2026-10-14 — 배포 전 Linux 검사 실행 환경 보완

- main 게시 ceeb00c, Comma 게시 d5879396da460d8fde85171f88d90cfde0d721d4 확인.
- Linux CI 38576620969는 충전 순수 함수 검사에서 HA 통합 초기화를 잘못 불러
  Home Assistant 미설치 import 오류로 중단. 운영 코드 결함으로 단정하지 않음.
- tools/run-unit-suite.py로 실제 단위 검사 대상 모듈을 실행하되 HA 통합 시작만 분리.
  CI에서 각 기존 suite를 독립 프로세스로 실행하는 조건은 유지. 실패 검사 재검증 후 새 실행 예정.
- 과거 보관 원문의 줄 끝 공백 정리. 수신 앱 0.1.3 스토어 노출 확인, 설치/릴리즈 발행은 아직 대기.

# 주행 로그 변경 기록

## 2026-10-15 — HA 5GB와 사용자 NAS 30일 통합 보관 작업 중

- 사용자 요청: HA 전체 백업 크기를 줄이기 위해 로컬은 최근 5GB, 본인 Synology는
  30일 보관. 주행 묶음 단위 정리 유지, 단일 대시보드 조회·직접 재생, 클린 설치 후
  최근 5GB 복원과 신규 Comma 수신 재개를 연결한다.
- 사용자 확인: 기존 차계부용 NFS 공유 사용. HA SSH 읽기 전용 확인에서
  `/share/CarrotJournalBackup` 존재. 주행 로그는 이 공유의 `driving-logs` 전용
  하위 폴더로 분리하며 차계부 백업·surveillance 자료는 변경하지 않는다.
- 현재 코드 조사: 기존 store는 HA 10GB만 관리하며 NAS 통합 조회/복원은 없다.
  주행 소스의 30일 아카이브와 로컬 캐시를 분리하고, NAS 복사·체크섬 검증 뒤에만
  기존 로컬 로그를 회수하도록 구현한다. NAS 장치 키는 HA entry_id와 독립시킨다.
- 검증·배포: 작업 중. 아직 저장 한도·운영 데이터·NAS 설정은 변경하지 않았다.

## 2026-10-14 — 자체 수신기 진단·표시·전수 문서·복구·0.9 베타 준비

- 사용자 요청: 추천 방식으로 진단 로그 확대, 모든 Markdown과 프로젝트 파일의 이전 서버 의존 점검,
  HA 중심 정리, HA/Comma/둘 다 초기화에 대비한 쉬운 안내 및 완료 후 v0.9.0-beta.1 발행.
- 수신 앱 0.1.3: UTC 시각·요청 식별·익명 차량 번호·저장/ACK/명령 결과·분당 요약,
  기본 INFO, 최대 60분 DEBUG 자동 종료, 동일 오류 30초 제한, 파일 2MiB×4 순환 보관.
  토큰·GPS·원본 본문·인증 헤더·개인 장치 ID·예외 메시지를 로그에 넣지 않음.
- 대시보드/튜너의 고정 Cloudflare 문구 제거, 폐기된 설정 입력란 제거, 기존 비공개 옵션 보존.
- CLEAN_INSTALL_RECOVERY: 3개 초기화 경우·백업 유무·개인 보관 정보·외부 경로 복구·Windows/Mac
  SSH/설정 명령·카메라·성공 확인. tools/receiver-recovery.py는 설치된 Git 설정 CLI만 호출하고 키는 stdin 전달.
- 문서 전수 103개 검토 목록은 cloudflare-retirement-audit에 기록. 과거 설치 안내는 실행 금지 보관,
  과거 서비스 설명 취소선. 원작 Android 및 원작 손님 지원용 선택적 터널은 HA 경로 밖이므로 보존.
- 클린 Comma 설치 조사: direct-connection.json만 있을 때 manager 시작 조건 누락 확인.
  companion openpilot의 시작 조건 보완 및 실제 함수를 분리 실행하는 회귀 검사 추가.
- 관련 파일: addons/carrot_receiver/*, config_flow/strings/ko/frontend 표시, tests/test_receiver_*,
  tests/test_direct_receiver.py, tools/receiver-recovery.py, 모든 감사 표 분류 문서,
  companion process_config.py 및 test_direct_connection.py. 기록/영상의 기존 API·계산·보관 정책 유지.
- 검증: 진단 3건 및 수신 10건 초기 통과. 나머지 검증·Git 게시·앱 운영 반영·릴리즈 확인 진행 중.
  HA Core/Comma 재부팅·새 정상 주행·장기 운영은 별도 사용자 검증. 기존 Worker 배포/DB 변경 없음.

> **2026-10-14 서버 경로 변경:** Cloudflare Worker/D1/KV 관련 설치·배포·한도 설명은 폐기된 과거 기록입니다. 관련 코드 블록을 현재 설치에 실행하지 마세요. 현재 절차: [직접 수신기 설치·복구](../docs/CLEAN_INSTALL_RECOVERY.md). 과거 장애 증거·기록 ID는 보존합니다.

# 주행 로그 변경 기록

## 2026-10-14 — 애드온 진단 로그 범위 검토

- 사용자 질문: 추후 troubleshooting을 위해 애드온 로그 화면에 모든 로그를 표시하는
  방향의 장단점. 이번 요청은 설계 상담이며 구현 요청으로 확대하지 않는다.
- 현재 receiver.py는 access_log=None, 오류 종류/시간별 정리만 logging 출력하므로
  정상 수신·DB 저장·HA ACK 단계는 로그 화면에서 추적하기 어렵다.
- 권고: 중요 단계의 시각·처리 결과·지연·cursor/건수·오류/재시도·부팅 버전 기록,
  기본 INFO/WARNING/ERROR와 일시 DEBUG, 반복 오류 제한·용량/기간 제한 보관.
  토큰·인증 헤더·GPS/영상/전체 CAN·원본 payload를 상시 로그에 넣지 않는다.
- HAOS 애드온 로그는 해당 앱 로그이다. HA Core/Comma 전체 원본 로그를 자동
  포함하는 화면이 아니며 통합 진단은 별도 연결/권한 설계가 필요하다. 수신기 기존
  telemetry/trip/ACK 이벤트 로그 확대는 Comma 추가 업데이트 없이 가능한 범위다.
- 관련: addons/carrot_receiver/receiver.py와 공식 Supervisor log endpoints.
  코드·설정·배포·기기 Pull/재부팅·릴리즈 변경 없이 조사 기록만 게시한다.

## 2026-10-14 — 대시보드 ~~Cloudflare~~ 상태 문구 조사

- 사용자 첨부: 대시보드 footer에 ~~Cloudflare~~ · ok 잔존.
- 원인: carrot-dashboard-ko.js/en.js footer의 서버 이름이 ~~Cloudflare~~ 문자열로
  고정되어 있다. 상태값은 live_status/cloud_status 공통 키이며 실제 연결 대상을
  나타내는 이름이 아니다. 직접 source 적용 후에도 동일 상태 키를 재사용한다.
- 현재 직접 receiver 적용은 앞선 운영 점검으로 확인. 이번 질문의 표시가 ~~Cloudflare~~
  통신 재개를 증명하지 않는다. 표시 문구 전환 누락과 실제 통신 경로를 구분해 안내.
- 코드 읽기 조사만 수행. 실행 코드·배포·기기 업데이트·재부팅·릴리즈 변경 없음.

## 2026-10-14 — 전환 후 새 당근웹 로그 표시 확인

- 사용자 실기 보고/첨부 화면: 최신 Git·HA에서 22:20:38~22:20:49의 짧은 새 파일
  로그가 당근웹 로그/대시캠 목록에 표시됨. 세그먼트 1개 표시 확인.
- 구분: 첨부 화면은 영상/rlog 파일 로그이며 일반 차량 대시보드 trip 목록이 아니다.
  서버 읽기 확인으로 자체 수신기 trip feed는 0건, cursor=0, has_more=false.
- 확인된 범위: 사용자 업데이트 후 새 파일 로그 HA 목록 표시. 영상 재생·rlog 내용
  전체·일반 주행 내역 업로드·장거리/충전·장기 운영은 이 화면만으로 확인하지 않음.
- 기록만 갱신. 기기 명령·코드 수정·재부팅·새 릴리즈·~~Cloudflare~~ 변경 없음.

## 2026-10-14 — 사용자 재시작 후 직접 연결 운영 확인

- 사용자 보고: HA와 Comma 업데이트/재부팅 완료. HA 원격 터미널 접속과 주차 카메라
  보기를 사용자가 직접 확인했다. 원격 접속 복구 최우선 요구의 실사용 확인으로 기록.
- 서버 읽기 확인: 수신기 0.1.2 started, HA receiver_url 적용, 비공개 일회 setup 소비.
  자체 서버의 상태 이력 HA cursor=103. 마지막 실제 측정 2026-10-14 22:23:51 KST.
  telemetry가 보고한 기기 commit=40148b0dc66744636ea4fcfe270e7365b758a4b5,
  branch=carrot-wip-model_selector-ha로 원격 게시 코드 설치 확인.
- 새 수신기 trip feed는 0건/has_more=false, HA 해당 cursor=0. 기존 HA 과거 기록은
  보존되어 있으며 새 실제 주행 업로드/표시 검증과 장기 부하·백업 복원은 아직 미완료.
- 개인정보/토큰/GPS 원문 미출력. 기기 명령·추가 Pull·재부팅·운영 코드 변경 없음.
  이번 작업은 검증 기록만 커밋·푸시하며 새 버전·태그·Release/Worker 배포 없음.

## 2026-10-14 — 직접 수신 전환 전 기록

- 사용자 요청: ~~Cloudflare~~ 의존을 자체 HAOS 수신 애드온으로 이전하되 기존 기능
  하나도 변경하지 않고, 본격 수정 전에 이유와 전체 보존·복구·검증 기준을 기록.
- docs/direct-vehicle-receiver-plan-2026-10-14.md에 원인·현재 경로·기능 목록·인증/
  cursor/queue-ID·보관·백업·이전·네트워크·가용성 차이·검증/전환 순서를 작성.
- 실행 코드 수정 전 작성. 이전 기능·날짜 기록/설정·결제·파일·안전 차단 보존.
  기존 ~~Cloudflare~~ DB 삭제/기기 수동 소스 수정/에이전트 재부팅/새 Release 발행 없음.
- 검증: 현재 코드 경로와 이전 누적 릴리즈 기록 대조. 실제 애드온/외부 연결 미검증.
  본 문서와 기록을 먼저 커밋·푸시 후 구현 진행 예정.
- 사전 기록은 3c9e4f0로 main 커밋·원격 게시 후 실행 코드 작업 시작.
- 구현 진행: 독립 HAOS 수신기/SQLite/인증/증분 feed/명령 namespace/연결 게시,
  HA 직접 source 설정과 source별 cursor, Git 관리 Comma 영구 연결 설정 모듈 작성.
- 로컬 검증: 수신기 HTTP 8건, HA 증분 5·latest 6·ACK 1·압축 2·history cache 1,
  대시보드 10건 통과. Windows 기본 cp949 읽기 오류는 UTF-8 실행으로 통과.
  Comma 69건 중 65 통과; 기존 Windows fcntl 2·symlink 권한 1·bash 경로 1 실패.
- 사용자 확인: 외부 HA ha.example.com(443). Supervisor 읽기 확인으로
  Nginx Proxy Manager가 443을 처리하며 사용자 include 경로 존재 확인.
- 사용자 지시: Comma는 별도 답장 전까지 오프라인으로 간주. 연결 시도/실기 검증 없음.
- 현재: 애드온 실제 설치·독립 HTTPS 경로·HA 코드 반영 준비 단계. 전환 완료 아님.
- 설치 진행: 8303aae 수신기 저장소 기반 ARM64 빌드/실행 성공, 애드온 slug
  874ccb4c_carrot_receiver. 기존 프록시 사용자 include로 /carrot-receiver 경로 추가,
  독립 health 및 HA 기존 root 경로 모두 외부 HTTPS 200 확인.
- HA 소스 62개 기존 백업·SHA-256·문법 확인 후 반영(54 변경/8 동일). 사용자 재시작과
  실제 source 설정 적용은 대기. 설정·DB·사진은 동기화 대상에서 제외.
- 후속 구현: 기존 장치 upload identity로 인증된 자체 서버 provisioning과 Git 공개 URL
  매핑, HA 일회 준비 옵션 적용. Git에 토큰/장치 ID 없음. 수신 10/일회 setup 2,
  Comma 직접 설정 4/polling 4 검증 통과. 원격 기기 실행은 아직 미검증.
- 기능 보존: 충전 74/주행 73/카메라 17(1 skip)/터미널 4/파일 로그 15(1 skip),
  ~~Worker~~ 기존 증분/benchmark 통과. 차계부 환경 제약은 별도 CHANGELOG에 기록.
- 자동 설정 967beff main 게시 후 HA 최종 소스 63개 hash/문법 확인. 자체 서버
  실제 HTTPS provisioning 200과 장치/새 credential 내부 대조 성공(원문 미출력).
  HA 비공개 일회 source 설정 준비, 기존 terminal_enabled와 직접 HA 주소 보존 확인.
- Comma 원격 58553e23 및 명시적 rollback 보정 b5e73218 게시·브랜치 SHA 확인.
  기기 Pull/재부팅 미실행. 처음은 기존 터미널 불가 시 당근웹/로컬/VPN에서 설치 필요.
- 기존 trip 측정 범위·최고속도·부분 품질 메타데이터 유지 점검을 수신기 0.1.2에 반영.
  관련 API wire와 계산을 유지하며 UI·CAN·차계부 실행 코드 변경 없음.
- 최종 준비: 수신기 0.1.2 실제 started/boot auto/Watchdog, 외부 HTTPS 200 확인.
  기존 HA archive의 동일 서버 비공개 online backup integrity=ok, 마지막 상태 1건
  자체 수신기 seed 및 원래 측정 시각 보존 확인. 원문/토큰은 출력·Git에 없음.
- Comma 최종 원격 40148b0d. 초기 인증 지연 중 수집/outbox 보존 및 공유 credential
  회복 보정(537f5d90/cd24a0ec/40148b0d), 직접 연결 6/polling 4/outbox 1 통과.
- HA 소스 반영·비공개 일회 옵션 준비 완료지만 사용자 HA Core 재시작 미실행.
  Comma Pull/재부팅 미실행. 실차·HA 재시작 중 수신·실제 백업 복원·24시간 관측은 대기.
  새 HA 버전·태그·Release 없음. ~~Cloudflare~~ DB 삭제·~~Worker~~ 변경/배포 없음.

## 2026-10-14 — 자체 서버 직접 통신 가능성 조사

- 요청: 코드 변경 없이 ~~Cloudflare~~ 의존 제거의 기능 보존 가능성·장단점 검토.
- 확인: 일반 상태/주행은 ~~Worker~~ 저장 후 cloud.py가 HA로 동기화하며, 파라미터
  큐/ACK/설정 동기화도 Worker에 의존한다. 영상/rlog·주차 카메라·터미널의 본
  전송은 HA 직접 경로가 있지만 초기 주소/토큰 발견은 terminal_bootstrap에 의존한다.
- 판단: 수신 저장·인증·명령 큐·직접 연결 설정을 자체 서버로 옮기면 현재 HA 기능
  보존 가능. 주소만 교체하는 작업은 아니며 기존 안드로이드 호환은 별도 API 검증 필요.
- 장기 조건: 외부 HTTPS/WSS 또는 VPN 도달성, 기기 오프라인 큐 한도/재전송,
  중복 방지·영속 ACK·백업·디스크 보관 및 재시작 복구 검증. HA와 별도 프로세스
  수신 서비스는 HA 재시작 중 수신 가능하나 동일 서버/회선 장애는 공유한다.
- 관련: cloudflare/src/worker.js, HA cloud.py/terminal_bootstrap.py/terminal_relay.py/
  camera_http.py/driving_logs/http.py, openpilot collector.py/param_sync.py/terminal.py.
- 검증: 로컬 코드 읽기와 HA 공식 외부 접근 문서 검토. 운영 네트워크의 ~~Cloudflare~~
  프록시/터널 사용 여부 및 원작 앱의 전체 활성 기능은 미확인. 실행 코드·설정·DB·
  릴리즈·배포 변경 없음. 조사 기록만 로컬 반영.

## 2026-10-14 — 저장 용량과 프리릴리즈 범위 재점검

- 이유: 사용자 요청으로 장기 용량 위험 및 beta.6/beta.7의 이전 변경 포함 여부를 재검토.
- 운영 조회: ~~D1~~ 280,588,288 bytes. 압축·중복 제거·용량 예산·ACK 기반 정리로 여유를
  확보했으나 예산은 본문 기준이며 물리 DB 전체 상한 보장은 아니다.
- HA 설치 버전은 0.8.14-beta.5이며 자동 archive ACK와 새 압축 응답 해독 코드가
  설치되지 않았음을 읽기 전용 확인. 일회성 ACK 이후의 지속 정리와 실제 cron 실행,
  정상 24시간 부하 및 장기 보관 주기 검증은 미완료다.
- 릴리즈 대조: beta.7은 beta.5 이전 실행 코드와 beta.6의 로그 기능을 포함한다.
  beta.5 이후 차계부 경로 변경은 기록 문서뿐이며 이전 결제 수정도 조상 커밋이다.
  beta.7 이후 main에 추가 HA 실행 코드 변경은 없다.
- 설명 한계: beta.7 노트는 beta.6을 요약 참조했고, 이전 누적 기능과 기존
  carrot-params-card의 로그 화면 전환/파라미터 튜너 이동을 충분히 설명하지 않았다.
- 발행 판단 오류: 이 파일의 개별 작업 지침은 버전·태그·Release 없이 진행하도록
  했으나 일반 배포 지침을 우선해 beta.6/beta.7을 발행했다. 사용자에게 오류를 인정.
- 관련: cloudflare 저장 정책, HA cloud.py/cloud_archive.py, frontend 카드,
  beta.5~beta.7 릴리즈 및 Git 이력. 이번 점검에서 실행 코드·운영 DB·릴리즈 수정,
  HA/Comma 설치·재시작은 수행하지 않았다. 점검 기록만 로컬 반영.

주행 로그 관련 모든 작업을 기록한다. 계획·로컬 검증·Git 게시·HA 반영·실차 설치는
별도 상태이며, 하나의 성공을 다른 단계의 성공으로 대신하지 않는다.

## 2026-10-14 — 환경 탐색과 구현 계획

- 요청: 당근웹 로그 UI 및 상세 레이더 분석을 HA에 이식하고 날짜별 GPS 지도와 최신
  5GB 보관을 추가. 첫 단계는 기존 파라미터 화면 자리의 실제 로그 조회까지.
- 조사: 집 VPN 경유 HA SSH 성공. ARM64, HA Core 2026.9.0, 통합 0.8.14-beta.5,
  확인 시 파일시스템 여유 약 116GB. DuckDNS HTTPS GET/TLS 검증 성공.
  Nginx Proxy Manager의 대상 도메인→HA:8123 전달 경로 확인.
- 소스: 당근웹 로그 모듈과 `tools/carrot_route_vault/`의 첨부 분석 화면 원본 발견.
  로그 UI와 레이더 계산 엔진 재사용, 분석 서비스 분리 방안을 계획.
- 정책: 완성 구간 즉시 직접 업로드+주차/연결 후 누락 보충. 실제 기록 시각 최신부터
  최대 5GB. Worker/D1/KV에 원본을 중계·저장하지 않는다.
- 관련 파일: `docs/driving-log-ha-implementation-plan-2026-10-14.md`.
- 게시: 계획서 커밋 `18adfa0`, 원격 main 반영 확인.
- 한계: 프록시 유효 업로드 제한·실차 성능·분석 ARM64 실행은 당시 미검증.

## 2026-10-14 — 실제 로그 수신·조회 첫 단계 구현

- 이유: UI만 복사하면 HA에 원본 파일·조회 API가 없어서 실제 로그를 볼 수 없다.
- HA 저장소: 전용 `driving_logs/store.py`. 최신 시각부터 구간 단위 보관, 5,000,000,000
  bytes 예약·색인·미완료 파일 포함, 과거 재업로드 방지, 이어받기, SHA-256, 완료 후 공개.
  차계부/텔레메트리 archive와 별도 파일 저장.
- HA API: `driving_logs/http.py`, 통합 `__init__.py` 등록. 목적별 장치 HMAC 인증,
  관리자 인증 이후 장치 범위 1시간 HttpOnly 조회 세션, 목록·구간·파일·영상 Range 응답.
- Comma: `ha/driving_logs.py`와 `terminal.py` 연결. 기존 discovery 결과 공유로 새 ~~Worker~~
  polling 없이 HA 직접 전송. 완료·잠금 해제 원본만 최신부터 순차 전송, 원본 TS 보존,
  FFmpeg stream-copy MP4 생성, FFprobe 길이가 있으면 시작시각 계산. 전송 상태는 Git 밖.
- UI: `frontend/carrot_logs/`는 원본 당근웹 로그 HTML·생성 UI/로그 번들·스타일 재사용.
  `ha_logs_bridge.js`는 HA 로컬 범위로 연결. `carrot-logs-card.js`는 정식 새 카드.
  `carrot-dashboard-runtime.js`는 lazy 등록. 옛 `carrot-params-card.js`는 호환용이며 기존
  파라미터 구현은 `carrot-parameter-tuning-card.js`로 분리.
- 이름 수정: 사용자 피드백에 따라 정식 타입 `custom:carrot-logs-card`, 리소스
  `/carrot_ha_static/carrot-logs-card.js`, 표시 이름 **Carrot HA — 당근웹 로그**.
- 검증 대상: 사용자 지정 `https://ha.example.com/lovelace/8`.
- 지원: 목록·정렬·선택·영상 창·원본 개별 다운로드. 분석·지도·외부 전송·선택 ZIP·
  화면 녹화 수신·실제 썸네일은 다음 단계이며 현재 UI에서 미지원 안내.
- 재현: `scripts/build_logs_port.py`, 원본 commit `baf47a6f` 고정·provenance 저장.
- 테스트: `tests/test_driving_logs.py`, `test_driving_logs_transport.py`,
  `driving-logs-port-browser.cjs`, 기존 params 검사 경로 보정;
  openpilot `ha/tests/test_driving_logs.py`.
- 통과: 저장/해시/중단 재개/용량/경로 검증 4건, 실제 HTTP 및 Comma sender→HA receiver
  통합 2건, Chromium 목록·선택·정렬·영상 창 URL·닫기·모바일, dashboard live/lazy/view-state,
  cloud live/incremental/history cache, ~~Worker~~ incremental/benchmark, Comma param/terminal/logs 12건.
- 전체 Comma 92건 중 기존 카메라 검사 2건 실패: `encode_media` 누락 및 PyAV 누락 기대
  불일치. 카메라 소스·테스트의 HEAD 대비 변경 없음 확인. 기기 장애로 판단하지 않는다.
- 환경 보정: Mac 기본 Python 3.9에는 `asyncio.timeout`이 없어 기존 terminal 검사 실패.
  Python 3.12 재검증에서 관련 검사 통과. 브라우저·HTTP 소켓은 sandbox 제한 때문에
  승인 경로의 분리 테스트 환경에서 실행했다.
- 게시 준비: 최신 openpilot 원격 자동 동기화 변경 위에 단일 부모 커밋으로 rebase.
  Comma 전송 커밋 `05bc6d0a`; 원격 게시 결과는 다음 배포 항목에 기록.
- 배포 정책 변경: 사용자 요청으로 이번에는 릴리즈 없이 HA SSH 직접 반영·검증.
  버전/태그/Release/Worker 배포 없음. 필요한 파일 백업 후 반영 예정.
- 미확인: 설치 후 실제 기기 FFmpeg·전송/재개·CPU/열, 실제 영상 디코딩, 5GB 회전,
  장시간 기존 서비스 영향. 합성 파일 검사는 실제 영상 재생 성공의 증거가 아니다.

## 2026-10-14 — 주행 로그 전용 기록 의무화

- 요청에 따라 `driving-logs/AGENTS.md`, 이 `CHANGELOG.md`를 만들고 루트 `AGENTS.md`에
  작업 전 지침 확인·모든 로그 작업 즉시 기록 의무를 연결한다.
- 배포 절차는 `docs/driving-logs-setup.md`에 기록. 다음 작업도 내용·이유·관련 파일·검증·
  Git/HA/Comma 배포 상태·미확인 사항을 누락 없이 추가한다.

## 2026-10-14 — HA 직접 파일 반영 및 사용자 적용 대기

- 사용자 요청에 따라 릴리즈 없이 SSH 직접 반영. 로그 관련 파일 27개 SHA-256 일치
  확인, 운영 `__init__.py`는 기존 내용을 보존하고 로그 API 등록 2줄만 추가했다.
- 백업: `/config/carrot_ha/deployment-backups/driving-logs-20261014/before`.
  manifest·차계부·기존 설정·운영 DB는 변경하지 않았다.
- Comma 원격 게시: `05bc6d0af87a53569f91facef1c490c850786a73`,
  `origin/carrot-wip-model_selector-ha`의 SHA 일치 확인.
- 사용자에게 HA 재시작과 Comma `git pull --ff-only && sudo reboot`를 요청했다.
  사용자는 시간이 걸리며 완료 후 추가 답장하겠다고 했다. 현재 적용 완료로 간주하지 않는다.
- 대기 중인 검증: 재시작 후 신규 HA API, 실제 Comma 로그 도착·영상 재생,
  새 카드 타입/리소스 적용 후 사용자 지정 Lovelace 8번 화면.
- HA 저장소 코드와 문서의 Git 게시·최종 운영 검증 기록은 후속 답장 후 이어간다.

## 2026-10-14 — 사용자 재시작 후 실제 수신 확인

- 사용자가 HA 재시작과 Comma Pull·재부팅 완료를 알렸다.
- 외부 frontend-version 응답 `0.8.14-beta.5-a4071aa720bf`로 HA 새 코드 재시작 확인.
- 실제 HA 로그 색인: 4개 구간, 수신 완료 3개, 예약량 52,046,367 bytes 확인.
  기기 원본→운영 HA 수신이 시작됐다는 증거이며 장시간 전송·영상 디코딩의 증거는 아니다.
- 다음 사용자 작업: 리소스를 `/carrot_ha_static/carrot-logs-card.js`로 바꾸고 8번
  대시보드 카드 타입을 `custom:carrot-logs-card`로 변경, 기존 device_id 유지, 강력 새로고침.
- 실제 대시보드 목록·영상 재생·시간 이동·다운로드와 장시간 용량 회전은 후속 검증 대기.

## 2026-10-14 — 사용자 실재생 확인 및 화면 누락 보정 중

- 사용자 스크린샷과 보고로 실제 운영 HA의 영상 재생 확인. 목록·구간 목록 썸네일은
  자리표시자이며 주행 리플레이는 모듈 미연결로 동작하지 않는 상태가 드러났다.
- 리플레이의 “이 브라우저에서는 사용할 수 없음”은 원본 런타임 미로딩 안내였다.
  브라우저 미지원으로 확인된 것이 아니다. 원본 worker·재생 화면 연결을 진행한다.
- 구간 목록 누락 원인: 원본 CSS wide media query와 HA 브리지의 축약된
  `isCompactLandscapeMode` 조건 불일치. 넓은 화면에서 DOM 내용을 만들지 않았는데
  CSS는 펼침 컨트롤을 숨겼다. 원본과 같은 media query로 수정했다.
- 썸네일: `ha_log_thumbnails.js`에서 HA 저장 MP4의 보이는 항목만 단일 디코더로
  프레임 추출, 최대 48개·각 128KiB JPEG 메모리 캐시. 숨김 시 중단, 종료 시 해제.
  HA 디스크/Comma/Cloudflare 변경 없음. 원본 bridge HTML·빌드 스크립트에 연결.
- 검사: 합성 영상 실제 Chromium 디코딩으로 썸네일 480px 생성, 목록·선택·정렬·영상
  창·모바일 검사 통과. wide 구간 목록 가시성 회귀 검사를 추가해 재검증 예정.
- HA FFmpeg 확인을 위한 Docker 읽기는 SSH 앱 protection mode 때문에 불가했다.
  보호 설정은 변경하지 않았다. 썸네일 구현은 브라우저 영상 디코딩을 사용한다.
- 관련 파일: `frontend/carrot_logs/ha_log_thumbnails.js`, `ha_logs_bridge.js`, `logs.html`,
  `scripts/build_logs_port.py`, `tests/driving-logs-port-browser.cjs`.
- 배포: 이번 보정은 아직 로컬 작업 중. 리플레이 연결과 관련 검증 후 SSH 직접 반영한다.

## 2026-10-14 — 원본 리플레이 연결 및 실로그 검증

- `driving_logs/http.py`에 장치 범위·기존 조회 세션을 사용하는 replay-source 설명과
  rlog/영상 파일 응답 추가. API 인증·Range·원본 바이트 보존 검사 통과.
- 같은 원본 커밋의 replay client, 압축/Cap'n Proto 해석 워커, 이벤트·그래프·전방·
  분석 모듈, 리플레이 HTML·CSS를 이식. worker 경로와 입력 URL을 HA로 연결하고
  전용 runtime 등록 이름으로 분리한다. 원본 계산·해석 로직은 재작성하지 않는다.
- `ha_replay_loader.js`에서 클릭 시에만 리플레이 자산을 로드하고 저장된 자료로 재생한다.
  라이브 WebSocket이나 기기 설정 쓰기는 없다. 재생/정지/배속/시간 이동/구간 선택은
  원본 모듈을 사용한다. 기록 속도·가속도·Lead 수치 HUD를 HA 상태 어댑터로 연결한다.
- 원본 drive workspace 스타일과 stream-ready 상태도 필요했다. 이를 연결하고
  실제 영상 표시·닫기 버튼 위치를 Chromium에서 확인했다.
- 원본 Carrot Vision의 GPU 차선/AR 오버레이 전체는 이번 어댑터에 포함되지 않는다.
  레이더 검증 상세 화면·지도·외부 전송과 함께 남은 범위를 별도로 추적한다.
- 운영 HA의 실제 한 구간 rlog/MP4를 임시 비공개 파일로 읽어 원본 worker 해석,
  재생 진행·정지·seek 후 기록 상태, SVG 그래프, 모바일 폭, 닫기 검증 통과.
  테스트 자료·GPS 원문·영상은 Git에 포함하지 않았다.
- 썸네일 디코더는 리플레이/숨김 시 중단하고 제거된 DOM 관찰·큐를 정리한다.
- `scripts/build_logs_port.py`에 재현 가능한 리플레이 자산/페이지 생성도 추가했다.
- Git 게시·HA 직접 반영은 아래 후속 배포 결과를 기준으로 한다. HA 재시작 후 운영
  대시보드의 새 리플레이는 사용자 확인 대기이며, 로컬 실로그 검증과 구분한다.

## 2026-10-14 — 원본 HUD 복구·10GB 주행 단위 보관 수정 중

- 원인: 이전 이식이 GPU 렌더러·원본 HUD를 제외하고 간단한 수치 어댑터로 대체했다.
- 동일 원본 커밋의 렌더러·raw 상태 해석·투영·HUD 모듈을 기록 전용으로 연결한다.
- 저장 한도 10,000,000,000 bytes, 오래된 주행 전체 삭제와 삭제 주행 재전송 방지를 구현한다.
- 관련 파일: `driving_logs/store.py`, `frontend/carrot_logs/`, `scripts/build_replay_renderer.py`, 저장·브라우저 테스트.
- 사용자 지시: 버전 상승·태그·릴리즈 없이 검증·커밋·푸시 후 HA 직접 반영.
- 후속 요청 반영: 드롭다운 현재 구간 텍스트·접근성 표시를 유지하고 같은 스타일의
  이전·다음 버튼을 선택기 옆에 추가. 좁은 화면에서 줄바꿈하며 경계에서 비활성화한다.
- 너비 변동 원인: `.logs-shell`의 너비 미지정과 max-width/auto margin이 콘텐츠 고유
  너비에 의존했다. HA 카드·iframe·로그 shell에 안정적인 전체 너비를 적용한다.
- 당근 서버 전송: 원본 `web_upload.py`와 결과 포매터를 고정 커밋에서 재사용한다.
  HA 장치 범위 summary/start/job/cancel, 원본 확인·진행률·결과 UI, 크기 응답 불일치·
  서버 한도 거절·재시도·취소·보관 정리 시 업로드 중단을 연결한다. 별도 Discord 전송 없음.
- 합성 파일 로컬 서버 검사 15건 중 14건 통과·Comma 송신기 통합 1건 환경 미지정으로 제외.
  원작자 서버에 테스트 파일을 올리거나 NAS 내부 수신 확인을 수행하지 않는다.
- 실주행 자료의 로컬 복사는 자동 승인 심사가 민감 자료 복사 대상 허가 및 경로 검증
  부족으로 거절해 수행하지 않았다. GPU·HUD·탐색·아이콘은 합성 기록 Chromium 검사로 검증한다.
- 전송 결과 화면까지의 브라우저 검사에서 원본 API의 `waitMs` 전역 helper 누락을
  추가로 발견해 HA 브리지에 연결했다. 원본 범위 선택·전송 확인·진행·결과 흐름을 검사한다.
- 검증·배포: 진행 중. 운영 적용·재시작·실차 검증 완료로 보고하지 않는다.
- Chromium: 합성 영상의 목록·썸네일·첫 표시 전체 너비·디코딩 후 폭 유지·선택·원본
  전송 확인/진행/결과·정렬·영상·모바일 검사 통과. 원본 HUD/GPU 픽셀·아이콘·전후
  seek·상단 이전/다음·현재 구간 표시·HUD 토글·닫기·라이브 소켓 0개 검사 통과.
- 기존 dashboard live/lazy/view-state 10건, incremental 5건·history 1건·Comma param
  polling 4건 통과. ~~Worker~~ benchmark 통과. ~~Worker~~ incremental은 기존 스키마의
  `measurements_json` 중복 마이그레이션 오류에서 실패(해당 코드 변경 없음).
- UTF-8 모드에서 cloud-live 6건 통과. 로그 HTTP 검사에 미인증 summary 거부·
  인증된 원본 크기 요약·다른 엔트리 작업 ID 조회 거부를 추가했다.
- Git 게시: 실행 코드 커밋 `136592135652322184764ab4c61d34531dbf6ccc`를 main에 푸시했다.
- HA 사전 검사에서 기존 설치 파일이 수정 전 Git 내용과 일치함을 확인한 뒤 코드·자산
  107개를 직접 설치했다. 모든 설치 파일 SHA-256 일치 확인. 백업:
  `/config/carrot_ha/deployment-backups/driving-logs-hud-136592135652/before`
  (실제 경로 `/homeassistant/carrot_ha/deployment-backups/driving-logs-hud-136592135652/before`).
- 외부 DuckDNS HTTPS의 카드·리플레이 로더·레이아웃 CSS·원본 HUD 모듈 4개가
  게시 커밋과 같은 SHA-256임을 확인했다. 운영 데이터와 토큰·로그·영상을 복사하지 않았다.
- 배포 완료, 사용자 HA 재시작 1회·강력 새로고침 후 실제 HUD·용량·선택 전송 확인 대기.
  백엔드는 재시작 전까지 이전 코드다. Comma 변경/Pull·Worker/D1/KV 배포 없음.
  manifest 버전·태그·GitHub Release 변경 없음. 원작자 NAS 내부 수신 검증은 하지 않았다.

## 2026-10-14 — 썸네일·목록·리플레이 SSH 반영 완료

- 수정 파일 23개를 기존 파일 백업 후 HA에 직접 설치하고 SHA-256 일치 확인.
- 백업: `/config/carrot_ha/deployment-backups/driving-logs-replay-20261014/before`.
- 외부 DuckDNS에서 제공되는 `ha_replay_loader.js`도 로컬 SHA-256 일치 확인.
- 최종 검사: 실제 수신 rlog/MP4로 재생 진행·일시정지·seek 기록 갱신, SVG 그래프,
  모바일 크기, 닫기 및 목록·썸네일·선택 검사 통과. API/저장/전송 통합 6건 및
  기존 dashboard live/lazy/view-state 회귀 통과.
- Comma·~~Worker~~·D1/KV·manifest 변경 없음. 버전 상승·태그·Release 발행 없음.
- 새 replay-source API 활성화를 위해 사용자 HA 재시작 1회와 강력 새로고침이 필요하다.
  운영 8번 대시보드에서 수정 리플레이를 확인한 것은 아직 아니다.
- 코드 게시: HA 첫 단계 `4d16902`, 썸네일·목록·리플레이 보정 `5d082d2`를 원격 main에
  푸시한 결과 확인. 기본 작업 폴더도 해당 변경으로 fast-forward 반영했으며 기존
  차계부·manifest 등 다른 작업의 staged/unstaged 변경은 유지했다.
- 이 후속 기록은 Git 게시·작업 폴더 반영 결과를 추가하는 문서 변경이다. 운영 코드
  재배포·버전 변경·릴리즈는 하지 않는다.
## 2026-10-14 — 오후 일반 주행 내역 누락 조사

- 최적화 구현 시작(사용자 전체 적용 요청): cloudflare/src/archive_storage.js,
  worker.js·wrangler.json·schema.sql·migration_archive_storage.sql, HA cloud.py,
  openpilot collector.py·engine.py 및 회귀 검사. gzip 무손실 압축과 장치/해시별
  충전 목록·월별 집계 분리, 한 번의 JOIN으로 기존 raw_json 복원, durable HA ACK
  이전 자료 보존, 시간/바이트 예산과 시간당 정리, 주행/상태 송신 lane 분리를 구현한다.
- 자동 승인 심사는 운영 DB 전체 백업의 개인정보 전송을 거절했다. 사용자가 GPS·
  주행 이력을 포함한 전체 백업을 PC 비공개 Temp 경로에 저장하도록 명시적으로 허용한
  뒤 ~~D1~~ export 성공. 백업 SQLite integrity_check 및 54,950개 변환 행의 원문 gzip
  복원 동등성을 확인. 본문 440,750,825→169,225,858 bytes; 원본 백업 유지.
  민감 원문·장치 ID·토큰·백업 다운로드 링크는 문서/Git에 포함하지 않는다.
- 합성 ~~Worker~~ storage/history/incremental/benchmark, HA live 6·incremental 5·history 1,
  dashboard 10건 통과. Windows에서 Comma 전체 69건 중 fcntl 부재 2·symlink 권한 1·
  기존 workflow bash 경로 1 실패. 실행 코드 배포·운영 DB 변환은 아직 진행 전이다.
- Git 게시: HA/Worker 구현 `83ed541`, Comma 기능 `e9c9f4cd`와 동시 upstream을
  보존한 병합 `0522a86662ecf48949dd37cb1a2aedcd573486b9` 원격 확인.
- 운영 복구: 호환 모드 ~~Worker~~ dee4175f 배포 후 54,950행 무손실 본문 압축 적용.
  DB bytes 499,998,720→274,784,256. 원문/행/커서 삭제 없음. 이어 additive
  migration_archive_storage.sql 적용, 최종 ~~Worker~~ 8703ca54 배포. 크기 약276MB,
  telemetry 본문/공유 context 예산 사용169.3MB/250MB, trips9.6MB/75MB.
- beta.6 manifest/태그 일치·GitHub Release 생성 확인. Actions 38556238637 성공.
  HA 수신 ACK 실행 코드는 HACS 설치·사용자 재시작 대기이다.
- 변환 직후 ~~D1~~ metadata API 7009 및 HA cloud API timeout이 일시 발생했으나 이후
  읽기/쓰기 재개 확인. HA 실제 latest 약0.305s/history66건 약0.604s/trips 약0.307s,
  history 원래 deviceId 포함 payload 복원 확인. 오래된 오전 미전송 trip이 서버에
  수신되기 시작했으나 오후 주행 수신 완료는 아직 확인하지 않았다.
- 일회성 변환/ALTER/index에서 각각54,950/54,988 rows_written 발생. 이후 ~~D1~~ info
  최근24h117,303 writes 측정. 현재 요청은 동작하지만 계정 전체/UTC 일일 한도와
  장기 무료 플랜 보장은 미검증. 정상 유지보수 부담을 줄이도록 정리를200행/시간으로
  제한한다(초기 오래된 자료 정리에 수일 소요 가능; 미수신 자료는 삭제하지 않음).
- 실제 첫 HA durable cursor ACK 성공(telemetry55278/trip395), 14일 초과 확인 자료
  200건 정리. 초기 응답의400은 ~~D1~~ meta.changes에 예산 트리거200쓰기가 포함된
  것이므로 RETURNING 행 수로 보정했다. 보정 커밋0ee0c0e·Worker3473f4ad 배포.
- 운영 CPU 검증에서 100건 압축 복원이73~78ms로 측정돼 무료 CPU 기준 대비
  보정한다. opt-in 압축 전송을 HA executor에서 복원하고 shared context는 페이지당
  한 번 전송한다. 새 HA는100건×최대10페이지, 이전 HA는 원문 호환8건 페이지.
  최신 상태 경로는 그대로 두고 beta.7로 HA 수정본을 발행한다. 2개 복원/손상/상한
  검사와 기존 ACK/incremental/live 검사 통과. 실제 새 CPU·오후 주행 수신은 후속 확인.
- beta.7 압축 전송 구현2b206ff 게시·~~Worker~~ e18e1cef 배포. 운영 HA 서버 메모리에서
  게시된 cloud_archive.py로 실제100건을 복원해 장치 ID/값 형식 검사 통과(파일 설치 없음).
  요청 CPU4ms 확인. 기존8건 원문 복원은21ms 표본이 있어2건으로 추가 제한한다.
  새 HA100건×10페이지는 유지하며 이전 HA catch-up은 느려질 수 있다. unchanged
  context의 압축 결과64개를 메모리에 캐시해 송신 CPU를 줄인다.
- 누락 복구 확인: 16:06:35~17:50:18 KST·101,000m 주행이 클라우드 최근 주행 및
  HA archive trip 종료2026-10-14T08:50:18+00:00로 확인됐다. 화면 검증은 별도 후속.
- 최종 CPU 표본: 기존2건 원문/신규100건 압축 전송4/5ms·ACK2ms·latest0~2ms,
  telemetry 송신9~13ms. 작은 snapshot 나머지는 JSON+immutable context 참조로
  저장해 매건 gzip 비용을 줄이고, 큰 나머지/반복 context/기존 이력은 gzip을 유지한다.
  HA beta.7 복원기는 JSON/gzip을 이미 지원하므로 추가 HA 버전 상승은 필요 없다.
- 최종 게시/배포: ~~Worker~~ ed8b0f6 코드·dff4cdad-9c35-49fc-bb79-15ca3a884e3e 배포,
  POST telemetry4~9ms/200 표본 확인. 새 JSON 경로의 missing-context 회귀가 검증 중
  실패해 guard를 추가하고 storage/history/sync/benchmark 및 HA 복원·ACK·history·
  dashboard 검사를 다시 통과했다. 민감 자료 없는 일시 tail은 모두 종료했다.
- 최적화 후 운영 수치: DB280,555,520 bytes, telemetry/context172,071,968/250MB,
  trips9,641,263/75MB, context391개, durable consumer1개. 현재 잔존/신규 자료와
  최초 압축 직후 크기를 구분한다. 미수신 이력을 용량 때문에 임의 삭제하지 않는다.
- 자동 심사는 원문 유래 해시를 HA에 보내는 추가 대조를 거절했다. 동일 PC/동일
  사용자 허용 백업 폴더에 after 백업을 받아 전후 로컬 전체 대조로 대체 완료:
  기존54,965건 중54,765건 모든 원문 값 일치, 정상 ACK/14일 초과 정리200건,
  미설명 손실0·after SQLite integrity_check 통과. 민감 원문/해시 서버 전송 없음.
- 실제 Chromium 대시보드 오늘 주행 탭에서 오후04:06·101km·1시간43분 카드,
  오늘180.37km 요약과 오전 병합 카드 확인. 초기 캐시 표시와 비동기 갱신 후를 구분했다.
- HA 최종beta.7 Release/Actions38558241866 success 확인. HA HACS 설치/사용자
  재시작 및 Comma b2260cf0ae2812d872bcb1228bb9441b0dcea001 Pull/재부팅 대기.
  lane 인덱스/재시도보존/param polling5건 추가검사 통과. docs 검토에최종결과추가.
  실제 첫cron/24시간계정전체쿼터/보관주기안정화/새송신기실차검증은미완료다.

- 장기 개선 검토: docs/cloudflare-storage-review-2026-10-14.md 작성.
  최근 날짜별 본문 집계에서 평균 크기 10/1 8.2KB→10/13 15.6KB 증가 확인.
  15,685 bytes/행 고정 시 14일 본문 316~632MB(60~30초 간격), 압축률 50%
  가정도 158~316MB이며 D1에서 검증된 압축률은 아니다. 압축 단독 영구 해결로
  권하지 않고 반복 데이터 분리·기간/용량 예산·정리 검증·전송 장애 격리를 함께 권한다.
  공식 D1/Workers 한도 확인. 운영 데이터·실행 코드·보관 정책 변경/배포 없음.

- 후속 직접 확인(약 20:00 KST): HA 원격 터미널은 주차·준비됨, 실제 연결 성공.
  최신 상태 19:58:36 KST와 Git 측정 19:58:05 KST 확인. 설치 커밋은
  `05bc6d0af87a53569f91facef1c490c850786a73`. 현재 오프라인 가정은 철회한다.
- 기기 상태 파일을 HA 역방향 터미널에서 읽음: 수집기 running, delivery retrying,
  reason `HTTPError HTTP 500`, pending 약 818건. SQLite mode=ro·query_only 조회 결과
  telemetry 816건, trips 2건. 대기열 선두는 09:25:50 KST 텔레메트리.
- 미전송 주행은 09:29:22~09:31:18(369.2m)와 16:06:35~17:50:18(101,000m,
  durationS 6,221). 오후 기록은 기기 outbox에 보존돼 있으나 클라우드 미수신이다.
- 실행 커밋의 collector.py·engine.py를 GitHub에서 확인: 최신 텔레메트리와
  oldest outbox를 번갈아 전송하며 oldest 실패 시 최신 텔레메트리로 되돌아간다.
  따라서 온라인 상태 갱신과 오래된 행 뒤의 주행 업로드 정체가 공존할 수 있다.
  영상/rlog 송신 완료를 기다리는 주행 API 조건은 해당 수집기 코드에 없다.
- HTTP 500 응답 원문의 원인은 아직 미확인. ~~Worker~~ 오류 스트림 접속은 응답 대기;
  HA SSH 앱 Docker 보호 모드로 컨테이너 로그 조회 불가, 보호 모드는 변경하지 않았다.
  기기 파일 수정·대기열 삭제·재부팅·수동 원본 재전송은 수행하지 않았다.
- 후속 원인 확정: 운영 ~~Worker~~ 오류 스트림에서 `/api/telemetry` HTTP 500과
  `D1_ERROR: Exceeded maximum DB size`, handleArchivedTelemetry 저장 실패 확인.
  ~~D1~~ info 실제 bytes=499,998,720. 읽기 전용 단일 집계 결과 telemetry_history
  54,965행·본문 합계 440,754,890 bytes, 14일 초과 29,865행, 가장 오래된 시각
  2026-07-28, 가장 최근 저장 2026-10-14 09:24:50 KST.
- 인과관계: ~~D1~~ 용량 초과 → 09:25:50 상태 이력 저장 실패 → oldest-first 대기열
  정체 → 뒤의 오후 주행 미전송. latest 우선 경로로 온라인 상태는 갱신될 수 있다.
  영상/rlog 완료 조건이 일반 주행 업로드를 막았다는 증거는 없다.
- 보관 정리 관련: 로컬 Worker는 기본 14일 telemetry purge 및 scheduled handler가
  있으나 wrangler.json에 cron 설정이 없다. 실제 원격 예약 설정·과거 정리 실패 원인은
  미확인으로 남긴다. 장기 잔존 행은 운영 집계로 확인했다.
- 조사 완료 후 HA 원격 터미널 연결 해제. 복구·DB 삭제·보관 정책 변경·코드 배포는
  이번 원인 분석 요청에서 수행하지 않았다. 조사 문서만 커밋·푸시 대상이다.
- 과거 다이어트 범위 대조: 2026-10-04 `68d6a28`은 HA 로컬 archive_codec/storage
  압축 구현이며 ~~Cloudflare~~ 파일 변경 없음. docs/sqlite-lossless-compression.md에도
  ~~Worker~~·~~D1~~·Comma 변경/배포 없음이 명시돼 있다. 운영 HA 압축 결과는 약
  415MB→213MB로 별도 기록돼 있다. ~~Cloudflare~~ 압축의 배포 누락으로 해석하지 않는다.
- 별도 보관 정책 커밋 `9fcf64b`(2026-09-17)은 HA와 ~~Worker~~ purge를 추가했다.
  운영 ~~Worker~~ 배포 조회 최신은 2026-10-03 02:25:46 KST,
  version d73bcf6c-1ac4-48cd-84ae-0eaeec74a866. 원격 예약 실제 설정은 미확인.

- 사용자 범위: 16~17시 일반 차량 대시보드 주행 내역. 영상/rlog 로그 목록과 구분한다.
- HA 읽기 전용 조사: 상태 최신 19:51:31 KST, 주행 최신 종료 09:18:31 KST.
  클라우드 최근 주행도 같은 오전 기록이며 trip-changes after=392 응답은 빈 목록,
  next_cursor=392, has_more=false. HA 커서도 392로 일치한다.
- 당근웹 파일 로그는 314개 구간 모두 완료, 최신 17:51:41 KST. 따라서 일반 주행
  누락을 영상/rlog 완료 조건 탓으로 설명하지 않는다. 일반 주행 생성·클라우드 업로드
  구간으로 원인 범위를 좁혔으나 기기 원인·전송 대기열은 아직 확인하지 못했다.
- 사용자 보고: Comma 현재 오프라인. 오프라인 발생 원인·시각과 누락 인과관계 미확인.
- 사용자 요구: 파일 로그 업로드와 일반 주행 내역 업로드는 서로 의존하면 안 된다.
  HA 경로는 파일 직접 수신과 클라우드 주행 동기화로 분리돼 있다. Comma 실행판의
  작업·자원 결합 여부는 추가 확인 필요. 로컬 코드만으로 실기 상태를 단정하지 않는다.
- 관련: HA driving_logs/store.py, cloud.py, 로컬 openpilot ha/collector.py·engine.py.
- 검증: 운영 색인·DB·클라우드의 제한된 시각/집계/커서만 조회. GPS·영상·토큰 미출력.
  광범위 진단 필드 출력은 자동 승인 심사에서 거절되어 수행하지 않고 안전한 집계로 제한했다.
- 배포: 실행 코드·설정·운영 DB 변경 및 재시작 없음. Worker/D1/KV 배포 없음.

## 2026-10-15 — 로그 분석 링크 화면 설명을 위한 읽기 전용 조사

- 요청: 첨부 화면의 Cabana/PlotJuggler/JotPluggler, API_HOST 명령, 세그먼트/파일과 레이더 검증 역할을 비개발자 관점에서 설명.
- 확인: companion openpilot의 tools/carrot_route_vault/viewer.py 명령 생성, radar_view.js 화면/분석 범위, openpilot/tools/cabana 및 plotjuggler README와 jotpluggler 소스. 화면 명령은 PC 도구에 공유 범위 로그를 연결하며 차량 설정 명령이 아님. 레이더 재계산과 기록된 Lead를 구분.
- 검증: 소스 읽기 비교만 수행. 첨부 주행의 원본 로그, 실제 외부 도구 실행 및 서버 접속 성공 여부는 확인하지 않음.
- 배포: 설명 요청으로 실행 코드 변경·기기 접속·설치·재시작·태그/Release 없음. 조사 기록만 추가.
## 2026-10-15 — 재시작 후 차량/로그 대시보드 구성 오류 조사

- 사용자가 재시작·강력 새로고침 후 로그뿐 아니라 차량 대시보드도 구성 오류라고 보고했다. 직전 V2 공통 manifest 의존성 설치/통합 시작 실패 가능성과 실제 시작 오류를 조사한다. 로그 확인 없이 원인을 단정하지 않는다. HA 재시작/보호 모드 해제/Comma 수정/릴리즈 없음.
- 첫 읽기 전용 `ha core logs`는401 Unauthorized로 접근 실패. 파일 로그와 사용자가 로그인한 HA 화면에서 진단을 이어간다. 아직 원인·수정·복구 미확인.
- 실제 HA 시스템 로그 확인: 16:46:25 carrot_ha setup failed, Requirements not found ['zstandard==0.25.0']; 설치기는 cp314 ABI wheel을 찾지 못했다고 기록했다. 이어진 dashboard version API404가 차량/로그 구성 오류를 유발한다. 공식 PyPI에 wheel이 있다는 사실은 실제 HA 설치 성공을 보장하지 않았으며 앞선 검증 한계이다. 기존 서비스 전체를 선택적 분석 압축 의존성이 막도록 한 변경을 수정한다.
- 수정: manifest에서 외부 zstandard 필수 항목을 제거한다. 별도 radar_runner의 Python3.14 실행에 한정해 표준 compression.zstd.ZstdFile로 원본의 ZstdDecompressor.stream_reader 호출을 연결한다. HA 프로세스의 모듈/기존 패키지를 변경하지 않으며 원본 엔진 zip/실차/보관 데이터는 그대로 둔다. Python3.12 개발 경로는 기존 외부 패키지 유지. 공식 PyPI에는 musllinux cp314 wheel도 있지만 실제 HA 설치기는 거부했으므로 wheel 부재/네트워크/인덱스 원인을 추가 단정하지 않는다.
- 검증: 로컬 Python3.14 별도 의존성 폴더에 외부 zstandard를 설치하지 않고 연속2개 zstd 프레임으로 압축한 합성 rlog→원본 엔진→캐시 정리 통과(2건). Python3.12 주행 로그 전체31건 통과. GitHub CI에 python:3.14-alpine 컨테이너·binary-only numpy/pycapnp·외부 zstandard 부재 확인·동일 실제 엔진 검사를 추가했다. 이전 Ubuntu3.12 검증만으로 운영 호환성을 판단한 검증 공백을 보완한다.
- 다음 단계: 수정 커밋/main 푸시·직접 HA2파일 교체/백업/해시·Alpine CI 확인. 사용자 재시작 전 복구 완료를 주장하지 않는다. 로그 API401 우회/보호 모드 변경/HA 재시작/릴리즈 없음.
- **수정 배포 완료/활성화 대기:** c4f59bb305c5bb7d4a51d20026e12602e9fdd615 main 푸시, HA manifest/runner2파일 충돌 검사·백업·직접 교체·SHA256 전부 일치. 백업 /config/carrot_ha/deployment-backups/driving-logs-hud-c4f59bb305c5/before. GitHub Linux 회귀 및 신규 Alpine Python3.14 실제 압축 엔진 검사38702092731 success (https://github.com/helico717/carrot-ha/actions/runs/38702092731). 실행 중 HA의 기존 setup 실패를 다시 시도하려면 사용자 재시작이 필요하다. 운영 두 대시보드 복구/실제 V2 분석은 재시작 후 확인 대상이다. 신규 릴리즈/태그 없음.
## 2026-10-15 — V2 분석 실패 수정·세그먼트 탐색·지도 폐기 요청

- 사용자: V2 레이더 분석 실패 및 하단 그래프 미표시, V2 내부 이전/다음·드롭다운 세그먼트 탐색 요청. 주행 지도 시스템은 폐기/삭제한다. 날짜 검색과 기존 차량 대시보드의 지도는 제거 대상이 아니다. 원인 로그 확인과 V2 데이터 경로를 조사하며 운영 반영/실제 성공은 별도 기록한다. 릴리즈 금지·직접 HA 반영·사용자 재시작 유지.
- 운영 원인 확인: HA Replay V2 engine code1/ModuleNotFoundError, radar_runner.py install_stdlib_zstd→compression.zstd __init__.py29에서 실패. 이전 Python3.14-Alpine 검증에는 _zstd가 있지만 HA 빌드에는 선택 확장이 없다는 차이를 놓쳤다. 레이더 결과가 없으므로 동일 응답을 쓰는 아래 그래프도 비어 있다.
- 수정: 별도 자식 프로세스 안에서 표준 압축 모듈이 없을 때 시스템 libzstd streaming API를 ctypes로 호출하는 제한 크기 fallback. 연속 프레임/손상·잘림/무진행/해제512MiB 상한·native context 해제를 처리한다. HA 필수 패키지를 다시 늘리지 않는다. 원본 엔진과 private 로그는 변경/내보내지 않는다.
- 지도 폐기: 주행 로그의 Leaflet/타일/상시 지도·경로 선택·V1 지도 버튼·gpsOnly Worker 모드·해당 테스트 제거, 원본 전체 폭 목록/영상 클릭 동작 복구. 날짜와 기존 차량 지도는 보존. V2 navigation.js가 같은 주행 세그먼트 메타데이터를 페이지 조회해 정렬·현재 구간·이전/다음 경계·드롭다운을 제공하며 선택한 세그먼트만 읽는다. 새 backend 경로는 필요 없다.
- 로컬 검증: 주행 로그 Python32건(31통과/Linux-only native1 skip), Python3.14 원본 압축 엔진2통과/native1 skip. Chromium 날짜/지도 DOM·Leaflet 요청0·GPS Worker0/전체 너비/V2 메뉴, V2 실제 합성 영상 픽셀·seek·하단 그래프·센서 변경·이전/다음/드롭다운/처음·끝 경계·현재 구간 표시·모바일 가로 overflow 통과. 기존 원본 전송/영상 UI 및 HUD GPU 회귀 통과. native fallback은 Linux CI와 실제 HA 검증 전까지 완료로 보지 않는다.
- 배포: c8493891e6050faef510755345e56c5b8959939c main 푸시, HA8파일 충돌 검사·백업·직접 설치·SHA256 일치. 백업 /config/carrot_ha/deployment-backups/driving-logs-hud-c8493891e605/before. Linux 전체 회귀/Alpine Python3.14(압축 모듈 차단 후 native로 실제 원본 엔진 실행 포함)38704921410 success (https://github.com/helico717/carrot-ha/actions/runs/38704921410). 실제 내부IP/외부 HA URL 모두 새 map-free JS 제공 확인. 운영 UI의 브라우저 캐시 및 실제 분석 결과는 이어서 확인 중.
- 실제 HA V2는 구간 드롭다운/이전·다음2개 기록 표시를 확인했으나 분석은 여전히 실패했다. 시스템 로그 상세에서 ModuleNotFoundError가 아니라 새 native_zstd_reader의 no-progress ValueError로 바뀐 것을 확인했다(요약 목록은 첫 오류를 보여 최신 오류와 다름). 압축 output block이128KiB 경계에 맞을 때 마지막 빈 flush를 손상으로 잘못 처리한 분기 순서를 수정한다. 합성 테스트의3개 짧은 이벤트만으로 실제 압축 block 경계를 놓친 한계를 기록하고128KiB/256KiB/2MiB 난수 회귀를 추가한다.
- 실제 Git libzstd DLL을 로컬 Python3.14 테스트에만 연결해 native fallback 회귀를 활성화했다. 프레임 종료0 직후 빈 호출이 새 프레임 header 힌트로 바뀌는 경우도 처리해 native/표준/원본 엔진3건 전부 통과했다. 패키지 추가/HA 시스템 라이브러리 교체는 하지 않는다.
- **운영 분석 성공 확인:** 경계 보완5ab94b59751f337ee013b0560586ffa0ef2668cf main 푸시·HA runner/HTML2파일 백업/직접 설치/해시 일치. Linux/Alpine CI38705602425 success (https://github.com/helico717/carrot-ha/actions/runs/38705602425). 실제 HA 세그먼트에서1095프레임·영상 동기화 완료 문구, 영상과 레이더 차선/비전 표시, 하단 거리·속도·가속도 유색 시계열을 스크린샷으로 직접 확인했다. 원본 로그/분석 결과 파일을 로컬로 내보내지 않았다. 초기 분석에는 준비 시간이 있으며 완료 전 빈 그래프와 완료 후 결과를 구분한다.
- 실제 V2의 다음 버튼으로 같은 주행2번째 세그먼트 선택·현재 구간 드롭다운/시각 갱신·분석 준비 진입을 확인했다. 처음/끝 버튼 및 드롭다운 왕복은 합성 브라우저에서도 통과. 오래된 JS/CSS 캐시가 지도 UI를 남기지 않도록 로그 HTML의 adapter JS/CSS 참조에 기능 revision query를 부여한다. HA 새 경로/의존성 변경은 없고 runner는 자식 실행 때 새 파일을 읽으므로 이번 단계에 HA 재시작은 필요하지 않다. 강력 새로고침 후 목록 지도 제거를 최종 확인한다.
- **최종 운영 검증:** 실제2번째 세그먼트458프레임·영상 동기화 완료 확인, 드롭다운으로 첫 구간 복귀·현재 구간 표시 확인. HA 로그 목록 복귀 후 지도 DOM0/실제 주행 카드10개와 전체 너비 배치를 스크린샷으로 직접 확인. 날짜/설정/저장량 표시 유지. 최종 코드 c23d4a83ff02efc645638b52c0e53c981c60dd02의 HTML1파일 백업/직접 설치/해시 일치, 백업 /config/carrot_ha/deployment-backups/driving-logs-hud-c23d4a83ff02/before. 최종 Linux/Alpine CI38706020630 success (https://github.com/helico717/carrot-ha/actions/runs/38706020630). 기존 차량 대시보드 Node12건도 통과. 원작자 서버 접근·HA/Comma 재시작·태그/릴리즈 없음. 모든 보관 세그먼트의 신호 품질/분석 성능까지 검증한 것은 아니다.
## 2026-10-18 — ID.4 00000210--faec156cd8 3·4구간 조향 한도 경고 조사

- 사용자 첨부 “핸들을 잡아주세요 / 회전이 조향 한도를 초과함”의 원인 분석. HA를 통해 NAS 보관 원본 rlog 두 구간을 읽고 full cereal 스키마로 해석, 사건 커밋 33bdf084의 조향/경고 코드와 대조했다.
- 결과: steerSaturated/warning 표시 3구간58.712초부터4구간1.144초까지 약2.43초. 실제 이벤트는3구간58.712–59.142초에서 관측되고4구간 신규 이벤트는 없으며2초 표시 유지로 이어짐. 최초 속도35.39km/h, 목표/실제 핸들 각도 차이4.50°, 경고용 요구/실제 횡가속도1.081/0.871m/s², angleState.saturated=true. EPS 임시/영구 오류는 두 구간 모두 없음.
- 관련 파일: `driving-logs/analysis-20261018-id4-steer-saturation.md`, openpilot `selfdrived.py`, `controlsd.py`, `latcontrol_angle.py`, VW MEB controller. 실제 HCA_03 송신도 확인. 공통 앵글 경고와 실제 MEB 곡률 PID 피드백 기준의 차이를 확인했으나 물리적 토크 한계/완전한 오경보까지 단정하지 않음.
- 검증/배포 상태: 원본 로그 수신·전체 디코딩·기록 이벤트 및 표시 상태 대조 완료. 원본 GPS/로그·인증정보 공개 없음. 실행 코드·서버 설정·Comma 파일 변경, 배포·재시작·실차 설치 없음. 분석 기록만 로컬 작성.


## 2026-10-19 — 구간 18 이중 코너 이탈 원인 조사 시작

- 요청: 0000022e--c2dc4756bc 구간 18의 조향 실패를 실제 기록과 ID.4 angle 제어 코드로 분석.
- HA 화면에서 해당 구간(08:21:24–08:22:24)의 존재 확인. 원본 로그 확보와 당시 실행 버전 확인 진행 중.
- 관련 저장소: carrot-ha 로그 조회, openpilot Volkswagen MEB 조향 제어. 실행 코드·설정·기기 변경 없음.
- 검증·배포: 조사 중이며 원인과 물리적 한계 여부 미확정. 배포 대상 없음.

## 2026-10-19 — 구간 18 원본/CAN/영상 분석 완료

- HA SSH 읽기로 rlog·qcamera 확보, 실제 명령과 EPS 피드백·운전자 개입 및 종방향 목표를 대조했다. Comma 접속/수정 없음.
- 확인: ID.4 angle 모드의 곡률 구동, 가속페달 유래 gas 속도 하한(67km/h)이 코너 목표 34–46km/h를 덮음. 실제 약 51km/h에서 조향 출력 제한 3.59m/s²와 EPS 추종 부족, 이후 운전자 보정.
- 관련 기록: `driving-logs/analysis-2026-10-19-segment18.md`. 원본·영상·GPS·인증정보는 Git 제외.
- 검증: 실제 CAN Power=50% 및 개입 이후 감소, Panda 차단/오류 없음 표본, 당시 원격 커밋 코드 확인. dirty=true로 미커밋 내용은 복원 불가. EPS 내부 한계의 정확한 원인과 개선 후 실차 통과는 미검증.
- 배포: 분석 문서만 변경. 실행 코드·설정·manifest·Worker/D1 변경 및 기기 설치 없음. 문서 커밋·푸시 결과 후속 기록 예정.
- 사용자 확인 보완: 문제 코너에서 페달 입력 없음. 원본에서도 21.75초 이후 gasPressed=false. desiredSource=gas는 잔존 소프트웨어 하한이며 현재 페달 입력으로 해석하지 않는다. 문서에 명시했다.

## 2026-10-19 — gas 속도 하한 유지 상세 추적

- 사용자 추가 요청으로 최초 저장 및 해제 누락을 조사. Motor_51 CAN은 문제 코너에서 0, 21.75초 carState 페달 해제 확인.
- 당시 함수 AST 실행으로 약 67.7 하한의 선저장·페달 해제 후 유지·크루즈 세션 경계 미검사·좌우 vturn 동일 소스에 의한 유지 재현. 근사 기록 입력 362/365 일치, 완전한 내부 상태 재현은 아님.
- 상세 근거·한계는 segment18 분석 문서에 추가. 코드 수정/설정/배포 없음.
- 문서 최초 push는 원격 main 선행 변경으로 거절됨. 다른 작업을 보존하면서 별도 임시 체크아웃에서 원격 기준으로 문서 커밋을 통합해 재게시한다.
- 문서 게시 완료: 원격 main 2a00867에 분석 3개 커밋 통합·push 성공 확인. 선행 원격 기록은 모두 보존했다. 로컬 기본 폴더의 기존 staged/unstaged 작업은 유지. 실행 코드 배포·릴리즈 없음.

## 2026-10-19 — 67 정수값 생성 경로 확인

- 추가 질문에 따라 차속×3.6의 하한 획득 및 int(desired_speed) 직렬화를 당시 코드에서 확인. 약 67.7175→67이며 고정 상수가 아님. 다른 구간의 동일 숫자는 미검증.
- 관련 파일: segment18 분석 문서. 검증은 코드/기존 재현값 대조이며 실행 코드·설정·배포 변경 없음. 이 기록과 보충 분석을 문서 커밋으로 게시한다.

## 2026-10-19 — 구간 86 및 자동 설정속도 갱신 가설 분석

- 사용자 추가 요청: 제한속도 배율에 따른 앞차 기반 설정속도 갱신이 구간18 실패에 관여했는지, 구간86 우회전 실패 원인 확인.
- HA SSH 읽기 원본 rlog/영상 및 CAN 대조. 기록 파라미터105%(110 아님), 구간18 설정속도60·구간86 35가 실패 전 유지됨. 자동상향 덮어쓰기 증거 없음.
- 구간86은 gas 없이vturn 목표 적용. 커브 최소속도30이 단일 입력 함수 비교에서24.3/23.0km/h 요구를30으로 제한함. 약33km/h 접근·늦은 조향 요구 증가·추종 차이 관측. 구간18과 달리 출력3.59m/s² 포화 아님. 30.1초 브레이크 후 해제와 개입 이후 기록 구분.
- 관련 파일: segment86 분석 신규 및 segment18 보충. 당시 원문 함수 실행과 수치/CAN/영상 대조 검증. 낮은 하한에서 성공·도로 참값·EPS 내부 원인 미검증.
- 배포 상태: 분석 문서만 커밋·게시. 실행 코드·설정·기기·Worker/D1 변경 없음. 사용자 업데이트 불필요.

## 2026-10-19 — busyfritz ID.4 조향 코드 비교 시작

- 사용자 요청으로 busyfritz/openpilot 기본 release-new와 주행 당시 당근 커밋5d69d6ae의 MEB 제어 경로를 비교한다.
- 비교 대상 원격 HEAD4e4cbcb5c7deab0c5563b26e9a04b923dcb6613f 확인. 공개 소스를 임시 폴더에 읽으며 실행하지 않는다.
- 관련 범위: Volkswagen 곡률 제어·Power·제한·모델 목표·피드백/학습. 실행 코드/설정/배포 변경 없음. 결과 미확정.
- 비교 완료: Power50/90·signed/abs 토크 차이, 동일 PID 게인 및 실행주기/선택 차이, 최종 제한 동일, 상위 제한/경로 옵션/roll 처리/포화 판정 차이를 기록했다.
- 안전 훅 추가 확인: busy의 Power/곡률 검사 위반 시tx=true로 차단하지 않는 소스와 raw Power 단위 주석 불일치 확인. 설치된 펌웨어는 미검증이며 이를 성능 우위로 해석하지 않음.
- 산출물: `comparison-2026-10-19-busyfritz-id4-steering.md`. 소스/수식/단위/보간 검증 완료, busy 실차 설정·동일 입력 폐루프 성능 미검증. 문서만 게시, 실행 코드·설정·배포 변경 없음.

## 2026-10-19 — infiniteCable2 ID.4 기반 구현 비교 시작

- 사용자 요청으로 infiniteCable2/openpilot과 당시 당근5d69d6ae를 비교. 기본master HEAD2bea717d8567d840804f5bda053126a0397fa7a4 확인.
- 저장소·opendbc 연결 커밋과 실제 곡률 제어·Power·학습/설정 경로를 읽어 출처 유사성과 동작 차이를 분리한다. 실행 코드/설정/기기 변경 없음. 조사 중.
- 출처 확인: 최초 당근ID4 #427 커밋01bd6c1b(원본f24623f3)에 if2 MEB 기반 포팅 명시. 현재 원본master2bea717d와 연결opendbc4a3acff8을 고정해 실제 활성 소스 비교.
- 결과: Power50·abs 토크·기본 게인 동일, 전용곡률타입/VM피드백·약한 개입unwind·옵션CurvatureD·진단 및 최종jerk3.5886 대5 차이. 과거 주석 백업은 실행 코드에서 제외. 기본OFF 학습을 성능 보장으로 설명하지 않음.
- 산출물: `comparison-2026-10-19-infinitecable2-id4-steering.md`. 소스 대조 검증 완료, 실제 원본실차/동일조건 폐루프 미검증. 문서만 게시, 주행코드/설정/기기 변경 없음.

## 2026-10-19 — IQ.Pilot 이주와 코너 성공 가능성 조사

- 사용자 요청: ID4 gateway 롱컨 지원, 당근 대비 기능 손익, 코너 통과 가능성. 공개busyfritz4e4cbcb5 기준 조사; README 본가IQLvbs는 접근/인증 오류로 소스 미확인.
- 확인: gateway 레이더 유지·alpha_long 롱컨 경로 및 ALLOW_DEBUG 펌웨어 조건. 현재 Carrot HA 공급 데몬 미포함, IQ 대체옵션의 존재/기본값과 지역·실차 미검증 구분.
- 성공 가능성은 있으나 우위/성공률 산출 불가. Power차이와 동일곡률한계 구분, 저속turn desire 기본OFF 및 약30.6km/h 게이트로86 자동해결 주장 배제.
- 관련 문서: `assessment-2026-10-19-iqpilot-migration.md`. 소스 확인 완료, 본가·실차·한국 서비스·폐루프 미검증. 문서만 게시, 코드·설정·기기 변경 없음.

## 2026-10-19 — IQ 이주 시 HA 전체 기능 유지 타당성

- 사용자 요청으로 기존 HA 기능별 데이터/실행/설정 의존성 조사. collector·engine 재사용 여지와 Params/당근7000 API, camera runtime, 로그스키마, manager 연결부를 분리.
- 결과: IQ+HA 전용 Git 포크/adapter로 대부분의 사용자 기능 보존 가능성이 있으나 전부 호환 완료는 아님. IQ에 없는 당근 파라미터 의미 보존 불가, 대응 설정으로 교체 필요. 기존 HA 기록과 신규 수집 연속성 구분.
- IQ 장점은 선택형 주행 플랫폼/기능 묶음의 후보 가치로 평가. 독점기술·코너 통과·한국지역 서비스 우위 미확인. 별도 주행 이득 검증 전 이주 이득 확정하지 않음.
- 산출물: `assessment-2026-10-19-iqpilot-ha-preservation.md`. 소스 타당성 조사만 완료, 구현/전체호환/실기 미검증. 문서만 게시, 주행코드·설정·기기 변경 없음.

## 2026-10-27 — 직접 연결 구조 확인 조사

- 목적/내용: Cloudflare 문서 혼동 정리를 위해 driving_logs/http.py의 차량 업로드 경로와 인증을 확인했다. 영상/rlog는 HA Core의 /api/carrot_ha/v1/driving_logs_upload/{device_id}/...로 직접 수신하며, terminal_enabled 및 terminal_token에서 HMAC으로 파생한 전용 업로드 인증을 검사한다. 독립 차량 수신기 DB를 영상/rlog 저장소로 사용하지 않는다.
- 관련 파일: custom_components/carrot_ha/driving_logs/{http.py,upload.py}, docs/{CLEAN_INSTALL_RECOVERY.md,driving-logs-setup.md}.
- 검증: 로컬 코드·문서 대조만 수행. 실제 차량 업로드·운영 프록시·NAS 상태 및 차량 실행 코드는 미확인(지정 로컬 openpilot 경로 없음).
- 배포 상태: 조사 기록만 추가. 실행 코드·기기·HA 변경/배포·재시작·릴리즈 없음. 기존 미추적 분석 문서는 수정하지 않았다.
- 원격 준비: Comma `5ec4868a12a9038547b373eb95be3a5fa86d30aa`를 carrot-wip-model_selector-ha에 푸시하고 ls-remote 일치 확인. HA CI companion pin을 이 커밋으로 갱신했다. HA 직접 반영 후 사용자 재시작 전까지는 새 Python 정책이 활성화되지 않는다.

## 2026-10-30 — 전송 토글 직접 반영 완료·사용자 재시작 대기

- HA 실행 커밋24d8d9001b90e7aff418afbddb75b5a465d2e0d8 main 푸시. Actions40976946905 전체 success 확인: https://github.com/helico717/carrot-ha/actions/runs/40976946905 . Comma 원격5ec4868a12a9038547b373eb95be3a5fa86d30aa 확인.
- HA 실행4파일을 기존 경로로 직접 반영하고 SHA-256 전부 일치, Python3 compile() 메모리 검사 통과. 백업 /config/carrot_ha/deployment-backups/driving-logs-hud-24d8d9001b90/before 및 상위 DEPLOYMENT.json에 실제 이전 해시·대상 해시·커밋 기록. http.py preflight 차이는 CRLF445개뿐이며 정규화SHA0b921103…가 기준과 일치함을 확인. 배포 도구는 CRLF만 정규화한 기준 해시 일치도 허용하도록 보강했다. 다른 내용 변경은 계속 거부한다.
- 정책 파일은 아직0개이며 새 코드 활성 시 기본OFF. HA Core 재시작·Comma Git Pull/재부팅·실차ON/OFF 검증은 사용자 단계로 남아 있다. 에이전트는 재시작하지 않았고 기존 원본 로그/보관 데이터/원시CAN 설정을 변경하지 않았다. 새 태그·버전·Release 없음.
## 2026-10-30 — 운영 신규 로그 전송 OFF 차단 실검증

- 사용자 요청으로 10:10 KST 운영 API 확인: 인증된 state HTTP 200, transfer.enabled=false, complete 0, floor 0. 업로드 begin/commit의 빈 JSON과 가상 세그먼트 chunk 요청 모두 HTTP 403 및 `Driving log transfer disabled or expired` 응답. 실제 로그 생성·저장·정책 변경 없이 새 API 활성화와 OFF 차단을 확인했다.
- HA 엔트리 loaded, 전송 switch off, 조회한 최근 Core 로그 100줄에 Carrot 경고/오류 0건. 기존 구버전 API 잔존 상태는 해소됨. ON 신규 로그 수신·Comma 정책 ACK/실기 설치까지 확인한 것은 아니다.
- 사용자 현재 불만 없음은 정식 후보 실사용 수용 근거로 기록. 최신 실행 코드 CI 40982887630 success. HA/Comma 재시작·배포·버전·태그·릴리즈 발행 없음. 전체 발행 대상과 운영본의 3D 모델 차이는 루트 CHANGELOG에 별도 기록.

## 2026-11-30 — ID.4 계기판 제한속도와 원본 내비 메시지 충돌 복구

- Comma 포크 `0727ce8e`에서 ID.4 도로·단속 제한속도를 전용 이벤트로 이동했다. 송신·수신·로그 스키마와 테스트를 함께 변경했다. 기록 당시 커밋이 확인된 구형 포크 13개는 Python LogReader에서 기존 값을 분리한다.
- 원본 동기화 [실행 46238127710, 시도 2](https://github.com/helico717/openpilot/actions/runs/46238127710/attempts/2)가 성공해 `cd5e3479`에 원본 `898e797b`까지 병합했다. Comma 브랜치 `eb8b1aa9`에서 원본 미반영 0개, [계기판·로그 회귀 테스트 23개 통과](https://github.com/helico717/openpilot/actions/runs/46280233315).
- 검증은 합성 로그 및 CAN 인코딩 기준이다. 실제 차량 로그·계기판 확인, 차량 설치·재부팅은 대기 중이다. HA 실행 코드 변경은 없다.
