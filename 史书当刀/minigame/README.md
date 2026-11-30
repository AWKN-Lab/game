# 抖音小游戏包（可直接导入开发者工具）

这个目录不是骨架，是能跑的一局：进工具打开 `minigame/`，点预览，屏幕上就出一页史书，随后存相册、拉起分享。

## 里面有什么

```
game.js                单文件入口（由 tools/pack-minigame.mjs 打包，别手改）
game.json              竖屏、隐藏状态栏
project.config.json    工程配置，appid 已填 tt50d42669cea7fb7002（个人主体「史书当刀」）
fonts/ShuobeiKai.ttf   836 字子集（tt.loadFont 用，不能是 woff2）
```

`game.js` 把 `dist-cjs/` 里的 21 个模块打成一个闭包，内部自带 `__req`，不依赖 CommonJS 加载器，也不引 DOM。代码来源仍是 `archive/`：

```
archive/platform/minigame-entry.ts   start(tt) → bootGame → 挂 __shuobei
archive/platform/tgame.ts            tt.createCanvas + tt.loadFont + drawSheet + 存/分享
archive/render/sheet.ts              绘制层（与浏览器切片同一份，浏览器侧 render.js 只是薄壳）
```

改完源码重打包：

```bash
npm run build:game      # tsc -p tsconfig.minigame.json && node tools/pack-minigame.mjs
```

## 首次在开发者工具里要做的三件事

1. `project.config.json` 的 `appid` 已是 `tt50d42669cea7fb7002`；换账号时改这一处即可，占位 appid 进不了真机预览。
2. 开发者工具 → 导入 → 选这个目录（compileType 已设 `minigame`）。
3. 预览到真机后，第一次点「存相册」会弹相册授权；拒绝的话 `saveState` 记 `denied`，去系统设置里开。

## 屏幕上的东西怎么改

- 换一局：`minigame-entry.ts` 里 `start(tt, opts)` 支持 `presetId`（九条路径都通，`none` 是十二格全空那张）；`game.js` 末尾调用时传 `{}`，即默认 `example`（63.75 · 颂）。
- 挂按钮：`bootGame` 返回的 `saveNow()` / `shareNow()` 可以挂到点击事件上；`globalThis.__shuobei` 里有 page、canvas、renderMs、两个状态。
- 字体落地：`bootGame` 调 `tt.loadFont('fonts/ShuobeiKai.ttf')`，拿到的 family 会传给绘制层；拿不到就退回系统字族，量宽与换行会跟着变——所以 family 必须一路传，不能写死。

## 本地怎么验（没有设备也能验一条链）

`http://127.0.0.1:5173/slice/ttgame-test.html`：页面里塞一个假 `tt`（`createCanvas` 给真画布、`toTempFilePathSync` 现编 PNG、三个接口记账），再原样加载 `minigame/game.js`。跑出来的是同一份代码：750×2000、存相册 ok、分享 ok，调用序列

```
loadFont → reportAnalytics(archive_exposure) → toTempFilePathSync → saveImageToPhotosAlbum → reportAnalytics(archive_save) → shareAppMessage → reportAnalytics(archive_share)
```

`archive/test/ttgame.test.ts` 另钉五条：不写 USER_DATA_PATH、拿不到临时图就 fail、授权拒绝与分享取消分得开、字体 family 传进绘制层、不自动存图时可手动补。

## 还没到位的一件

真机权限弹窗、真实 appid、以及真机上的字形与基线（`tt.loadFont` 的度量与浏览器 `@font-face` 是否一致）都要设备上过一眼。本地这条链能保证「代码路径对」，保证不了「这台机器的相册权限放行」。
