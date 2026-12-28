// App Store "Header and Search Results" görselleri, gece stili (3. tur).
// Ölçüler ve güvenli alanlar Apple'dan (App Store Connect Help → Creative assets specifications):
//   Header 21:9 3840x1646, safe 1646x661 @ (1097,493) · Search 3:2 3840x2560, safe 2168x1030 @ (836,765)
//   Universal 16:9 5244x2950, safe 1402x962 @ (1921,660). Alfa kanalı yok (ffmpeg rgb24).
// Kritik öğeler (çiçek, "bluma", slogan) yalnız güvenli alanda; kapaklar, ay ve yıldızlar yardımcı alanda.
// Kapaklar yalnız demo kapaklar (goldie-data/covers, goldie-data/en/covers). Gerçek kullanıcı kapağı yok.
//   node goldie-v4/hero-art.mjs   → goldie/out/v4-gece/header-search/<tr|en-US>/
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const require = createRequire('/Users/sametbalci/.npm/_npx/18a971dee120d222/node_modules/goldie/package.json');
const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas');
const ROOT = new URL('..', import.meta.url).pathname;
const FONTS = '/Users/sametbalci/.npm/_npx/18a971dee120d222/node_modules/goldie/assets/fonts';
GlobalFonts.registerFromPath(`${FONTS}/Merriweather-700.ttf`, 'MW700');
GlobalFonts.registerFromPath(`${FONTS}/Merriweather-400.ttf`, 'MW400');

const SPECS = {
  header: { W: 3840, H: 1646, safe: [1097, 493, 1646, 661], moon: [1920, 250, 80],
    covers: [['adanin-defteri', 230, 700, 1150, -8], ['son-tren', 600, 860, 1100, 6],
      ['mavi-kapi', 3610, 700, 1150, 8], ['kirik-camlar', 3240, 860, 1100, -6]] },
  universal: { W: 5244, H: 2950, safe: [1921, 660, 1402, 962], moon: [2622, 330, 110],
    covers: [['adanin-defteri', 520, 1150, 1550, -8], ['son-tren', 1180, 1400, 1650, 6],
      ['mavi-kapi', 4724, 1150, 1550, 8], ['kirik-camlar', 4064, 1400, 1650, -6]] },
  search: { W: 3840, H: 2560, safe: [836, 765, 2168, 1030], moon: [2700, 380, 95],
    covers: [['adanin-defteri', 380, 700, 1000, -6], ['son-tren', 392, 1850, 1000, 5],
      ['mavi-kapi', 3460, 700, 1000, 6], ['kirik-camlar', 3448, 1850, 1000, -5]] },
};
const TAGLINE = { tr: 'Gece yarısı. Bir bölüm daha.', 'en-US': 'Midnight. One more chapter.' };
const COVERS = { tr: `${ROOT}goldie-data/covers`, 'en-US': `${ROOT}goldie-data/en/covers` };
const MARGIN = 60; // kapak ile güvenli alan arası en az boşluk

function rng(seed) { let s = seed >>> 0; return () => ((s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x6d2b79f5 >>> 0) / 2 ** 32); }
const rotBox = (cx, cy, w, h, deg) => { const a = Math.abs(deg) * Math.PI / 180;
  const bw = w * Math.cos(a) + h * Math.sin(a), bh = h * Math.cos(a) + w * Math.sin(a);
  return [cx - bw / 2, cy - bh / 2, cx + bw / 2, cy + bh / 2]; };

async function render(name, spec, locale, mark) {
  const { W, H, safe: [sx, sy, sw, sh] } = spec;
  const cv = createCanvas(W, H), x = cv.getContext('2d'), r = rng(7 + W);
  const bg = x.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0E0B16'); bg.addColorStop(0.45, '#1B1530'); bg.addColorStop(1, '#2A2540');
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  const glow = x.createRadialGradient(sx + sw / 2, sy + sh / 2, 0, sx + sw / 2, sy + sh / 2, sw * 0.75);
  glow.addColorStop(0, 'rgba(185,170,237,0.16)'); glow.addColorStop(1, 'rgba(185,170,237,0)');
  x.fillStyle = glow; x.fillRect(0, 0, W, H);
  // Yıldızlar: güvenli alanın dışında, hafif.
  const k = W / 3840;
  for (let n = 0; n < Math.round(W * H / 26000); n++) {
    const px = r() * W, py = r() * H, rad = (r() > 0.94 ? 3.2 : 1.2 + r() * 1.4) * k;
    if (px > sx - 20 && px < sx + sw + 20 && py > sy - 20 && py < sy + sh + 20) continue;
    x.globalAlpha = 0.18 + r() * 0.45; x.fillStyle = r() > 0.8 ? '#F6E3C4' : '#FFFFFF';
    x.beginPath(); x.arc(px, py, rad, 0, Math.PI * 2); x.fill();
  }
  x.globalAlpha = 1;
  // Ay (hilal + hâle), güvenli alanın üstünde.
  const [mx, my, mr] = spec.moon;
  if (my + mr * 2.2 > sy) throw new Error(`${name}: ay güvenli alana giriyor`);
  const halo = x.createRadialGradient(mx, my, mr * 0.2, mx, my, mr * 2.2);
  halo.addColorStop(0, 'rgba(246,227,196,0.30)'); halo.addColorStop(1, 'rgba(246,227,196,0)');
  x.fillStyle = halo; x.beginPath(); x.arc(mx, my, mr * 2.2, 0, Math.PI * 2); x.fill();
  const moon = createCanvas(W, H), m = moon.getContext('2d');
  m.fillStyle = '#F6E3C4'; m.beginPath(); m.arc(mx, my, mr, 0, Math.PI * 2); m.fill();
  m.globalCompositeOperation = 'destination-out'; m.beginPath(); m.arc(mx + mr * 0.48, my - mr * 0.3, mr * 0.94, 0, Math.PI * 2); m.fill();
  x.drawImage(moon, 0, 0);
  // Kapaklar: eğik, gölgeli; döndürülmüş kutuları güvenli alana MARGIN'den yakın olamaz.
  for (const [file, cx, cy, h, deg] of spec.covers) {
    const img = await loadImage(fs.readFileSync(`${COVERS[locale]}/${file}.png`));
    const w = h * img.width / img.height;
    const [l, t, rr, b] = rotBox(cx, cy, w, h, deg);
    if (rr > sx - MARGIN && l < sx + sw + MARGIN && b > sy - MARGIN && t < sy + sh + MARGIN)
      throw new Error(`${name}: ${file} kapağı güvenli alana giriyor (${[l, t, rr, b].map(Math.round)})`);
    x.save(); x.translate(cx, cy); x.rotate(deg * Math.PI / 180);
    x.shadowColor = 'rgba(0,0,0,0.55)'; x.shadowBlur = 60 * k; x.shadowOffsetY = 24 * k;
    const rad = 18 * k;
    x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, rad); x.fillStyle = '#000'; x.fill();
    x.shadowColor = 'transparent'; x.clip(); x.drawImage(img, -w / 2, -h / 2, w, h);
    x.restore();
  }
  // Kilit: [çiçek][bluma] / slogan. Güvenli alanın %76'sına sığacak en büyük boy.
  const tag = TAGLINE[locale];
  const measure = (f) => {
    x.font = `${f}px MW700`; const tw = x.measureText('bluma').width;
    x.font = `${f * 0.34}px MW400`; const gw = x.measureText(tag).width;
    const markS = f * 1.05, gap = f * 0.22;
    return { tw, gw, markS, gap, rowW: markS + gap + tw, w: Math.max(markS + gap + tw, gw), h: f * 1.05 + f * 0.36 + f * 0.34 * 1.25 };
  };
  let f = sh; while (f > 10) { const q = measure(f); if (q.w <= sw * 0.76 && q.h <= sh * 0.74) break; f -= 2; }
  const q = measure(f), cxs = sx + sw / 2, top = sy + (sh - q.h) / 2;
  const rowL = cxs - q.rowW / 2;
  x.drawImage(mark, rowL, top, q.markS, q.markS);
  x.font = `${f}px MW700`; x.fillStyle = '#F6E3C4'; x.textBaseline = 'middle'; x.textAlign = 'left';
  x.fillText('bluma', rowL + q.markS + q.gap, top + q.markS * 0.5);
  x.font = `${f * 0.34}px MW400`; x.fillStyle = '#CBBEF2'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.fillText(tag, cxs, top + q.h - f * 0.34 * 0.25);
  const dir = `${ROOT}goldie/out/v4-gece/header-search/${locale}`;
  fs.mkdirSync(dir, { recursive: true });
  const tmp = `${dir}/.${name}.rgba.png`, out = `${dir}/${name}-${W}x${H}.png`;
  fs.writeFileSync(tmp, cv.toBuffer('image/png'));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-pix_fmt', 'rgb24', out]); // alfa kanalı yok
  fs.unlinkSync(tmp);
  await cropPreview(name, spec, out, `${dir}/${name}-kirpma-onizleme.png`);
  return out;
}

// Kırpma önizlemesi: tam görsel + güvenli alan çerçevesi, altında güvenli alanı merkeze alan
// farklı en-boy kırpmaları (21:9 … 9:16; güvenli alanı tam içerenler). Her kırpmada güvenli alan da çizili.
async function cropPreview(name, spec, file, out) {
  const img = await loadImage(fs.readFileSync(file));
  const { W, H, safe: [sx, sy, sw, sh] } = spec;
  const cx = sx + sw / 2, cy = sy + sh / 2;
  const ratios = [['21:9', 21 / 9], ['16:9', 16 / 9], ['3:2', 3 / 2], ['4:3', 4 / 3], ['1:1', 1], ['4:5', 4 / 5], ['9:16', 9 / 16]];
  const thumbH = 360, pad = 30, fullW = 1600, fullH = Math.round(fullW * H / W);
  const crops = ratios.map(([label, ar]) => {
    let cw = W, ch = W / ar; if (ch > H) { ch = H; cw = H * ar; }
    const l = Math.min(Math.max(cx - cw / 2, 0), W - cw), t = Math.min(Math.max(cy - ch / 2, 0), H - ch);
    return { label, l, t, cw, ch, tw: Math.round(thumbH * cw / ch) };
  }).filter((c) => c.cw >= sw && c.ch >= sh); // güvenli alanı tam içermeyen oranı Apple kullanmaz
  const rowW = crops.reduce((s, c) => s + c.tw + pad, pad);
  const cv = createCanvas(Math.max(fullW + 2 * pad, rowW), fullH + thumbH + 4 * pad + 80);
  const x = cv.getContext('2d'); x.fillStyle = '#F2F0F5'; x.fillRect(0, 0, cv.width, cv.height);
  const safeBox = (ox, oy, s, l, t) => { x.save(); x.setLineDash([14, 10]); x.lineWidth = 4; x.strokeStyle = '#FF3B6B';
    x.strokeRect(ox + (sx - l) * s, oy + (sy - t) * s, sw * s, sh * s); x.restore(); };
  x.font = '28px MW700'; x.fillStyle = '#211D2C';
  x.fillText(`${name} ${W}x${H} · kesikli çizgi: Apple güvenli alanı ${sw}x${sh} @ (${sx},${sy})`, pad, pad + 24);
  x.drawImage(img, pad, pad + 44, fullW, fullH); safeBox(pad, pad + 44, fullW / W, 0, 0);
  let left = pad; const ty = fullH + 2 * pad + 80;
  for (const c of crops) {
    x.drawImage(img, c.l, c.t, c.cw, c.ch, left, ty, c.tw, thumbH); safeBox(left, ty, thumbH / c.ch, c.l, c.t);
    x.font = '24px MW700'; x.fillStyle = '#211D2C'; x.fillText(c.label, left, ty - 12);
    left += c.tw + pad;
  }
  fs.writeFileSync(out, cv.toBuffer('image/png'));
}

const mark = await loadImage(fs.readFileSync(`${ROOT}assets/images/splash-mark.png`));
for (const locale of ['tr', 'en-US']) for (const [name, spec] of Object.entries(SPECS)) console.log(await render(name, spec, locale, mark));
