# AiPhoto · 商业人像修图

本仓库只发布两样东西：**安装包** 和 **设计 Skill**。源码不在本仓库公开。

## 下载安装包

当前版本 **v1.2.7**。到 [Releases](../../releases/latest) 下载 `AiPhoto-1.2.7-win-x64.exe`，双击安装即可（Windows 10/11 x64，可自选安装目录）；装过旧版的话，软件会在后台静默更新。

这一版新增：

- **PDF 能进也能出**：打开 `.pdf` 先选页（全选 / 反选 / 范围）、按 dpi 光栅化，每页一个文档页；导出写 `.pdf` 得到单页 PDF（1 像素 = 1 点，无损）。
- **SVG 导出**：形状 / 文字导成真 `<path>` 矢量，照片内嵌为位图；导入的 SVG 默认是一个智能对象。
- **调整图层 + 剪贴蒙版**：16 种调整（色阶、曲线、色相饱和度、色彩平衡、黑白、渐变映射、3D LUT…）不吃像素随时改；`Alt` 点新建调整图层直接建剪贴蒙版。
- **图层与选择**：眼睛只临时旁路、图层可拖拽逐层穿插；选择工具不再显示锚点，SVG 选中可 `Ctrl+T` 自由变换、可转智能对象，多选图层可「合并为智能对象」。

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
