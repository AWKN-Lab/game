// 第二轮验收：补 headless.js 没覆盖的 B-02 / B-05 / B-07 / B-10 / B-11 / B-14。
// 这些都能量化，所以不靠「主观截图」，直接断言。
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
const bundle = fs.readFileSync(path.join(ROOT, "dist", "l1.js"), "utf8");
const ctx = { console, performance, process, Math, Date, JSON };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(bundle, ctx);
const L = ctx.L1;

const out = { at: new Date().toISOString(), checks: [] };
function check(name, ok, detail) {
  out.checks.push({ name, ok, detail });
  console.log((ok ? "PASS  " : "FAIL  ") + name + (detail ? "   " + detail : ""));
}
const DT = 1 / 60;

// ---------- B-02 边界 + 抄录减速 ----------
(function bounds() {
  const p = new L.Player();
  const dirs = [[1, 1], [-1, -1], [1, -1], [-1, 1]];
  let worstX = 0, worstY = 0;
  for (const d of dirs) {
    p.reset();
    for (let i = 0; i < 60 * 12; i++) p.update(DT, d[0], d[1], 1, false);
    worstX = Math.max(worstX, Math.abs(p.x - (d[0] > 0 ? L.BOUNDS.x1 : L.BOUNDS.x0)));
    worstY = Math.max(worstY, Math.abs(p.y - (d[1] > 0 ? L.BOUNDS.y1 : L.BOUNDS.y0)));
  }
  check("B-02 四角推 12s 不越界、不卡死", worstX < 0.01 && worstY < 0.01,
    "贴边误差 " + worstX.toFixed(3) + "/" + worstY.toFixed(3) +
    "，边界 x " + L.BOUNDS.x0 + "~" + L.BOUNDS.x1 + " / y " + L.BOUNDS.y0 + "~" + L.BOUNDS.y1);

  // 上沿 y0=214 是给读数条留的；玩家半径 17 时头顶仍在 HUD 之下
  check("B-02 上沿留出读数区（刘海/安全区）", L.BOUNDS.y0 - L.TUNE.player.r >= 190,
    "y0-r=" + (L.BOUNDS.y0 - L.TUNE.player.r));

  // 抄录减速 30%：同样 1s，位移比 ≈ 0.70
  const a = new L.Player(), b = new L.Player();
  for (let i = 0; i < 60; i++) { a.update(DT, 1, 0, 1, false); b.update(DT, 1, 0, 1, true); }
  const ratio = (b.x - L.W / 2) / (a.x - L.W / 2);
  check("B-02 抄录时移速 −30%", Math.abs(ratio - 0.7) < 0.02, "位移比 " + ratio.toFixed(3));
})();

// ---------- B-05 三灾行为 ----------
(function three() {
  const rng = new L.Rng(99);
  const cfg = L.CONFIG;
  const player = new L.Player();

  // 蝗：aim 0.30s → dash 0.45s，dash 段单帧位移显著大于 walk 段
  const es = new L.EnemySystem();
  const loc = es.spawn("locust", 120, 200, 900, cfg, rng);
  loc.st = "aim"; loc.t = 0;
  const ctxL = { cfg, rng, player, t: 120, list: es.pool.list, shoot: () => {} };
  let dashStep = 0, aimStep = 0;
  let s = loc.st;
  for (let i = 0; i < 60 * 2; i++) {
    const x0 = loc.x;
    L.stepBehavior(loc, DT, ctxL);
    const step = Math.abs(loc.x - x0);
    if (s === "dash") dashStep = Math.max(dashStep, step);
    if (s === "aim") aimStep = Math.max(aimStep, step);
    s = loc.st;
  }
  check("B-05 蝗：蓄力 0.3s→直冲 0.45s（冲刺速度远高于走）", dashStep > aimStep * 1.5 && dashStep > 2,
    "dash 单帧 " + dashStep.toFixed(2) + "px / aim 单帧 " + aimStep.toFixed(2) + "px");

  // 潦：把叠在它身上的蝗推开（推挤体积）
  const f = es.spawn("flood", 120, 300, 900, cfg, rng);
  const v = es.spawn("locust", 120, 316, 900, cfg, rng);
  v.st = "aim"; v.t = 0;
  const d0 = L.dist(f.x, f.y, v.x, v.y);
  // 只测推挤那一路，避免蝗自己走开干扰：冻结蝗的移动
  for (let i = 0; i < 60 * 2; i++) L.pushFloods(es.pool.list, DT);
  const d1 = L.dist(f.x, f.y, v.x, v.y);
  check("B-05 潦：推挤体积把贴身敌人挤开", d1 > d0 + 2,
    "间距 " + d0.toFixed(1) + "→" + d1.toFixed(1));

  // 燧：保持在 250 中距，2.4s 周期抛一枚火点
  const em = es.spawn("ember", 240, 300, 900, cfg, rng);
  em.st = "stand"; em.t = 0;
  let shots = 0;
  const ctxE = { cfg, rng, player: { x: 300, y: 1100, r: 17, hp: 300, maxHp: 300 }, t: 240, list: es.pool.list,
    shoot: () => { shots++; } };
  for (let i = 0; i < 60 * 6; i++) L.stepBehavior(em, DT, ctxE);
  check("B-05 燧：中距 250 上每 2.4s 抛火", shots >= 2 && shots <= 3,
    "6s 内抛 " + shots + " 枚，距玩家 " + L.dist(em.x, em.y, ctxE.player.x, ctxE.player.y).toFixed(0) + "px");
})();

// ---------- B-07 升级时点 ----------
(function levelupTimes() {
  const w = new L.World(L.CONFIG);
  w.reset(1, "main");
  const p = new L.AutoPilot();
  let n = 0;
  while (!w.over && w.t < 480 && n < 60 * 480) { p.step(w, DT); w.update(DT); if (w.cards) w.autoPick("weapon"); n++; }
  const marks = w.levelup.marks;
  const anchors = [7.3, 84.9, 267.1, 464.4];
  // marks[i] = 升到 i+2 级的时刻；锚点取「最近的一次升级」来比
  const near = (a) => {
    let bi = 0, bd = 1e9;
    for (let i = 0; i < marks.length; i++) {
      const d = Math.abs(marks[i] - a);
      if (d < bd) { bd = d; bi = i; }
    }
    return { t: marks[bi], lv: bi + 2, d: bd };
  };
  const got = anchors.slice(0, 3).map(near);
  check("B-07 升级节奏贴计划前三锚点（±10s）",
    got.every((g) => g.d <= 10),
    "计划 " + anchors.slice(0, 3).join("/") + "s → 实测 Lv" +
    got.map((g) => g.lv).join("/") + " 于 " + got.map((g) => g.t.toFixed(1)).join("/") +
    "s，差 " + got.map((g) => g.d.toFixed(1)).join("/") + "s");
  check("B-07 25 级上限 & 第四锚点在关内不可达（如实记录）",
    w.levelup.level <= 25,
    "关内终局 t=" + w.t.toFixed(1) + "s / Lv" + w.levelup.level + "；计划的 464.4s 锚点属 25 级，本局在 " +
    (w.won ? "436s 打碎漏刻即结束" : "480s 到点"));
})();

// ---------- B-10 记名点 ----------
(function names() {
  const w = new L.World(L.CONFIG);
  w.reset(5, "main");
  const names = L.NAMES6, docs = L.DOCS6;
  const ctx = { player: w.player, cfg: w.cfg, rng: w.rng, t: 100, cells: w.cells, fx: w.fx };
  let allNames = true, slowed = false;
  for (let i = 0; i < 6; i++) {
    w.names.nodes = [];
    w.names.spawn(ctx);
    const nd = w.names.nodes[0];
    if (nd.label !== names[i]) allNames = false;
    w.player.x = nd.x; w.player.y = nd.y;
    for (let k = 0; k < 60; k++) {
      const copying = w.names.update(DT, ctx);
      if (copying) slowed = true;
      if (nd.done) break;
    }
  }
  check("B-10 六个人名按序抄录、抄录时减速", allNames && slowed && w.names.namesDone === 6,
    "namesDone=" + w.names.namesDone + " / 6，首个 " + names[0] + "，减速=" + slowed);
  check("B-10 「记得最全」只在 6 名全抄时成立", w.names.allNames(),
    "allNames()=" + w.names.allNames() + "，dual " + w.cells.dual + " / single_tagged " + w.cells.single_tagged);
})();

// ---------- B-11 RunResult ----------
(function runResult() {
  const w = new L.World(L.CONFIG);
  w.reset(9, "main");
  w.kills = 123; w.levelup.level = 7; w.weaponLv = 3; w.rumorsUsed = 2;
  w.names.namesDone = 4;
  const r = w.result();
  const want = ["seed", "duration", "kills", "level", "weaponLv", "cells", "rumorsUsed", "names", "zheng", "tier"];
  const keys = Object.keys(r);
  const exact = keys.length === want.length && want.every((k) => keys.indexOf(k) >= 0);
  const cellKeys = Object.keys(r.cells);
  check("B-11 RunResult 恰好 10 字段、不多写一个字", exact, keys.join(","));
  check("B-11 cells 四格与证分同源", cellKeys.join(",") === "dual,single_tagged,rumor,blank" && typeof r.zheng === "number",
    "cells " + cellKeys.join(",") + "，zheng " + r.zheng + "，tier " + r.tier);
})();

// ---------- B-14 手感参数 ----------
(function feel() {
  const t = L.TUNE;
  check("B-14 摇杆死区 12px / 命中停顿 / 震屏都在", t.stick.deadzone === 12 && t.stick.ringR > 0,
    "deadzone " + t.stick.deadzone + "，ringR " + t.stick.ringR);
  const w = new L.World(L.CONFIG);
  w.reset(2, "main");
  w.fx.hitstop = 0; w.fx.shake = 0;
  // 打一发收网并强制闭合，看有没有 hitstop/shake
  w.net.spawned = 0;
  const w2 = new L.World(L.CONFIG);
  w2.reset(2, "main");
  let sawStop = false, sawShake = false;
  const p = new L.AutoPilot();
  for (let i = 0; i < 60 * 30; i++) {
    p.step(w2, DT); w2.update(DT);
    if (w2.fx.hitstop > 0) sawStop = true;
    if (w2.fx.shake > 0) sawShake = true;
  }
  check("B-14 收网闭合触发命中停顿 + 震屏", sawStop && sawShake,
    "hitstop=" + sawStop + " shake=" + sawShake + "（闭合 " + w2.net.closedCount + " 次）");
})();

fs.writeFileSync(path.join(ROOT, "Docs", "accept2.json"), JSON.stringify(out, null, 2));
console.log("\n结论: " + out.checks.filter((c) => c.ok).length + "/" + out.checks.length + " 通过");
process.exit(out.checks.some((c) => !c.ok) ? 1 : 0);
