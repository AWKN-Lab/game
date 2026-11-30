# 一寸山河 · L1 战斗线

一根摇杆，八分钟，三条灾线，一张收网。这一层只管战斗：动词、节奏、同屏与帧；判颂判谤、出史书归 L2（`../史书当刀`）。

## 跑起来

```bash
npm install          # 只有 typescript 一个 devDependency
npm run build        # Config/*.json → src/config.gen.ts → tsc → dist/l1.js → Build/单文件包
npm test             # headless 17 项 + accept2 14 项 + L1→L2 事件契约
npm run serve        # 本目录自测用静态口，默认 8797（PORT 可覆盖），不与父项目 8787 抢口
```

- 父项目里：`cd .. && npm start`（默认 8787），入口 `/yicunshanhe/`，首页侧栏「一寸山河」。
- 本地验板：`npm run serve` 起 8797；注意不要再用 8787 起验板，父项目服务默认就占这个口。
- 路由只暴露 `Build/一寸山河-L1-战斗线.html` 这一个文件，本目录的源码、依赖、出图一律 404（`server/app.js` 的 `serveStatic`）。
- 单文件包也可直接双击打开，不依赖任何网络资源。

调试参数：`?t=300` 快进到第 5 分钟（自动巡航）、`?seed=1` 复现、`?debug=1` 屏上读数（fps / 批次 / 峰值 / 同屏）、`?god=1` 无敌观战、`?tutorial=1` 新手局、`?low=1` 低端档。

## 目录

```
Config/game_config.v0.1.json  数值单一源（16 段敌潮 / 4 武器 24 级 / 12 张传闻卡 / Boss 121,440）
src/                          23 个模块，namespace 合并成一个大文件
  types config.gen mathx tuning perf joystick player enemy behavior wave damage
  net levelup boss names tutorial runend bridge world bot render input main
tools/                        embed_config / build_html / headless / accept2 / bridge / serve / _ons
dist/l1.js                    编译产物（浏览器与 Node 共用同一份逻辑）
Build/                        单文件包（对外只此一个）
Docs/                         交付与验收报告、headless 与 accept2 文本、同屏窗口均值表
Shots/                        本轮构建的四张实拍（t≈60 / 304 / 305 / 430）
```

## 几条口径（改之前先看）

- **批次**用「单帧对主画布的绘制批次」当 drawcall 等价物；覆盖层（三选一卡片 / 结算 / debug 面板）与 HUD 离屏层单独记 `ui`，不进战斗峰值。战斗中 5~8 批次、峰值 9~10、ui 2。
- **同屏**按 30 秒窗口均值对照 N(t)，不按点采样——收网是周期性清屏，点采样必然采到空窗。
- **伤害守恒**：一发脉冲一份预算，按覆盖到的怪分账；Lv4 追收只扫余量，Lv6 只把预算往圆心压（3 倍权重），总量不变。
- **`fullShare`**：配置里四把武器 share 合计为 1，L1 只做收网一路，故按满额供能；L2/L3 三路接入后回落。唯一绕过配置表的地方集中在 `damage.pulseDamage`。
- **阙口**：Lv1~Lv4 单阙（半角 58°），Lv5 起双阙（半角 36°，两段短弧各让各的口子）；聚怪只往真开着的口子挤。
- **记名点**：6 名人名走主通道，抄完算双源（2 分），`namesDone` 不会超过 6；6 份卷宗走副通道（`names.doc_first_sec / doc_gap_sec`）；同屏记名点上限 `names.max_alive = 3`（抄与打能并存的调参结果，见报告），抄完算单源·档案（1 分）。两通道都在 `Config/game_config.v0.1.json` 的 `names` 段里，换节奏只改配置。
- **12 格账**：`双源 + 单源 + 传闻 + 阙如` 每局恒等于 12。传闻卡吃一格（0.5 分），卷宗吃一格（1 分），人名吃一格（2 分）。

## 与 L2 的握手（只发两条事件）

`../史书当刀/archive/platform/l1.ts` 只认两条事件，L1 侧由 `src/bridge.ts` 发出：

```ts
{ type: 'node_copy', runId, nodeId /* 6 个人名之一 */, at }
{ type: 'run_end',  runId, bossDown /* 只有打碎漏刻才 true */, at }
```

- 每局 `reset` 生成新 `runId`（`l1-<seed>-<clock>`），混局事件不会被 L2 采纳；
- 同一 `nodeId` 只发一次（L1 先挡一遍，L2 再挡一遍）；
- 出口除队列外还有两条活口：`window.__L1EventSink(fn)`，或监听 `window` 的 `l1:event`（`CustomEvent.detail`）；
- `world.result()` 仍输出 10 字段 `RunResult`（seed / duration / kills / level / weaponLv / cells / rumorsUsed / names / zheng / tier），L2 用倾向 T 覆盖 `tier`。

自测：`node tools/bridge.js`（10 项，含重开局换 runId、被戒严记 bossDown=false）。

## 端到端出史书

```bash
node --experimental-strip-types tools/l2-e2e.mjs
```

真跑一局 L1 → 事件喂进 `史书当刀/archive/platform/l1.ts` 的 tracker → `finish(cells, picks)` → `buildPage`，9 项 × 3 局 + 1 项解耦断言全过（28 项），结果写 `Docs/e2e/*.json`（含 picks 与整页模型），配图见下。

格位摊法：L1 只出「双源 / 单源 / 传闻 / 阙如」四类计数（四类之和恒为 12），格号由 harness 按固定顺序摊——传闻先落在带传闻的格（L2 只有 8 格可采），双源次之，卷宗的单源随后，余下阙如。等 L2 的十二场裁断真做出来，这一层就该换成玩家逐格的选择。

现成的两页：`Docs/e2e/史书-颂-碎-71.png`（6 双源 + 5 单源·档案 + 1 阙如，证 70.83 颂，且 `bossDown=true`）、`Docs/e2e/史书-单源-50.png`（5 双源 + 2 单源 + 5 阙如，证 50 单源）。

## 自测入口

```
/yicunshanhe/?debug=1           屏上 fps / draw / peak / ui / 同屏 / dps
/yicunshanhe/?t=304&debug=1     收网双阙（两段弧、两个口子）
/yicunshanhe/?t=305&debug=1     闭合瞬态整圈
/yicunshanhe/?t=430&debug=1     漏刻段：180 同屏 + 4 枚更筹
/yicunshanhe/?tutorial=1        新手局 3 分钟
```

验收细节、低端 45fps 的代理口径与未完成项见 `Docs/L1-战斗线-交付与验收报告.md`。
