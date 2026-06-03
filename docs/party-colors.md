# Party Color Mapping

The NEC `VCCP09` vote-counting JSON contains party names in `JD01`, `JD02`, ... fields, but it does not provide party color values. The app therefore uses a local party-name color map.

The party list below was extracted from all monitored election types except `국회의원선거(electionCode=2)`.

| Party | Color |
| --- | --- |
| 개혁신당 | `#ff7210` |
| 거지당 | `#64748b` |
| 공화당 | `#b91c1c` |
| 국민당 | `#005bac` |
| 국민대통합당 | `#7c3aed` |
| 국민연합 | `#1446a0` |
| 국민의힘 | `#d33838` |
| 국민주권당 | `#5b4bb2` |
| 기독당 | `#1f4e9a` |
| 기본소득당 | `#00a99d` |
| 노동당 | `#e4002b` |
| 녹색당 | `#39a935` |
| 대한국민당 | `#2f5597` |
| 더불어민주당 | `#156fd6` |
| 무소속 | `#747b86` |
| 미래연대 | `#0ea5e9` |
| 사회민주당 | `#d61f2c` |
| 새미래민주당 | `#45a6e8` |
| 여성의당 | `#7b3f98` |
| 자유민주당 | `#1d4ed8` |
| 자유와혁신 | `#e75a24` |
| 자유통일당 | `#1e3a8a` |
| 정의당 | `#ffcc00` |
| 조국혁신당 | `#0073cf` |
| 진보당 | `#d6001c` |
| 친미연합 | `#2563eb` |
| 한국독립당 | `#6b7280` |
| 한나라당 | `#0095da` |

If the NEC data introduces a party name that is not in this table, the app assigns a stable fallback color from a small neutral palette based on the party name hash.
