// Render video người que từ thư mục project (video.json + timing.json) ra MP4 không tiếng.
// node render.mjs <projectDir> [--out file.mp4] [--scale 0.5] [--from giây] [--to giây] [--workers 3]
//                 [--stills 1.5,4,8.2]   chỉ xuất ảnh tĩnh ở các giây này vào <project>/qa/
import { chromium } from 'playwright-core';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

// Ưu tiên thấp: Chrome và ffmpeg con kế thừa mức này trên Windows, máy vẫn dùng được khi đang render.
try { os.setPriority(0, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch {}

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const PROJ = path.resolve(args.find(a => !a.startsWith('--') && !args[args.indexOf(a) - 1]?.startsWith('--')) || '.');
const SCALE = parseFloat(opt('scale', '1'));
const WORKERS = parseInt(opt('workers', '1'));
const LIMIT_MIN = parseFloat(opt('timeout', '20')); // phút; quá thì tắt Chrome ẩn và thoát
const OUT = path.resolve(opt('out', path.join(PROJ, 'out', 'hinh.mp4')));
const STILLS = opt('stills', null);
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(f => fs.existsSync(f));

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.ttf': 'font/ttf', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.wav': 'audio/wav' };
const srv = http.createServer((q, s) => {
  let u = decodeURIComponent(q.url.split('?')[0]);
  const f = u.startsWith('/proj/') ? path.join(PROJ, u.slice(6)) : path.join(HERE, u);
  fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); s.end(d); });
}).listen(0, '127.0.0.1');
await new Promise(r => srv.once('listening', r));
const URL_ = `http://127.0.0.1:${srv.address().port}/engine/index.html?proj=/proj/&scale=${SCALE}&show=0`;

const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const watchdog = setTimeout(async () => { console.error(`Quá ${LIMIT_MIN} phút, dừng render.`); try { await browser.close(); } catch {} process.exit(2); }, LIMIT_MIN * 60000);
watchdog.unref();
const withTimeout = (pr, ms, what) => Promise.race([pr, new Promise((_, j) => setTimeout(() => j(new Error('Quá thời gian: ' + what)), ms))]);
process.on('unhandledRejection', async e => { console.error('LỖI:', e?.message || e); try { await browser.close(); } catch {} process.exit(1); });
async function openPage() {
  const p = await browser.newPage({ viewport: { width: 400, height: 400 } });
  p.on('pageerror', e => console.error('LỖI TRANG:', e.message));
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.error('[trang]', m.text()); });
  await p.goto(URL_);
  const info = await withTimeout(p.evaluate(() => window.NQ.ready), 90000, 'khởi tạo cảnh');
  return { p, info };
}

const t0 = Date.now();
const first = await openPage();
const info = first.info;
console.log(`Khung ${info.W}x${info.H}, ${info.fps} fps, ${info.frames} frame (${info.duration.toFixed(2)} giây)`);
fs.mkdirSync(path.join(PROJ, 'out'), { recursive: true });
fs.writeFileSync(path.join(PROJ, 'out', 'cues.json'), JSON.stringify(await first.p.evaluate(() => window.NQ.cues()), null, 1));

if (STILLS) {
  const dir = path.join(PROJ, 'qa'); fs.mkdirSync(dir, { recursive: true });
  for (const s of STILLS.split(',').map(Number)) {
    const i = Math.min(info.frames - 1, Math.round(s * info.fps));
    const url = await withTimeout(first.p.evaluate(i => window.NQ.grab(i, 0.9), i), 60000, `ảnh ${s}`);
    const f = path.join(dir, `t${s.toFixed(2)}.jpg`); fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log(f);
  }
  await browser.close(); srv.close(); process.exit(0);
}

const fromF = Math.round(parseFloat(opt('from', '0')) * info.fps);
const toF = Math.min(info.frames, Math.round(parseFloat(opt('to', String(info.duration))) * info.fps));
const total = toF - fromF;
const nW = Math.max(1, Math.min(WORKERS, Math.ceil(total / 60)));
const per = Math.ceil(total / nW);
const tmp = path.join(PROJ, 'out', '_doan'); fs.mkdirSync(tmp, { recursive: true });
let done = 0, lastLog = 0;

async function renderRange(pg, a, b, file) {
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(info.fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', String(info.fps), file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const BATCH = 6;
  for (let i = a; i < b; i += BATCH) {
    const n = Math.min(BATCH, b - i);
    const urls = await withTimeout(pg.evaluate(([i, n]) => window.NQ.grabMany(i, n, 0.93), [i, n]), 60000, `frame ${i}`);
    for (const u of urls) { if (!ff.stdin.write(Buffer.from(u.slice(u.indexOf(',') + 1), 'base64'))) await new Promise(r => ff.stdin.once('drain', r)); }
    done += n;
    await new Promise(r => setTimeout(r, 8)); // nhường card màn hình cho Windows
    if (Date.now() - lastLog > 5000) { lastLog = Date.now(); const s = (Date.now() - t0) / 1000; console.log(`  ${done}/${total} frame, ${s.toFixed(0)} giây, ${(done / s).toFixed(1)} frame/giây`); }
  }
  ff.stdin.end(); await new Promise((r, j) => ff.on('close', c => c ? j(new Error('ffmpeg lỗi ' + c)) : r()));
}

const pages = [first.p];
for (let w = 1; w < nW; w++) pages.push((await openPage()).p);
const parts = [];
await Promise.all(pages.map((pg, w) => { const a = fromF + w * per, b = Math.min(toF, a + per); const f = path.join(tmp, `p${w}.mp4`); parts.push(f); return a < b ? renderRange(pg, a, b, f) : null; }));
await browser.close(); srv.close();

const list = path.join(tmp, 'list.txt');
fs.writeFileSync(list, parts.filter(f => fs.existsSync(f)).map(f => `file '${f.replace(/\\/g, '/')}'`).join('\n'));
fs.mkdirSync(path.dirname(OUT), { recursive: true });
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', OUT]);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`Xong ${OUT} trong ${((Date.now() - t0) / 1000).toFixed(1)} giây`);
