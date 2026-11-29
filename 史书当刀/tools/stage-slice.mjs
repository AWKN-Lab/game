// 把「跑起来真正需要的东西」摊进 slice/lib，让 slice/ 成为自洽的对外目录。
// 理由：/shishu 路由只放行 slice/，而 slice 的页面要从 /shishu/lib/... 取 ESM 产物、
// 从 /shishu/lib/game.js 取小游戏入口。源码（archive/）、依赖（node_modules/）、
// 出图（out/）与 CJS 中间产物（dist-cjs/）都不在放行名单里。
import { cp, mkdir, rm, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const GAME = path.join(ROOT, 'minigame', 'game.js');
const LIB = path.join(ROOT, 'slice', 'lib');

if (!existsSync(DIST)) {
  console.error('stage: 缺 dist/，先跑 tsc（npm run build 会自己跑）');
  process.exit(1);
}

await rm(LIB, { recursive: true, force: true });
await mkdir(LIB, { recursive: true });
await cp(DIST, LIB, { recursive: true });

let gameNote = 'game.js 未就绪（ttgame-test 会 404）';
if (existsSync(GAME)) {
  await cp(GAME, path.join(LIB, 'game.js'));
  gameNote = `game.js ${(await stat(GAME)).size} B`;
}

console.log(`stage: dist → slice/lib（含 ${gameNote}）`);
