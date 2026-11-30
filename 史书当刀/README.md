# 朔北战纪 · L2 史书线

一局打完，手里留下一页史书。规则写成不依赖引擎的纯 TS，HTML 切片和 Cocos 共用同一份；换引擎只换渲染层。

接手先看 `交接.md`：仓库状态、命令、口径、已完成与未做、踩坑表都在里面。

## 跑起来

```bash
npm install
npm run build            # tsc → dist/，再摊进 slice/lib/（对外只用 slice/）
npm test                 # 60 项单测
npm run serve            # http://127.0.0.1:5173/slice/index.html
node tools/collector.mjs # 另开一口 5178，收埋点，GET /stats 看分享率
```

`npm run ship` 等于 `build:game` + build + `typecheck:engine` + test。引擎组件靠 `engine/cocos/cc-stub.d.ts` 进 tsc，桩里没有的枚举（比如 `VerticalAlign.BASELINE`）编不过。

## 并入 game（时空剧场）之后

本目录已是 `game` 仓库的 L2 子工程，走父项目的 Node 服务，不再单开静态端口：

- 父项目起服务：`cd .. && npm start`（默认 8787），入口在首页侧栏「史书当刀」，直达 `http://127.0.0.1:8787/shishu/`。
- 路由只对外暴露 `slice/`，`/史书当刀/archive|dist|node_modules|out` 一律 404（`server/app.js` 的 `serveStatic`）。
- **slice 必须自洽**：页面只 import `./lib/...`，由 `tools/stage-slice.mjs` 把建好的 `dist/` 与小游戏 `game.js` 摊成 `slice/lib/`（53 个文件，已 gitignore）。源码不进网页、也不靠 `../dist` 这类越界路径——`/shishu` 路由不放行它们，页面会当场 404。
- 切片的本地调试仍可用 `npm run serve`（5173），改完再回 `/shishu/` 复核。
- 文档与素材已归位：`docs/`（GDD、三份开发计划、复盘、前置包、决策台账）、`config/`（platform.json、game_config.v0.1.json）、`assets/`（图标与截图）、`prototype/`（十二格切片与无头模拟）。

## 目录

```
archive/core/        规则：格子、证分、倾向、事件、卡池、史库（60 条双版本）、四维、印、姓名、页面模型、版面几何
archive/render/      绘制层 sheet.ts（浏览器与小游戏同一份）+ 主题字体度量单一出处；Cocos 适配层；对照光栅器
archive/platform/    分享与埋点：注入式宿主 + 抖音 tt 宿主；L1 → L2 入口（node_copy / run_end）
archive/test/        node --test，60 项
slice/               浏览器切片：index 整页、sheet 短页、export 长图、cocos/cocos-sim 节点对照、sharetest 存图分享、ttgame-test 小游戏入口假 tt 全链路
slice/lib/           由 stage-slice.mjs 摊进来的运行时（dist 产物 + game.js），对外只走这里；生成物，不入仓
slice/fonts/         子集字形表与 ShuobeiKai.woff2（108,768 B / 836 字）
engine/cocos/        SheetMount 组件（Cocos Creator 3.8，真挂 Label / Graphics）+ 引擎用 ShuobeiKai.ttf
minigame/            抖音小游戏包：单文件 game.js + 字体 + 工程配置，可直接导入开发者工具
tools/               serve 静态服务、probe 版式探针、accept 验收取证、sim 跑一局、glyphs 字表、collector 收集器
out/                 出图、验收文本、事件流水
```

## 自测路径

`?pick=` 九条：`example`（63.75·颂）、`strict`（88.75·疑）、`slant`（91.67·疑·偏）、`avoid`（100·疑）、`floor`（80·疑·偏，护底）、`edge79`（79.17·颂）、`end92`（91.67，整数口径 **92·疑**）、`rumor`（0·单源）、`none`（0·单源，十二格全空）。

长图 `/slice/export.html?pick=`，`#bench` 是渲染毫秒数；短页 `/slice/sheet.html?pick=`；
节点对照 `/slice/cocos.html?pick=example`（节点数、自检问题、平均色差、明显不同像素比）；
plan 对照 `/slice/cocos-sim.html?pick=example`（走引擎节点 plan 的锚点与丈量语义）；
存图分享 `/slice/sharetest.html?auto=1`（`?path=tt` 切抖音 tt 宿主，`window.__ttCalls` 留调用序列）。
小游戏入口 `/slice/ttgame-test.html`（假 tt + 真跑 `minigame/game.js`：出页、存相册、拉起分享、调用序列一次看全）。
版式 `node tools/probe.mjs`；全部数字 `node tools/accept.mjs`；跑一局 `node tools/sim.mjs <id>`；打小游戏包 `npm run build:game`。

## 几条口径（改之前先看）

- 证分 `(Σ/24)×100 − 5×采信传闻数`，格分双源 2、单源 1、传闻 0.5、阙如 0。
- 底分 ≥80 时护底，扣分后不跌破 80；<80 按原式实扣。
- 五档（疑 / 疑·偏 / 颂 / 谤 / 单源），四印（阙疑 / 称颂 / 讥谤 / 孤证），疑·偏 用阙疑加朱点。
- 四维：徵实、备录、直笔、持平，都是越高越好；空页四维全 0。
- 版面只有一份几何在 `core/layout.ts`，短页与长图各一套 spec，别在渲染层另抄一套坐标。
- 出图前必须 `await readyFonts()`，否则量宽按回退字体算，换行会漂。
- 公式里的减号用全角 `－`：楷体没有 `U+2212`，浏览器靠回退字体蒙住，引擎里会豆腐。
- 引擎基线不靠 Label 自己对齐（Cocos 只有 TOP/CENTER/BOTTOM）：框顶 = 基线 + 字号×220/256，见 `render/theme.ts` 的 `FONT_METRICS`。
- 史库正文要成对写：正本一句事、传闻一句私，两版必须不同；`model.test.ts` 会逐条查。
- L1 只认 `node_copy` 与 `run_end`；没 `run_end` 就不出史书（`platform/l1.ts`）。
- 绘制只有一份在 `render/sheet.ts`：`slice/render.js` 只补建 canvas 与等字体，`minigame` 只是换个 tt 画布，别在两边各写一套。

验收细节与未完成项见 `验收报告.md`。
引擎侧接入（Cocos 组件挂法、字体挂载、基线核对取数）见 `engine/README.md`；小游戏包导入步骤见 `minigame/README.md`。
