// 把 dist-cjs（tsc 出的 CommonJS）打成单文件 minigame/game.js：
// 小游戏没有模块加载器，先把 require 换成内部注册表，再在文件末尾启动。
// 入口只有一处：archive/platform/minigame-entry.ts。产物手改会被下次构建覆盖。
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('.');
const SRC = path.join(root, 'dist-cjs');
const OUT = path.join(root, 'minigame');
const ENTRY = 'platform/minigame-entry.js';

const mods = new Map();

function keyOf(abs) {
  return path.relative(SRC, abs).split(path.sep).join('/');
}

function load(abs) {
  const key = keyOf(abs);
  if (mods.has(key)) return key;
  const src = fs.readFileSync(abs, 'utf8');
  mods.set(key, null); // 占位，防自引用死循环
  const deps = [];
  const body = src.replace(/require\("([^"]+)"\)/g, (_m, rel) => {
    const depAbs = path.resolve(path.dirname(abs), rel);
    if (!fs.existsSync(depAbs)) throw new Error(`${key} 引用了不存在的模块 ${rel}`);
    const depKey = load(depAbs);
    deps.push(depKey);
    return `__req("${depKey}")`;
  });
  mods.set(key, body);
  return key;
}

load(path.join(SRC, ENTRY));

const parts = [
  '/* 由 tools/pack-minigame.mjs 生成：请改 archive/ 下的源码，不要手改本文件 */',
  '"use strict";',
  '(function () {',
  '  var __mods = Object.create(null);',
  '  var __cache = Object.create(null);',
  '  function __req(id) {',
  '    if (__cache[id]) return __cache[id].exports;',
  '    var m = { exports: {} };',
  '    __cache[id] = m;',
  '    __mods[id](m, m.exports, __req);',
  '    return m.exports;',
  '  }',
];

for (const [key, body] of mods) {
  if (body === null) continue;
  parts.push(`  __mods[${JSON.stringify(key)}] = function (module, exports, __req) {`);
  parts.push(body.trimEnd());
  parts.push('  };');
}

parts.push(
  `  var entry = __req(${JSON.stringify(ENTRY)});`,
  '  var ttRef = typeof tt !== "undefined" ? tt : (typeof window !== "undefined" && window.tt ? window.tt : null);',
  '  var boot = entry.start(ttRef, {}).then(function (r) {',
  '    globalThis.__shuobeiBootDone = { renderMs: r.renderMs, family: r.family, saveState: r.saveState, shareState: r.shareState };',
  '    return globalThis.__shuobeiBootDone;',
  '  }, function (e) {',
  '    globalThis.__shuobeiBootError = String((e && e.stack) || e);',
  '    throw e;',
  '  });',
  '  globalThis.__shuobeiBoot = boot;',
  '})();',
);

fs.mkdirSync(OUT, { recursive: true });
const outFile = path.join(OUT, 'game.js');
fs.writeFileSync(outFile, `${parts.join('\n')}\n`, 'utf8');

// 字体跟包走：代码包内路径 fonts/ShuobeiKai.ttf
const fontSrc = path.join(root, 'engine/cocos/fonts/ShuobeiKai.ttf');
const fontDst = path.join(OUT, 'fonts/ShuobeiKai.ttf');
fs.mkdirSync(path.dirname(fontDst), { recursive: true });
fs.copyFileSync(fontSrc, fontDst);

const size = fs.statSync(outFile).size;
console.log(`pack: ${mods.size} 个模块 → ${path.relative(root, outFile)}（${size} B）；字体 ${fs.statSync(fontDst).size} B`);
