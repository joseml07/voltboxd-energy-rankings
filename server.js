const http = require("http");
const fs = require("fs");
const path = require("path");

const host = process.argv[2] || process.env.HOST || "0.0.0.0";
const port = Number(process.argv[3] || process.env.PORT || 8787);
const root = __dirname;

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

function send(res, code, body, type = "text/plain; charset=utf-8") {
  res.writeHead(code, { "Content-Type": type });
  res.end(body);
}

http
  .createServer((req, res) => {
    const reqPath = decodeURIComponent((req.url || "/").split("?")[0]);
    const rawPath = reqPath === "/" ? "/index.html" : reqPath;
    const normalized = path.normalize(rawPath).replace(/^(\.\.[/\\])+/, "");
    const filePath = path.join(root, normalized);

    if (!filePath.startsWith(root)) {
      send(res, 403, "Forbidden");
      return;
    }

    fs.readFile(filePath, (error, data) => {
      if (error) {
        if (error.code === "ENOENT") {
          send(res, 404, "Not found");
          return;
        }
        send(res, 500, "Server error");
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      send(res, 200, data, contentTypes[ext] || "application/octet-stream");
    });
  })
  .listen(port, host, () => {
    console.log(`VoltBoxd running at http://${host}:${port}`);
  });
