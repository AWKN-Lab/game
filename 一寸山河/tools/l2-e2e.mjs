// L1 → L2 端到端：真跑一局 L1，把事件喂进 史书当刀 的 createRunTracker，finish 出 RunResult，再 buildPage 出史书页
//   node --experimental-strip-types tools/l2-e2e.mjs
// 口径：L1 只出「记名 / 卷宗 / 双源 / 传闻 / 阙如」的计数，格位由本机按固定摊法摊到 1..12；
//       传闻按 L2 语义「弃两源」处理 → 每格只有一种状态，12 格不会超编。
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const L2ROOT = path.resolve(HERE, "..", "..", "史书当刀", "archive");

const { createRunTracker } = await import(pathToFileURL(path.join(L2ROOT, "platform", "l1.ts")).href);
const { cellsFromPicks, buildPage } = await import(pathToFileURL(path.join(L2ROOT, "core", "index.ts")).href);
const core = await import(pathToFileURL(path.join(L2ROOT, "core", "cells.ts")).href);

// ---- L1：按 vm 载入单文件产物，跑一局并留事件 ----
const ctx = { console, performance: { now: () => Date.now() }, Math, Date, JSON };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(HERE, "..", "dist", "l1.js"), "utf8"), ctx);
const L1 = ctx.L1;

function play(seed, { pick = "weapon", docChase = 260, gap = 0, alive = 0 } = {}) {
  const w = new L1.World(makeCfg(gap, alive));
  w.reset(seed, "main");
  const pilot = new L1.AutoPilot();
  pilot.strategy = pick;
  pilot.docChase = docChase;
  const dt = 1 / 120;
  while (!w.over && w.t < 520) {
    pilot.step(w, dt); // 牌由 pilot 的 autoPick 选，这里不要再补一手，否则会吃掉传闻卡
    w.update(dt);
  }
  return w;
}

/** L1 计数 → 12 格裁断。格位摊法：传闻格先落（只落在有传闻的格），双源次之，卷宗的单源随后，余下阙如 */
function picksOf(cells, seeds = core.CELL_SEEDS) {
  const rumor = Math.min(cells.rumor, 12);
  const dual = Math.min(Math.max(0, cells.dual), 12 - rumor);
  const single = Math.min(Math.max(0, cells.single_tagged), 12 - rumor - dual);
  const rumorSlots = seeds.filter((s) => !!s.rumor).map((s) => s.no);
  const picks = [];
  let dualLeft = dual, singleLeft = single, rumorLeft = Math.min(rumor, rumorSlots.length);
  for (const s of seeds) {
    let pick = "blank";
    if (rumorLeft > 0 && rumorSlots.includes(s.no)) {
      pick = "rumor";
      rumorLeft -= 1;
    } else if (dualLeft > 0) {
      pick = "dual";
      dualLeft -= 1;
    } else if (singleLeft > 0) {
      pick = "archiveOnly"; // 卷宗只有档案这一头，落到单源·档案
      singleLeft -= 1;
    }
    picks.push({ cellNo: s.no, eventId: null, pick });
  }
  return picks;
}

const RUMOR_SLOTS = core.CELL_SEEDS.filter((s) => !!s.rumor).length;

const fails = [];
function check(name, ok, detail) {
  console.log((ok ? "PASS  " : "FAIL  ") + name + "   " + detail);
  if (!ok) fails.push(name);
}

function archive(w) {
  const r = w.result();
  const tracker = createRunTracker({ runId: w.bridge.runId, seed: String(r.seed), startedAt: w.bridge.queue[0]?.at ?? new Date().toISOString() });
  let taken = 0;
  for (const e of w.bridge.queue) if (tracker.push(e)) taken += 1;
  const picks = picksOf(r.cells);
  const cells = cellsFromPicks(picks);
  const result = tracker.finish(cells, picks);
  const page = buildPage({ cells, name: { name: "沈砚", source: "default" } });
  return { w, r, tracker, result, page, taken, picks };
}

const cases = [
  { label: "满格局 · 颂且碎", seed: 2, pick: "avoidRumor", docChase: 500 },
  { label: "兼顾局 · 碎漏刻", seed: 1, pick: "avoidRumor", docChase: 500 },
  { label: "只打不抄 · 默认选牌", seed: 1, pick: "weapon", docChase: 260 },
];

function makeCfg(gap, alive) {
  const cfg = JSON.parse(JSON.stringify(L1.CONFIG));
  if (gap) cfg.names.gap_sec = gap;
  if (alive) cfg.names.max_alive = alive;
  return cfg;
}

const out = {};
for (const c of cases) {
  const a = archive(play(c.seed, c));
  const { w, r, result, page, taken } = a;
  const copies = w.bridge.queue.filter((e) => e.type === "node_copy").length;
  const ends = w.bridge.queue.filter((e) => e.type === "run_end").length;
  console.log(`\n【${c.label}】seed ${c.seed} · ${r.duration.toFixed(1)}s · ${w.won ? "碎漏刻" : "被戒严 " + w.reason}`);
  console.log(`  L1 计数 双源 ${r.cells.dual} 单源 ${r.cells.single_tagged} 传闻 ${r.cells.rumor} 阙如 ${r.cells.blank} · 记名 ${r.names} · 传闻卡 ${r.rumorsUsed}`);
  console.log(`  L2 记账 nodeCopyCount ${result.nodeCopyCount} · bossDown ${result.bossDown} · runEnd ${result.runEnd}`);
  console.log(`  史书 证 ${page.score.value}（底 ${page.score.base} / 传闻 −${page.score.penalty}${page.score.floored ? " / 护底" : ""}）· ${page.tierLabel} · ${page.leanLabel} · 印「${page.seal.text ?? page.seal.glyph ?? ""}」`);
  console.log(`  三格 双源 ${page.counts.dual} 传闻 ${page.counts.rumor} 阙如 ${page.counts.blank}（填 ${page.counts.filled}/12）`);
  console.log(`  收束 ${page.closing}`);

  check(`${c.label}｜事件全部被采纳`, taken === w.bridge.queue.length, `${taken}/${w.bridge.queue.length}`);
  check(`${c.label}｜记名数与 node_copy 一致`, result.nodeCopyCount === copies && copies === r.names, `${result.nodeCopyCount} / ${copies} / ${r.names}`);
  check(`${c.label}｜run_end 恰好一条`, ends === 1, `ends=${ends}`);
  check(`${c.label}｜bossDown 与通关一致`, result.bossDown === !!(w.won && w.reason === "boss"), `${result.bossDown} / won=${w.won}`);
  check(`${c.label}｜12 格不超编`, page.counts.filled + page.counts.blank === 12, `fill ${page.counts.filled} + blank ${page.counts.blank}`);
  check(`${c.label}｜L1 计数总和恒为 12`, r.cells.dual + r.cells.single_tagged + r.cells.rumor + r.cells.blank === 12, `${r.cells.dual}+${r.cells.single_tagged}+${r.cells.rumor}+${r.cells.blank}`);
  check(`${c.label}｜传闻格不超过可采格`, page.counts.rumor === Math.min(r.cells.rumor, RUMOR_SLOTS), `L1 ${r.cells.rumor} / 可采 ${RUMOR_SLOTS} → 落格 ${page.counts.rumor}`);

  out[c.label] = {
    seed: c.seed, pick: c.pick, duration: Math.round(r.duration * 10) / 10, won: w.won, reason: w.reason ?? null,
    runId: result.runId, bossDown: result.bossDown, nodeCopyCount: result.nodeCopyCount,
    l1Cells: r.cells, l1Rumors: r.rumorsUsed, kills: r.kills, level: r.level,
    picks: a.picks, page, resultCells: result.cells,
  };
}

const full = out["满格局 · 颂且碎"];
check("解耦｜抄满与打完可并存", full.won && full.page.tierLabel === "颂" && full.bossDown === true,
  `won=${full.won} tier=${full.page.tierLabel} bossDown=${full.bossDown} 证=${full.page.score.value}`);

const dir = path.join(HERE, "..", "Docs", "e2e");
fs.mkdirSync(dir, { recursive: true });
for (const [label, v] of Object.entries(out)) {
  const file = path.join(dir, `史书-${v.pick}-${v.seed}.json`);
  fs.writeFileSync(file, JSON.stringify(v, null, 2), "utf8");
  console.log(`写出 ${path.relative(path.resolve(HERE, ".."), file)}`);
}

console.log("\n结论: " + (fails.length ? `${fails.length} 项未过 → ${fails.join(" / ")}` : "全部通过"));
process.exitCode = fails.length ? 1 : 0;
