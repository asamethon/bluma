// İki şerit: 8 kare yan yana, aralarında ince boşluk. node strip.mjs <klasör> <çıktı> [yükseklik]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('/Users/sametbalci/.npm/_npx/18a971dee120d222/node_modules/goldie/package.json');
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const [dir, out, hArg] = process.argv.slice(2);
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.png')).sort();
const imgs = await Promise.all(files.map((f) => loadImage(`${dir}/${f}`)));
const h = Number(hArg || 900), gap = 16;
const ws = imgs.map((im) => Math.round(im.width * h / im.height));
const cv = createCanvas(ws.reduce((a, b) => a + b, 0) + gap * (imgs.length + 1), h + 2 * gap);
const x = cv.getContext('2d'); x.fillStyle = '#08060D'; x.fillRect(0, 0, cv.width, cv.height);
let left = gap; imgs.forEach((im, i) => { x.drawImage(im, left, gap, ws[i], h); left += ws[i] + gap; });
fs.writeFileSync(out, cv.toBuffer('image/png'));
console.log(out, cv.width, cv.height);
