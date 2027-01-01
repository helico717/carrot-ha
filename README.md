> 현재 연결: Comma → 자체 수신 앱 → HA. [초기화 후 복구 안내](docs/CLEAN_INSTALL_RECOVERY.md).

# Carrot HA — Volkswagen MEB

한국어 | [English](README.en.md)

Carrotpilot이 실행 중인 콤마에서 차량 정보를 모아 집 서버의 차량 수신 앱에 저장하고 Home Assistant에서 봅니다. 배터리·충전, 주행 경로와 리플레이, 주차 녹화, 차계부를 제공하고 당근파일럿 설정을 멀리서 바꿀 수 있습니다. 주행이나 도어를 원격으로 조작하는 기능은 없습니다.

ID.4에서 사용한 구현을 일반화한 버전입니다. ID. Buzz 등 다른 MEB 차량과 모든 Carrotpilot 브랜치의 호환성을 보장하지 않습니다. HA 2026.9 이상이 필요하며 다른 차량은 아래 사전 확인을 거치세요. 현재 대시보드 API는 HA 관리자 계정만 사용할 수 있습니다.

## 주요 기능

| 화면 | 할 수 있는 일 |
| --- | --- |
| **내 차** | 배터리 잔량, 주행가능거리, 잠금, 12V 배터리, 누적거리 확인. 충전 중에는 전력과 80%·100% 예상 시각 표시 |
| **주행** | 최근 14일의 경로, 거리, 시간, 전비, 배터리 사용량. 30분 이하로 떨어진 주행 묶어 보기, 오픈파일럿 사용 통계 |
| **주행 리플레이** | 최근 14일의 영상, 계기, 지도를 함께 재생. 너드 모드에서 모터, 배터리, 바퀴별 속도와 제동, TCS·ABS 개입 표시 |
| **위치** | 마지막 주차 위치와 주소. 기둥 번호와 사진을 남기는 주차 메모 |
| **충전** | 충전 기록, 월 충전량과 요금, 날짜·시간별 배터리 사용량. 실제 청구 금액을 저장하면 지난 충전과 단가·전비·충전 손실 비교 |
| **주차 녹화** | 앞쪽과 실내를 최대 20시간 녹화. 360° 둘러보기, 1~16배속, 내려받기, 저장 폴더 변경. 주차 중 실시간 360° 보기 |
| **차계부** | 충전·주유·정비·세차·보험 등 지출 기록, 추세와 지도, 절약 비교. 주유 영수증 자동 입력, 지난 주유와 비교, 사진 첨부, 휴지통 |
| **차계부 관리** | 차량 여러 대, 내연기관 차량, 마이클 앱의 엑셀 기록 가져오기, NAS 백업과 복구 |
| **파라미터** | 당근파일럿 설정을 HA에서 변경 |
| **주행 로그** | 당근웹 로그 화면으로 최근 주행을 구간별로 보기 |
| **원격 터미널** | 주차 중 콤마 접속, 업데이트 확인, Git Pull, 재부팅 |
| **디버그** | 차량 신호와 콤마 상태 확인 |

영수증은 사진을 밖으로 보내지 않고 브라우저 안에서 읽습니다. 차계부는 한국어로만 제공합니다.

## 화면 미리보기

모든 화면은 가짜 데이터로 만든 예시입니다. 실제 차량의 기록·위치·영상은 들어 있지 않습니다.

### 내 차

<picture><source media="(prefers-color-scheme: light)" srcset="docs/images/demo/car-wide-ko-light.webp"><img src="docs/images/demo/car-wide-ko.webp" alt="내 차 첫 화면" width="100%"></picture>

<table><tr>
<td align="center"><img src="docs/images/demo/tour-ko.webp" alt="화면 둘러보기" width="260"><br><sub>화면 둘러보기</sub></td>
<td align="center"><img src="docs/images/demo/car-ko-trips.webp" alt="주행" width="260"><br><sub>주행</sub></td>
<td align="center"><img src="docs/images/demo/car-ko-parking.webp" alt="위치" width="260"><br><sub>위치</sub></td>
</tr></table>

<table><tr>
<td align="center"><img src="docs/images/demo/charging-ko.webp" alt="충전 중" width="260"><br><sub>충전 중</sub></td>
<td align="center"><img src="docs/images/demo/car-ko-charge.webp" alt="충전과 배터리" width="260"><br><sub>충전과 배터리</sub></td>
<td align="center"><img src="docs/images/demo/nvr-ko-nvr.webp" alt="주차 녹화" width="260"><br><sub>주차 녹화</sub></td>
</tr></table>

<table><tr>
<td align="center"><img src="docs/images/demo/compare-ko.webp" alt="지난 충전과 비교" width="260"><br><sub>지난 충전과 비교</sub></td>
</tr></table>

### 주차 녹화 360° 보기

<img src="docs/images/demo/parking-360-ko.webp" alt="주차 녹화를 끌어서 둘러보는 모습" width="100%">

### 주행 리플레이

<img src="docs/images/demo/replay-ko.webp" alt="주행 영상, 계기, 지도를 함께 재생하는 모습" width="100%">

<img src="docs/images/demo/nerd-ko.webp" alt="너드 모드에서 바퀴별 속도와 TCS 개입을 보는 모습" width="100%">

### 차계부

<picture><source media="(prefers-color-scheme: light)" srcset="docs/images/demo/journal-wide-light.webp"><img src="docs/images/demo/journal-wide.webp" alt="차계부 첫 화면" width="100%"></picture>

<table><tr>
<td align="center"><img src="docs/images/demo/tour-journal.webp" alt="화면 둘러보기" width="260"><br><sub>화면 둘러보기</sub></td>
<td align="center"><img src="docs/images/demo/journal-phone-1.webp" alt="추세" width="260"><br><sub>추세</sub></td>
<td align="center"><img src="docs/images/demo/journal-phone-2.webp" alt="절약 비교" width="260"><br><sub>절약 비교</sub></td>
</tr></table>

<table><tr>
<td align="center"><img src="docs/images/demo/receipt.webp" alt="영수증 자동 입력" width="260"><br><sub>영수증 자동 입력</sub></td>
</tr></table>

### 그 밖의 화면

<table><tr>
<td align="center"><img src="docs/images/demo/params.webp" alt="파라미터" width="400"><br><sub>파라미터</sub></td>
<td align="center"><img src="docs/images/demo/logs.webp" alt="주행 로그" width="400"><br><sub>주행 로그</sub></td>
</tr></table>

<table><tr>
<td align="center"><img src="docs/images/demo/terminal.webp" alt="원격 터미널" width="400"><br><sub>원격 터미널</sub></td>
<td align="center"><img src="docs/images/demo/debug.webp" alt="디버그" width="400"><br><sub>디버그</sub></td>
</tr></table>

**[데모 페이지 열기](https://helico717.github.io/carrot-ha/)**: 설치나 차량 연결 없이 브라우저에서 모든 화면을 눌러 볼 수 있습니다. 내 컴퓨터에서 실행하려면 [데모 실행 방법](demo/README.md)을 보세요.

<sub>지도 © OpenStreetMap contributors</sub>

## 사용 가이드

- [개발 및 배포 워크플로우 가이드](docs/DEVELOPMENT_WORKFLOW.md) / [AI 에이전트 개발 지침 (AGENTS.md)](AGENTS.md): **필독**. 2개 저장소 분리 아키텍처 및 Comma Git 기반 배포 원칙 (SSH 수동 파일 조작 금지).
- [원격 터미널 설정 가이드](docs/TERMINAL_SETUP.md): 셀룰러 연결에서도 주차 중 Home Assistant에서 Comma 터미널을 열고 원클릭 Git Pull 및 재부팅을 수행하는 방법.
- [대시보드·엔터티 상세 가이드](docs/GUIDE.md): 상태 배지의 문구·색상, 각 탭의 값, 모든 센서·위치 엔터티, 충전 추정과 미확인 값의 의미.
- [파라미터 원격 제어 설정 가이드](docs/COMMA_PARAM_SETUP.md): HA에서 당근파일럿 설정을 원격 튜닝하는 방법과 안전 정책.
- [Windows/Mac 수집기 복구 가이드](docs/REINSTALL.md): 콤마를 플래싱하거나 재설치했을 때 연결 정보 복구 절차.
- [주차 카메라 설치·테스트](docs/CAMERA_SETUP.md): 광각·실내 영상과 360° 보기, Git 관리 Comma 서비스에서 HA로 직접 연결.

## 처음 설치·초기화 복구

[쉬운 설치·복구 안내](docs/CLEAN_INSTALL_RECOVERY.md)를 따릅니다. HAOS 수신 앱 설치, HA 설정, Windows/Mac Comma 연결 명령을 포함합니다.

## Home Assistant에 화면 띄우기

설치를 마치고 차량 데이터가 HA에 들어온 다음에 진행합니다. HA 관리자 계정으로 로그인하세요.

| 화면 | 띄우는 방법 |
| --- | --- |
| **내 차** (상태·주행·충전·배터리) | 아래 1~3번 |
| **차계부** | 따로 할 일이 없습니다. 통합을 추가하면 왼쪽 메뉴에 `차계부`가 생깁니다 |
| 파라미터 설정, 주행 로그, 원격 터미널 | 1번 뒤 [다른 화면 추가](#다른-화면-추가) |

### 1. 화면 파일 등록 (처음 한 번)

1. **설정 → 대시보드**를 열고 오른쪽 위 점 3개 메뉴에서 **리소스**를 누릅니다.
   메뉴가 안 보이면 주소창의 HA 주소 뒤에 `/config/lovelace/resources`를 붙여 엽니다.
2. **리소스 추가**를 누르고 아래 주소를 넣습니다. 종류는 **JavaScript 모듈**입니다.

```text
/carrot_ha_static/carrot-dashboard.js
```

3. 브라우저를 새로고침합니다. 휴대전화 앱은 완전히 껐다가 다시 엽니다.

### 2. 내 차 대시보드 만들기

1. **설정 → 대시보드 → 대시보드 추가 → 처음부터 새 대시보드**를 고릅니다.
   이름은 `내 차`처럼 정하고 **사이드바에 표시**를 켭니다.
2. 만든 대시보드를 열고 오른쪽 위 연필을 누릅니다.
3. 보기(탭) 이름 옆의 연필을 눌러 보기 유형을 **패널(카드 1개)**로 바꾸고 저장합니다.
   화면 전체 너비를 쓸 수 있습니다.

### 3. 카드 넣기

1. **카드 추가**를 누르고 `Carrot`을 검색해 **Carrot HA — MEB**를 고릅니다.
   목록에 없으면 맨 아래 **수동**을 고르고 아래 내용을 붙여 넣습니다.

```yaml
type: custom:carrot-dashboard-card
```

2. 저장하고 **완료**를 누르면 끝입니다. 왼쪽 메뉴의 `내 차`에서 열 수 있습니다.

차량이 두 대 이상이면 통합을 추가할 때 정한 장치 ID를 적어 차량을 고릅니다. 차량 이름과 사진도 바꿀 수 있습니다.

```yaml
type: custom:carrot-dashboard-card
device_id: my-meb
vehicle_name: 내 ID.4
vehicle_image: /local/my-car.png
```

사진 크기와 저장 위치: [차량 이미지 안내](docs/VEHICLE-IMAGE.md).

### 다른 화면 추가

같은 방법으로 카드를 추가합니다. 보기를 하나씩 따로 만들어 넣으면 보기 편합니다.

| 화면 | 카드 | 먼저 할 일 |
| --- | --- | --- |
| 파라미터 설정 | `custom:carrot-params-card` | [파라미터 설정 안내](docs/COMMA_PARAM_SETUP.md) |
| 주행 로그 | `custom:carrot-logs-card` | [주행 로그 안내](docs/driving-logs-setup.md) |
| 원격 터미널 | `custom:carrot-terminal-card` | 리소스에 `/carrot_ha_static/carrot-terminal-card.js`도 추가. [터미널 안내](docs/TERMINAL_SETUP.md) |

```yaml
type: custom:carrot-terminal-card
device_id: my-meb
```

원격 터미널은 `device_id`를 꼭 적어야 합니다.

### 화면이 안 나올 때

| 보이는 내용 | 확인할 것 |
| --- | --- |
| `Custom element doesn't exist` 또는 구성 오류 | 1번의 리소스 주소와 종류를 확인하고 새로고침 |
| `Carrot HA 장치를 찾지 못했습니다` | 카드의 `device_id`가 통합에 넣은 값과 같은지 확인. 차량이 한 대면 그 줄을 지움 |
| 카드는 나오는데 값이 없음 | 차량 데이터가 아직 오지 않은 상태. [설치·복구 안내](docs/CLEAN_INSTALL_RECOVERY.md)의 연결 확인 |
| 다른 가족 계정에서 안 보임 | 현재는 HA 관리자 계정만 사용할 수 있음 |
| 업데이트 뒤 예전 화면이 나옴 | HA를 다시 시작하고 브라우저를 새로고침 |

## 다른 MEB 차량

- Carrotpilot이 해당 차량에서 정상 작동하는 상태에서 시작합니다.
- `vw_meb` DBC와 수집기가 요구하는 CAN 메시지가 있어야 합니다. 설치기가 형식 확인을 하지만 실차 값의 정확성까지 검증하지는 않습니다.
- 주차 상태에서 SOC·총 주행거리·외기온을 실제 표시와 비교합니다. 짧은 주행 및 충전 후 기록을 확인합니다.
- ID. Buzz의 배터리 용량을 ID.4와 같다고 가정하지 마세요. 옵션의 SOC 계산 용량을 차량에 맞게 설정합니다.
- 충전 전력은 에너지 증가량으로 추정하며 완속/급속 구분도 추정입니다. 충전기 계량값이 아닙니다.
- 인터넷이 끊겨도 수집된 미전송 기록은 재전송합니다. 전원 꺼짐 또는 CAN 미수신 구간은 복원할 수 없습니다.

## 개인정보

사용자마다 본인 집 서버의 차량 수신 앱을 사용합니다. 이 저장소로 토큰, DB, 주행 경로, 로그, 연결 설정을 올리지 마세요. 운영자는 사용자들의 데이터를 모으는 공용 서버를 제공하지 않습니다.

## 출처

폐기된 서버 구현의 출처·라이선스 및 CAN 참조 코드: `cloudflare/SOURCE.md`, `cloudflare/LICENSE.upstream`, `collector/LICENSE.reference`.
지도: Leaflet 및 OpenStreetMap. 지도 출처 표시는 유지해야 합니다.
첨부 브랜드 이미지: 프로젝트 소유자가 제공한 이미지입니다. Carrotpilot·Volkswagen·Home Assistant의 공식 제품이나 공식 인증 통합이 아닙니다.

## 대시보드 언어

HA 사용자 언어가 한국어이면 한국어, 그 외에는 영어로 표시합니다. 카드 설정에 `language: en` 또는 `language: ko`를 넣으면 고정할 수 있고 `language: auto`는 HA를 따릅니다. HA 기기 페이지의 엔터티 이름은 변경하지 않습니다.
