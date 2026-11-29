# 引擎侧（Cocos / 抖音）

这两块是「换引擎只换渲染层」的落点，规则与版面不在其中。

## Cocos Creator 3.8

`cocos/SheetMount.ts` 是组件，吃 `toCocosNodePlan()` 出来的节点描述，逐条 `addComponent(Label | Graphics)`。

接入步骤：

1. 把 `archive/render/{cocos-adapter,cocos-mount,theme}.ts` 与 `cocos/SheetMount.ts` 一起拷进工程 `assets/scripts/shuobei/`，保持同层相对路径（组件里写的是 `../../archive/render/...`，按工程实际层级改）。
2. 场景里建一个 Node（父容器），尺寸 750×2000，锚点 (0, 0)，挂 `SheetMount`。
3. 一局结束拿到 `PageModel` 后：
   `const specs = toCocosNodes(page, measure, LONG_SPEC, { footnote: true });`
   `component.mountFromSpecs(specs);`
   `measure` 由引擎的 Label 量宽提供（`Label._forceUpdateRenderData()` 后取 `contentSize`），与 HTML 版同一个签名 `(text, fontSize) => width`。
4. 字体：`assets/fonts/` 放 `cocos/fonts/ShuobeiKai.ttf`（**ttf，Cocos 不认 woff2**，同一个 836 字表切的），把该 `Font` 资源拖到组件 `font` 属性；留空会退回系统字体，字形与行宽全变。
5. 一页挂完可以调 `component.probe()`，拿每个 Label 的 `top / bottom / baselineFromBox / baselineWanted`；对着编辑器截图量一次，就能判断整体有没有偏。
6. 改完组件先跑 `npm run typecheck:engine`：`cocos/cc-stub.d.ts` 按 3.8 文档写了 `cc` 的形状，桩里不存在的成员（例如 `Label.VerticalAlign.BASELINE`）会在 tsc 阶段直接报错，不用等真机。

**基线怎么写死的，以及还要核什么**：Cocos 3.8 的 `Vertical Align` 只有 TOP / CENTER / BOTTOM，没有 BASELINE（上一版脚本里那句 `VerticalAlign.BASELINE` 是错的，已删）。所以基线不交给引擎猜，`cocos-mount.ts` 按字体度量摆框：

```
框高 = 行高；框顶 = 基线 + 字号 × 220/256；框中心 = 框顶 − 行高/2
```

`220/256` 取自 `simkai.ttf` 的 `hhea`（unitsPerEm 256、ascender 220），单测保证「框顶 − ascent 反推的基线 == 规格给的基线」。真机若整页字一起偏零点几字，说明引擎量的 ascent 与该度量不同，只改 `archive/render/theme.ts` 的 `FONT_METRICS.ascentRatio` 一个常数，改完重跑 `node --test` 与 `slice/cocos-sim.html` 对照图。

## 抖音小游戏

这个包已经能导入跑了：`minigame/game.js` 是单文件入口（`npm run build:game` 生成），配 `fonts/ShuobeiKai.ttf`、`game.json`、`project.config.json`。导入步骤与真机注意事项见 `minigame/README.md`，这里只说与引擎交界的两条：

- 两种图源：页面在浏览器里出的是 PNG 字节，走 `createTtHost`（`tt.getFileSystemManager().writeFile` → `USER_DATA_PATH` → `saveImageToPhotosAlbum`）；小游戏里出的是画布，走 `createTtCanvasHost`（`canvas.toTempFilePathSync` 直接给临时路径，不落用户目录）。两条都在 `archive/platform/tt-host.ts`。
- 字体走 `tt.loadFont('fonts/ShuobeiKai.ttf')` 拿 family（基础库 1.23.0 起，同步、失败返回 null），family 要传进 `drawSheet`，绘制层按它拼字体栈；拿不到就退回系统字族，量宽与换行会变。
- 授权被拒（`errMsg` 含 auth deny / `errNo` 10001、10002）回 `denied`，写盘失败或拿不到临时图回 `fail`，分享取消回 `cancel`——在 `archive/test/{tt-host,ttgame}.test.ts` 里用假 tt 验过。
