// 把编译好的 dist/l1.js 内联进 src/shell.html，产出可直接双击/真机打开的单文件包。
// 单文件是 L1 的交付形态：Cocos 没装，引擎包出不来，但真机手感必须先能验。
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const bundlePath = path.join(root, "dist", "l1.js");
const shellPath = path.join(root, "src", "shell.html");
const outDir = path.join(root, "Build");
const outPath = path.join(outDir, "一寸山河-L1-战斗线.html");

if (!fs.existsSync(bundlePath)) {
  console.error("缺少 dist/l1.js，先跑 tsc");
  process.exit(1);
}
const js = fs.readFileSync(bundlePath, "utf8");
const shell = fs.readFileSync(shellPath, "utf8");
if (shell.indexOf("/*__L1_BUNDLE__*/") < 0) {
  console.error("shell.html 里找不到注入点");
  process.exit(1);
}
const out = shell.replace("/*__L1_BUNDLE__*/", () => js);
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outPath, out, "utf8");
console.log("Build  <-  " + outPath + "  (" + Math.round(out.length / 1024) + " KB)");
