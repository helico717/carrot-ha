# 화면 데모

Carrot HA의 모든 화면을 가짜 데이터로 브라우저에서 눌러 보는 데모입니다. Home Assistant와 차량이 필요 없습니다. 실제 화면 코드를 그대로 쓰고, 누른 내용은 저장되지 않습니다.

필요한 것: Node.js 22 이상.

```
node demo/build.mjs
npx http-server .preview/demo-site
```

위쪽 막대에서 화면, 차량 상태, 테마, 언어를 바꿉니다.

| 도구 | 하는 일 |
| --- | --- |
| `node demo/tools/make_images.mjs` | README 그림을 `docs/images/demo/`에 다시 만듦. 이름을 적으면 그것만 만듦 |
| `node demo/tools/click_all.mjs .preview/demo-site 40 "page=car"` | 화면의 버튼과 입력칸을 자동으로 눌러 오류를 찾음 |
| `node demo/tools/make_media.mjs`, `make_log.mjs` | 가짜 주행·주차 영상과 로그를 다시 만듦 |

도구는 설치된 Chrome을 씁니다. 다른 위치의 Chrome은 `CHROME` 환경 변수로 지정합니다.

경로 자료 © OpenStreetMap contributors (ODbL).

---

**English:** a browser demo of every screen with made-up data; no Home Assistant or car needed. Build it with `node demo/build.mjs` and serve `.preview/demo-site` with any static web server. Pick English in the bar at the top.
