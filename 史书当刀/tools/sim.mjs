// 模拟器：跑一局，打到出页为止。给计划 §1.3 的两个端点取证。
// node tools/sim.mjs          → 端点 92（整数口径）
// node tools/sim.mjs none     → 端点 0
// node tools/sim.mjs --all    → 九条路径
import {
  PRESETS,
  runOfPreset,
  judge,
  leanOf,
  buildPage,
  applyPicksToCodex,
  createCodex,
  bodyOf,
  entryById,
} from '../dist/core/index.js';

function play(id) {
  const run = runOfPreset(id);
  const judged = judge(run.cells, leanOf(run.cells));
  const codex = applyPicksToCodex(createCodex(), run.picks);
  const page = buildPage({ cells: run.cells, name: '沈砚' });
  const rewritten = codex.entries.filter((e) => e.state === 'rumor');
  const shown = Math.round(judged.value);

  console.log(`路径 ${id}`);
  console.log(`  格分 Σ ${judged.sum} / 24　传闻 ${judged.rumors} 条　底分 ${judged.base.toFixed(2)}`);
  console.log(`  证 ${shown}（${judged.tierLabel}）　精确 ${judged.value.toFixed(2)}　倾向 ${judged.lean.toFixed(3)}`);
  console.log(`  印「${page.seal.seal.text}」　未尽之言：${page.closing}`);
  const first = rewritten[0];
  if (first) console.log(`  史库改写 ${rewritten.length} 条，例：${first.title} —— ${bodyOf(first)}`);
  return { id, shown, tier: judged.tierLabel, exact: judged.value };
}

const arg = process.argv[2] ?? 'end92';
const ids = arg === '--all' ? PRESETS.map((p) => p.id) : [arg];
const out = ids.map(play);
console.log('\n端点核对：');
for (const r of out) console.log(`  ${r.id}: 证 ${r.shown}（${r.tier}）`);
