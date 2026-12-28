// App Preview üst katmanları (886x1920, şeffaf PNG): sahne başlıkları, dokunma halkası, kapanış kartı yazısı.
// Video yalnız uygulamadan alınmış ekran kaydıdır; bunlar Apple'ın izin verdiği metin/dokunma katmanlarıdır.
//   node goldie-v4/preview-art.mjs  → goldie-v4/preview/<tr|en-US>/*.png
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('/Users/sametbalci/.npm/_npx/18a971dee120d222/node_modules/goldie/package.json');
const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas');
const HERE = new URL('.', import.meta.url).pathname;
const FONTS = '/Users/sametbalci/.npm/_npx/18a971dee120d222/node_modules/goldie/assets/fonts';
GlobalFonts.registerFromPath(`${FONTS}/Merriweather-700.ttf`, 'MW700');
GlobalFonts.registerFromPath(`${FONTS}/Merriweather-400.ttf`, 'MW400');
const W = 886, H = 1920;

export const CAPTIONS = {
  tr: { a: 'Her bölümün\nbir şarkısı var', b: 'Okurlarla aynı anda oku', c: 'Sevdiğin cümleye\nyorum bırak',
    d: 'Yazarlar ve okurlar Akış’ta', e: 'Hikâyenin Sadık Okuru ol', end: 'Ücretsiz, jetonsuz.' },
  'en-US': { a: 'Every chapter has a song', b: 'Read with readers, live', c: 'Comment on the\nline you love',
    d: 'Writers and readers\nin the Feed', e: 'Become a Loyal Reader', end: 'Free, no coins.' },
};

function wrap(x, text, maxW) {
  const words = text.split(' '), lines = [];
  for (const w of words) { const l = lines.at(-1); if (l && x.measureText(`${l} ${w}`).width <= maxW) lines[lines.length - 1] = `${l} ${w}`; else lines.push(w); }
  return lines;
}

// Üst bant (opak, gece rengi) ve uygulama görüntüsünün yeri: yazı hiçbir karede arayüze binmez.
export const BAND = 300, APP = { x: 72, y: 303, w: 742, h: 1613, r: 44 };
const NIGHT = '#0E0B16';

function caption(text) {
  const cv = createCanvas(W, BAND), x = cv.getContext('2d');
  x.font = '58px MW700'; x.fillStyle = '#F6E3C4'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const lines = text.includes('\n') ? text.split('\n') : wrap(x, text, W - 120), lh = 74, top = BAND / 2 + 4 - (lines.length - 1) * lh / 2;
  lines.forEach((l, i) => x.fillText(l, W / 2, top + i * lh));
  return cv;
}

function mask() {
  const cv = createCanvas(APP.w, APP.h), x = cv.getContext('2d');
  x.fillStyle = '#fff'; x.beginPath(); x.roundRect(0, 0, APP.w, APP.h, APP.r); x.fill();
  return cv;
}

function endBg() {
  const cv = createCanvas(W, H), x = cv.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, NIGHT); g.addColorStop(0.6, '#1B1530'); g.addColorStop(1, '#2A2540');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  const r = x.createRadialGradient(W / 2, 830, 0, W / 2, 830, 520);
  r.addColorStop(0, 'rgba(203,190,242,0.16)'); r.addColorStop(1, 'rgba(203,190,242,0)');
  x.fillStyle = r; x.fillRect(0, 0, W, H);
  return cv;
}

async function endText(text) {
  const cv = createCanvas(W, H), x = cv.getContext('2d');
  const mark = await loadImage(fs.readFileSync(`${HERE}../assets/images/splash-mark.png`));
  const s = 150; x.drawImage(mark, (W - s) / 2, 700, s, s);
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.font = '120px MW700'; x.fillStyle = '#F6E3C4'; x.fillText('bluma', W / 2, 990);
  x.font = '54px MW400'; x.fillStyle = '#CBBEF2'; x.fillText(text, W / 2, 1100);
  return cv;
}

for (const [locale, c] of Object.entries(CAPTIONS)) {
  const dir = `${HERE}preview/${locale}`; fs.mkdirSync(dir, { recursive: true });
  for (const k of ['a', 'b', 'c', 'd', 'e']) fs.writeFileSync(`${dir}/cap-${k}.png`, caption(c[k]).toBuffer('image/png'));
  fs.writeFileSync(`${dir}/end.png`, (await endText(c.end)).toBuffer('image/png'));

}
fs.writeFileSync(`${HERE}preview/mask.png`, mask().toBuffer('image/png'));
fs.writeFileSync(`${HERE}preview/end-bg.png`, endBg().toBuffer('image/png'));
console.log('preview art ok');
