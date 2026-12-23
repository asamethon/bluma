// Ham karede durum çubuğundaki wifi simgesini zemin rengiyle örter: yalnız saat + pil kalır.
// simctl'de wifi tamamen gizlenemiyor (0 çubukta da çerçevesi çiziliyor). 1320x2868 (17 Pro Max) ve 1080x2400 (Android).
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('/Users/sametbalci/.npm/_npx/18a971dee120d222/node_modules/goldie/package.json');
const { createCanvas, loadImage } = require('@napi-rs/canvas');
for (const file of process.argv.slice(2)) {
  const img = await loadImage(fs.readFileSync(file));
  const c = createCanvas(img.width, img.height), x = c.getContext('2d');
  x.drawImage(img, 0, 0);
  if (img.width === 1080) {
    // Android: emülatörün uydu simgesi (demo kipi gizlemiyor), sabit konum.
    const [r, g, b] = x.getImageData(880, 78, 1, 1).data;
    x.fillStyle = `rgb(${r},${g},${b})`;
    x.fillRect(900, 40, 80, 80);
  } else {
    // iOS (1320 / 1206 genişlik): sağdaki simgeleri sütun sütun bul; en sağdaki pil, solundaki wifi.
    const y0 = 50, y1 = 145, x0 = Math.round(img.width * 0.68);
    const data = x.getImageData(0, y0, img.width, y1 - y0).data;
    const bg = x.getImageData(x0, 30, 1, 1).data;
    const ink = col => { for (let y = 0; y < y1 - y0; y += 1) { const i = (y * img.width + col) * 4;
      if (Math.abs(data[i] - bg[0]) + Math.abs(data[i + 1] - bg[1]) + Math.abs(data[i + 2] - bg[2]) > 60) return true; } return false; };
    const segs = []; let start = -1, gap = 0;
    for (let col = x0; col < img.width; col += 1) {
      if (ink(col)) { if (start < 0) start = col; gap = 0; }
      else if (start >= 0 && ++gap > 14) { segs.push([start, col - gap]); start = -1; gap = 0; }
    }
    if (start >= 0) segs.push([start, img.width - 1]);
    if (segs.length >= 2) {
      const [wl, wr] = segs.at(-2);
      // Düz renk yerine soldaki boş şeritten kopyala: arkada bulanık metin varken de iz bırakmaz.
      const w = wr - wl + 12;
      x.drawImage(c, wl - 6 - w - 24, y0, w, y1 - y0, wl - 6, y0, w, y1 - y0);
    }
    console.log(file.split('/').at(-1), 'simgeler', JSON.stringify(segs));
  }
  fs.writeFileSync(file, c.toBuffer('image/png'));
}
console.log('clean ok');
