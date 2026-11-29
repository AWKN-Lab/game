// 把 Config/game_config.v0.1.json 生成 src/config.gen.ts。
// 配置单一源是 JSON；改数值只改 JSON，再跑本脚本，避免代码与表两处漂移。
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const jsonPath = path.join(root, "Config", "game_config.v0.1.json");
const outPath = path.join(root, "src", "config.gen.ts");

const cfg = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
const body =
  "// 本文件由 tools/embed_config.js 从 Config/game_config.v0.1.json 生成，勿手改。\n" +
  "namespace L1 {\n" +
  "  export const CONFIG: GameConfig = " +
  JSON.stringify(cfg, null, 2).replace(/\n/g, "\n  ") +
  ";\n" +
  "}\n";

fs.writeFileSync(outPath, body, "utf8");
console.log("config.gen.ts  <-  Config/game_config.v0.1.json  (" + cfg.waves.length + " waves, " + cfg.rumor_cards.length + " cards)");
