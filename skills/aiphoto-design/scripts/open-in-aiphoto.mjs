/**
 * open-in-aiphoto.mjs —— 把一张已经生成好的图片自动送进 AiPhoto 当前设计画布
 *
 * 用法： node open-in-aiphoto.mjs <图片路径> [--spec <设计spec.json>] [--user-data <dir>] [--no-launch]
 *
 * 原理：写到 <userData>/incoming（先 .tmp 再原子改名），主进程 fs.watch 到后转成
 *       dataURL 推给渲染层，作为**可编辑 image 图层**放进当前设计画布并选中。
 *       软件没开时可加 --launch（默认开）：先投递再启动软件，启动时会自动补处理队列。
 *
 * ★ 文字可编辑：如果传了 --spec，会同时写一份同名 .json（先于图片原子落盘）。渲染层按
 *   spec.texts / spec.shapes 重建可编辑文字/形状层。此时图片必须是**没有文字的干净底图**
 *   （否则烤进像素的文字会和重建层重叠）。spec 可以是 {texts,shapes}，也可以是
 *   {actions:[{type:'design',spec:{...}}]}。
 *
 * 注意：接收端逻辑在源码 `portrait-app` 里；用户当前安装版 D:\Program Files\AiPhoto
 *       是旧逻辑，需要明确要求打包覆盖后才有这个能力。默认投递到源码开发版的
 *       `.dev-data`（与 dev.cmd 一致）。
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';

const argv = process.argv.slice(2);
const valueFlags = ['--spec', '--user-data'];
const specIdx = argv.indexOf('--spec');
const specArg = specIdx >= 0 ? argv[specIdx + 1] : '';
// 只把真正的图片路径当位置参数：跳过 --spec / --user-data 的值，避免把目录当图片
const positional = argv.filter((a, i) => !a.startsWith('--') && !valueFlags.includes(argv[i - 1]));
const fileArg = positional[0];
if (!fileArg) {
  console.error('用法: node open-in-aiphoto.mjs <图片路径> [--spec <设计spec.json>] [--user-data <dir>] [--no-launch]');
  process.exit(1);
}
const src = path.resolve(fileArg);
if (!fs.existsSync(src) || !fs.statSync(src).isFile()) { console.error('图片不存在: ' + src); process.exit(1); }
if (!/\.(png|jpe?g|webp|gif|bmp)$/i.test(src)) { console.error('只支持 png/jpg/jpeg/webp/gif/bmp'); process.exit(1); }
if (fs.statSync(src).size > 40 * 1024 * 1024) { console.error('图片超过 40MB，AiPhoto 会拒收'); process.exit(1); }

let spec = null;
if (specArg) {
  const sp = path.resolve(specArg);
  if (!fs.existsSync(sp) || !fs.statSync(sp).isFile()) { console.error('spec 不存在: ' + sp); process.exit(1); }
  try { spec = JSON.parse(fs.readFileSync(sp, 'utf8')); }
  catch (e) { console.error('spec 不是合法 JSON: ' + e.message); process.exit(1); }
}

const ui = argv.indexOf('--user-data');
const devData = path.resolve('F:/商业人像/portrait-app/.dev-data');
/* ★ 安装版的 userData 目录名取 package.json 的 `name`（portrait-lab），不是 productName
   （AiPhoto 只是 exe 名）。2026-11-30 实测：日志写在 %APPDATA%\portrait-lab\logs\main.log。
   老版本若用 AiPhoto 目录，这里按存在性回退，避免投错目录「投了没反应」。 */
const roaming = path.join(os.homedir(), 'AppData', 'Roaming');
const installedData = fs.existsSync(path.join(roaming, 'portrait-lab'))
  ? path.join(roaming, 'portrait-lab')
  : path.join(roaming, 'AiPhoto');
const userData = ui >= 0 && argv[ui + 1]
  ? path.resolve(argv[ui + 1])
  : (argv.indexOf('--installed') >= 0 ? installedData : devData);
const incoming = path.join(userData, 'incoming');
fs.mkdirSync(incoming, { recursive: true });

const name = Date.now() + '-' + path.basename(src);
const tmp = path.join(incoming, name + '.tmp');
const target = path.join(incoming, name);
const base = target.replace(/\.(png|jpe?g|webp|gif|bmp)$/i, '');
const specPath = base + '.json';
fs.copyFileSync(src, tmp);
if (spec) {
  // ★ sidecar 必须先于图片落盘：主进程是看图触发推送的，图先到会读不到 spec
  const stmp = specPath + '.tmp';
  fs.writeFileSync(stmp, JSON.stringify(spec, null, 2), 'utf8');
  fs.renameSync(stmp, specPath);
}
fs.renameSync(tmp, target);   // 原子落盘：watch 触发时文件一定完整

/* ★ 在 WorkBuddy / Git Bash 里 ELECTRON_RUN_AS_NODE=1 常驻；electron.exe 继承后
   会把 appRoot 当 JS 跑，窗口根本弹不出来。子进程必须显式剔除这个变量。 */
const childEnv = { ...process.env };
delete childEnv.ELECTRON_RUN_AS_NODE;

let launched = null;
if (argv.indexOf('--no-launch') < 0) {
  const appRoot = path.resolve('F:/商业人像/portrait-app');
  const devExe = path.join(appRoot, 'node_modules', 'electron', 'dist', 'electron.exe');
  const installedExe = 'D:/Program Files/AiPhoto/AiPhoto.exe';
  if (argv.indexOf('--installed') >= 0 && fs.existsSync(installedExe)) {
    launched = installedExe;
    spawn(installedExe, [], { detached: true, stdio: 'ignore', windowsHide: false, env: childEnv }).unref();
  } else if (fs.existsSync(devExe)) {
    launched = devExe;
    spawn(devExe, [appRoot, '--user-data-dir=' + devData, '--single-instance=0'],
      { cwd: appRoot, detached: true, stdio: 'ignore', windowsHide: false, env: childEnv }).unref();
  }
}
console.log(JSON.stringify({ queued: target, spec: spec ? specPath : null, userData, launched }, null, 2));
