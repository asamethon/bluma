// v4 mağaza kareleri: üç stil yönünün dekorasyon katmanları (goldie `decorations` image).
// Her PNG karenin tamamını kaplar (1320x2868), cihazın ALTINDA, arka planın ÜSTÜNDE çizilir.
//   node goldie-v4/art.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('/Users/sametbalci/.npm/_npx/18a971dee120d222/node_modules/goldie/package.json');
const { createCanvas, GlobalFonts } = require('@napi-rs/canvas');
const FONTS = '/Users/sametbalci/.npm/_npx/18a971dee120d222/node_modules/goldie/assets/fonts';
GlobalFonts.registerFromPath(`${FONTS}/Montserrat-700.ttf`, 'Mont');
GlobalFonts.registerFromPath(`${FONTS}/Merriweather-700.ttf`, 'MerriB');
GlobalFonts.registerFromPath(`${FONTS}/Merriweather-400.ttf`, 'Merri');
GlobalFonts.registerFromPath(`${FONTS}/DMMono-500.ttf`, 'Mono');

const HERE = new URL('.', import.meta.url).pathname;
const W = 1320, H = 2868;
const save = (cv, file) => { fs.mkdirSync(`${HERE}${file.split('/').slice(0, -1).join('/')}`, { recursive: true }); fs.writeFileSync(`${HERE}${file}`, cv.toBuffer('image/png')); };

// Tohumlu rastgele: her kare aynı yıldızları üretsin.
function rng(seed) { let s = seed >>> 0; return () => ((s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x6d2b79f5 >>> 0) / 2 ** 32); }

// A) Gece: yıldızlar + ay hilali + alt ufukta ılık ışık.
function night(scene, i, size = { W, H, dir: 'a-gece', moon: null }) {
  const { W, H } = size;
  const cv = createCanvas(W, H), x = cv.getContext('2d'), r = rng(101 + i * 7);
  for (let k = 0; k < 170; k++) {
    const sx = r() * W, sy = 560 + r() * (H * 0.62 - 560), big = r() > 0.93;
    x.globalAlpha = 0.25 + r() * 0.6; x.fillStyle = r() > 0.8 ? '#F6E3C4' : '#FFFFFF';
    x.beginPath(); x.arc(sx, sy, big ? 3.2 : 1.2 + r() * 1.3, 0, Math.PI * 2); x.fill();
  }
  x.globalAlpha = 1;
  // Hilal: her karede farklı yerde, şerit boyunca yürür.
  const [mx, my] = size.moon ? size.moon[i % 8] : [[1080, 240, 1100, 230, 1090, 250, 1090, 1236][i % 8], [740, 760, 830, 740, 760, 740, 540, 1320][i % 8]];
  const glow = x.createRadialGradient(mx, my, 10, mx, my, 260); glow.addColorStop(0, 'rgba(246,227,196,0.35)'); glow.addColorStop(1, 'rgba(246,227,196,0)');
  x.fillStyle = glow; x.fillRect(mx - 300, my - 300, 600, 600);
  x.fillStyle = '#F6E3C4'; x.beginPath(); x.arc(mx, my, 62, 0, Math.PI * 2); x.fill();
  x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(mx + 30, my - 18, 58, 0, Math.PI * 2); x.fill();
  x.globalCompositeOperation = 'source-over';
  const hz = x.createLinearGradient(0, H * 0.55, 0, H); hz.addColorStop(0, 'rgba(222,91,136,0)'); hz.addColorStop(1, 'rgba(222,91,136,0.28)');
  x.fillStyle = hz; x.fillRect(0, H * 0.55, W, H * 0.45);
  save(cv, `art/${size.dir}/${scene}.png`);
}

// B) Büyük tipografi: karenin anahtar kelimesi devasa, yarı saydam, eğik cihazın arkasında.
function bigType(scene, word, i) {
  const cv = createCanvas(W, H), x = cv.getContext('2d');
  let size = 420; x.font = `${size}px Mont`;
  const w = x.measureText(word).width; if (w > W * 0.9) { size = Math.floor(size * W * 0.9 / w); x.font = `${size}px Mont`; }
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  const y = 600 + size * 0.78;
  x.fillStyle = 'rgba(255,255,255,0.16)'; x.fillText(word, W / 2, y);
  x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,0.45)'; x.strokeText(word, W / 2, y);
  // Altın kıvılcım: kelimenin köşesinde, başlıktan uzak.
  x.fillStyle = '#E7B85C'; x.save(); x.translate(i % 2 ? 1180 : 140, 640); x.rotate(Math.PI / 4);
  x.fillRect(-9, -38, 18, 76); x.fillRect(-38, -9, 76, 18); x.restore();
  save(cv, `art/b-tipo/${scene}.png`);
}

// C) Editoryal: dergi künyesi, sayfa numarası, ince çizgiler, büyük serif numara.
function editorial(scene, no, kicker) {
  const cv = createCanvas(W, H), x = cv.getContext('2d');
  x.fillStyle = '#211D2C'; x.font = '30px Mono'; x.textBaseline = 'alphabetic';
  x.fillText('BLUMA', 96, 130); x.textAlign = 'right'; x.fillText(`SAYI 04 · KIŞ 2026`, W - 96, 130); x.textAlign = 'left';
  x.fillRect(96, 156, W - 192, 3); x.fillRect(96, 166, W - 192, 1);
  x.fillStyle = '#DE5B88'; x.textAlign = 'center'; x.fillText(kicker.toLocaleUpperCase('tr'), W / 2, 130); x.textAlign = 'left';
  x.fillStyle = 'rgba(33,29,44,0.07)'; x.font = '900px MerriB'; x.textAlign = 'right'; x.fillText(no, W + 60, H - 60);
  x.textAlign = 'left'; x.fillStyle = '#211D2C'; x.fillRect(96, H - 120, W - 192, 1);
  x.font = '28px Mono'; x.fillText(`${no} / 08`, 96, H - 70); x.textAlign = 'right'; x.fillText('bluma · ücretsiz okuma', W - 96, H - 70);
  save(cv, `art/c-dergi/${scene}.png`);
}

const SCENES = [
  ['reader', 'OKU', 'Okuma'], ['song', 'DİNLE', 'Bölüm şarkısı'], ['premiere', 'CANLI', 'Prömiyer'], ['paragraph', 'SATIR', 'Paragraf yorumu'],
  ['feed', 'AKIŞ', 'Akış'], ['loyal', 'SADIK', 'Sadık Okurlar'], ['questions', 'SOR', 'Yazara Sor'], ['studio', 'YAZ', 'Stüdyo'],
];
// Play telefon karesi (1080x1920): ayın yeri bu oranda cihazın üst kenarına göre ayrı ayarlandı.
const PLAY_MOON = [[880, 405], [200, 405], [985, 290], [190, 405], [880, 405], [200, 405], [880, 360], [1010, 1000]];
SCENES.forEach(([scene, word, kicker], i) => {
  bigType(scene, word, i); editorial(scene, String(i + 1).padStart(2, '0'), kicker);
});
console.log('art ok');
