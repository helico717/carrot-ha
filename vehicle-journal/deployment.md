# 차계부 작업·발행 절차

이 문서와 루트 `AGENTS.md`, `vehicle-journal/AGENTS.md`를 먼저 읽는다.
발행 승인은 루트 지침 3절이 기준이고, 이 문서는 차계부에만 필요한 절차를 담는다.
커밋 푸시 자체는 HA 설치 코드를 갱신하지 않는다.

- 장기 기록의 원본은 HA 로컬 DB다. `.preview/`와 localhost 미리보기는 개발 확인용이며
  운영 데이터 수집·수동 쓰기 경로를 대체하지 않는다.

## 1. 수정·검증·커밋·푸시

작업 브랜치는 `main`이다. 작업 시작 점검은 루트 [AGENTS.md](../AGENTS.md)를 따른다.

```bash
git status --short
git branch --show-current
git fetch origin main
git log --oneline -5
```

다른 작업자의 변경을 덮어쓰지 않는다. 원격과 갈라졌으면 원인을 확인하고 정상 병합한다.
force push나 reset --hard로 해결하지 않는다. 변경에 맞는 검증을 실행한다.

```bash
python3 -m unittest discover -s vehicle-journal/tests -v
python3 vehicle-journal/schema/validate_schema.py
node --check custom_components/carrot_ha/frontend/carrot-vehicle-journal.js
node --check custom_components/carrot_ha/frontend/carrot-journal-panel.js
```

Python 검증에는 Pillow가 필요하다. UI 변경에는 `vehicle-journal/tests/browser-check.cjs`
브라우저 검증도 실행한다. 통합 연결부 변경은 루트의 해당 회귀 검증을 추가한다.
결과와 배포 상태를 `vehicle-journal/CHANGELOG.md`에 기록한다.

```bash
# 실제 변경 파일을 명시한다. 아래 경로는 예시다.
git add custom_components/carrot_ha/frontend/carrot-vehicle-journal.js vehicle-journal/CHANGELOG.md
git diff --cached --check
git diff --cached --stat
git commit -m "vehicle-journal: describe the change"
git push origin main
git rev-parse HEAD
git ls-remote origin refs/heads/main
```

이 단계에는 manifest 버전 상승·태그·Release가 필요 없다. DB·사진·토큰·개인 기록과
`.preview/`는 stage하지 않는다. 이미 올린 태그를 이동시키지 않는다.

## 2. 발행

프리릴리즈와 정식 발행은 [루트 지침 3절](../AGENTS.md)을 따른다.

## 각 커밋과 릴리즈의 changelog 작성·검증

모든 수정 커밋에 `vehicle-journal/CHANGELOG.md`를 함께 넣는다. 실행 코드뿐 아니라
문서·지침·테스트·설정·배포 방법 변경과 기능 제거·롤백도 기록 대상이다.
같은 날짜의 변경도 커밋 제목으로 구분하고 다음 형식을 사용한다.

```markdown
## YYYY-MM-DD — 변경 제목

- 커밋 제목: vehicle-journal: ... (생성 후 다음 기록 또는 릴리즈에서 해시 연결)
- 변경·이유: 사용자에게 달라지는 동작과 전체 변경 내용
- 관련 파일: 실행 코드·문서·테스트 경로
- 검증: 실행한 검사와 결과, 미검증 항목
- 배포: 푸시/설치/재시작/실사용 확인을 각각 구분
- 제한·후속 작업: 남아 있는 문제
```

릴리즈 준비 시 Git에서 확인한 실제 기준 태그와 대상 커밋으로 아래를 실행한다.
예시의 BASE_TAG/TARGET은 확인한 값으로 바꾼다.

```bash
git log --reverse --format='%h %s' BASE_TAG..TARGET
git diff --stat BASE_TAG..TARGET
git diff --name-status BASE_TAG..TARGET
```

각 커밋·파일 변경을 CHANGELOG.md와 대조해 누락을 보완한다. 그 전체 변경을
`.github/release-notes/<tag>.md`에 반영하고 해당 노트에 기준 태그·대상 커밋·검증·
알려진 제한을 명시한다. 여러 커밋의 같은 문제를 묶어 서술할 수 있지만 변경 자체는
빠뜨리지 않는다. 문서 변경도 별도 항목으로 남긴다. 자동 생성 커밋 목록만으로
사용자용 설명을 대신하지 않는다.

현재 release.yml은 태그별 노트 파일을 Release 본문으로 사용하고 자동 노트도 추가한다.
따라서 위 파일을 태그 푸시 전에 준비하고 발행 후 GitHub 본문에 실제로 들어갔는지
확인한다. 누락되면 노트와 기록을 보완한다. 개인 데이터·인증정보는 기록하지 않는다.
