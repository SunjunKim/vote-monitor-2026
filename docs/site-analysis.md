# NEC VCCP09 Site Analysis

Target page:

`https://info.nec.go.kr/m/main/showDocument.xhtml?electionId=0020260603&secondMenuId=VCCP09&topMenuId=VC&`

The mobile page renders the shell first, then loads options and counting data with JSON endpoints under `https://info.nec.go.kr/m`.

## Core Data Endpoint

Counting rows are loaded from:

`/electioninfo/electionInfo_report.json`

Common query parameters:

- `electionId=0020260603`
- `secondMenuId=VCCP09`
- `electionCode=<선거유형>`
- `statementId=<선거유형별 statement>`

## Monitored Election Types

| Tab | electionCode | statementId | Fetch strategy |
| --- | --- | --- | --- |
| 국회의원 | `2` | `VCCP09_#2` | `cityCode=0` for summary (재·보궐 선거구 전국), city code for detail |
| 시·도지사 | `3` | `VCCP09_#3` | `cityCode=0` for summary, city code for detail |
| 구·시·군의 장 | `4` | `VCCP09_#4` | Fetch each city from city options |
| 시·도의회의원 | `5` | `VCCP09_#5_0` | Fetch city options, then town options, then each town |
| 구·시·군의회의원 | `6` | `VCCP09_#6_0` | Fetch city options, then town options, then each town |
| 광역의원비례대표 | `8` | `VCCP09_#8` | `cityCode=0` for summary, city code for detail |
| 기초의원비례대표 | `9` | `VCCP09_#9` | Fetch each city from city options |
| 교육감 | `11` | `VCCP09_#11` | `cityCode=0` for summary, city code for detail |

## Option Endpoints

City options:

- `/bizcommon/selectbox/selectbox_cityCodeDIBySgJson.json`
- `/bizcommon/selectbox/selectbox_cityCodeBySgJson.json`

Town options:

- `/bizcommon/selectbox/selectbox_townCodeByCityIntgSgJson.json`
- `/bizcommon/selectbox/selectbox_townCodeBySgJson.json`

## Notes

- `electionCode=2`, `3`, `8`, and `11` support a useful `cityCode=0` whole-country summary.
- `electionCode=4`, `5`, `6`, and `9` return empty data for `cityCode=0`; they must be expanded through option APIs.
- The app refreshes only the active tab every 10 seconds to avoid hammering the NEC endpoints.
- Server responses are cached briefly to prevent duplicate requests during quick tab/detail transitions.
