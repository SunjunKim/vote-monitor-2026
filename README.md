# Vote Monitor 2026

2026년 제9회 전국동시지방선거 개표 현황을 선관위 선거통계시스템 데이터로 10초마다 갱신해 보여주는 웹 앱입니다.

국회의원(재·보궐), 시·도지사, 구·시·군의 장, 지방의원, 비례대표, 교육감 개표 현황을 탭으로 나눠 볼 수 있고, 관심 지역 카드는 별표로 즐겨찾기에 모아둘 수 있습니다.

## 웹에서 바로 보기

**https://vote-monitor-2026.vercel.app**

설치 없이 브라우저에서 바로 접속할 수 있습니다.

## 실행 (로컬)

```sh
npm install
npm start
```

브라우저에서 `http://127.0.0.1:4173`을 엽니다.

## 패키징

```sh
npm run build
```

빌드 결과는 `dist/`에 생성됩니다.

## 배포 파일

GitHub Releases에서 Windows x64 실행 파일과 macOS arm64/x64 실행 파일 묶음을 받을 수 있습니다.

## 웹 배포 (Vercel)

선관위 API는 CORS를 허용하지 않아 브라우저가 직접 호출할 수 없으므로, 정적 화면(`public/`)과 선관위 API를 대신 호출하는 서버리스 함수(`api/`)로 나눠 Vercel에 배포합니다. 선관위 호출·집계 로직은 로컬 서버(`server.js`)와 서버리스 함수가 [lib/nec.js](lib/nec.js)를 공유합니다.

- `api/elections.js` → `/api/elections`
- `api/summary.js` → `/api/summary/:code`
- `api/region.js` → `/api/region/:code/:cityCode`

`main` 브랜치에 push하면 Vercel이 자동으로 재배포합니다. 배포 구성은 [vercel.json](vercel.json)에 있습니다.

## 선관위 사이트 분석

개표 데이터 API와 선거유형별 조회 방식은 [docs/site-analysis.md](docs/site-analysis.md)에 정리했습니다.

정당명 추출 결과와 색상 매핑은 [docs/party-colors.md](docs/party-colors.md)에 정리했습니다.
