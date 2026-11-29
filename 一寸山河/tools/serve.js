// 本地预览：把 Build/ 以 http 暴露出去（Playwright 拦 file:，真机包本身不依赖它）
const http = require("http");
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..", "Build");
// 默认 8797：父项目（时空剧场）占 8787，验板不再抢同一个口。PORT 可覆盖。
const port = Number(process.env.PORT) || 8797;
http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split("?")[0]);
  const p = path.join(root, u === "/" ? "一寸山河-L1-战斗线.html" : u);
  fs.readFile(p, (e, d) => {
    if (e) { res.writeHead(404); res.end("no"); return; }
    res.writeHead(200, { "Content-Type": p.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" });
    res.end(d);
  });
}).listen(port, "127.0.0.1", () => console.log("http://127.0.0.1:" + port + "/"));
