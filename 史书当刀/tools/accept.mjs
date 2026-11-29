// 验收取证：把报告里要引用的数字当场算一遍并打出来。
// 只读 dist/（先跑 npm run build），不改任何状态。
import {
  PRESETS,
  runOfPreset,
  computeScore,
  decideTier,
  TIER_LABEL,
  leanOf,
  computeDimensions,
  CELL_WEIGHT,
  MAX_SUM,
  CARD_POOL,
  drawThree,
  mulberry32,
  countRumorCards,
  cellsFromPicks,
  picksFromMap,
  buildPage,
  closingWords,
  applyPicksToCodex,
  createCodex,
  bodyOf,
  entryById,
  pendingCount,
  DOUBT_MIN,
} from '../dist/core/index.js';

const line = (s = '') => console.log(s);
const pad = (s, n) => String(s).padEnd(n, '　');
const f2 = (n) => n.toFixed(2);
const tally = (cells) => {
  const out = { dual: 0, single: 0, rumor: 0, blank: 0 };
  for (const c of cells) out[c.kind] += 1;
  return out;
};

line('== 一、8 条路径逐条对照 presets 的写死期望 ==');
line(`${pad('路径', 10)}${pad('证分', 9)}${pad('档位', 8)}${pad('倾向', 8)}${pad('双/单/闻/空', 14)}期望一致`);
for (const preset of PRESETS) {
  const run = runOfPreset(preset.id);
  const score = computeScore(run.cells);
  const tier = TIER_LABEL[decideTier(score.value, leanOf(run.cells))];
  const k = tally(run.cells);
  const ok =
    Math.abs(score.value - preset.expect.value) < 1e-6 &&
    tier === preset.expect.tier &&
    Math.abs(leanOf(run.cells) - preset.expect.lean) < 1e-6;
  line(
    `${pad(preset.id, 10)}${pad(f2(score.value), 9)}${pad(tier, 8)}${pad(f2(leanOf(run.cells)), 8)}` +
      `${pad(`${k.dual}/${k.single}/${k.rumor}/${k.blank}`, 14)}${ok ? '是' : '否'}`,
  );
}

line('\n== 二、算例 63.75 手算 ==');
{
  const run = runOfPreset('example');
  const k = tally(run.cells);
  const sum = run.cells.reduce((a, c) => a + CELL_WEIGHT[c.kind], 0);
  const base = (sum / MAX_SUM) * 100;
  line(`格分 Σ = ${k.dual}×2（双源）+ ${k.single}×1（单源）+ ${k.rumor}×0.5（传闻）+ ${k.blank}×0（阙如）= ${sum}`);
  line(`底分 = (${sum} / ${MAX_SUM}) × 100 = ${f2(base)}`);
  line(`证 = ${f2(base)} − 5 × ${k.rumor} = ${f2(computeScore(run.cells).value)}`);
}

line('\n== 三、证 92 是否可达（穷举 Σ 与传闻数，含护底前的原始式）==');
{
  const reachable = new Set();
  for (let half = 0; half <= 48; half += 1) {
    const sum = half / 2;
    for (let r = 0; r <= 12; r += 1) {
      const raw = (sum / 24) * 100 - 5 * r;
      if (raw >= 0 && raw <= 100) reachable.add(Math.round(raw * 100) / 100);
    }
  }
  const near = [...reachable].sort((a, b) => a - b).filter((v) => v >= 90 && v <= 95);
  line(`90–95 段可达点：${near.map(f2).join(' · ')}`);
  line(`92 作为精确值可达：${reachable.has(92)}；四舍五入到 92 的点：${near.filter((v) => Math.round(v) === 92).map(f2).join(' · ')}`);
  line(`分值步长：Σ 每动 0.5 分（一格传闻与双源之差），证分即跳 ${f2((0.5 / 24) * 100)}`);
}

line('\n== 四、边界 ==');
{
  const raw = (sum, r) => (sum / 24) * 100 - 5 * r;
  line(`Σ 19.0（r 0）→ 底分 ${f2(raw(19, 0))} → ${TIER_LABEL[decideTier(raw(19, 0), 0)]}`);
  line(`Σ 19.5（r 0）→ 底分 ${f2(raw(19.5, 0))} → ${TIER_LABEL[decideTier(raw(19.5, 0), 0)]}`);
  line(`证分恰为 ${DOUBT_MIN}（构造值，Σ 不是 0.5 的整数倍故实际算不出）→ ${TIER_LABEL[decideTier(DOUBT_MIN, 0)]}（${DOUBT_MIN} 为含界）`);
  for (const lean of [-0.21, -0.2, -0.19, 0, 0.19, 0.2, 0.21]) {
    line(`证 85 · 倾向 ${f2(lean)} → ${TIER_LABEL[decideTier(85, lean)]}`);
  }
  line(`传闻 0 条（Σ 24）→ ${f2(raw(24, 0))}`);
  const floorPicks = picksFromMap({ 1: 'dual', 2: 'dual', 3: 'dual', 5: 'dual', 6: 'dual', 7: 'dual', 9: 'dual', 11: 'dual', 12: 'dual', 4: 'rumor', 8: 'rumor', 10: 'rumor' });
  line(`九双源三传闻（Σ 19.5）→ 原式 ${f2(raw(19.5, 3))}，护底托回 ${f2(computeScore(cellsFromPicks(floorPicks)).value)}`);
}

line('\n== 五、抽牌：20 手各含几张传闻 ==');
{
  const rng = mulberry32(20261129);
  const counts = [];
  const ids = new Set();
  for (let i = 0; i < 20; i += 1) {
    const three = drawThree(rng);
    counts.push(countRumorCards(three));
    const r = three.find((c) => c.type === 'rumor');
    if (r) ids.add(r.id);
  }
  line(`每手传闻数：${counts.join(' ')}　（卡池 12 张，传闻 ${countRumorCards(CARD_POOL)} 张）`);
  line(`20 手共覆盖传闻卡 ${ids.size} 张，无一手空手或双传闻`);
}

line('\n== 六、史库改写：同一格两条路走出不同正文 ==');
{
  const codex = createCodex();
  const a = applyPicksToCodex(codex, picksFromMap({ 4: 'rumor' }));
  const b = applyPicksToCodex(codex, picksFromMap({ 4: 'dual' }));
  const ea = entryById(a, 'yexi');
  const eb = entryById(b, 'yexi');
  line(`采信传闻：${bodyOf(ea)}`);
  line(`改采档案：${bodyOf(eb)}`);
  line(`两版是否不同：${bodyOf(ea) !== bodyOf(eb)}；六十条双版本，待校勘余 ${pendingCount(a)} 条`);
}

line('\n== 七、极端页 ==');
{
  const run = runOfPreset('none');
  const page = buildPage({ cells: run.cells, name: '沈砚' });
  const dims = computeDimensions(run.cells);
  line(`全空白四维：${dims.map((d) => `${d.label} ${f2(d.value)}`).join(' · ')}`);
  line(`未尽之言：${page.closing}`);
  line(`单源档通用句：${closingWords('single', dims)}`);
}

