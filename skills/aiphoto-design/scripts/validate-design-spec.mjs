/**
 * validate-design-spec.mjs —— AiPhoto design/tpl 动作 JSON 校验 + 归一化
 *
 * 用法： node validate-design-spec.mjs --file spec.json
 *        cat spec.json | node validate-design-spec.mjs
 * 输入： {"actions":[...]} / [...] / 单个 spec 对象（按 design 处理）
 * 输出： 规范 JSON（stdout）；有非法项时 stderr 列错误并以退出码 1 结束。
 * 钳制规则与 renderer.html 的 aiDesignApply / aiTplSave 保持一致。
 */
import fs from 'node:fs';

const argv = process.argv.slice(2);
const fi = argv.indexOf('--file');
let raw;
if (fi >= 0 && argv[fi + 1]) raw = fs.readFileSync(argv[fi + 1], 'utf8');
else raw = fs.readFileSync(0, 'utf8');

let doc;
try { doc = JSON.parse(raw); } catch (e) {
  console.error('JSON 解析失败：' + e.message);
  process.exit(1);
}
let actions = Array.isArray(doc) ? doc : (doc && Array.isArray(doc.actions) ? doc.actions : [doc]);
if (!actions.length) { console.error('动作数组为空'); process.exit(1); }

const errors = [];
const warnings = [];
const num = (v, lo, hi, def) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return def;
  return Math.max(lo, Math.min(hi, Math.round(n * 1000) / 1000));
};
const isHex = s => /^#[0-9a-fA-F]{3,8}$/.test(String(s || '')) || /^rgba?\(/.test(String(s || ''));

for (let ai = 0; ai < actions.length; ai++) {
  const a = actions[ai];
  if (!a || (a.type !== 'design' && a.type !== 'tpl')) {
    errors.push(`actions[${ai}].type 必须是 design 或 tpl`);
    continue;
  }
  const spec = (a.spec && typeof a.spec === 'object') ? a.spec : a;
  if (typeof spec.bg !== 'string' || !spec.bg.trim()) errors.push(`actions[${ai}].spec.bg 必须是非空字符串`);
  if (a.type === 'tpl') {
    if (typeof spec.name !== 'string' || !spec.name.trim()) errors.push(`actions[${ai}].spec.name 不能为空`);
    else spec.name = spec.name.trim().slice(0, 40);
  }
  if (spec.texts !== undefined && !Array.isArray(spec.texts)) errors.push(`actions[${ai}].spec.texts 必须是数组`);
  const texts = Array.isArray(spec.texts) ? spec.texts.slice(0, 8) : [];
  /* ★ 2026-12-09（v1.3.4 起）推荐写法是 kit（品类）+ layout（版式）+ 每条文字的 role：
     坐标 / 字号 / 对齐 / 配色全由 AiPhoto 的品类套件算（renderer.html 的
     aiDesignNormalize → aiDesignCompose），所以**套件接管时这里不注入默认坐标**
     —— 注入了既会盖掉套件结果，也让人误以为还得自己算。
     口径与 aiDesignNormalize 一致：有 kit / 有 layout / 一条坐标都没写，三者之一即接管。 */
  const KITS = ['beauty', 'fashion', 'food', 'tech', 'jewelry', 'travel', 'festival', 'edu', 'home', 'general'];
  const KIT_CN = { 美妆: 'beauty', 服饰: 'fashion', 餐饮: 'food', 美食: 'food', 科技: 'tech', 珠宝: 'jewelry', 旅行: 'travel', 旅游: 'travel', 节庆: 'festival', 节日: 'festival', 教育: 'edu', 家居: 'home', 通用: 'general' };
  const LAYOUTS = ['editorial', 'axis', 'split', 'fullbleed'];
  const ROLES = ['title', 'sub', 'label', 'note'];
  if (spec.kit !== undefined) {
    const raw = String(spec.kit).trim();
    const id = KIT_CN[raw] || raw.toLowerCase();
    if (!KITS.includes(id)) errors.push(`actions[${ai}].spec.kit 不认识「${raw}」，可选 ${KITS.join(' / ')}`);
    else spec.kit = id;
  }
  if (spec.layout !== undefined) {
    const id = String(spec.layout).trim().toLowerCase();
    if (!LAYOUTS.includes(id)) errors.push(`actions[${ai}].spec.layout 不认识「${spec.layout}」，可选 ${LAYOUTS.join(' / ')}`);
    else spec.layout = id;
  }
  const autoLayout = (spec.kit !== undefined) || (spec.layout !== undefined)
    || texts.every(t => !t || !(Number.isFinite(Number(t.x)) && Number.isFinite(Number(t.y))));
  texts.forEach((t, ti) => {
    const p = `actions[${ai}].spec.texts[${ti}]`;
    if (!t || typeof t !== 'object') { errors.push(p + ' 必须是对象'); return; }
    if (!t.text || typeof t.text !== 'string') errors.push(p + '.text 不能为空');
    else t.text = t.text.slice(0, a.type === 'tpl' ? 60 : 120);
    if (t.role !== undefined && !ROLES.includes(String(t.role).toLowerCase())) {
      errors.push(p + `.role 只支持 ${ROLES.join('/')}`);
    } else if (t.role !== undefined) t.role = String(t.role).toLowerCase();
    if (!autoLayout) {
      t.x = num(t.x, 0, 1, 0.1); t.y = num(t.y, 0, 1, 0.1);
      t.w = num(t.w, 0.02, 0.98, 0.8); t.h = num(t.h, 0.02, 0.6, 0.12);
      t.size = num(t.size, 0.012, 0.3, 0.07);
    } else if (t.size !== undefined) {
      /* 套件接管时 size 只是"参考值"，保留但不作为断言依据（套件会按 role 重算） */
      t.size = num(t.size, 0.012, 0.3, 0.07);
    }
    if (t.color !== undefined && !isHex(t.color)) errors.push(p + '.color 应为 #rrggbb / rgba(...)');
    t.color = t.color || '#ffffff';
    t.align = ['left', 'center', 'right'].includes(t.align) ? t.align : 'center';
    if (t.font && !['hei', 'song', 'kai', 'fang'].includes(t.font)) errors.push(p + '.font 只支持 hei/song/kai/fang');
    // 排版字段（2026-12-01）：钳制口径与 renderer.html 的 aiTextObjFromSpec / aiTextStyFromSpec 一致
    if (t.weight !== undefined) t.weight = num(t.weight, 100, 900, 400);
    if (t.letter !== undefined) t.letter = num(t.letter, -0.08, 0.8, 0);
    if (t.lh !== undefined) t.lh = num(t.lh, 60, 320, 140);
    if (t.op !== undefined) t.op = num(t.op, 5, 100, 100);
    if (t.strokeW !== undefined) t.strokeW = num(t.strokeW, 0, 0.2, 0);
    if (t.rotate !== undefined) t.rotate = num(t.rotate, -180, 180, 0);
    if (t.stroke !== undefined && t.stroke !== '' && !isHex(t.stroke)) errors.push(p + '.stroke 应为 #rrggbb / rgba(...)');
    if (t.grad !== undefined) {
      if (!t.grad || !isHex(t.grad.c1) || !isHex(t.grad.c2)) errors.push(p + '.grad 需要 {c1,c2} 为合法色值');
      else t.grad = { c1: t.grad.c1, c2: t.grad.c2, angle: num(t.grad.angle, 0, 360, 90) };
    }
    // x 是框左边界；center 锚点 = x + w/2（不是 x）。锚点贴近画布边缘 → 文字大概率被裁。
    const anchor = t.x + t.w / 2;
    if (anchor > 0.78 || anchor < 0.22) {
      warnings.push(`${p} 居中锚点 x+w/2=${anchor.toFixed(2)} 靠近画布边缘，文字可能被裁切；居中请写 x≈${(0.5 - t.w / 2).toFixed(2)}, w=${t.w}`);
    }
  });
  spec.texts = texts;

  // ── 设计规范自检（只警告不拦截）：「土」是可量化的 ──
  if (texts.length >= 2) {
    const sizes = texts.map(t => t.size).filter(Boolean);
    const ratio = Math.max(...sizes) / Math.min(...sizes);
    if (ratio < 3.5) warnings.push(`actions[${ai}] 字号层级只差 ${ratio.toFixed(1)} 倍（规范要求 ≥3.5）：全是大中字是土味首要特征`);
    const noLetter = texts.filter(t => t.size >= 0.06 && !(Number(t.letter) > 0)).length;
    if (noLetter) warnings.push(`actions[${ai}] ${noLetter} 条大标题没写字距 letter（0.06~0.16 才显从容，0 最廉价）`);
    const aligns = [...new Set(texts.map(t => t.align))];
    if (aligns.length > 1) warnings.push(`actions[${ai}] 混用了对齐 ${aligns.join('/')}：整幅只该用一种（全 left 或全 center）`);
    const BANNED = ['限时', '抢购', '爆款', '狂欢', '秒杀', '直降', '包邮', '清仓', '大促', '买一送一', '全场'];
    const hit = BANNED.filter(w => texts.map(t => t.text).join(' ').includes(w));
    if (hit.length) warnings.push(`actions[${ai}] 含促销黑话 ${hit.join('/')}：高端版式靠留白与字级，不靠叫卖`);
    const heavy = texts.filter(t => Number(t.weight) >= 600).length;
    if (heavy) warnings.push(`actions[${ai}] ${heavy} 条用了 weight ≥600：标题宜 300~400，粗黑体像传单`);
  }

  if (spec.shapes !== undefined && !Array.isArray(spec.shapes)) errors.push(`actions[${ai}].spec.shapes 必须是数组`);
  const shapes = Array.isArray(spec.shapes) ? spec.shapes.slice(0, 8) : [];
  shapes.forEach((s, si) => {
    const p = `actions[${ai}].spec.shapes[${si}]`;
    if (!s || typeof s !== 'object') { errors.push(p + ' 必须是对象'); return; }
    if (s.type && !['rect', 'ellipse'].includes(s.type)) errors.push(p + '.type 只支持 rect/ellipse');
    s.type = s.type === 'ellipse' ? 'ellipse' : 'rect';
    s.x = num(s.x, 0, 1, 0.2); s.y = num(s.y, 0, 1, 0.2);
    s.w = num(s.w, 0.02, 0.9, 0.2); s.h = num(s.h, 0.02, 0.9, 0.1);
    s.fill = s.fill || 'transparent';
    s.stroke = s.stroke || '';
    s.sw = num(s.sw, 0, 20, 1.5);
  });
  if (a.type === 'tpl' && shapes.length) errors.push(`actions[${ai}] tpl 不保存 shapes，请改用 design 动作`);
  if (a.type === 'design') spec.shapes = shapes;
  a.spec = spec;
}

if (errors.length) {
  errors.forEach(e => console.error('✗ ' + e));
  process.exit(1);
}
warnings.forEach(w => console.error('! ' + w));
console.log(JSON.stringify({ actions }, null, 2));
