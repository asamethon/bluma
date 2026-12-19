// Gece seti (A) süs katmanları, 2. tur: ay yalnız 01'de; diğerlerinde hafif yıldız dokusu.
// Süsler goldie'nin ölçtüğü geometriye göre konur (frame.sh → geom-<yön>.jsonl): cihazın ve
// metnin altına/üstüne binmez, kenardan kesilmez. Sıra: ./frame.sh → node art-gece.mjs → ./frame.sh
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('/Users/sametbalci/.npm/_npx/18a971dee120d222/node_modules/goldie/package.json');
const { createCanvas } = require('@napi-rs/canvas');
const HERE = new URL('.', import.meta.url).pathname;

function rng(seed) { let s = seed >>> 0; return () => ((s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x6d2b79f5 >>> 0) / 2 ** 32); }

/** Boş bantlar: kenar payı içinde, cihazdan ve metinden uzak dikey aralıklar. */
function freeBands(g, pad) {
  const busy = [
    ...g.devices.map((d) => [d.top - pad.device, d.top + d.height + pad.device]),
    [g.copy.top - pad.text, g.copy.bottom + pad.text],
  ];
  const bands = [];
  let y = pad.edge;
  for (const [a, b] of busy.sort((p, q) => p[0] - q[0])) {
    if (a > y) bands.push([y, Math.min(a, g.height - pad.edge)]);
    y = Math.max(y, b);
  }
  if (y < g.height - pad.edge) bands.push([y, g.height - pad.edge]);
  return bands.filter(([a, b]) => b - a > 20);
}

function draw(g, i, dir) {
  const { width: W, height: H } = g;
  const k = W / 1320; // Play karesi daha dar: ölçüler orantılı
  const cv = createCanvas(W, H), x = cv.getContext('2d'), r = rng(101 + i * 7);
  const pad = { edge: 48 * k, device: 40 * k, text: 36 * k };
  const bands = freeBands(g, pad);
  const area = bands.reduce((s, [a, b]) => s + (b - a), 0);
  // Hafif doku: yoğunluk alanla orantılı, küçük ve sönük yıldızlar.
  const count = Math.round(area / (14 * k));
  for (let n = 0; n < count; n++) {
    let t = r() * area, band = bands[0];
    for (const b of bands) { if (t <= b[1] - b[0]) { band = b; break; } t -= b[1] - b[0]; }
    const rad = (r() > 0.94 ? 2.6 : 1 + r() * 1.1) * k;
    const sx = pad.edge + rad + r() * (W - 2 * (pad.edge + rad));
    const sy = band[0] + rad + t * 0 + r() * Math.max(band[1] - band[0] - 2 * rad, 0);
    x.globalAlpha = 0.18 + r() * 0.42; x.fillStyle = r() > 0.8 ? '#F6E3C4' : '#FFFFFF';
    x.beginPath(); x.arc(sx, sy, rad, 0, Math.PI * 2); x.fill();
  }
  x.globalAlpha = 1;
  if (g.scene === 'reader') {
    // Hilal + hâle: metnin altı ile cihazın üstü arasındaki banda tam sığar, sağa yaslı.
    const band = bands.find(([a]) => a >= g.copy.bottom);
    const glowR = Math.min((band[1] - band[0]) / 2, 130 * k), moonR = glowR * 0.48;
    const my = (band[0] + band[1]) / 2, mx = W - pad.edge - glowR - 40 * k;
    // Yıldızlar ayın hâlesinin içinde kalmasın.
    x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(mx, my, glowR, 0, Math.PI * 2); x.fill();
    x.globalCompositeOperation = 'source-over';
    const glow = x.createRadialGradient(mx, my, moonR * 0.2, mx, my, glowR);
    glow.addColorStop(0, 'rgba(246,227,196,0.32)'); glow.addColorStop(1, 'rgba(246,227,196,0)');
    x.fillStyle = glow; x.beginPath(); x.arc(mx, my, glowR, 0, Math.PI * 2); x.fill();
    const moon = createCanvas(W, H), m = moon.getContext('2d');
    m.fillStyle = '#F6E3C4'; m.beginPath(); m.arc(mx, my, moonR, 0, Math.PI * 2); m.fill();
    m.globalCompositeOperation = 'destination-out'; m.beginPath(); m.arc(mx + moonR * 0.48, my - moonR * 0.3, moonR * 0.94, 0, Math.PI * 2); m.fill();
    x.drawImage(moon, 0, 0);
  }
  const out = `${HERE}art/${dir}/${g.scene}.png`;
  fs.mkdirSync(`${HERE}art/${dir}`, { recursive: true });
  fs.writeFileSync(out, cv.toBuffer('image/png'));
  return { scene: g.scene, bands: bands.map((b) => b.map(Math.round)), stars: count };
}

const ORDER = ['reader', 'song', 'premiere', 'paragraph', 'feed', 'loyal', 'questions', 'studio'];
for (const dir of (process.argv.length > 2 ? process.argv.slice(2) : ['a-gece', 'a-gece-play'])) {
  const geoms = fs.readFileSync(`${HERE}geom-${dir}.jsonl`, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  for (const g of geoms) console.log(dir, JSON.stringify(draw(g, ORDER.indexOf(g.scene), dir)));
}
