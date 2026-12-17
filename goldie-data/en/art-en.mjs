// İngilizce demo kapakları, şarkı kapakları ve prömiyer okuru avatarları (Türkçe setle aynı tasarım).
//   node goldie-data/en/art-en.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { READERS } from './content.mjs';
const require = createRequire('/Users/sametbalci/.npm/_npx/18a971dee120d222/node_modules/goldie/package.json');
const { createCanvas, GlobalFonts } = require('@napi-rs/canvas');
GlobalFonts.registerFromPath('/System/Library/Fonts/Supplemental/Georgia Bold.ttf', 'GB');
GlobalFonts.registerFromPath('/System/Library/Fonts/Supplemental/Georgia.ttf', 'G');
GlobalFonts.registerFromPath('/Users/sametbalci/.npm/_npx/18a971dee120d222/node_modules/goldie/assets/fonts/DMSans-700.ttf', 'DM');
const HERE = new URL('.', import.meta.url).pathname;

const covers = [
  ['son-tren', ['THE LAST', 'TRAIN'], 'midnight, third stop', ['#4a1a30', '#8a3a5a', '#2c0f1d']],
  ['adanin-defteri', ['THE ISLAND', 'NOTEBOOK'], 'her mother’s pages', ['#1d3b36', '#2f6d5a', '#12302a']],
  ['kirik-camlar', ['BROKEN', 'GLASS'], 'a winter story', ['#2b2350', '#4a3a8a', '#1a1533']],
  ['sisli-orman', ['THE MISTY', 'FOREST'], 'trees remember too', ['#1d3b36', '#2f5d50', '#14302b']],
  ['kizil-gezegen', ['RED', 'PLANET'], 'no return ticket', ['#5a1a12', '#a23b22', '#3a120d']],
  ['uc-sekerli-kahve', ['THREE', 'SUGARS'], 'every secret on the street', ['#6b4a2b', '#a87a4a', '#4a321d']],
  ['gece-vardiyasi', ['NIGHT', 'SHIFT'], 'after 3 AM', ['#151a2e', '#2b3358', '#0c0f1c']],
  ['mavi-kapi', ['THE BLUE', 'DOOR'], 'never to be opened', ['#16324f', '#2c5d8a', '#0e2236']],
  ['yaz-sonu', ['SUMMER’S', 'END'], 'a September letter', ['#7a3e2c', '#c27b52', '#4f281c']],
];
for (const [id, lines, sub, [a, b, c]] of covers) {
  const W = 1200, H = 1800, cv = createCanvas(W, H), x = cv.getContext('2d');
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, c); g.addColorStop(0.55, a); g.addColorStop(1, b);
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  let size = 200; x.font = `${size}px GB`;
  const widest = Math.max(...lines.map(l => x.measureText(l).width));
  if (widest > W - 220) size = Math.floor(size * (W - 220) / widest);
  x.font = `${size}px GB`; x.textBaseline = 'alphabetic';
  let y = 760;
  for (const l of lines) { x.fillStyle = '#000'; x.fillText(l, 116, y + 6); x.fillStyle = '#fff'; x.fillText(l, 110, y); y += size * 1.18; }
  x.fillStyle = '#F6E3C4'; x.fillRect(110, y - size * 0.55, 150, 8);
  x.font = '48px G'; x.fillStyle = '#fff'; x.fillText(sub, 110, y + 30);
  fs.writeFileSync(`${HERE}covers/${id}.png`, cv.toBuffer('image/png'));
}

const songs = [['gece-treni', 'NIGHT TRAIN', ['#0f1530', '#3b2a6b', '#e8a95b']], ['son-durak', 'LAST STOP', ['#2a0f22', '#7a2c4f', '#f2c6a0']],
  ['peron', 'PLATFORM', ['#10262a', '#2d6a6a', '#f4e3b2']], ['deniz-feneri', 'LIGHTHOUSE', ['#0c1a2b', '#1f4d7a', '#ffd27a']]];
for (const [id, label, [a, b, sun]] of songs) {
  const S = 600, c = createCanvas(S, S), x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, S, S);
  x.fillStyle = sun; x.globalAlpha = 0.9; x.beginPath(); x.arc(S * 0.68, S * 0.36, S * 0.16, 0, Math.PI * 2); x.fill(); x.globalAlpha = 1;
  x.fillStyle = 'rgba(0,0,0,0.55)'; x.fillRect(0, S * 0.62, S, S * 0.38);
  x.strokeStyle = sun; x.lineWidth = 6; x.beginPath(); x.moveTo(0, S * 0.62); x.lineTo(S, S * 0.62); x.stroke();
  x.fillStyle = '#fff'; x.font = '64px GB'; x.fillText(label, 40, S * 0.86);
  fs.writeFileSync(`${HERE}songs/${id}.png`, c.toBuffer('image/png'));
}

const pal = [['#7C5CFF', '#B9A6FF'], ['#E0607E', '#F7B2C1'], ['#2F8F83', '#9ED9CF'], ['#E08A3C', '#F6C99B'], ['#3D6FD8', '#A9C2F5'], ['#9B4DB5', '#DDB4EA'], ['#C2453A', '#F0A99F'], ['#3E8E4F', '#A8DDB3']];
READERS.forEach((name, i) => {
  const S = 128, c = createCanvas(S, S), x = c.getContext('2d'); const [a, b] = pal[(i * 3) % pal.length];
  const g = x.createLinearGradient(0, 0, S, S); g.addColorStop(0, b); g.addColorStop(1, a); x.fillStyle = g; x.fillRect(0, 0, S, S);
  x.fillStyle = '#fff'; x.font = '60px DM'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name[0], S / 2, S / 2 + 3);
  fs.writeFileSync(`${HERE}avatars/okur${i + 1}.png`, c.toBuffer('image/png'));
});
console.log('covers', covers.length, 'songs', songs.length, 'avatars', READERS.length);
