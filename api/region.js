const { fetchElectionRegion } = require("../lib/nec.js");

function param(req, name) {
  if (req.query && req.query[name] != null) return req.query[name];
  try {
    return new URL(req.url, "http://localhost").searchParams.get(name);
  } catch {
    return null;
  }
}

module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  try {
    const code = param(req, "code");
    const cityCode = param(req, "cityCode");
    if (!/^\d+$/.test(String(code)) || !/^\d+$/.test(String(cityCode))) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: "Invalid election or city code" }));
      return;
    }
    const data = await fetchElectionRegion(code, cityCode);
    res.setHeader("Cache-Control", "public, max-age=0, s-maxage=8, stale-while-revalidate=20");
    res.statusCode = 200;
    res.end(JSON.stringify(data));
  } catch (error) {
    res.statusCode = 502;
    res.end(JSON.stringify({ error: "선관위 데이터를 불러오지 못했습니다.", detail: error.message }));
  }
};
