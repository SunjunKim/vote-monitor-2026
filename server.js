const { createServer } = require("node:http");
const { spawn } = require("node:child_process");
const { readFile } = require("node:fs/promises");
const { extname, join, normalize } = require("node:path");

const {
  ELECTIONS,
  cached,
  fetchElectionSummary,
  fetchElectionRegion
} = require("./lib/nec.js");

const publicDir = join(__dirname, "public");
const START_PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || "127.0.0.1";
const IS_PACKAGED = Boolean(process.pkg);

const mimeTypes = new Map([
  [".html", "text/html; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".svg", "image/svg+xml; charset=utf-8"]
]);

function jsonResponse(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(payload));
}

function openBrowser(url) {
  if (process.env.NO_OPEN === "1") return;

  const platform = process.platform;
  const command = platform === "darwin" ? "open" : platform === "win32" ? "cmd" : "xdg-open";
  const args = platform === "win32" ? ["/c", "start", "", url] : [url];
  const child = spawn(command, args, {
    detached: true,
    stdio: "ignore"
  });
  child.unref();
}

async function serveStatic(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const requestPath = url.pathname === "/" ? "/index.html" : url.pathname;
  const safePath = normalize(decodeURIComponent(requestPath)).replace(/^(\.\.[/\\])+/, "");
  const filePath = join(publicDir, safePath);

  if (!filePath.startsWith(publicDir)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  try {
    const content = await readFile(filePath);
    res.writeHead(200, {
      "Content-Type": mimeTypes.get(extname(filePath)) || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    res.end(content);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  try {
    if (url.pathname === "/api/elections") {
      jsonResponse(res, 200, { elections: ELECTIONS });
      return;
    }

    if (url.pathname === "/api/summary") {
      jsonResponse(res, 200, await fetchElectionSummary("3"));
      return;
    }

    if (url.pathname.startsWith("/api/summary/")) {
      const electionCode = url.pathname.split("/").pop();
      jsonResponse(res, 200, await cached(`summary:${electionCode}`, () => fetchElectionSummary(electionCode)));
      return;
    }

    if (url.pathname.startsWith("/api/region/")) {
      const [, , , electionCode, cityCode] = url.pathname.split("/");
      if (!/^\d+$/.test(electionCode) || !/^\d+$/.test(cityCode)) {
        jsonResponse(res, 400, { error: "Invalid election or city code" });
        return;
      }
      jsonResponse(res, 200, await cached(`region:${electionCode}:${cityCode}`, () => fetchElectionRegion(electionCode, cityCode)));
      return;
    }

    await serveStatic(req, res);
  } catch (error) {
    jsonResponse(res, 502, {
      error: "선관위 데이터를 불러오지 못했습니다.",
      detail: error.message
    });
  }
});

function listen(port) {
  server.once("error", (error) => {
    if (error.code === "EADDRINUSE" && port < START_PORT + 20) {
      listen(port + 1);
      return;
    }
    throw error;
  });

  server.listen(port, HOST, () => {
    const url = `http://${HOST}:${port}`;
    console.log(`NEC live dashboard: ${url}`);
    if (IS_PACKAGED) {
      openBrowser(url);
    }
  });
}

listen(START_PORT);
