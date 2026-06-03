# Vote Monitor 2026

2026년 제9회 전국동시지방선거 개표 현황을 선관위 선거통계시스템 데이터로 10초마다 갱신해 보여주는 로컬 웹 앱입니다.

시·도지사, 구·시·군의 장, 지방의원, 교육감 개표 현황을 탭으로 나눠 볼 수 있고, 관심 지역 카드는 별표로 즐겨찾기에 모아둘 수 있습니다.

## 실행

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

## 선관위 사이트 분석

개표 데이터 API와 선거유형별 조회 방식은 [docs/site-analysis.md](docs/site-analysis.md)에 정리했습니다.

정당명 추출 결과와 색상 매핑은 [docs/party-colors.md](docs/party-colors.md)에 정리했습니다.
