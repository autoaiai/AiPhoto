---
name: aiphoto-design
description: '在 AiPhoto（商业人像/portrait-app）里用 AI 助手设计可编辑的产品海报与设计模板：输出 design/tpl 动作 JSON，生成生图底图、可编辑文字与形状图层，模板入库到「设计-模板」。触发词：AiPhoto 设计、生成海报、产品图、节日海报、设计模板、AI 生图底图、可编辑文字图层。English: create editable posters and design templates in AiPhoto via the AI assistant design/tpl action protocol.'
---

# AiPhoto 设计技能

> 适用版本：**AiPhoto v1.3.0**（2026-12-04，Windows x64 安装包 `AiPhoto-1.3.0-win-x64.exe`）。更早的 1.2.5 及以前没有 §二·五 的排版字段透传，别拿本协议的参数去喂老版本。

面向 `F:\商业人像\portrait-app` 的设计任务：**用户想要一张可继续编辑的产品海报/促销图，或一个能反复套用的设计模板**。本技能只负责产出「AI 助手能直接执行的设计动作 JSON」与验证路径，不直接改渲染层源码。

## 一、先判断用户要哪一种

| 用户诉求 | 动作 | 结果 |
| --- | --- | --- |
| “做一张海报/产品图/节日图” | `design` | 当前设计画布出现：AI 底图（image 图层，未锁定可直接编辑）+ 可编辑文字层 + 可编辑形状层 |
| “存成模板/以后还要套用/在模板里看到” | `tpl` | 存进用户版式库，左侧「我的模板」页签出现独立 AI 模板卡片，点击可套用 |
| 两者都要（最常见：“设计一张并保存为模板”） | 同一数组里先 `design` 再 `tpl` | 两个动作按顺序执行，spec 可复用 |

`tpl` **不会自动应用到画布**；`design` **不会自动存模板**。用户同时说了两件事就必须输出两条动作。

## 二、产出协议（严格照抄字段）

助手的云端模型只认一个 JSON 动作数组，渲染层逐项白名单校验，未知字段会被忽略。设计动作的完整形态：

```json
{
  "actions": [
    {
      "type": "design",
      "spec": {
        "bg": "竖版高端护肤品产品海报底图，米白与香槟金，柔光展台，留白充足，真实摄影质感",
        "texts": [
          {"text": "焕 · 新生", "x": 0.05, "y": 0.18, "w": 0.9, "h": 0.12, "size": 0.11, "color": "#ffffff", "align": "center", "font": "song"},
          {"text": "深层修护精华  ·  限时 7 折", "x": 0.05, "y": 0.78, "w": 0.9, "h": 0.09, "size": 0.055, "color": "#c8a15a", "align": "center", "font": "hei"}
        ],
        "shapes": [
          {"type": "rect", "x": 0.08, "y": 0.70, "w": 0.84, "h": 0.16, "fill": "rgba(0,0,0,0.25)", "stroke": "#c8a15a", "sw": 1.5}
        ]
      }
    },
    {
      "type": "tpl",
      "spec": {
        "name": "香槟金护肤海报",
        "bg": "竖版高端护肤品产品海报底图，米白与香槟金，柔光展台",
        "texts": [
          {"text": "焕 · 新生", "x": 0.05, "y": 0.18, "w": 0.9, "h": 0.12, "size": 0.11, "color": "#ffffff", "align": "center"}
        ]
      }
    }
  ]
}
```

字段约束（由 `aiDesignApply` / `aiTplSave` 实际钳制）：

- **`x` 是文字/形状的框左边界，不是中心**（2026-11-30 实测踩坑）：`align:center` 时渲染锚点 = `x + w/2`，左对齐 = `x`，右对齐 = `x + w`。要水平居中必须让 `x + w/2 ≈ 0.5`，例如 `x:0.05, w:0.9`。**别写 `x:0.5, w:0.86`**——中心会落到 93% 处，文字整段被画布右缘裁掉。`y + h/2` 是纵向锚点，同理别把 `y` 当中心。
- `bg`：字符串，**写视觉描述而不是文案**；生图模型可用时作为 prompt（软件会自动前置"高端商业摄影 + 大量留白 + no text"的质量口径），没配 `imgModel` 时退回程序化渐变底图（按“夜/红/粉/蓝/绿/金/紫/白”关键词取色）。**描述里不要写文案**，否则文字会烤进像素、再也改不了。
- `ar`：画幅宽高比，竖版海报写 `0.67`（生图按它选 1024×1536 档位）；不写默认 0.72。
- `texts`：最多 **8** 条；`text` ≤120 字（`tpl` ≤60）；`x/y/w/h/size` 全是 **0..1 归一化**，`size` 是短边比例（0.012–0.3，0.09 约等于常规标题的 1/2）；`color` 用 `#rrggbb` 或 `rgba(...)`；`align` ∈ `left|center|right`（默认 center）；`font` ∈ `hei|song|kai|fang|calli|brush`（默认 hei；主标题见下面「二·六」）。**排版字段 `weight/letter/lh/op/grad/stroke/rotate` 见「二·五」，不写就退回居中大白字。**
- **`text` 里的 `\n` 会按行排**，且只对主标题生效——两行团块是节庆/促销海报最有效的版式（参考春节艺术字）。
- `shapes`：最多 **8** 个；`type` 只有 `rect` / `ellipse`（其他一律按 rect）；`w/h` 0.02–0.9；`fill` 默认 `transparent`，`stroke` 可空，`sw` 默认 1.5。**`tpl` 动作不保存 shapes**，只有 `design` 会落形状图层。
- `name`：`tpl` 的模板名，≤40 字。
- 未知动作/越界字段会被静默丢弃，宁可少给也别发明新键。

## 二·五、高端设计规范（2026-12-01，回答「AI 做的海报比较土」）

土不是模型不会画底图，而是**排版没有约束**：早先的协议只透传 `x/y/w/h/size/color/align`，绘制层支持的字重、字距、行距、透明度、渐变全被挡在门外，spec 再好也只剩「居中大白字 + 满屏话术」。现在这些字段已打通（`aiTextObjFromSpec` / `aiTextStyFromSpec`），软件内 AI 助手的系统提示词（`aiDesignRules()`）与本规范同源。

### 量化的「高级 vs 土」

| 维度 | 高级做法 | 土味写法 |
| --- | --- | --- |
| 画幅 | 竖版 2:3（`ar≈0.67`），左右边距 ≥0.06，文字块宽 ≤0.88 | 文字顶到边缘、满幅 0.9 |
| 字级 | 主标 0.085–0.13 / 副标 0.022–0.032 / 说明 0.016–0.024，**主:副 ≥3.5** | 两行一样大、全篇都是大字 |
| 字距 `letter` | 中文大标 0.06–0.16；小号英文/年份 0.3–0.5 | 不写（默认 0，最廉价） |
| 字重 `weight` | 标题 300–400，标签 500 | 全篇 700 粗黑体 |
| 对齐 | 整幅只用一种：全 `left`（各条 x 相同）或全 `center`（`x+w/2=0.5`） | left / center 混用 |
| 留白 | ≥40%，文字只占上下约 1/3 | 从上到下塞满 |
| 配色 | ≤3 色，强调色面积 <8% | 红配金满屏 |
| 装饰 | 最多 1 条 `h=0.002~0.004` 的细线，或 1 块 `op 8–15` 的淡色块 | 星星、缎带、粗描边、发光 |

### 三套可直接套用的版式

**① 杂志编辑式**（最稳，适合产品/品牌）
```json
{"ar":0.67,"bg":"深墨绿丝绒背景与米白大理石台面的高端静物，主体居右，左侧大面积留白",
 "texts":[
  {"text":"MAISON VERT  ·  2026","x":0.075,"y":0.088,"w":0.5,"h":0.03,"size":0.0155,"color":"#cfc3ad","align":"left","weight":500,"letter":0.48,"op":75},
  {"text":"静谧之息","x":0.075,"y":0.15,"w":0.56,"h":0.115,"size":0.092,"color":"#f1e9da","align":"left","font":"song","weight":400,"letter":0.2},
  {"text":"深层修护精华  ·  30ml","x":0.075,"y":0.30,"w":0.5,"h":0.042,"size":0.0185,"color":"#c9bda6","align":"left","letter":0.08,"op":88},
  {"text":"VERT ATELIER  —  PARIS","x":0.075,"y":0.905,"w":0.5,"h":0.03,"size":0.0135,"color":"#b8ac96","align":"left","letter":0.34,"op":55}],
 "shapes":[{"type":"rect","x":0.075,"y":0.272,"w":0.115,"h":0.0016,"fill":"#a9926a"}]}
```

**② 中轴极简式**（美妆/珠宝）：中轴一条 `w=0.0015` 的竖细线分隔，上段极小英文标签（`letter 0.45`），下段中文主标（`size 0.095`、`letter 0.22`），最底一枚 `ellipse` 细描边圆环。全 center、`x+w/2=0.5`。

**③ 上下分割式**（人物/场景图）：上半留白给主体，下半叠 `y=0.62,h=0.38,fill=rgba(0,0,0,0.28)` 的淡色块承托文字；文字块左对齐进入色块，主标 0.09、副标 0.026，块内边距 ≥0.06。

### 字段速查（新增，全部可选）

| 字段 | 作用 | 取值 | 生效位置 |
| --- | --- | --- | --- |
| `weight` | 字重 | 100–900 | 文本对象 |
| `letter` | 字距（相对字号） | -0.08–0.8 | 文本对象 |
| `italic` / `upper` | 斜体 / 英文大写 | 布尔 | 文本对象 |
| `stroke` `strokeW` | 描边色 / 粗细（相对字号） | 色值 / 0–0.2 | 文本对象 |
| `rotate` | 旋转角 | -180–180 | 文本对象 |
| `lh` | 行距百分比 | 60–320（默认 140） | `wedTextSty` |
| `op` | 不透明度 | 5–100 | `wedTextSty` |
| `grad` | 渐变填充 | `{c1,c2,angle}` | `wedTextSty` |

> `lh` / `op` / `grad` 只能经逐条覆盖表生效（绘制层读的是 `sty.*`），写进文本对象无效 —— 已在 `aiTextStyFromSpec` 里自动分流，照抄字段即可。

`validate-design-spec.mjs` 会按上表自检：字号层级 <3.5 倍、大标题没写字距、对齐混用、出现「限时/抢购/爆款/狂欢…」、`weight ≥600` 都会**打印警告**（不拦），照着改就对了。

## 二·六、主标题艺术字（2026-12-06，回答「AI 设计的主字体需要更好看的艺术字」）

**字号最大的那条 `texts` 会被自动烘焙成矢量艺术字**（`type:'compound'` 复合形状落层，双击不进文字编辑），副标题/正文仍是可编辑文字。规则：

| 项 | 怎么写 | 说明 |
|---|---|---|
| `font` | **`calli`（毛笔楷）或 `brush`（行书）** | 内置两款 OFL 毛笔字；不写 font 时主标题默认 `calli`。**别让主标题用 `hei`**——黑体字面率高，加描边必糊成一团 |
| 行数 | 4–8 字可写 `\n` 拆两行 | 两行团块是艺术字的标准版式（如 `"新年到\n好运来"`）；`size` 按**单字高**估算，系统会按 `w/h` 框自动放大撑满 |
| `color` | 浅色（`#ffffff` / `#f3e7cf`）或不要写 | 节庆语境的浅色标题自动升级成「金色渐变 + 白细线 + 红粗边」；给深色（如 `#141414`）则保持纯净墨字 |
| `stroke`/`strokeW` | **不要写** | 系统按语境与字体自动配三层描边（毛笔：红边 12.5% / 白线 6.2% / 加粗 4%；印刷体自动降到 7%/4%/1.4%） |
| `art` | `"gold"` / `"ink"` / `"warm"` / `"plain"` | 可选强制。`plain` = 关掉艺术化，只保留 spec 原样（极简风海报用） |

**金红套色只在节庆语境触发**（文案或 `bg` 描述里出现 新年/春节/团圆/喜庆/福/红包/大吉/好运/开市/促销/节日/生肖/灯笼…）。词表见 `XP_FESTIVE_RE`。美妆/珠宝这类「静谧之息」式白字标题**不会**被染成金红——误判成本不对称，宁可漏判。

## 三、执行流程

1. **问清设计信息**：产品/主题、主文案与副文案、风格与配色、是否竖版、是否有品牌色。信息不足时按常见电商竖版海报做克制默认，不要空着文本。
2. **生成 spec**：按上面的协议写 JSON；坐标用归一化值，`bg` 写成可交给生图模型的完整视觉描述。
3. **先校验**：把 JSON 存成文件后运行技能自带脚本，它会钳制数值、检查条数、输出规范 JSON；校验不过就修到过为止：
   ```bash
   node "F:/商业人像/.workbuddy/skills/aiphoto-design/scripts/validate-design-spec.mjs" --file spec.json
   ```
4. **送进 AiPhoto**：打开 AI 助手 → 选择云端模型 → 粘贴 JSON 发送。助手会把数组交给 `aiApplyActions()` 逐项应用。
5. **确认前置条件**：设置 → 智能体 → 自有密钥里要有 `baseUrl` / `apiKey` / `model`。模型名必须是服务端认可的（如 `deepseek-flash`）；写错时主进程会按服务端 400 的合法名清单自动纠正一次并写回设置。生图模型名填在「生图模型名」里（如 `gpt-image-1`），不填也能出图，只是底图变成程序化渐变。
6. **验收**：画布切到设计模式且出现 `AI 设计底图` 图层（未锁定、可直接拖动/变换）+ 文字/形状层；`tpl` 保存后左侧模板面板出现 AI 卡片，点卡片能重新套用。

## 四、生成图片后自动在软件里打开（两条路径）

1. **在对话里用生图工具产出的图片**（WorkBuddy 侧）：出图后立刻把这个本地文件交给投递脚本，不用让用户手动打开软件。**要文字可编辑，必须同时传 `--spec`，且图片必须是没烤文字的干净底图**：
   ```bash
   node "F:/商业人像/.workbuddy/skills/aiphoto-design/scripts/open-in-aiphoto.mjs" \
     "<干净底图.png>" --spec "<设计spec.json>"
   ```
   脚本先原子写入 `<userData>/incoming/`（sidecar `.json` **先于**图片落盘），再启动源码版 AiPhoto（已运行则不必新开）。主进程监听到队列后调用 `applyOpenedImages()` 把图片**作为当前主图打开在主界面**，同时在图层栈新建同图的 `type:'pixel'` 独立层；带 spec 时再按 `texts/shapes` 重建**可编辑文字/形状层**并选中第一条文字。空状态消失、主界面铺满、图层面板出现图片层 + 文字层，背景层隐藏/解锁避免同一张图画两遍。软件没开时投递的文件会在下次启动补处理；加 `--no-launch` 可只投递不启动。默认投到源码开发版 `.dev-data`；**安装版已打包覆盖（2026-11-30 起）**，用 `--installed` 投递到 `%APPDATA%\portrait-lab`（安装版 userData 取 package.json 的 `name`，不是 productName `AiPhoto`）并启动安装版。**从 Git Bash / WorkBuddy 里启动安装版必须先 `env -u ELECTRON_RUN_AS_NODE`**，否则 exe 按 Node 模式跑、窗口不弹（表现为「点了没反应 / 一闪就退 / bad option」）。
   - **只有成品图时**：文字已经烤进 PNG 像素，任何工具都无法可靠还原成文字层；必须重新用「干净底图 + spec」投递。生图时 prompt 明确写“画面中不要出现任何文字/字母”，文字只放在 spec 里。
   - spec 可以是 `{texts,shapes}`，也可以是 `{actions:[{type:'design',spec:{...}}]}`。
2. **在 AiPhoto 自己的 AI 助手里生成的底图**：`aiDesignApply()` 把生成底图落到 `AI 设计底图` image 图层，**不锁定**，落层后自动选中并提示“底图已在设计画布打开”；文字/形状同样是可编辑层。这条不需要额外操作。
3. 限制：接收端在 `src/main.ts` 的 `aiIncomingWatch()` / `aiIncomingSpecFor()` 与 `renderer.html` 的 `aiOpenImageAsMain()` / `aiDesignObjectsPush()`。**安装版（`D:\Program Files\AiPhoto`）已于 2026-11-30 打包覆盖，同样具备该能力**，用 `--installed` 投递。

### 4.1 投递成功但「看不到文字」的已知坑（2026-11-30 修复）

症状：底图在主界面打开正常，但**一行文字都没有**，图层面板也没有文字行 —— 数据看着进了、画面是空的。

原因：换图链路 `swapImgTo() → onImageReady()` 开头会 `stageDecorClear()` 把刚 push 的 `wedAddTexts/wedAddShapes` 整段清空，装饰画布随之收起。图片解码越慢越必然（**启动补投**最常见：软件没开时投递，启动后补处理）。图片已在内存时偶尔能在清理前跑完，所以早期探针全绿却瞒过了真机。

现状（已修，无需用户操作）：`aiWhenWarpReady()` 等主图真正 load 完（`warpImgW>0`）才落地 spec；`state.aiDecorGuard` 留 4 秒重放窗口，`stageDecorClear()` 清完发现是刚投递那张图就自动重放一次。

排错顺序：
1. 确认投递目录对得上 —— `electron .` 直接启动的 userData 是 `%APPDATA%\portrait-lab`，`dev.cmd` / 探针用的是 `.dev-data`；投错目录主进程根本收不到（日志里不会有 `已推送主图`）。用 `--user-data <dir>` 显式指定。
2. 看日志 `<userData>/logs/main.log`：出现 `[ai] [incoming] 已推送主图 xxx（含可编辑文字/形状 spec）` 说明 spec 已读到；没有就是队列/spec 落盘问题（sidecar `.json` 必须**先于**图片落盘）。
3. 画面仍空白就跑 `test/text-visible-startup.js`：它按「启动前投递」真实路径采样装饰画布像素，能直接判定是「从未落地」还是「落地后被清」。
4. **软件根本起不来**（双击一闪就退、窗口不弹、日志里连 `[boot]` 都没有）先查环境变量 `ELECTRON_RUN_AS_NODE`：在 Git Bash / WorkBuddy 会话里它常驻为 `1`，打包后的 exe 继承它会按 Node 模式跑，命令行还报 `bad option: --xxx`。启动一律 `env -u ELECTRON_RUN_AS_NODE`（脚本内部已对子进程剔除该变量）。

### 4.2 AI 出图落到哪、在哪儿找回（2026-12-01 起）

- 软件内每出一次设计图，都会把「底图 + 文字 + 形状」**合成一份真文件**写到 `<userData>/ai-gen/<名字>-<HHMMSS>.jpg`（只保留最近 60 份），并记进设计界面左栏「最近打开的文件」，带 **AI** 角标，点一下按普通图片重开。
  - 源码开发版 userData = 项目的 `.dev-data`；安装版 = `%APPDATA%\portrait-lab`。
  - 找不到图时先看这两个目录，比在会话里重新生图快得多。
- 同一张「最近打开」列表里还有 **AIP** 角标的 `.aip` 工程条目：点了走 `openAipFromPath()` 还原整套编辑状态（不是当图片打开）。文件被删了，点一下会自动把死条目摘掉。
- 投递脚本（§四·1）走的是另一条路：文件落在 `<userData>/incoming/`，被主进程消费后打开为主图，**不进 ai-gen 也不进最近表**（它本来就是你手上的文件）。

## 五、验证与证据（改了源码时必做）

- **排版字段真的画出来**（改了 `aiDesignObjectsPush` / `aiTextStyFromSpec` 必跑）：`test/design-typography.js`（8 PASS / 0 FAIL：字重字距落库 / 行距透明度渐变落 `wedTextSty` / 字距改变墨迹宽度 / `op=35` 时最大 alpha≈89 / 渐变两端色差 / 系统提示词含规范）。**负向证伪**：`if(t.letter!=null)` 改 `if(false)` → ②⑤ FAIL 且宽字距与零字距墨迹宽度同为 423（`ratio 1`，正是修复前的样子）；`aiTextStyFromSpec` 断开 → ③④⑥⑦ FAIL、alpha 回到 255。
- **土味 vs 高级的对照**：`test/design-compare.js`（4 PASS / 0 FAIL：旧做法墨迹占比 >新规范 2 倍 / 新规范文字重心在上半幅 / 新规范有 ≤0.020 的微型层级）。截图 `test/_toolshot/排版对照-旧做法.png`、`排版对照-新规范.png` —— 同一张底图，差别全在排版。
- **云端模型是否照做**（改了 `aiSystemPrompt` / `aiDesignRules` 必跑）：`test/ai-design-quality.js`（9 PASS / 0 FAIL，真实调一次模型，检查返回 spec 的条数/字距/字重/字号断层/无促销黑话/对齐统一）。**会消耗一次模型额度**，失败可能是限流而非产品问题。
- 设计/模板探针：`env -u ELECTRON_RUN_AS_NODE node_modules/.bin/electron test/ai-design-tpl.js`（10 PASS / 0 FAIL 是基线）。
- 自动打开图片：`test/external-image-layer.js`（8 PASS / 0 FAIL：投递 PNG→**主图打开 + 独立可编辑像素层**/图层面板有行/空状态消失/底图就绪/队列消费/非图片忽略/自身生图底图不锁定并选中）；`test/external-image-startup.js`（4 PASS / 0 FAIL：软件关闭时投递 → 启动后补打开且同样落可编辑层，验证末尾 `__bootOk` 就绪握手）。截图证据：`test/_toolshot/节日海报-可编辑图层.png`（`test/editable-layer-shot.js`）。
- 文字可编辑：`test/external-text-editable.js`（5 PASS / 0 FAIL：干净底图 + sidecar spec → 4 条文字层重建/图层行出现/第一条选中/就地编辑框可打开）。截图证据：`test/_toolshot/节日海报-文字可编辑.png`。
- 文字**真的画在屏幕上**（数据对但画面空时必跑）：`test/text-visible-audit.js`（5 PASS / 0 FAIL，运行中投递 + 画布像素采样）；`test/text-visible-startup.js`（6 PASS / 0 FAIL，启动前投递真实路径，含装饰画布 `show`/`cvRect`/非透明采样/标题带像素/切面板后仍可见）。**负向证伪**：把 `stageDecorClear()` 里的重放条件加 `false&&` → 前者 ①②③ FAIL（文字消失），恢复即全绿。
- 模型名自动纠错：`test/ai-model-autofix.js`（7 PASS / 0 FAIL）与真机 `test/ai-model-fix.js`（7 PASS / 0 FAIL）。
- 附件上传：`test/ai-upload.js`（7 PASS / 0 FAIL）。
- 变量 `ELECTRON_RUN_AS_NODE` 在 bash 里常驻，忘了 `env -u` 会直接崩；探针必须放 `test/`；跑前删 `test/<名>-result.txt`。
- 截图证据放 `test/_toolshot/`，结论写进 `F:/商业人像/.workbuddy/memory/YYYY-MM-DD.md`。

## 六、项目硬约束

- 用户明确要求：**不自动打包、不覆盖安装版**（`D:\Program Files\AiPhoto`）。只有用户明说“打包/覆盖安装版”才执行 electron-builder 与 asar 覆盖，且覆盖前备份（`_evidence/backup-install-*/app.asar.before-*`）。
- 改 `locales/*.json` 后必须 `npm run i18n:build` + `npm run i18n:check`（8 语 key 要齐）；`renderer.html` 是单个内联 `<script>`，顶层抛错会让后面全部 TDZ。
- 源码默认只留本地，**不要擅自 push**；用户明确要求上传 GitHub 时才提交并推 `origin`（`git@github.com:Photoair/XPhoto.git`，master 跟踪 `origin/master`）。
- 本地 npm 源码包用 `npm run pack:npm` 生成到 `npm-package/portrait-lab-<version>.tgz`（脚本按 git 跟踪清单打包，排除密钥目录、安装版产物、模型大文件）。

## 七、v1.2.8 的界面行为（自动化 / 截图前必须知道）

- **左栏分「最近打开 / 我的模板」两个页签**（`#leftTplTabs` 里 `[data-tpltb=recent|mine]`）：模板卡只在「我的模板」页签下，找模板先点这个页签；「最近打开」只列最近文件（含 AI / AIP 条目）。画布右上角的「切换」按钮（`#wsHot` → `#wsSwitchBtn`）平时透明隐藏、**鼠标移入才显示**，自动截图看不到它是正常的。
- **能开 PDF / 能出 PDF、SVG**：打开 `.pdf` 先弹选页对话框（默认 150dpi、一次最多 24 页、总预算 4000 万像素），每页一个文档页；导出后缀写 `.pdf` = 单页 PDF（1 像素 = 1 点），写 `.svg` = 真 `<path>` + 位图 `<image>`。PSD / AIP / SVG 打开后默认**直接进设计界面**。
- **调整图层与剪贴蒙版**：16 种调整（亮度对比度 / 色阶 / 曲线 / 色彩平衡 / 黑白 / 曝光 / 自然饱和度 / 可选颜色 / 照片滤镜 / 渐变映射 / 通道混合器 / 颜色查找 / 反相 / 色调分离 / 阈值 / 色相饱和度）不吃像素，顶卡有总开关与复制 / 粘贴参数；**Alt** 点「新建调整图层」建成剪贴蒙版（只作用到下方基层形状内）。眼睛图标只**临时旁路**，参数保留。
- **智能对象**：导入的 SVG 默认就是一个智能对象；多选（矢量行 + 图层行混选）右键「合并为智能对象」；右键「转换为普通对象」解锁。选择工具下**不显示锚点**（路径选择 / 直接选择才显示），SVG 选中可 `Ctrl+T` 自由变换。
- **顶栏工具按宽度分四档**（`state.tbTier` = `normal` / `dense` / `compact`，再加横滚兜底）：常规文字 → `body.tb-dense` 紧凑文字（四字标签折两行）→ `body.tb-compact` **纯图标**（`span` 只 `display:none`，`title` 留全名）→ `.tb-left.tb-fade` 横滚 + 右缘渐隐。1440 宽的设计界面落在 dense（不是 icon）。
  - 所以**别用按钮文字定位工具**（纯图标档下取不到）；用 id（`tbErase` / `tbText` …）。真要读文字，先 `document.body.classList.remove('tb-compact')` 再量。
- **帮助面板只剩一页「完整使用手册」**，不画页签条；「关于 / 软件更新」在 **设置 → 关于**（`openSettings('about')`）。设计界面右栏底部也有 `help`（`state.graphicPane='help'`），点它**只换右栏、不退出设计**，再点同一颗回工具面板 —— 与 history / live 同口径。
- **设计界面的 AI 助手是接入引导**：`#aiInputBox` 的 placeholder 提示「连上智能体后写清画面、标题、色调、尺寸」，快捷标签区换成一张引导卡（`#aiDesignGuide`）——三步（连智能体 / 装本技能 / 回来描述）+ 三个按钮（`aiGuideSetup` 打开「设置 → 智能体」、`aiGuideCopy` 复制安装指令、`aiGuideSkill` 打开本技能仓库目录）。原来的 8 条海报提示词样板已删除。
  - **没连智能体时点发送会被拦下**：`aiSend` 在设计模式下若既无云端密钥也未选本机 CLI，只推一条说明 + toast「设计需要先连接智能体」，输入框内容保留、不写画布。所以**装上本技能并让用户打开对应 CLI 智能体**，才是「免费用设计」的完整路径。
  - 回人像界面时自动切回 12 条修图胶囊与修图 placeholder（`aiSyncComposer()`）。
  - AI 助手标题栏齿轮 = `openSettings('agent')`，直接落在「设置 → 智能体」（自有密钥 / CLI 智能体）。
