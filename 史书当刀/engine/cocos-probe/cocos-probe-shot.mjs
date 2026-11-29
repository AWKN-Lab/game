// 在真构建产物上跑一页史书：起静态服务 → 无头 chromium → 等 __probe → 截图 + 读数 + 图形像素核对。
// 用法：
//   node cocos-probe-shot.mjs                     # 长图 750×2000
//   PROBE_SPEC=short node cocos-probe-shot.mjs    # 短页 750×1334
// 环境变量：PROBE_ROOT 构建产物目录、PROBE_OUT 截图落点、PLAYWRIGHT_PKG 含 node_modules 的目录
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

const SHORT = process.env.PROBE_SPEC === 'short';
const SIZE = SHORT ? { width: 750, height: 1334 } : { width: 750, height: 2000 };
const ROOT = process.env.PROBE_ROOT || 'D:/awkn-lab/cocos-probe/shuobei-probe/build/web-mobile';
const OUT =
  process.env.PROBE_OUT ||
  (SHORT
    ? 'D:/awkn-lab/game/史书当刀/out/cocos-build-750x1334.png'
    : 'D:/awkn-lab/game/史书当刀/out/cocos-build-750x2000.png');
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
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  headless: true,
});
const page = await browser.newPage({ viewport: SIZE, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));

await page.goto(`http://127.0.0.1:${PORT}/index.html${SHORT ? '?spec=short' : ''}`, {
  waitUntil: 'load',
  timeout: 60000,
});

let probe = null;
try {
  await page.waitForFunction(() => globalThis.__probe || globalThis.__probeError, null, { timeout: 45000 });
  probe = await page.evaluate(() => ({
    probe: globalThis.__probe ?? null,
    error: globalThis.__probeError ?? null,
    rows: globalThis.__probeRows ?? null,
  }));
} catch (e) {
  probe = { waitFailed: String(e) };
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
await page.screenshot({ path: OUT, fullPage: false });

// 图形核对：把画面抓进 2D 画布，按规格坐标逐块量深色占比。
// 必须在 rAF 里抓：WebGL 画布不保留绘制缓冲，隔一帧再 drawImage 只会拿到全黑。
// 四维条理想值就是各自百分比（0.417 / 1.000 / 0.583 / 0.875），横线接近 1，朱印框只有边框所以偏低。
const graphics = await page.evaluate(
  (design) =>
    new Promise((resolve) => {
      requestAnimationFrame(() => {
        const canvas = document.getElementById('GameCanvas');
        if (!canvas) return resolve({ ok: false, reason: 'no canvas' });
        const w = canvas.width;
        const h = canvas.height;
        const c2 = document.createElement('canvas');
        c2.width = w;
        c2.height = h;
        const ctx = c2.getContext('2d');
        ctx.drawImage(canvas, 0, 0);
        const sx = w / design.width;
        const sy = h / design.height;
        const data = ctx.getImageData(0, 0, w, h).data;
        const specs = (globalThis.__probeSpecs ?? []).filter((s) => s.kind === 'Graphics');
        const rows = specs.map((s) => {
          // 规格是页左下原点、y 向上；像素是左上原点、y 向下
          const x0 = Math.round(s.x * sx);
          const y0 = Math.round((design.height - (s.y + s.h)) * sy);
          const rx = Math.round(Math.max(1, s.w * sx));
          const ry = Math.round(Math.max(1, s.h * sy));
          let dark = 0;
          let total = 0;
          for (let y = Math.max(0, y0); y < Math.min(h, y0 + ry); y += 1) {
            for (let x = Math.max(0, x0); x < Math.min(w, x0 + rx); x += 1) {
              const i = (y * w + x) * 4;
              const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
              total += 1;
              if (luma < 90) dark += 1;
            }
          }
          return { name: s.name, w: s.w, h: s.h, dark: total ? Number((dark / total).toFixed(3)) : null };
        });
        const corner = [0, 0, 1, 1].map((_, k) => {
          const i = ((k % 2 ? h - 1 : 0) * w + (k < 2 ? 0 : w - 1)) * 4;
          return [data[i], data[i + 1], data[i + 2]];
        });
        resolve({ ok: rows.some((r) => r.dark), canvas: `${w}×${h}`, corner, rows });
      });
    }),
  SIZE,
);

await browser.close();
server.close();

console.log(
  JSON.stringify(
    {
      page: `${SIZE.width}×${SIZE.height}`,
      shot: OUT,
      bytes: fs.statSync(OUT).size,
      probe: probe?.probe ?? null,
      error: probe?.error ?? null,
      waitFailed: probe?.waitFailed ?? null,
      graphics,
      logs: logs.slice(-12),
    },
    null,
    2,
  ),
);
