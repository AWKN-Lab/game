# 真机探针包（Cocos Creator 3.8）

这一层回答的问题只有一个：**同一份 `PageModel` 交给真引擎，版式与基线还成不成立。**答案在 `../README.md` 的实测段与 `../../验收报告.md` 第十四节；这里放的是能重跑起来的那几个文件。

## 里面有什么

| 文件 | 用途 |
| --- | --- |
| `Boot.ts` | 探针入口。建 Canvas 与正交相机、设纸色清屏、载 `ShuobeiKai.ttf`、用 FontFace 量宽、跑 `buildPage('example')`、`mountFromSpecs(toCocosNodes(page, measure, LONG_SPEC, { footnote: true }))`，把 `probe()` 摊到 `globalThis.__probe` |
| `main.scene` | 手写的场景：一个 `BootRoot` 节点挂 `Boot`，其余交给代码建 |
| `cocos-probe-shot.mjs` | 起静态服务、无头 Chromium 开构建产物、等 `__probe`、截图、打印读数 |
| `main.scene.meta` | 场景 uuid，构建时 `startScene` 用它 |

## 怎么建一个探针工程

1. 从编辑器模板复制空工程：`D:\Cocos\Creator\3.8.8\resources\templates\empty-2d` → 新目录（`D:\CocosDashboard` 只是启动壳，认不出本机编辑器版本，别从那儿建）。
2. 把 `archive/core/*.ts`、`archive/render/*.ts` 平铺进 `assets/scripts/archive/{core,render}`，**逐条剥掉 `import` 里的 `.ts` 后缀**——源里 112 处全带，Creator 的编译器不认。
3. `Boot.ts` 与 `SheetMount.ts` 放同一层 `assets/scripts/shuobei/`；`Boot.ts` 里写的是 `./SheetMount` 与 `../archive/...`，换层级要一起改。
4. 字体放 `assets/resources/fonts/ShuobeiKai.ttf`，代码按 `resources.load('fonts/ShuobeiKai', Font)` 取。
5. 场景：照 `main.scene` 抄，把 `Boot` 组件的 `__type__` 换成本工程脚本的压缩 uuid。
6. 出包：`CocosCreator.exe --project <工程> --build "platform=web-mobile;debug=true;startScene=<场景 uuid>"`，全量约 3 分钟，增量 20 秒。
7. 取证：`node cocos-probe-shot.mjs`（`PROBE_ROOT` 指构建产物，`PROBE_OUT` 指截图落点）。

## 那个 22 位压缩 uuid 从哪来

场景里引用脚本组件不能写完整 uuid，要写压缩形式。别猜算法，构建一次让编辑器自己算：脚本导入后 `temp/programming/packer-driver/targets/**/chunks/*.js` 里有类注册串，取其中 22 位那串，例如 `18cd5XFkIVCAKcERySqOSNQ`。移动脚本文件时把 `.meta` 一起移，uuid 不变，场景不用重写。

## 已知的坑（都在真机上撞过）

- `toCocosNodes` 不给 `measure` 直接 `TypeError`。量宽要自己做，`FontFace` + 离屏 canvas。
- `LONG_SPEC` 不传就默认 1334，整页掉到下半页、顶上空 660 像素，字形全对，只有位置错。
- 运行期 `addComponent(Canvas)` 不替你对齐屏幕：尺寸、锚点、位置、相机 `orthoHeight`、清屏纸色，五样都得手写。
- `@property()` 不给类型时 3.8 会报 `undefined type`，用 `@property({ type: CCInteger })`。
- 分数标签宽度要按 `measure` 实宽，写死 `fontSize × 2` 会把 `63.75` 截成 `63.7`。
