/**
 * 只画一张 750×2000 长图的极简页：给 headless 截图与出片计时用。
 * ?pick=example / strict / slant / floor / edge79 / avoid / rumor / none / end92
 */
import { PRESETS, buildPage, runOfPreset, resolveName, mulberry32 } from '../dist/core/index.js';
import { LONG_SPEC } from '../dist/core/layout.js';
import { drawSheet, readyFonts } from './render.js';

const params = new URLSearchParams(location.search);
const id = params.get('pick') ?? 'example';
const name = params.get('name') ?? '沈砚';
if (!PRESETS.some((p) => p.id === id)) throw new Error(`未知路径 ${id}`);

const canvas = document.getElementById('long');
const ctx = canvas.getContext('2d');
const page = buildPage({
  cells: runOfPreset(id).cells,
  name: resolveName(name, mulberry32(11)),
});

await readyFonts();
const t0 = performance.now();
drawSheet(ctx, page, LONG_SPEC);
const ms = performance.now() - t0;

document.getElementById('bench').textContent = `render_ms=${ms.toFixed(1)}`;
document.getElementById('meta').dataset.pick = id;
document.getElementById('meta').dataset.score = String(page.score.value);
document.getElementById('meta').dataset.tier = page.tierLabel;
document.getElementById('meta').dataset.rounded = String(Math.round(page.score.value));
document.title = `${page.score.value} ${page.tierLabel} · ${ms.toFixed(0)}ms`;
console.log('[export]', id, page.score.value, page.tierLabel, `${ms.toFixed(1)}ms`);
