// 无头模拟：桩掉 canvas / DOM，直接驱动 update()，检验 8 分钟曲线是否成立。
// 用法：node Prototype/_sim.js [pickIndex]
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const htmlPath = path.join(__dirname, "prototype-slice.html");
const html = fs.readFileSync(htmlPath, "utf8");
const js = html.match(/<script>([\s\S]*?)<\/script>/)[1];

const noop = () => {};
const grad = { addColorStop: noop };
const ctxStub = new Proxy({}, {
  get(_, k) {
    if (k === "measureText") return (s) => ({ width: String(s).length * 8 });
    if (k === "createRadialGradient" || k === "createLinearGradient") return () => grad;
    if (k === "canvas") return canvas;
    return noop;
  },
  set() { return true; }
});
const canvas = {
  getContext: () => ctxStub,
  addEventListener: noop,
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 750, height: 1334 }),
  style: {}, width: 0, height: 0
};

global.document = { getElementById: () => canvas };
global.window = global;
global.requestAnimationFrame = noop;
global.setTimeout = noop;
global.devicePixelRatio = 1;
global.innerWidth = 750;
global.innerHeight = 1334;
global.addEventListener = noop;

vm.runInThisContext(js);

const probe = global.__probe;
const pick = process.argv[2] === "0" ? "avoid" : "rumor";   // "0" 不碰传闻；否则总选传闻
const god = process.argv[3] === "god";
if (god) probe.god(true);

const WAYPOINTS = [[140, 300], [610, 300], [610, 980], [140, 980]];
let wp = 0;

function chooseCard() {
  return pick;
}

function kite(sec) {
  // 大范围绕场；有文书点就去抄（到点停下攒 dwell）；Boss 出现后贴上去
  const st = probe.state();
  const p = st.player;
  let tx = WAYPOINTS[wp][0], ty = WAYPOINTS[wp][1];
  const open = st.nodes.filter((n) => !n.done);
  let stop = false;

  if (open.length) {
    const near = open.reduce((a, b) =>
      Math.hypot(a.x - p.x, a.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? a : b);
    tx = near.x; ty = near.y;
    if (Math.hypot(tx - p.x, ty - p.y) < 38) stop = true;
  } else if (st.boss) {
    tx = st.boss.x; ty = st.boss.y + 120;
  } else if (Math.hypot(tx - p.x, ty - p.y) < 70) {
    wp = (wp + 1) % WAYPOINTS.length;
  }

  if (stop) probe.setStick(false);
  else probe.setStick(true, tx - p.x, ty - p.y);
  return probe.step(sec, pick);
}

const marks = [30, 60, 120, 180, 240, 300, 360, 420, 460, 480];
let out = null;
let done = 0;
while (done < 480) {
  const stepSec = Math.min(0.1, 480 - done);   // 细步长，避免一秒一跳冲过文书点
  out = kite(stepSec);
  done += stepSec;
  if (Math.abs(done - Math.round(done)) < 1e-9 && marks.includes(Math.round(done))) {
    console.log(
      `t=${String(out.t).padStart(3)}s kills=${String(out.kills).padStart(6)} lv=${String(out.level).padStart(2)}` +
      ` hp=${String(out.hp).padStart(4)} zheng=${String(out.zheng).padStart(3)} names=${out.names}` +
      ` boss=${out.bossHp === null ? "-" : out.bossHp} over=${out.over} won=${out.won}`
    );
  }
  if (out.over) break;
}
console.log("\nRESULT:", JSON.stringify(out));
