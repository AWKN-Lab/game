# 真机探针包（Cocos Creator 3.8）

这一层回答的问题只有一个：**同一份 `PageModel` 交给真引擎，版式与基线还成不成立。**答案在 `../README.md` 的实测段与 `../../验收报告.md` 第十四节；这里放的是能重跑起来的那几个文件。

## 里面有什么

| 文件 | 用途 |
| --- | --- |
| `Boot.ts` | 探针入口。建 Canvas 与正交相机、设纸色清屏、载 `ShuobeiKai.ttf`、用 FontFace 量宽、跑 `buildPage('example')`、`mountFromSpecs(toCocosNodes(page, measure, spec, { footnote: true }))`，把 `probe()` 与图形节点坐标摊到 `globalThis.__probe / __probeSpecs`。地址栏 `?spec=short` 出 750×1334，不加是 750×2000 |
| `main.scene` | 手写的场景：一个 `BootRoot` 节点挂 `Boot`，其余交给代码建 |
| `cocos-probe-shot.mjs` | 起静态服务、无头 Chromium 开构建产物、等 `__probe`、截图、打印读数，并按规格坐标逐块核对 Graphics 的深色占比 |
| `main.scene.meta` | 场景 uuid，构建时 `startScene` 用它 |

## 怎么建一个探针工程

1. 从编辑器模板复制空工程：`D:\Cocos\Creator\3.8.8\resources\templates\empty-2d` → 新目录（`D:\CocosDashboard` 只是启动壳，认不出本机编辑器版本，别从那儿建）。
2. 把 `archive/core/*.ts`、`archive/render/*.ts` 平铺进 `assets/scripts/archive/{core,render}`，**逐条剥掉 `import` 里的 `.ts` 后缀**——源里 112 处全带，Creator 的编译器不认。
3. `Boot.ts` 与 `SheetMount.ts` 放同一层 `assets/scripts/shuobei/`；`Boot.ts` 里写的是 `./SheetMount` 与 `../archive/...`，换层级要一起改。
4. 字体放 `assets/resources/fonts/ShuobeiKai.ttf`，代码按 `resources.load('fonts/ShuobeiKai', Font)` 取。
5. 场景：照 `main.scene` 抄，把 `Boot` 组件的 `__type__` 换成本工程脚本的压缩 uuid。
6. 出包：`CocosCreator.exe --project <工程> --build "platform=web-mobile;debug=true;startScene=<场景 uuid>"`，全量约 3 分钟，增量 20 秒。
7. 取证：`node cocos-probe-shot.mjs`（`PROBE_ROOT` 指构建产物，`PROBE_OUT` 指截图落点）；短页加 `PROBE_SPEC=short`。

## 两版读数（2026-11-29）

| | 750×2000 | 750×1334 |
| --- | --- | --- |
| 节点 / Label / Graphics | 70 / 57 / 13 | 70 / 57 / 13 |
| `worstBaselineDelta` | 0 | 0 |
| 挂载 | 122.8–143.1 ms | 140.5 ms |
| 占地 | `out/cocos-build-750x2000.png` | `out/cocos-build-750x1334.png` |

图形核对按规格坐标逐块取深色占比，四维条四行 track 的实测值 `0.416 / 1.000 / 0.584 / 0.876`，对的是 41.7 / 100.0 / 58.3 / 87.5；填充块宽度 188 / 452 / 264 / 396，按 452 × 百分比算是 188.5 / 452 / 263.5 / 395.5，四舍五入到像素一致。朱印框 0.041（只有边框）。三条 1 像素横线采样取 0——线落在半像素上被抗锯齿摊开，截图上看得见，不算丢线。


## 那个 22 位压缩 uuid 从哪来

场景里引用脚本组件不能写完整 uuid，要写压缩形式。别猜算法，构建一次让编辑器自己算：脚本导入后 `temp/programming/packer-driver/targets/**/chunks/*.js` 里有类注册串，取其中 22 位那串，例如 `18cd5XFkIVCAKcERySqOSNQ`。移动脚本文件时把 `.meta` 一起移，uuid 不变，场景不用重写。

## 已知的坑（都在真机上撞过）

- `toCocosNodes` 不给 `measure` 直接 `TypeError`。量宽要自己做，`FontFace` + 离屏 canvas。
- `LONG_SPEC` 不传就默认 1334，整页掉到下半页、顶上空 660 像素，字形全对，只有位置错。
- 运行期 `addComponent(Canvas)` 不替你对齐屏幕：尺寸、锚点、位置、相机 `orthoHeight`、清屏纸色，五样都得手写。
- `@property()` 不给类型时 3.8 会报 `undefined type`，用 `@property({ type: CCInteger })`。
- 分数标签宽度要按 `measure` 实宽，写死 `fontSize × 2` 会把 `63.75` 截成 `63.7`。
- 相机默认远裁面 1000，`camNode` 的 z 也是 1000 时贴着远面还算能看；再往后挪（比如按页高算）就整屏黑，页面没挂错，是相机把内容裁没了。
- 抓 WebGL 画布像素必须在 `requestAnimationFrame` 里 `drawImage`：不保留绘制缓冲，隔一帧再抓只有全黑。
