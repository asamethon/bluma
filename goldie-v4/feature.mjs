// Google Play özellik görseli (1024x500): gece seti, "Bluma" + 1. karenin başlığı.
//   node goldie-v4/feature.mjs <çıktı.png>
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('/Users/sametbalci/.npm/_npx/18a971dee120d222/node_modules/goldie/package.json');
const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas');
const FONTS = '/Users/sametbalci/.npm/_npx/18a971dee120d222/node_modules/goldie/assets/fonts';
GlobalFonts.registerFromPath(`${FONTS}/Merriweather-700.ttf`, 'MerriB');
GlobalFonts.registerFromPath(`${FONTS}/Merriweather-400.ttf`, 'Merri');
const HERE = new URL('.', import.meta.url).pathname;
const W = 1024, H = 500, out = process.argv[2];

function rng(seed) { let s = seed >>> 0; return () => ((s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x6d2b79f5 >>> 0) / 2 ** 32); }
const cv = createCanvas(W, H), x = cv.getContext('2d');
// Karelerle aynı zemin: koyu mürekkep-mor, alt ufukta ılık pembe.
const bg = x.createLinearGradient(0, 0, 0, H);
bg.addColorStop(0, '#0E0B16'); bg.addColorStop(0.45, '#1B1530'); bg.addColorStop(1, '#2A2540');
x.fillStyle = bg; x.fillRect(0, 0, W, H);
const hz = x.createLinearGradient(0, H * 0.5, 0, H); hz.addColorStop(0, 'rgba(222,91,136,0)'); hz.addColorStop(1, 'rgba(222,91,136,0.22)');
x.fillStyle = hz; x.fillRect(0, H * 0.5, W, H * 0.5);

// Yazı bloğu (solda) ve ay (sağda): yıldızlar ikisinin de dışında.
const left = 88, iconSize = 84, iconY = 118;
const moon = { x: 812, y: 214, r: 58, glow: 150 };
const textBox = { x0: left - 24, x1: 640, y0: iconY - 24, y1: 400 };
const r = rng(4242);
for (let n = 0; n < 90; n++) {
  const sx = 30 + r() * (W - 60), sy = 30 + r() * (H - 60), rad = r() > 0.93 ? 2.2 : 0.8 + r();
  if (sx > textBox.x0 && sx < textBox.x1 && sy > textBox.y0 && sy < textBox.y1) continue;
  if (Math.hypot(sx - moon.x, sy - moon.y) < moon.glow + 8) continue;
  x.globalAlpha = 0.18 + r() * 0.45; x.fillStyle = r() > 0.8 ? '#F6E3C4' : '#FFFFFF';
  x.beginPath(); x.arc(sx, sy, rad, 0, Math.PI * 2); x.fill();
}
x.globalAlpha = 1;
const glow = x.createRadialGradient(moon.x, moon.y, moon.r * 0.3, moon.x, moon.y, moon.glow);
glow.addColorStop(0, 'rgba(246,227,196,0.30)'); glow.addColorStop(1, 'rgba(246,227,196,0)');
x.fillStyle = glow; x.beginPath(); x.arc(moon.x, moon.y, moon.glow, 0, Math.PI * 2); x.fill();
const m = createCanvas(W, H), mx = m.getContext('2d');
mx.fillStyle = '#F6E3C4'; mx.beginPath(); mx.arc(moon.x, moon.y, moon.r, 0, Math.PI * 2); mx.fill();
mx.globalCompositeOperation = 'destination-out'; mx.beginPath(); mx.arc(moon.x + moon.r * 0.48, moon.y - moon.r * 0.3, moon.r * 0.94, 0, Math.PI * 2); mx.fill();
x.drawImage(m, 0, 0);

// Uygulama ikonu (yuvarlatılmış kare) + "Bluma".
const icon = await loadImage(`${HERE}../assets/images/icon.png`);
x.save(); x.beginPath(); x.roundRect(left, iconY, iconSize, iconSize, iconSize * 0.23); x.clip();
x.drawImage(icon, left, iconY, iconSize, iconSize); x.restore();
x.fillStyle = '#F6E3C4'; x.textBaseline = 'middle'; x.font = '60px MerriB';
x.fillText('Bluma', left + iconSize + 26, iconY + iconSize / 2 + 2);
// 1. karenin başlığı, karelerdeki gibi iki satır.
x.textBaseline = 'alphabetic'; x.font = '44px MerriB'; x.fillStyle = '#F6E3C4';
x.fillText('Sonuna kadar oku.', left, 300);
x.fillText('Ücretsiz, jetonsuz.', left, 358);
const tw = Math.max(x.measureText('Sonuna kadar oku.').width, x.measureText('Ücretsiz, jetonsuz.').width);
if (left + tw > textBox.x1) throw new Error(`başlık taşıyor: ${left + tw}`);
fs.writeFileSync(out, cv.toBuffer('image/png'));
console.log(out, W, H);
