---
name: aiphoto-design
description: '在 AiPhoto（商业人像/portrait-app）里用 AI 助手设计可编辑的产品海报与设计模板：输出 design/tpl 动作 JSON，生成生图底图、可编辑文字与形状图层，模板入库到「设计-模板」。触发词：AiPhoto 设计、生成海报、产品图、节日海报、设计模板、AI 生图底图、可编辑文字图层。English: create editable posters and design templates in AiPhoto via the AI assistant design/tpl action protocol.'
---

# AiPhoto 设计技能

> 适用版本：**AiPhoto v1.3.4**（2026-12-09，Windows x64 安装包 `AiPhoto-1.3.4-win-x64.exe`）。更早的 1.2.5 及以前没有 §二·五 的排版字段透传，别拿本协议的参数去喂老版本。
>
> ★ **2026-12-09 起推荐写法变了**：不要自己算坐标，写 `kit`（品类）+ `layout`（版式）+ 每条文字的 `role`，坐标/字号/对齐/配色/装饰由软件按品类套件自动排（见 §二·七）。手写坐标的老写法**仍然完全兼容**（软件原样尊重，一个像素不改），但那正是"海报显土"的根源。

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

**推荐写法（2026-12-09 起，坐标交给软件排）：**

```json
{
  "actions": [
    {
      "type": "design",
      "spec": {
        "kit": "beauty",
        "layout": "editorial",
        "ar": 0.67,
        "bg": "竖版高端护肤品产品海报底图，米白与香槟金，柔光展台，留白充足，真实摄影质感",
        "texts": [
          {"role": "label", "text": "MAISON VERT · 2026"},
          {"role": "title", "text": "焕 · 新生"},
          {"role": "sub", "text": "深层修护精华 · 30ml"},
          {"role": "note", "text": "2026.12.20 — 01.05"}
        ]
      }
    },
    {
      "type": "tpl",
      "spec": {
        "name": "香槟金护肤海报",
        "kit": "beauty",
        "layout": "editorial",
        "bg": "竖版高端护肤品产品海报底图，米白与香槟金，柔光展台",
        "texts": [
          {"role": "title", "text": "焕 · 新生"},
          {"role": "sub", "text": "深层修护精华 · 30ml"}
        ]
      }
    }
  ]
}
```

**老写法（手写坐标，仍然兼容，但软件不会再帮你修版式）：** 见 §二·五 的字段表与三套版式。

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
| 字级 | 主标 0.085–0.13 / 副标 0.030–0.042 / 说明 0.020–0.028，**主:副 ≥3.5** | 两行一样大、全篇都是大字；副标 <0.030 在整幅里就是碎字（系统会抬到可见下限） |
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

## 二·六、主标题 = 可编辑文字层（2026-12-09 改口径：不再烘矢量；字体不限于本机）

**主标题和其它文字一样，落成可编辑文字层**（双击就能改字，和底图分成两层）。用户口径：「主标题也改成可编辑的文字，不用矢量图形了 / 不需要一定是本机自带的字体 / 如果本机没有字体 不修改文字 字体保持效果」。

> 历史：12-06~12-08 曾把主标题烘成 `type:'compound'` 矢量轮廓（双击不可编辑）。这条路**没有删**，但变成显式能力：`aiDesignObjectsPush(spec,{vector:true})` 才会走，默认一律文字层。

| 项 | 怎么写 | 说明 |
|---|---|---|
| `font` | `song` / `hei` / `kai` / `fang` / `calli` / `brush` / `script` / `sans` | **内置字体**，随包注册成 FontFace（`XPSong`/`XPHei`/`XPKai`/`XPFang`/`XPCalli`/`XPBrush`/`XPScript`），**任何机器都在**，不依赖本机装没装 |
| `font`（另一种） | 任意字体名，如 `"思源宋体"`、`"Source Han Serif SC"`、`"站酷高端黑"` | 不是内置 key 就当**本机字体族名**用（落成 `fam:<族名>`），不再因为"不认识"就悄悄换成宋体 |
| 缺字体时 | 不用管 | 本机没装那个字体时，软件按名字里的类别回落到**同类内置字体**（毛笔→`XPCalli`、行书→`XPBrush`、楷→`XPKai`、仿宋→`XPFang`、宋/衬线→`XPSong`、黑/无衬线→`XPHei`、手写→`XPScript`）；**文字内容、换行、字号一个字都不改** |
| 行数 | 4–8 字可写 `\n` 拆两行 | 文字层按 `\n` 逐行画；多行描边也按行画（不会把整段叠在每一行上） |
| `color` | 与底图明暗反差 | 干净排版：只平涂；照片亮就写深色，否则字糊在底图里 |
| `stroke`/`strokeW` | **不要写** | 干净排版不描边；只有 `art` 艺术字才由系统配 |
| `art` | `"gold"` / `"ink"` / `"warm"` | **只有节庆/促销海报才写**。文字层上按同一套 `XP_ART_STYLES` 配色给标题上**渐变填充 + 描边**（矢量那条路才有三层描边 + 单字错落）；不写 = 干净排版（`"plain"` 同义） |

**默认 = 干净排版**：美妆/轻奢/科技/极简一律不写 `art`。金红套色只在节庆语境才有人用（文案或 `bg` 里出现 新年/春节/团圆/喜庆/福/红包/大吉/好运/开市/促销/节日/生肖/灯笼…），词表见 `XP_FESTIVE_RE`。

## 二·七、品类套件 + 版式引擎（2026-12-09，推荐路径）

用户「重新修改 AI 设计的美感，以前的效果不好，按品类智能判断」。病根是**坐标全靠模型心算** —— 模型不知道一个字有多宽、也不知道底图哪块亮、哪块是主体，于是必然：文字压住主体、字糊在天光里、两行字一样大、左右混对齐、贴边。规范写得再细也拦不住。

现在软件把版式收回来了：你只给**品类 + 版式 + 文案角色**，其余全部由 `aiDesignNormalize()`（渲染层）算出来。

### 1) `kit`（品类，10 选 1）

| kit | 品类 | 关键词（自动识别用） | 首选版式 | 主标题字体 |
| --- | --- | --- | --- | --- |
| `beauty` | 美妆护肤 | 护肤/精华/面霜/口红/香水/彩妆… | editorial / axis | 宋 400，字距 .16 |
| `fashion` | 服饰鞋包 | 服饰/穿搭/女装/鞋/包/大衣… | editorial / fullbleed | 黑 300，字距 .22 |
| `food` | 餐饮食品 | 餐饮/咖啡/烘焙/甜品/餐厅/新品上市… | fullbleed / split | 宋 500，字距 .12 |
| `tech` | 科技数码 | 科技/数码/手机/耳机/芯片/发布会… | axis / editorial | 黑 500，字距 .14 |
| `jewelry` | 珠宝腕表 | 珠宝/钻石/项链/戒指/腕表/轻奢… | axis / editorial | 宋 300，字距 .30 |
| `travel` | 旅行酒店 | 旅行/酒店/民宿/度假/露营… | fullbleed / editorial | 黑 400，字距 .20 |
| `festival` | 节庆促销 | 新年/春节/团圆/喜庆/促销/开业… | axis / fullbleed | 毛笔 + `art:"gold"` |
| `edu` | 教育培训 | 教育/培训/课程/招生/夏令营… | split / editorial | 黑 500，字距 .10 |
| `home` | 家居地产 | 家居/家具/装修/地产/样板间… | editorial / split | 宋 400，字距 .18 |
| `general` | 通用 | —— | 四种都可能 | 宋 400，字距 .14 |

不写 `kit` 时软件按 `bg` + 全部文案里的关键词命中数自动判（同一段文案每次结果一致）。

### 2) `layout`（版式，4 选 1）

| layout | 版式 | 文字落点 | 生图构图口径（软件自动拼进 prompt） |
| --- | --- | --- | --- |
| `editorial` | 杂志编辑式（最稳，拿不准就写它） | 左上：标签 → 主标 → 细线 → 副标；左下：说明 | 主体在右下三分之一，左上大片留白 |
| `axis` | 中轴极简 | 顶部居中标签 → 竖细线 → 主标/副标居中偏下 → 底部说明 | 对称居中构图，上下留白 |
| `split` | 上下分割 | 顶部标签；下半色块托住 主标/副标/说明 | 主体在上三分之二，下三分之一干净 |
| `fullbleed` | 满版大字 | 顶部标签；主标/副标居中偏下；底部细线 + 说明 | 满版氛围场景，主体略高于中心 |

### 3) 文字角色（`role`）

| role | 用途 | 约束 |
| --- | --- | --- |
| `title` | 主标题（**可编辑文字层**，不再烘矢量） | 4–14 字；>7 字系统自动拆两行；字号按版心宽度自动撑满（0.085–0.13） |
| `sub` | 副标题 | 一行 ≤18 字；固定 0.034 |
| `label` | 英文/年份小标签 | ≤24 字符；自动大写 + 字距 .42 |
| `note` | 日期/规格/落款 | ≤24 字 |

全篇最多 4 条（title + sub + label + note），多写的会被丢弃。**不要写** `x/y/w/h/size/color/align/font` —— 写了也会被版式引擎覆盖。

### 4) 配色与装饰（不用你管）

- 墨色按**底图实测亮度**取：底图暗 → 浅字 `#f6f1e7`；底图亮 → 深字 `#1c1a17`。模型显式给了 `color` 会尊重，除非它和底图对比度不够。
- 强调色来自品类套件，对比不够时自动提亮/压暗。
- 装饰只做减法：一条细线（editorial/fullbleed/split）或一条竖细线（axis）；深底图且对比不足时才垫一层极淡色块。浅底图上**不垫色块**（会露出一块硬边矩形）。
- 版式引擎**幂等**：同一份 spec 归一两次结果完全一致，重放/存模板都靠它。

### 5) 兼容性

- 带坐标的 spec（没有 `kit`/`layout`）**原样透传**，一个像素不改 —— 外部投递的精细手工版式不会被推翻。
- 只有「写了 `kit`/`layout`」或「文字根本没坐标」或「AI 助手动作入口」才走版式引擎。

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
- **品类版式引擎**（改了 `aiDesignNormalize` / `aiDesignCompose` / `AI_DESIGN_KITS` / `aiDesignRules` 必跑）：`test/ai-design-kits.js`（17 PASS / 0 FAIL：品类识别 / 版式 / 安全边距 / 层级断层 / 对齐统一 / 不重叠 / 装饰≤2 / 幂等 / 暗底浅字亮底深字 / 老 spec 不被改写 / 提示词协议 / 四个品类真实落层 + 截图 `test/_toolshot/ai-design-*.png`）。**负向证伪**：在 `aiDesignNormalize` 开头加 `if(true)return spec;` → 7 PASS / 10 FAIL，还原即 17/0。
- **主标题可编辑 + 字体不依赖本机**（改了 `aiDesignObjectsPush` 的 `vecPick` / `aiTextObjFromSpec` / `aiFontKeyOrFamily` / `wedFontStackOf` / `wedBuiltinClassOf` / 文字层 `doStroke` 必跑）：`test/title-editable-font.js`（11 PASS / 0 FAIL：默认落文字层且无矢量标题 / 标题可进就地编辑框并改字生效 / 内置 key 不被改写 / 非内置字体名落 `fam:` / `fam:`+`multi:` 字体栈都带同类内置兜底 / 缺字体时文字不变且与内置同款**逐像素一致** / 显式 `vector:true` 仍出矢量 / 节庆 `art` 落成渐变+描边且多行描边按行画）。**负向证伪**：把兜底与默认口径一起改回去 → 4 PASS / 6 FAIL；把多行描边退回 `strokeText(整段)` → ⑪ 红（墨迹宽度 471 → 904）。
- 矢量那条路仍然可用（显式 `vector:true`）：`test/vec-title.js`（18/0）、`test/art-title.js`（16/0）。默认口径的排版/模板/工程/投递回归：`test/ai-type-snapshot.js`（8/0）、`test/ai-design-tpl.js`（11/0）、`test/ai-design-aip.js`（6/0）、`test/external-text-editable.js`（5/0）、`test/design-typography.js`（8/0）。
- **云端模型是否照做**（改了 `aiSystemPrompt` / `aiDesignRules` 必跑）：`test/ai-design-quality.js`（真实调一次模型）。**会消耗一次模型额度**，失败可能是限流而非产品问题。注意它的判据是 12-01 的老口径（字距/字重/主副比），新协议下应改为检查 `kit`/`layout`/`role` 是否给全。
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

## 八、v1.3.3–v1.3.4 的界面行为（2026-12-09）

- **TAB 真点击只切界面，不带图**：`#tbTabGraphic` 按 `e.isTrusted` 分流 —— 用户手点只会 `setGraphicMode(true)` + `wsSwitchTo('graphic')`，不会把人像照片搬到设计页；程序化 `.click()` 仍保留旧的「首次带入 + 烘焙」。要把当前图送去设计，唯一入口是画布右上 `#wsMenu` → `wsSendCurrentTo`。**自动化测真点击必须用 `sendInputEvent`**，`.click()` 走的是另一条分支（这也是 `group-drag-select` / `workspace-isolation` 探针的写法）。
- **组可以整组拖动**：图层面板选中组后直接在画布拖，像素子层 + 文字 / 曲线 / 形状一起平移（`selGroupCanvasSnap` → `drag.kind='moveMulti'`），整组只压一条历史，`Ctrl+Z` 一次退干净。
- **切片一次导出全部**：切片工具点导出 → 选一个文件夹（`api.chooseExportFolder`），所有切片按 `<原名>-slice-01.png` 一次写入（同名自动 `-2`），单张失败不影响其余；没有桌面桥时退回逐张保存。
- **参考线可选中删除**：点中参考线变橙 `#FF8A3D`，`Delete` / `Backspace` 删除。这段 keydown 必须**先于装饰删除**并 `stopImmediatePropagation`；输入框聚焦时不抢键。
- **裁剪可以自己画**：裁剪工具在**框外、照片内**按住一拖就画新框（`cropDrag.mode='new'`，拖动 <4px 视为点击、恢复旧框），`dblclick` 完成裁剪（与面板「完成」同一条路径）。
- **磁性套索真正贴边**：`stageMagnetTrace` 从上一个锚点沿 Sobel 梯度一步步爬到光标位置（前方 ±60° 扇形选最强梯度，步长 2.2px，平坦区直走，走岔退回并吸附），旧的 9px 局部吸附只作兜底。
- **打开 PSD / `.aip` 会自动补「背景」层**：整栈一个 `type:'bg'` 都没有时，`lyEnsureBgLayer()` 往**栈底**补一层锁定背景（`psdApplyLayers` 与 `aipRestoreLyr` 各调一次）。只为图层面板可见 —— 锁定且无自有像素的 bg 在 `lyDrawStack` 里是 continue，底图不会叠两遍（像素签名验证过）。已有 bg（哪怕解锁 / 有像素）一律不动。
- **「查看更新内容」开本机手册**：`openManual('update')` → `api.openHelp(anchor)` → 主进程 `loadFile(file,{hash})`（复用窗口时改 `location.hash`），落在手册 `#update` 一节；anchor 必须整串匹配 `[A-Za-z0-9_-]`，不合法**整串丢弃**（不能剔字符，否则会留下 `alert1` 这种假 hash）。
- **主标题落成普通文字层，字体随机器降级**（v1.3.4）：`design/tpl` 里 `role:'title'` 默认 **`type:'text'`**，双击即进就地编辑；想显式要矢量轮廓只有 `aiDesignObjectsPush(spec,{vector:true})` 一条路（`vecPick`）。`font` 不再限于六个内置 key，任意字体名都原样存 `fam:`；**本机没装那款字时文字内容与版式一动不动**，由 `wedBuiltinClassOf()` 挑同类内置字体渲染（描边、渐变、字距全部照旧），不会变方块也不会悄悄换默认黑体。多行标题的描边由 `doStroke` **按行**画，不再整段 `strokeText`。
