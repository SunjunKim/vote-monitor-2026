const REFRESH_SECONDS = 10;
const FAVORITES_TAB = "favorites";
const FAVORITES_STORAGE_KEY = "vote-monitor-2026:favorites";
const PARTY_COLORS = {
  "개혁신당": { bg: "#ff7210", fg: "#ffffff" },
  "거지당": { bg: "#64748b", fg: "#ffffff" },
  "공화당": { bg: "#b91c1c", fg: "#ffffff" },
  "국민당": { bg: "#005bac", fg: "#ffffff" },
  "국민대통합당": { bg: "#7c3aed", fg: "#ffffff" },
  "국민연합": { bg: "#1446a0", fg: "#ffffff" },
  "국민의힘": { bg: "#d33838", fg: "#ffffff" },
  "국민주권당": { bg: "#5b4bb2", fg: "#ffffff" },
  "기독당": { bg: "#1f4e9a", fg: "#ffffff" },
  "기본소득당": { bg: "#00a99d", fg: "#ffffff" },
  "노동당": { bg: "#e4002b", fg: "#ffffff" },
  "녹색당": { bg: "#39a935", fg: "#ffffff" },
  "대한국민당": { bg: "#2f5597", fg: "#ffffff" },
  "더불어민주당": { bg: "#156fd6", fg: "#ffffff" },
  "무소속": { bg: "#747b86", fg: "#ffffff" },
  "미래연대": { bg: "#0ea5e9", fg: "#ffffff" },
  "사회민주당": { bg: "#d61f2c", fg: "#ffffff" },
  "새미래민주당": { bg: "#45a6e8", fg: "#ffffff" },
  "여성의당": { bg: "#7b3f98", fg: "#ffffff" },
  "자유민주당": { bg: "#1d4ed8", fg: "#ffffff" },
  "자유와혁신": { bg: "#e75a24", fg: "#ffffff" },
  "자유통일당": { bg: "#1e3a8a", fg: "#ffffff" },
  "정의당": { bg: "#ffcc00", fg: "#172033" },
  "조국혁신당": { bg: "#0073cf", fg: "#ffffff" },
  "진보당": { bg: "#d6001c", fg: "#ffffff" },
  "친미연합": { bg: "#2563eb", fg: "#ffffff" },
  "한국독립당": { bg: "#6b7280", fg: "#ffffff" },
  "한나라당": { bg: "#0095da", fg: "#ffffff" }
};
const FALLBACK_COLORS = ["#64748b", "#8b5cf6", "#0f766e", "#b45309", "#be185d", "#475569"];

const state = {
  mode: "summary",
  activeElection: "3",
  elections: [],
  selectedRegion: null,
  detailOrigin: null,
  summaryRows: [],
  detailRows: [],
  loading: false,
  countdown: REFRESH_SECONDS,
  refreshTimer: null,
  countdownTimer: null
};

const els = {
  refreshButton: document.querySelector("#refreshButton"),
  backButton: document.querySelector("#backButton"),
  statusText: document.querySelector("#statusText"),
  updatedAt: document.querySelector("#updatedAt"),
  countdown: document.querySelector("#countdown"),
  tabs: document.querySelector("#electionTabs"),
  homeView: document.querySelector("#homeView"),
  detailView: document.querySelector("#detailView"),
  summaryTitle: document.querySelector("#summaryTitle"),
  summaryDescription: document.querySelector("#summaryDescription"),
  summaryGrid: document.querySelector("#summaryGrid"),
  detailGrid: document.querySelector("#detailGrid"),
  detailTitle: document.querySelector("#detailTitle"),
  detailSummary: document.querySelector("#detailSummary"),
  emptyTemplate: document.querySelector("#emptyTemplate")
};

function setStatus(text) {
  els.statusText.textContent = text;
}

function formatTime(iso) {
  if (!iso) return "-";
  return new Intl.DateTimeFormat("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  }).format(new Date(iso));
}

function numberValue(value) {
  if (value === null || value === undefined) return 0;
  return Number(String(value).replaceAll(",", "")) || 0;
}

function percentValue(value) {
  return Math.max(0, Math.min(100, Number(value) || 0));
}

function regionName(row) {
  if (row.SDNAME && row.SDNAME !== "소계") return row.SDNAME;
  return row.SGGNAME || row.WIWNAME || "지역";
}

function districtName(row) {
  return row.WIWNAME === "합계" ? regionName(row) : row.WIWNAME || regionName(row);
}

function isFavoritesView() {
  return state.activeElection === FAVORITES_TAB;
}

function activeElection() {
  return state.elections.find((election) => election.code === state.activeElection) || {
    code: state.activeElection,
    name: "개표진행상황",
    strategy: "national"
  };
}

function readFavorites() {
  try {
    const parsed = JSON.parse(localStorage.getItem(FAVORITES_STORAGE_KEY) || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function writeFavorites(favorites) {
  localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
}

function favoriteKey(row, election = activeElection()) {
  return [
    election.code,
    row.cityCode,
    row.SDID,
    row.SDNAME,
    row.townCode,
    row.SGGID,
    row.SGGNAME,
    row.WIWID,
    row.WIWNAME
  ].map((value) => String(value || "")).join("|");
}

function favoriteSnapshot(row, election, title, subtitle) {
  return {
    key: favoriteKey(row, election),
    electionCode: election.code,
    electionName: election.name,
    electionStrategy: election.strategy,
    title,
    subtitle,
    row
  };
}

function favoriteList() {
  return Object.values(readFavorites()).sort((a, b) => {
    const electionCompare = String(a.electionName || "").localeCompare(String(b.electionName || ""), "ko");
    if (electionCompare !== 0) return electionCompare;
    return String(a.title || "").localeCompare(String(b.title || ""), "ko");
  });
}

function syncFavoriteSnapshot(snapshot) {
  const favorites = readFavorites();
  if (!favorites[snapshot.key]) return false;
  favorites[snapshot.key] = snapshot;
  writeFavorites(favorites);
  return true;
}

function toggleFavorite(snapshot) {
  const favorites = readFavorites();
  const isFavorite = Boolean(favorites[snapshot.key]);

  if (isFavorite) {
    delete favorites[snapshot.key];
  } else {
    favorites[snapshot.key] = snapshot;
  }

  writeFavorites(favorites);
  renderTabs();

  if (isFavoritesView()) {
    renderFavorites();
    return;
  }

  if (state.mode === "detail") {
    renderDetail();
  } else {
    renderSummary();
  }
}

function rowTitle(row, election = activeElection()) {
  if (election.strategy === "national") {
    return row.WIWNAME === "합계" ? regionName(row) : districtName(row);
  }

  if (election.strategy === "district") {
    return row.WIWNAME === "소계" ? row.SGGNAME || regionName(row) : row.WIWNAME || row.SGGNAME || regionName(row);
  }

  if (election.code === "4" || election.code === "9") {
    return row.WIWNAME && row.WIWNAME !== "소계" ? row.WIWNAME : row.SGGNAME || regionName(row);
  }

  return row.SGGNAME || row.WIWNAME || regionName(row);
}

function rowSubtitle(row, election = activeElection()) {
  if (election.strategy === "national") return "";
  if (election.strategy === "district") return row.SDNAME && row.SDNAME !== "소계" ? row.SDNAME : "";
  if (election.strategy === "city") return row.SDNAME || "";
  return [row.SDNAME, row.WIWNAME].filter(Boolean).join(" · ");
}

function partyClass(party) {
  if (party === "더불어민주당") return "party-democratic";
  if (party === "국민의힘") return "party-power";
  if (party === "개혁신당") return "party-reform";
  return "party-other";
}

function partyColor(party) {
  if (PARTY_COLORS[party]) return PARTY_COLORS[party];

  let hash = 0;
  for (const char of String(party || "기타")) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return { bg: FALLBACK_COLORS[hash % FALLBACK_COLORS.length], fg: "#ffffff" };
}

function candidatesFromRow(row) {
  const count = Number(row.HUBOSU) || 0;
  const candidates = [];

  for (let index = 1; index <= count; index += 1) {
    const key = String(index).padStart(2, "0");
    const name = row[`HUBO${key}`];
    const party = row[`JD${key}`];
    const votes = row[`DUGSU${key}`];
    const rate = row[`DUGYUL${key}`];

    if (!name && !party) continue;

    candidates.push({
      name: name || party || "후보",
      party: party || "기타",
      votes: votes || "0",
      rate: rate || "0.00",
      votesNumber: numberValue(votes)
    });
  }

  return candidates.sort((a, b) => b.votesNumber - a.votesNumber);
}

function leadingStatus(candidates) {
  if (candidates.length === 0) {
    return { label: "미집계", color: partyColor("무소속"), isContest: false };
  }

  const leader = candidates[0];
  const runnerUp = candidates[1];
  const gap = runnerUp ? Number(leader.rate) - Number(runnerUp.rate) : 100;

  if (gap <= 3) {
    return { label: "경합", color: { bg: "#e5e7eb", fg: "#344054" }, isContest: true };
  }

  return {
    label: leader.party,
    color: partyColor(leader.party),
    isContest: false
  };
}

function summaryRows(rows, election = activeElection()) {
  if (election.strategy === "national") {
    return rows.filter((row) => row.WIWNAME === "합계" && Number(row.SDID) > 0);
  }

  if (election.strategy === "district") {
    return rows.filter((row) => row.WIWNAME === "소계" && row.SGGNAME);
  }

  if (election.strategy === "city") {
    return rows.filter((row) => row.WIWNAME !== "소계" && Number(row.WIWID) > 0 && row.MUTU_SGG !== "Y");
  }

  return rows.filter((row) => row.MUTU_SGG !== "Y" && row.SGGNAME);
}

function detailRows(rows, election = activeElection()) {
  if (election.strategy === "national") {
    return rows.filter((row) => row.WIWNAME !== "합계" && row.MUTU_SGG !== "Y");
  }

  if (election.strategy === "district") {
    const sggId = state.selectedRegion?.sggId;
    return rows.filter((row) => row.WIWNAME !== "소계" && (!sggId || String(row.SGGID) === sggId));
  }

  if (election.strategy === "city") {
    return rows.filter((row) => row.WIWNAME !== "소계" && Number(row.WIWID) > 0 && row.MUTU_SGG !== "Y");
  }

  return rows.filter((row) => row.MUTU_SGG !== "Y" && row.SGGNAME);
}

async function fetchJson(url) {
  const response = await fetch(url);
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.detail || data?.error || "데이터 요청 실패");
  }
  return data;
}

function emptyNode() {
  return els.emptyTemplate.content.firstElementChild.cloneNode(true);
}

function metric(label, value) {
  const item = document.createElement("div");
  item.className = "metric";
  item.innerHTML = `<span>${label}</span><strong>${value || "0"}</strong>`;
  return item;
}

function renderCandidate(candidate) {
  const item = document.createElement("div");
  const color = partyColor(candidate.party);
  item.className = `candidate-row ${partyClass(candidate.party)}`;
  item.style.setProperty("--party-color", color.bg);
  const rate = percentValue(candidate.rate);
  item.innerHTML = `
    <div class="candidate-meta">
      <span class="candidate-name">${candidate.name}<span class="party"> · ${candidate.party}</span></span>
      <span class="votes">${candidate.votes}</span>
      <span class="votes">${candidate.rate}%</span>
    </div>
    <div class="bar-track" aria-hidden="true"><div class="bar-fill" style="width: ${rate}%"></div></div>
  `;
  return item;
}

function renderCardStatus(row, candidates) {
  const status = document.createElement("div");
  const countRate = percentValue(row.GAEPYOYUL);
  const leader = leadingStatus(candidates);
  status.className = "card-status";
  status.innerHTML = `
    <div class="count-progress">
      <div class="progress-label">
        <span>총 개표율</span>
        <strong>${row.GAEPYOYUL || "0.00"}%</strong>
      </div>
      <div class="count-track" aria-hidden="true">
        <div class="count-fill" style="width: ${countRate}%"></div>
      </div>
    </div>
    <span class="leader-badge ${leader.isContest ? "leader-contest" : ""}" style="--leader-bg: ${leader.color.bg}; --leader-fg: ${leader.color.fg};">${leader.label}</span>
  `;
  return status;
}

function renderFavoriteButton(snapshot, isFavorite) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `favorite-button ${isFavorite ? "active" : ""}`;
  button.setAttribute("aria-label", isFavorite ? "즐겨찾기 해제" : "즐겨찾기 추가");
  button.setAttribute("aria-pressed", String(isFavorite));
  button.title = isFavorite ? "즐겨찾기 해제" : "즐겨찾기 추가";
  button.textContent = isFavorite ? "★" : "☆";
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    toggleFavorite(snapshot);
  });
  return button;
}

function renderCard(row, options = {}) {
  const wrapper = document.createElement("article");
  wrapper.className = "region-card";
  if (options.clickable) {
    const handler = options.onClick || (() => openDetail(row));
    wrapper.classList.add("clickable");
    wrapper.tabIndex = 0;
    wrapper.setAttribute("role", "button");
    wrapper.addEventListener("click", handler);
    wrapper.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      handler();
    });
  }

  const inner = document.createElement("div");
  inner.className = "card-inner";

  const election = options.election || activeElection();
  const titleText = options.title || rowTitle(row, election);
  const subtitleText = options.subtitle ?? rowSubtitle(row, election);
  const snapshot = favoriteSnapshot(row, election, titleText, subtitleText);
  const isFavorite = Boolean(readFavorites()[snapshot.key]);
  if (!isFavoritesView()) {
    syncFavoriteSnapshot(snapshot);
  }

  const title = document.createElement("div");
  title.className = "card-title";
  const heading = document.createElement("h3");
  heading.textContent = titleText;
  title.append(heading, renderFavoriteButton(snapshot, isFavorite));

  const subtitle = document.createElement("p");
  subtitle.className = "card-subtitle";
  subtitle.textContent = subtitleText;

  const candidates = candidatesFromRow(row);

  const metrics = document.createElement("div");
  metrics.className = "metrics";
  metrics.append(
    metric("투표수", row.TUSU),
    metric("득표 합계", row.TOTALDUGSU),
    metric("무효", row.MUTUSU)
  );

  const candidateList = document.createElement("div");
  candidateList.className = "candidate-list";
  candidates.forEach((candidate) => {
    candidateList.append(renderCandidate(candidate));
  });

  inner.append(title);
  if (subtitleText) {
    inner.append(subtitle);
  }
  inner.append(renderCardStatus(row, candidates), metrics, candidateList);
  wrapper.append(inner);
  return wrapper;
}

function renderTabs() {
  els.tabs.replaceChildren();

  for (const election of state.elections) {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.className = "tab-button";
    tab.textContent = election.name;
    tab.setAttribute("aria-selected", String(election.code === state.activeElection));
    if (election.code === state.activeElection) {
      tab.classList.add("active");
    }
    tab.addEventListener("click", () => switchElection(election.code));
    els.tabs.append(tab);
  }

  const favoriteTab = document.createElement("button");
  favoriteTab.type = "button";
  favoriteTab.className = "tab-button favorite-tab";
  favoriteTab.textContent = `즐겨찾기 ${favoriteList().length}`;
  favoriteTab.setAttribute("aria-selected", String(isFavoritesView()));
  if (isFavoritesView()) {
    favoriteTab.classList.add("active");
  }
  favoriteTab.addEventListener("click", () => switchElection(FAVORITES_TAB));
  els.tabs.append(favoriteTab);
}

function renderSummary() {
  const election = activeElection();
  const rows = summaryRows(state.summaryRows, election);
  els.summaryTitle.textContent = `${election.name} 전체 현황`;
  els.summaryDescription.textContent = "각 카드를 누르면 구·시·군별 세부 개표 현황을 볼 수 있습니다.";
  els.summaryGrid.replaceChildren();
  if (rows.length === 0) {
    els.summaryGrid.append(emptyNode());
    return;
  }

  for (const row of rows) {
    els.summaryGrid.append(renderCard(row, { clickable: true, election, title: rowTitle(row, election), subtitle: rowSubtitle(row, election) }));
  }
}

function renderFavorites() {
  const favorites = favoriteList();
  els.summaryTitle.textContent = "즐겨찾기";
  els.summaryDescription.textContent = "별표한 개표 현황";
  els.summaryGrid.replaceChildren();

  if (favorites.length === 0) {
    els.summaryGrid.append(emptyNode());
    setStatus("즐겨찾기 0개 카드 표시 중");
    return;
  }

  for (const favorite of favorites) {
    const election = favoriteElection(favorite) || {
      code: favorite.electionCode,
      name: favorite.electionName,
      strategy: favorite.electionStrategy || "national"
    };
    const subtitle = [favorite.electionName, favorite.subtitle].filter(Boolean).join(" · ");
    const clickable = favoriteHasDetail(favorite);
    els.summaryGrid.append(renderCard(favorite.row, {
      election,
      title: favorite.title,
      subtitle,
      clickable,
      onClick: clickable ? () => openFavoriteDetail(favorite) : undefined
    }));
  }
  setStatus(`즐겨찾기 ${favorites.length}개 카드 표시 중`);
}

function renderDetail() {
  const election = activeElection();
  els.detailTitle.textContent = `${state.selectedRegion?.name || "지역"} · ${election.name}`;
  els.detailSummary.replaceChildren();
  els.detailGrid.replaceChildren();

  let aggregate = null;
  if (election.strategy === "national") {
    aggregate = state.detailRows.find((row) => row.WIWNAME === "합계");
  } else if (election.strategy === "district") {
    const sggId = state.selectedRegion?.sggId;
    aggregate = state.detailRows.find((row) => row.WIWNAME === "소계" && (!sggId || String(row.SGGID) === sggId));
  }
  if (aggregate) {
    const aggregateTitle = election.strategy === "district" ? `${aggregate.SGGNAME} 전체` : `${regionName(aggregate)} 전체`;
    els.detailSummary.append(renderCard(aggregate, { election, title: aggregateTitle }));
  }

  const rows = detailRows(state.detailRows, election);
  if (rows.length === 0) {
    els.detailGrid.append(emptyNode());
    return;
  }

  for (const row of rows) {
    els.detailGrid.append(renderCard(row, { election, title: rowTitle(row, election), subtitle: rowSubtitle(row, election) }));
  }
}

function showHome() {
  state.mode = "summary";
  state.selectedRegion = null;
  els.homeView.classList.remove("hidden");
  els.detailView.classList.add("hidden");
  if (isFavoritesView()) {
    renderFavorites();
  } else {
    renderSummary();
  }
}

async function openDetail(row, origin = null) {
  const election = activeElection();
  state.mode = "detail";
  state.detailOrigin = origin;
  if (election.strategy === "district") {
    state.selectedRegion = {
      code: String(row.cityCode || row.SDID),
      sggId: String(row.SGGID),
      name: row.SGGNAME || regionName(row)
    };
  } else {
    state.selectedRegion = {
      code: String(row.cityCode || row.SDID),
      name: election.strategy === "national" ? regionName(row) : row.SDNAME || regionName(row)
    };
  }
  els.homeView.classList.add("hidden");
  els.detailView.classList.remove("hidden");
  await loadData();
}

function favoriteElection(favorite) {
  return state.elections.find((election) => election.code === favorite.electionCode) || null;
}

function favoriteHasDetail(favorite) {
  const election = favoriteElection(favorite);
  if (!election) return false;
  return summaryRows([favorite.row], election).length > 0;
}

async function openFavoriteDetail(favorite) {
  const election = favoriteElection(favorite);
  if (!election) return;
  state.activeElection = election.code;
  state.summaryRows = [];
  state.detailRows = [];
  renderTabs();
  await openDetail(favorite.row, FAVORITES_TAB);
}

function switchElection(code) {
  if (state.activeElection === code) return;
  state.activeElection = code;
  state.mode = "summary";
  state.selectedRegion = null;
  state.detailOrigin = null;
  state.summaryRows = [];
  state.detailRows = [];
  resetCountdown();
  renderTabs();
  showHome();
  if (isFavoritesView()) {
    els.updatedAt.textContent = "-";
    setStatus(`즐겨찾기 ${favoriteList().length}개 카드 표시 중`);
  } else {
    loadData();
  }
}

async function loadData() {
  if (state.loading) return;
  state.loading = true;
  els.refreshButton.disabled = true;
  setStatus("갱신 중");

  try {
    if (isFavoritesView()) {
      renderFavorites();
      els.updatedAt.textContent = "-";
      resetCountdown();
      return;
    }

    const election = activeElection();
    if (state.mode === "detail" && state.selectedRegion) {
      const data = await fetchJson(`/api/region/${election.code}/${state.selectedRegion.code}`);
      state.detailRows = data.rows || [];
      els.updatedAt.textContent = formatTime(data.fetchedAt);
      renderDetail();
      setStatus(`${election.name} · ${state.selectedRegion.name} 세부 현황 표시 중`);
    } else {
      const data = await fetchJson(`/api/summary/${election.code}`);
      state.summaryRows = data.rows || [];
      els.updatedAt.textContent = formatTime(data.fetchedAt);
      renderSummary();
      setStatus(`${election.name} ${summaryRows(state.summaryRows, election).length}개 카드 표시 중`);
    }
    resetCountdown();
  } catch (error) {
    setStatus(error.message);
  } finally {
    state.loading = false;
    els.refreshButton.disabled = false;
  }
}

function resetCountdown() {
  state.countdown = REFRESH_SECONDS;
  els.countdown.textContent = String(state.countdown);
}

function startTimers() {
  clearInterval(state.refreshTimer);
  clearInterval(state.countdownTimer);

  state.refreshTimer = setInterval(loadData, REFRESH_SECONDS * 1000);
  state.countdownTimer = setInterval(() => {
    state.countdown = state.countdown <= 1 ? REFRESH_SECONDS : state.countdown - 1;
    els.countdown.textContent = String(state.countdown);
  }, 1000);
}

els.refreshButton.addEventListener("click", loadData);
els.backButton.addEventListener("click", () => {
  if (state.detailOrigin === FAVORITES_TAB) {
    switchElection(FAVORITES_TAB);
    return;
  }
  showHome();
  loadData();
});

async function init() {
  const data = await fetchJson("/api/elections");
  state.elections = data.elections || [];
  renderTabs();
  startTimers();
  loadData();
}

init();
