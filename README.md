# AiPhoto · 商业人像修图

本仓库只发布两样东西：**安装包** 和 **设计 Skill**。源码不在本仓库公开。

## 下载安装包

当前版本 **v1.2.8**。到 [Releases](../../releases/latest) 下载 `AiPhoto-1.2.8-win-x64.exe`，双击安装即可（Windows 10/11 x64，可自选安装目录）；装过旧版的话，软件会在后台静默更新。

这一版新增：

- **升级不再丢模型**：模型目录搬到安装目录旁边的 `AiPhotoModels`（`D://Program Files\AiPhoto` → `D://Program Files\AiPhotoModels`），装新版时先收进旁侧、装完继续用；旧版遗留的模型首次启动自动迁过去。
- **PSD 智能对象转普通对象保留分层**：智能对象里装着分层图片的，右键「转换为普通对象」后还原成一组图层（位置 / 尺寸 / 透明度对齐），不再压成一张图。
- **AI 生成的图没保存也能改**：每次出图同时落一份 `.aip` 工程（各留 60 份），从设计界面左栏最近文件点回来优先还原工程，文字与形状仍是分开的图层。
- **设计界面 AI 助手改成「接入引导卡」**：不再给海报提示词样板，三步引导（连智能体 → 装 `aiphoto-design` 技能免费用 → 回来描述）+ 三个按钮 + 未连接 / 已连接徽章；未连接时点发送只提示接法、不清空输入。

## 设计 Skill

`skills/aiphoto-design/` 是配套的设计能力说明包，装在支持 Skill 的 AI 客户端里，就能用自然语言生成海报/主图，并**直接在 AiPhoto 里打开成可编辑图层**（文字、形状都能就地改）。

```
skills/aiphoto-design/
├── SKILL.md                        # 设计规范：画布、配色、字号、安全区、spec 协议
└── scripts/
    ├── validate-design-spec.mjs    # 校验/钳制 design spec（越界、非法 type、锚点告警）
    └── open-in-aiphoto.mjs         # 把底图 + spec 投递给运行中的 AiPhoto，自动打开
```

用法要点见 `SKILL.md`。投递目录：

- 安装版：`%APPDATA%\portrait-lab\incoming`
- 开发版：`<项目>\.dev-data\incoming`

投递时图片旁放同名 `.json`（内容为 `{texts:[...],shapes:[...]}`），AiPhoto 会在打开底图后重建文字/形状图层 —— **底图必须是干净无字的**，否则文字会被烤进像素、无法编辑。

## 环境说明

- 若从终端启动遇到「一闪就退、日志里没有 boot」，检查是否被设了 `ELECTRON_RUN_AS_NODE=1`，清掉再启动。
- 安装版数据目录：`%APPDATA%\portrait-lab`（日志在 `logs\main.log`）。
