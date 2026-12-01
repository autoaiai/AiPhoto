# AiPhoto · 商业人像修图

本仓库只发布两样东西：**安装包** 和 **设计 Skill**。源码不在本仓库公开。

## 下载安装包

当前版本 **v1.2.6**。到 [Releases](../../releases/latest) 下载 `AiPhoto-1.2.6-win-x64.exe`，双击安装即可（Windows 10/11 x64，可自选安装目录）；装过旧版的话，软件会在后台静默更新。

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
