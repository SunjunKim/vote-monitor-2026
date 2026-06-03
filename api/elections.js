const { ELECTIONS } = require("../lib/nec.js");

module.exports = (req, res) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=300, stale-while-revalidate=600");
  res.statusCode = 200;
  res.end(JSON.stringify({ elections: ELECTIONS }));
};
