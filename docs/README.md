# 随舟项目文档

随舟文档按生命周期分为三层：**工程底座**（`engineering/`，长期有效）、**场景档案**（`scenes/`，一程一景、独立成盒，轮换后自然沉淀为历史场景）、**通用研究与工艺库**（`research/`，跨场景复用的画法、工具与文献）。

## 工程底座（`engineering/`）

[架构](engineering/architecture.md) · [开发](engineering/development.md) · [性能](engineering/performance.md) · [渲染迁移](engineering/migration.md)

## 当前公开场景：`scenes/beijing/`（北京 · 天坛雪霁）

| 想了解什么 | 阅读入口 |
|---|---|
| 这幅画的创作方向、源码考据与修改依据 | [创作手记总览](scenes/beijing/README.md) · [中檐](scenes/beijing/01-looking.md) · [古柏](scenes/beijing/02-strokes.md) · [画框](scenes/beijing/03-frames.md) · [跨层依赖](scenes/beijing/04-dependencies.md) · [从算稿到定稿](scenes/beijing/05-fitting.md) |
| 画面在横屏、近方窗和手机上有什么区别 | [画幅观察记录](scenes/beijing/evaluation.md) · [画幅定位示意](scenes/beijing/frames.html) |
| 怎样将论文方法用在这幅画上 | [四个画面问题的方法总结](scenes/beijing/methods.md) |
| 下一步验证什么 | [对照方案](scenes/beijing/next.md) · [观察记录模板](scenes/beijing/protocol.md) |

## 历史场景

已隐藏的历史场景源码仍保留在 `src/scenes/`，当前尚未单建独立文档目录；未来《天坛雪霁》轮换为历史场景时，其 `scenes/beijing/` 目录无需移动，仅在此索引归档：

- `ink`（漓江兴坪）— [源码目录](../src/scenes/ink)
- `city`（北京亮马河）— [源码目录](../src/scenes/city)
- `coast`（石梅湾）— [源码目录](../src/scenes/coast)
- `garden`（苏州庭院）— [源码目录](../src/scenes/garden)
- `room`（月夜室内）— [源码目录](../src/scenes/room)

## 通用研究与工艺库（`research/`）

| 想了解什么 | 阅读入口 |
|---|---|
| 研究库索引与选读脉络 | [研究总览](research/README.md) · [馆藏对读](research/notes/art-collections.md) |
| 28 项研究合起来说明了什么，哪些值得反复读 | [数字水墨与绘画研究综述](research/synthesis.md) · [逐篇价值判断](research/synthesis.md#value) |
| 论文出处、中文精读和作者代码 | [论文目录与外部出处](research/references/README.md) · [本地原件清单](research/references/pdf/README.md) · [论文精读](research/reading.md) |
| 传统水墨画法、程序作画工艺与外部工具 | [画法研习录](research/ink-painting-study.md) · [程序作画工艺](research/procedural-painting-craft.md) · [工具与许可评估](research/tools.md) |
