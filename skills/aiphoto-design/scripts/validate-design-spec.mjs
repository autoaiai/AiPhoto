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
  texts.forEach((t, ti) => {
    const p = `actions[${ai}].spec.texts[${ti}]`;
    if (!t || typeof t !== 'object') { errors.push(p + ' 必须是对象'); return; }
    if (!t.text || typeof t.text !== 'string') errors.push(p + '.text 不能为空');
    else t.text = t.text.slice(0, a.type === 'tpl' ? 60 : 120);
    t.x = num(t.x, 0, 1, 0.1); t.y = num(t.y, 0, 1, 0.1);
    t.w = num(t.w, 0.08, 0.9, 0.8); t.h = num(t.h, 0.04, 0.5, 0.12);
    t.size = num(t.size, 0.02, 0.3, 0.09);
    if (t.color !== undefined && !isHex(t.color)) errors.push(p + '.color 应为 #rrggbb / rgba(...)');
    t.color = t.color || '#ffffff';
    t.align = ['left', 'center', 'right'].includes(t.align) ? t.align : 'center';
    if (t.font && !['hei', 'song', 'kai', 'fang'].includes(t.font)) errors.push(p + '.font 只支持 hei/song/kai/fang');
    // x 是框左边界；center 锚点 = x + w/2（不是 x）。锚点贴近画布边缘 → 文字大概率被裁。
    const anchor = t.x + t.w / 2;
    if (anchor > 0.78 || anchor < 0.22) {
      warnings.push(`${p} 居中锚点 x+w/2=${anchor.toFixed(2)} 靠近画布边缘，文字可能被裁切；居中请写 x≈${(0.5 - t.w / 2).toFixed(2)}, w=${t.w}`);
    }
  });
  spec.texts = texts;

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
