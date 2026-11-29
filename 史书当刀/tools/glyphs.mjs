// 收集史书页会用到的全部字符，交给 pyftsubset 做子集。
// 输出 slice/fonts/glyphs.txt（一行，去重、排序无关）。
import fs from 'node:fs';
import path from 'node:path';
import {
  CELL_SEEDS,
  EVENTS,
  PRESETS,
  createCodex,
  buildPage,
  runOfPreset,
  closingWords,
  computeDimensions,
  SEALS,
  DEFAULT_NAMES,
  TIER_LABEL,
  LEAN_LABEL,
  DIMENSION_LABELS,
  CAMPAIGN,
} from '../dist/core/index.js';

const chars = new Set();
const push = (s) => {
  if (typeof s !== 'string') return;
  for (const ch of s) chars.add(ch);
};
const walk = (v, depth = 0) => {
  if (depth > 6 || v == null) return;
  if (typeof v === 'string') return push(v);
  if (Array.isArray(v)) return v.forEach((x) => walk(x, depth + 1));
  if (typeof v === 'object') for (const x of Object.values(v)) walk(x, depth + 1);
};

// 12 格的全部分支正文、标题、事件、卡面
walk(CELL_SEEDS);
walk(EVENTS);

// 史库 60 条：标题 + 两版正文
for (const e of createCodex().entries) {
  push(e.title);
  push(e.canon);
  push(e.rumor);
}

// 四印、默认名、各类标签、倾向与档位文案
walk(SEALS);
for (const n of DEFAULT_NAMES) push(n);
for (const k of Object.keys(TIER_LABEL)) push(TIER_LABEL[k]);
for (const k of Object.keys(LEAN_LABEL)) push(LEAN_LABEL[k]);
for (const k of Object.keys(DIMENSION_LABELS)) push(DIMENSION_LABELS[k]);
push(CAMPAIGN.era ?? '');
walk(CAMPAIGN);

// 每一档 × 每一维最弱的未尽之言组合
const dims = computeDimensions(runOfPreset('example').cells);
for (const t of Object.keys(TIER_LABEL)) {
  for (const d of dims) push(closingWords(t, [d]));
}

// 8 条路径整页的所有字段（含四维值、脚注数字）
for (const p of PRESETS) {
  const run = runOfPreset(p.id);
  walk(buildPage({ cells: run.cells, name: '沈砚' }));
  for (let i = 1; i <= 12; i += 1) {
    walk(buildPage({ cells: run.cells, name: DEFAULT_NAMES[i % DEFAULT_NAMES.length] }));
  }
}

// 数字、拉丁、标点、单位与公式符号
push('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz');
push('，。、；：？！“”‘’（）《》〈〉「」『』【】—…·×－＋/％.,:;!?()[]{}<>+-= %');

const outDir = path.resolve('slice/fonts');
fs.mkdirSync(outDir, { recursive: true });
const text = [...chars].join('');
fs.writeFileSync(path.join(outDir, 'glyphs.txt'), text, 'utf8');
console.log(`glyphs: ${chars.size} 字，写入 ${path.join(outDir, 'glyphs.txt')}`);
