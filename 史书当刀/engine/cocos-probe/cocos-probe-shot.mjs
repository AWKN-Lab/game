// 在真构建产物上跑一页史书：起静态服务 → 无头 chromium → 等 __probe → 截图 + 打印数字。
// 用法：node cocos-probe-shot.mjs
// 依赖只借 playwright-core：用 PLAYWRIGHT_PKG 指到「含 node_modules 的目录」，或下面几个候选里任意一个。
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const PKG_CANDIDATES = [
  process.env.PLAYWRIGHT_PKG,
  'D:/awkn-lab/projects/clawhunt-s5-1888/delivery-staging/',
  'D:/awkn-lab/_tmp/mdb-r1/AWKN-Lab-membership-dashboard-dac2294/',
].filter(Boolean);

function loadChromium() {
  for (const base of PKG_CANDIDATES) {
    try {
      return createRequire(base)('playwright-core').chromium;
    } catch {
      /* 换下一个候选 */
    }
  }
  throw new Error('找不到 playwright-core：用 PLAYWRIGHT_PKG=<含 node_modules 的目录> 指定');
}

const chromium = loadChromium();

const ROOT = process.env.PROBE_ROOT || 'D:/awkn-lab/cocos-probe/shuobei-probe/build/web-mobile';
const OUT = process.env.PROBE_OUT || 'D:/awkn-lab/game/史书当刀/out/cocos-build-750x2000.png';
const PORT = 8891;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm',
  '.bin': 'application/octet-stream',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
};

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  let file = path.join(ROOT, url === '/' ? 'index.html' : url);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(ROOT, 'index.html');
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

const browser = await chromium.launch({
  executablePath: 'C:/Users/10919/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'],
  headless: true,
});
const page = await browser.newPage({ viewport: { width: 750, height: 2000 }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));

await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 60000 });

let probe = null;
try {
  await page.waitForFunction(() => globalThis.__probe || globalThis.__probeError, null, { timeout: 45000 });
  probe = await page.evaluate(() => ({ probe: globalThis.__probe ?? null, error: globalThis.__probeError ?? null, rows: globalThis.__probeRows ?? null }));
} catch (e) {
  probe = { waitFailed: String(e) };
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
await page.screenshot({ path: OUT, fullPage: false });

await browser.close();
server.close();

const rows = probe?.rows ?? [];
const labels = rows.filter((r) => r.kind === 'label' || r.baselineWanted !== undefined);
const summary = {
  shot: OUT,
  bytes: fs.statSync(OUT).size,
  probe: probe?.probe ?? null,
  error: probe?.error ?? null,
  waitFailed: probe?.waitFailed ?? null,
  rows: rows.length,
  sampleRows: rows.slice(0, 3),
  logs: logs.slice(-25),
};
console.log(JSON.stringify(summary, null, 2));
