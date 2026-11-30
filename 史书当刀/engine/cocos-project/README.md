# Cocos 工程（史书当刀 · 朔北战纪）

> 迁入来源：`yicun-shanhe/client`（master @ `83d5879`，原路径 `C:\Users\10919\DoubaoWork\chats\2026-11-29\new-chat-3\yicun-shanhe`）
> 迁入时间：2026-11-30　迁入范围：**仅源码**

## 这里有什么

| 目录/文件 | 说明 |
| --- | --- |
| `assets/` | 场景 2 个、脚本 35 个、resources 6 个、archive 40 个（共 87 个文件，含 `.meta`） |
| `settings/` | 工程设置（含构建目标配置） |
| `profiles/` | 本机编辑器配置 |
| `package.json` / `tsconfig.json` | 工程依赖与 TS 配置 |

合计 102 个文件 / 0.41 MB，其中 `.meta` 49 个 —— **`.meta` 必须随源码一起走，缺了 Cocos 会重新生成 uuid，场景引用会漂。**

## 这里没有什么

原 `client/` 下 **未迁入**：

- `library/`（34.6 MB，编辑器导入缓存）
- `temp/`（7.0 MB，编辑器临时文件）
- `build/`（12.3 MB，出包产物，其中 `bytedance-mini-game` 就是 37 文件 / 5.93 MiB 那个包）

这三样都由 Cocos 打开工程后自动重建，入仓只会让仓库膨胀 42 MB。`.gitignore` 已挡住。

## 怎么用

1. 用 **Cocos Creator 3.8.8** 打开本目录（`engine/cocos-project`），不要打开外层 `史书当刀/`。
2. 首次打开会重建 `library/` 与 `temp/`，等进度条走完。
3. 构建目标选 `bytedance-mini-game`，输出目录指向 `史书当刀/minigame/`（或任意临时目录，产物不入仓）。
4. 出包后可用原仓的 `tools/sizegate.mjs` 量体积；**该脚本与 `preflight`、`make-scene`、`serve.cjs` 尚未迁入**，见下。

## 与 `engine/cocos/` 的区别

- `engine/cocos/`（本目录的兄弟目录）是**引擎适配层**：`SheetMount.ts`、`cocos-adapter.ts`、`cc-stub.d.ts`，负责把 L1/L2 的逻辑接到 Cocos 运行时。
- `engine/cocos-project/`（本目录）是**完整 Cocos 工程**：场景、脚本、资源、构建配置。

两者不是重复，是"接线"与"整机"的关系。

## 待办：平台工具还没搬

原仓 `tools/` 有 4 个脚本，暂未迁入，原因是可能绑死 `client/` 路径，直接搬会变成跑不起来的死文件：

| 脚本 | 作用 | 迁移前置条件 |
| --- | --- | --- |
| `sizegate.mjs` | 包体积分档统计与门禁（默认 3.6/4 MiB，可 `--limit/--hard` 覆盖） | 通用，只需改默认输出目录 |
| `preflight.mjs` | 出包体检（12 项） | 读 `release.json`，需一并迁入 |
| `make-scene.mjs` | 生成场景 | 依赖 Cocos 工程路径 |
| `serve.cjs` | 本地静态口预览 | 通用 |

迁移时按上表逐条改路径，改完跑一遍再入仓。
