// App Preview kontak sayfası: her 2 sn'de bir kare (0, 2, 4 … sn), altında saniye.
//   node goldie-v4/contact.mjs <video.mp4> <çıktı.png>
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const require = createRequire('/Users/sametbalci/.npm/_npx/18a971dee120d222/node_modules/goldie/package.json');
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const [src, out] = process.argv.slice(2);
const dur = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src]).toString();
const tw = 240, th = 520, cols = 7, ts = [];
for (let t = 0; t < dur; t += 2) ts.push(t);
const rows = Math.ceil(ts.length / cols), cv = createCanvas(cols * (tw + 8) + 8, rows * (th + 40) + 8), x = cv.getContext('2d');
x.fillStyle = '#444'; x.fillRect(0, 0, cv.width, cv.height);
const tmp = fs.mkdtempSync('/private/tmp/claude-501/s/ks-');
for (const [i, t] of ts.entries()) {
  const f = `${tmp}/${i}.png`;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(t), '-i', src, '-frames:v', '1', '-vf', `scale=${tw}:${th}`, f]);
  const px = 8 + (i % cols) * (tw + 8), py = 8 + Math.floor(i / cols) * (th + 40);
  x.drawImage(await loadImage(fs.readFileSync(f)), px, py, tw, th);
  x.fillStyle = '#fff'; x.font = '22px sans-serif'; x.fillText(`${t.toFixed(0)} sn`, px + 4, py + th + 28);
}
fs.rmSync(tmp, { recursive: true });
fs.writeFileSync(out, cv.toBuffer('image/png'));
