// Shared NEC (선관위) data-fetching logic used by both the local server (server.js,
// also packaged into the desktop binaries) and the Vercel serverless functions in api/.

const NEC_BASE = "https://info.nec.go.kr/m";
const ELECTION_ID = "0020260603";
const SECOND_MENU_ID = "VCCP09";
const COMMON_PARAMS = {
  electionId: ELECTION_ID,
  secondMenuId: SECOND_MENU_ID
};

const ELECTIONS = [
  {
    code: "2",
    name: "국회의원",
    statementId: "VCCP09_#2",
    strategy: "district",
    cityEndpoint: "selectbox_cityCodeBySgJson.json"
  },
  {
    code: "3",
    name: "시·도지사",
    statementId: "VCCP09_#3",
    strategy: "national",
    cityEndpoint: "selectbox_cityCodeDIBySgJson.json"
  },
  {
    code: "4",
    name: "구·시·군의 장",
    statementId: "VCCP09_#4",
    strategy: "city",
    cityEndpoint: "selectbox_cityCodeBySgJson.json"
  },
  {
    code: "5",
    name: "시·도의회의원",
    statementId: "VCCP09_#5_0",
    strategy: "town",
    cityEndpoint: "selectbox_cityCodeDIBySgJson.json",
    townEndpoint: "selectbox_townCodeByCityIntgSgJson.json"
  },
  {
    code: "6",
    name: "구·시·군의회의원",
    statementId: "VCCP09_#6_0",
    strategy: "town",
    cityEndpoint: "selectbox_cityCodeBySgJson.json",
    townEndpoint: "selectbox_townCodeBySgJson.json"
  },
  {
    code: "8",
    name: "광역의원비례대표",
    statementId: "VCCP09_#8",
    strategy: "national",
    cityEndpoint: "selectbox_cityCodeDIBySgJson.json"
  },
  {
    code: "9",
    name: "기초의원비례대표",
    statementId: "VCCP09_#9",
    strategy: "city",
    cityEndpoint: "selectbox_cityCodeBySgJson.json"
  },
  {
    code: "11",
    name: "교육감",
    statementId: "VCCP09_#11",
    strategy: "national",
    cityEndpoint: "selectbox_cityCodeDIBySgJson.json"
  }
];

const electionByCode = new Map(ELECTIONS.map((election) => [election.code, election]));
const cache = new Map();
const CACHE_MS = 7000;
const MAX_CONCURRENCY = 8;

function necUrl(path, params) {
  const url = new URL(`${NEC_BASE}${path}`);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  return url;
}

function getElection(code) {
  const election = electionByCode.get(String(code));
  if (!election) {
    throw new Error(`Unsupported electionCode ${code}`);
  }
  return election;
}

async function cached(key, load) {
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && now - hit.time < CACHE_MS) {
    return hit.value;
  }
  const value = await load();
  cache.set(key, { time: now, value });
  return value;
}

async function mapLimited(items, limit, iteratee) {
  const results = [];
  let index = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (index < items.length) {
      const current = index;
      index += 1;
      results[current] = await iteratee(items[current], current);
    }
  });
  await Promise.all(workers);
  return results;
}

async function fetchJsonFromNec(path, params) {
  const url = necUrl(path, params);
  const response = await fetch(url, {
    headers: {
      "Accept": "application/json",
      "User-Agent": "Mozilla/5.0 NEC live dashboard"
    }
  });

  if (!response.ok) {
    throw new Error(`NEC response ${response.status}`);
  }

  const data = await response.json();
  const header = data?.jsonResult?.header;
  if (header?.result && header.result !== "ok") {
    throw new Error(header.errorMessage || "NEC API error");
  }

  return data?.jsonResult?.body || [];
}

async function fetchOptions(endpoint, params) {
  return fetchJsonFromNec(`/bizcommon/selectbox/${endpoint}`, params);
}

async function fetchCityOptions(election) {
  return cached(`city:${election.code}`, () => fetchOptions(election.cityEndpoint, {
    ...COMMON_PARAMS,
    electionCode: election.code
  }));
}

async function fetchTownOptions(election, cityCode) {
  return cached(`town:${election.code}:${cityCode}`, () => fetchOptions(election.townEndpoint, {
    ...COMMON_PARAMS,
    electionCode: election.code,
    cityCode
  }));
}

async function fetchNecReport(election, params = {}) {
  return fetchJsonFromNec("/electioninfo/electionInfo_report.json", {
    ...COMMON_PARAMS,
    electionCode: election.code,
    statementId: election.statementId,
    ...params
  });
}

function withMeta(row, election, cityCode, townCode) {
  return {
    ...row,
    electionCode: election.code,
    cityCode: String(cityCode ?? row.SDID ?? ""),
    townCode: townCode ? String(townCode) : undefined
  };
}

async function fetchCityReport(election, cityCode) {
  const rows = await fetchNecReport(election, { cityCode });
  return rows.map((row) => withMeta(row, election, cityCode));
}

async function fetchTownReport(election, cityCode, townCode) {
  const rows = await fetchNecReport(election, {
    cityCode,
    townCode,
    sggCityCode: -1
  });
  return rows.map((row) => withMeta(row, election, cityCode, townCode));
}

async function fetchElectionSummary(electionCode) {
  const election = getElection(electionCode);
  let rows = [];

  if (election.strategy === "national" || election.strategy === "district") {
    rows = (await fetchNecReport(election, { cityCode: 0 })).map((row) => withMeta(row, election, row.SDID));
  } else if (election.strategy === "city") {
    const cities = await fetchCityOptions(election);
    const cityRows = await mapLimited(cities, MAX_CONCURRENCY, (city) => fetchCityReport(election, city.CODE));
    rows = cityRows.flat();
  } else if (election.strategy === "town") {
    const cities = await fetchCityOptions(election);
    const townGroups = await mapLimited(cities, MAX_CONCURRENCY, async (city) => {
      const towns = await fetchTownOptions(election, city.CODE);
      const townRows = await mapLimited(towns, MAX_CONCURRENCY, (town) => fetchTownReport(election, city.CODE, town.CODE));
      return townRows.flat();
    });
    rows = townGroups.flat();
  }

  return {
    election,
    fetchedAt: new Date().toISOString(),
    rows
  };
}

async function fetchElectionRegion(electionCode, cityCode) {
  const election = getElection(electionCode);
  let rows = [];

  if (election.strategy === "town") {
    const towns = await fetchTownOptions(election, cityCode);
    const townRows = await mapLimited(towns, MAX_CONCURRENCY, (town) => fetchTownReport(election, cityCode, town.CODE));
    rows = townRows.flat();
  } else {
    rows = await fetchCityReport(election, cityCode);
  }

  return {
    election,
    fetchedAt: new Date().toISOString(),
    rows
  };
}

module.exports = {
  ELECTIONS,
  getElection,
  cached,
  fetchElectionSummary,
  fetchElectionRegion
};
