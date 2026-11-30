---
name: aiphoto-design
description: '在 AiPhoto（商业人像/portrait-app）里用 AI 助手设计可编辑的产品海报与设计模板：输出 design/tpl 动作 JSON，生成生图底图、可编辑文字与形状图层，模板入库到「设计-模板」。触发词：AiPhoto 设计、生成海报、产品图、节日海报、设计模板、AI 生图底图、可编辑文字图层。English: create editable posters and design templates in AiPhoto via the AI assistant design/tpl action protocol.'
---

# AiPhoto 设计技能

面向 `F:\商业人像\portrait-app` 的设计任务：**用户想要一张可继续编辑的产品海报/促销图，或一个能反复套用的设计模板**。本技能只负责产出「AI 助手能直接执行的设计动作 JSON」与验证路径，不直接改渲染层源码。

## 一、先判断用户要哪一种

| 用户诉求 | 动作 | 结果 |
| --- | --- | --- |
| “做一张海报/产品图/节日图” | `design` | 当前设计画布出现：AI 底图（image 图层，未锁定可直接编辑）+ 可编辑文字层 + 可编辑形状层 |
| “存成模板/以后还要套用/在模板里看到” | `tpl` | 存进用户版式库，左侧「设计-模板」面板出现独立 AI 模板卡片，点击可套用 |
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
- `bg`：字符串，**写视觉描述而不是文案**；生图模型可用时作为 prompt，没配 `imgModel` 时退回程序化渐变底图（按“夜/红/粉/蓝/绿/金/紫/白”关键词取色）。
- `texts`：最多 **8** 条；`text` ≤120 字（`tpl` ≤60）；`x/y/w/h/size` 全是 **0..1 归一化**，`size` 是短边比例（0.02–0.3，0.09 约等于常规标题的 1/2）；`color` 用 `#rrggbb` 或 `rgba(...)`；`align` ∈ `left|center|right`（默认 center）；`font` ∈ `hei|song|kai|fang`（默认 hei）。
- `shapes`：最多 **8** 个；`type` 只有 `rect` / `ellipse`（其他一律按 rect）；`w/h` 0.02–0.9；`fill` 默认 `transparent`，`stroke` 可空，`sw` 默认 1.5。**`tpl` 动作不保存 shapes**，只有 `design` 会落形状图层。
- `name`：`tpl` 的模板名，≤40 字。
- 未知动作/越界字段会被静默丢弃，宁可少给也别发明新键。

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

## 五、验证与证据（改了源码时必做）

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
