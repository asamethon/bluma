// Prömiyer odasındaki demo okurların avatarları: server tarafında verilen adın baş harfi.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('/Users/sametbalci/.npm/_npx/18a971dee120d222/node_modules/goldie/package.json');
const { createCanvas, GlobalFonts } = require('@napi-rs/canvas');
GlobalFonts.registerFromPath('/Users/sametbalci/.npm/_npx/18a971dee120d222/node_modules/goldie/assets/fonts/DMSans-700.ttf', 'DM');
const NAMES = 'Selin Arda Melis Emre Yağmur Can Duru Efe İrem Kerem Sude Ozan Nisan Berk Asya Mira Tuna Ela Doruk Lina Aras Lara Eylül Rüzgar Beren Alp Zehra Umut Ceren Batu Ayşe Onur Gizem Mete İlayda Kuzey Derin Barış Naz Kaya Pelin Toprak Elçin Deren Ilgaz Damla Sarp Büşra Atlas Nil Kemal Öykü Ege Ilgın Poyraz'.split(' ');
const pal = [['#7C5CFF','#B9A6FF'],['#E0607E','#F7B2C1'],['#2F8F83','#9ED9CF'],['#E08A3C','#F6C99B'],['#3D6FD8','#A9C2F5'],['#9B4DB5','#DDB4EA'],['#C2453A','#F0A99F'],['#3E8E4F','#A8DDB3']];
NAMES.forEach((name, i) => {
  const S = 128, c = createCanvas(S, S), x = c.getContext('2d'); const [a, b] = pal[(i * 3) % pal.length];
  const g = x.createLinearGradient(0, 0, S, S); g.addColorStop(0, b); g.addColorStop(1, a); x.fillStyle = g; x.fillRect(0, 0, S, S);
  x.fillStyle = '#fff'; x.font = '60px DM'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name[0], S / 2, S / 2 + 3);
  fs.writeFileSync(`${process.argv[2]}/okur${i + 1}.png`, c.toBuffer('image/png'));
});
console.log(NAMES.length);
