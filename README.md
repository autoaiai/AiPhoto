# AiPhoto · 商业人像修图

本仓库只发布两样东西：**安装包** 和 **设计 Skill**。源码不在本仓库公开。

## 下载安装包

当前版本 **v1.3.1**。到 [Releases](../../releases/latest) 下载 `AiPhoto-1.3.1-win-x64.exe`，双击安装即可（Windows 10/11 x64，可自选安装目录）；装过旧版的话，软件会在后台静默更新。

这一版修复：

- **菜单跟随界面语言**：切到英文后，一、二、三级菜单里的中文条目（文件 / 编辑 / 美颜 / 其他精修 / 皮肤管理 / 五官精修 / 视图 …）全部显示对应译文。
- **`.aip` 文件显示图像尺寸**：资源管理器「属性 → 详细信息」新增「图像」分组（分辨率、宽、高、位深度），和 PSD 一致；同时补齐缩略图处理器的机器级注册。
- **导出默认用当前照片名**：主导出按钮的保存对话框不再固定叫 `portrait-retouched.png`（后缀仍是 `.png`，避免覆盖原图）。
- **参考线 / 标尺更接近 PS**：参考线延伸到画布外；抓手移动画布时标尺强制同步；刻度铺满工作区；新增 `Ctrl+R` 开关标尺。

上一版 v1.3.0 的变化（分类隔离、切换按钮、PSD 保存与双击打开修复）见 [v1.3.0 发布说明](../../releases/tag/v1.3.0)；v1.2.9 的变化（更新提示窗不再「跳一下就消失」）见 [v1.2.9 发布说明](../../releases/tag/v1.2.9)；v1.2.8 的变化（升级不丢模型 / PSD 智能对象还原分层 / AI 图落 `.aip` 工程 / 设计界面 AI 接入引导卡）见 [v1.2.8 发布说明](../../releases/tag/v1.2.8)。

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
