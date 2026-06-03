const REFRESH_SECONDS = 10;

const state = {
  mode: "summary",
  selectedRegion: null,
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
  homeView: document.querySelector("#homeView"),
  detailView: document.querySelector("#detailView"),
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

function partyClass(party) {
  if (party === "더불어민주당") return "party-democratic";
  if (party === "국민의힘") return "party-power";
  if (party === "개혁신당") return "party-reform";
  return "party-other";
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
    return { label: "미집계", className: "leader-other" };
  }

  const leader = candidates[0];
  const runnerUp = candidates[1];
  const gap = runnerUp ? Number(leader.rate) - Number(runnerUp.rate) : 100;

  if (gap <= 3) {
    return { label: "경합", className: "leader-contest" };
  }

  return {
    label: leader.party,
    className: partyClass(leader.party).replace("party-", "leader-")
  };
}

function summaryRows(rows) {
  return rows.filter((row) => row.WIWNAME === "합계" && Number(row.SDID) > 0);
}

function detailRows(rows) {
  return rows.filter((row) => row.WIWNAME !== "합계" && row.MUTU_SGG !== "Y");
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
  item.className = `candidate-row ${partyClass(candidate.party)}`;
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
    <span class="leader-badge ${leader.className}">${leader.label}</span>
  `;
  return status;
}

function renderCard(row, options = {}) {
  const wrapper = document.createElement(options.clickable ? "button" : "article");
  wrapper.className = "region-card";
  if (options.clickable) {
    wrapper.type = "button";
    wrapper.addEventListener("click", () => openDetail(row));
  }

  const inner = document.createElement("div");
  inner.className = "card-inner";

  const title = document.createElement("div");
  title.className = "card-title";
  title.innerHTML = `
    <h3>${options.title || regionName(row)}</h3>
  `;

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

  inner.append(title, renderCardStatus(row, candidates), metrics, candidateList);
  wrapper.append(inner);
  return wrapper;
}

function renderSummary() {
  els.summaryGrid.replaceChildren();
  if (state.summaryRows.length === 0) {
    els.summaryGrid.append(emptyNode());
    return;
  }

  for (const row of state.summaryRows) {
    els.summaryGrid.append(renderCard(row, { clickable: true }));
  }
}

function renderDetail() {
  els.detailTitle.textContent = state.selectedRegion?.name || "지역";
  els.detailSummary.replaceChildren();
  els.detailGrid.replaceChildren();

  const aggregate = state.detailRows.find((row) => row.WIWNAME === "합계");
  if (aggregate) {
    els.detailSummary.append(renderCard(aggregate, { title: `${regionName(aggregate)} 전체` }));
  }

  const rows = detailRows(state.detailRows);
  if (rows.length === 0) {
    els.detailGrid.append(emptyNode());
    return;
  }

  for (const row of rows) {
    els.detailGrid.append(renderCard(row, { title: districtName(row) }));
  }
}

function showHome() {
  state.mode = "summary";
  state.selectedRegion = null;
  els.homeView.classList.remove("hidden");
  els.detailView.classList.add("hidden");
  renderSummary();
}

async function openDetail(row) {
  state.mode = "detail";
  state.selectedRegion = {
    code: String(row.SDID),
    name: regionName(row)
  };
  els.homeView.classList.add("hidden");
  els.detailView.classList.remove("hidden");
  await loadData();
}

async function loadData() {
  if (state.loading) return;
  state.loading = true;
  els.refreshButton.disabled = true;
  setStatus("갱신 중");

  try {
    if (state.mode === "detail" && state.selectedRegion) {
      const data = await fetchJson(`/api/region/${state.selectedRegion.code}`);
      state.detailRows = data.rows || [];
      els.updatedAt.textContent = formatTime(data.fetchedAt);
      renderDetail();
      setStatus(`${state.selectedRegion.name} 세부 현황 표시 중`);
    } else {
      const data = await fetchJson("/api/summary");
      state.summaryRows = summaryRows(data.rows || []);
      els.updatedAt.textContent = formatTime(data.fetchedAt);
      renderSummary();
      setStatus(`${state.summaryRows.length}개 지역 표시 중`);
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
  showHome();
  loadData();
});

startTimers();
loadData();
