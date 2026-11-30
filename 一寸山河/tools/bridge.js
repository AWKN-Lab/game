// L1→L2 事件契约自检：跑完整一局，核对 queue 里的 node_copy / run_end
// 口径照 史书当刀/archive/platform/l1.ts：只认两条事件，同局同一节点只算一次，runId 必须一致
const fs = require("fs"), path = require("path"), vm = require("vm");
const ctx = { console, performance: { now: () => Date.now() }, Math, Date, JSON, Date_now: Date.now };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "dist", "l1.js"), "utf8"), ctx);
const L1 = ctx.L1;

function run(seed) {
  const w = new L1.World(L1.CONFIG);
  w.reset(seed, "main");
  const pilot = new L1.AutoPilot();
  pilot.strategy = "weapon";
  const STEP = 1 / 120;
  while (!w.over) {
    pilot.step(w, STEP); // 牌由 pilot 自己选，别再补一手，否则会多吃一张（传闻卡就是这么被吃掉的）
    w.update(STEP);
    if (w.t > 520) break;
  }
  return w;
}

const fails = [];
function check(name, ok, detail) {
  console.log((ok ? "PASS  " : "FAIL  ") + name + "   " + detail);
  if (!ok) fails.push(name);
}

const w = run(1);
const q = w.bridge.queue;
const copies = q.filter((e) => e.type === "node_copy");
const ends = q.filter((e) => e.type === "run_end");

check("事件只有两种", q.every((e) => e.type === "node_copy" || e.type === "run_end"), `共 ${q.length} 条`);
check("runId 全一致且唯一", q.every((e) => e.runId === w.bridge.runId) && w.bridge.runId.length > 5, w.bridge.runId);
check("node_copy 与抄录数一致", copies.length === w.names.namesDone && copies.length >= 1, `事件 ${copies.length} / 抄录 ${w.names.namesDone}`);
check("node_copy 节点不重复", new Set(copies.map((e) => e.nodeId)).size === copies.length, copies.map((e) => e.nodeId).join(","));
check("nodeId 取自 6 个人名", copies.every((e) => L1.NAMES6.indexOf(e.nodeId) >= 0), copies.map((e) => e.nodeId).join(","));
check("run_end 恰好一条且在最后", ends.length === 1 && q[q.length - 1].type === "run_end", `ends=${ends.length}`);
check("bossDown 与通关一致", ends[0].bossDown === (w.won && w.reason === "boss"), `won=${w.won} reason=${w.reason} bossDown=${ends[0] && ends[0].bossDown}`);
check("at 是可解析时间", !!Date.parse(ends[0].at), ends[0].at);

// 再来一局：runId 必须换新，旧局事件不串场
const w2 = run(2);
check("重开局 runId 不同", w2.bridge.runId !== w.bridge.runId, w2.bridge.runId);

// 被戒严的一局：bossDown 必须是 false
const w3 = new L1.World(L1.CONFIG);
w3.reset(1, "main");
w3.player.god = false;
w3.t = w3.duration() + 0.05;
w3.update(1 / 60);
const e3 = w3.bridge.queue.filter((e) => e.type === "run_end");
check("超时/未通关记 bossDown=false", e3.length === 1 && e3[0].bossDown === false, `won=${w3.won} reason=${w3.reason}`);

console.log("\n结论: " + (fails.length ? fails.length + " 项未过 → " + fails.join(" / ") : "全部通过"));
process.exitCode = fails.length ? 1 : 0;
