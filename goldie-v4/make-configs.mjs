// Üç stil yönünün goldie config'lerini üretir. `node goldie-v4/make-configs.mjs [sahne sayısı]`
// Her yön kendi klasöründe (çıktı <yön>/out). Ham kareler ortak: goldie-v4/raw → <yön>/out/raw.
import fs from 'node:fs';
import { SCENES, SCENES_EN } from './scenes.mjs';

const HERE = new URL('.', import.meta.url).pathname;
const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const count = Number(process.argv[2] || 3);
const only = process.argv[3]; // ör. a-gece: yalnız o yön
// İçeriği ekranın altında duran sahneler (alttan açılan sayfa): cihaz hero boyunda ama yukarı
// asılı, üstü kadrajdan taşar, metin altta. 'hero-below' yamalı goldie'de (bkz. frame.sh).
const SCENE_LAYOUT = { 'a-gece': { questions: 'hero-below', studio: 'hero-below' } };

const DIRECTIONS = {
  // A: gece okuma atmosferi. Koyu mürekkep-mor zemin, krem serif başlık, koyu mod ekran.
  'a-gece': {
    appearance: 'dark',
    frame: '17-pro-silver',
    theme: {
      background: 'linear-gradient(180deg, #0E0B16 0%, #1B1530 45%, #2A2540 100%)',
      headlineColor: '#F6E3C4', subheadColor: '#B9AAED', fontFamily: '"Merriweather", Georgia, serif',
      copyHeightRatio: 0.25, deviceWidthRatio: 0.84, layout: 'hero',
    },
  },
  // B: büyük tipografi + eğik cihaz. Doygun Bluma moru, beyaz Montserrat, dev anahtar kelime.
  'b-tipo': {
    appearance: 'light',
    frame: '17-pro-silver',
    theme: {
      background: 'linear-gradient(155deg, #8A6CF0 0%, #7057D9 40%, #5138B5 100%)',
      headlineColor: '#FFFFFF', subheadColor: '#FBEDC9', fontFamily: '"Montserrat", system-ui, sans-serif',
      copyHeightRatio: 0.26, deviceWidthRatio: 0.86, template: ['tilt-right', 'tilt'],
    },
  },
  // C: editoryal/dergi. Kâğıt zemin, mürekkep serif, künye ve sayfa numarası, sola yaslı metin.
  'c-dergi': {
    appearance: 'light',
    frame: '17-pro-silver',
    theme: {
      background: 'linear-gradient(180deg, #F7F2E8 0%, #F3ECDD 100%)',
      headlineColor: '#211D2C', subheadColor: '#686171', fontFamily: '"Merriweather", Georgia, serif',
      copyHeightRatio: 0.27, deviceWidthRatio: 0.8, layout: 'offset',
    },
  },
};

for (const [dir, d] of Object.entries(DIRECTIONS).filter(([k]) => !only || k === only)) {
  const scenes = SCENES.slice(0, count).map(([id, headline, subhead]) => ({
    kind: 'screenshot', id, flow: `v4-${id}`,
    headline: { tr: headline }, subhead: { tr: subhead },
    decorations: [{ kind: 'image', src: `../art/${dir}/${id}.png`, x: 0, y: 0, width: 1 }],
    ...(SCENE_LAYOUT[dir]?.[id] ? { layout: SCENE_LAYOUT[dir][id] } : {}),
  }));
  const config = {
    appRoot: ROOT,
    appPath: `${ROOT}/goldie-v4/build/blumaYerel.app`,
    bundleId: 'com.asamethon.bluma.local',
    devices: ['iphone-6.9'],
    locales: ['tr'],
    appearance: d.appearance,
    frame: { variant: d.frame },
    theme: d.theme,
    store: {
      name: 'Bluma', subtitle: { tr: 'Ücretsiz aşk romanı, fanfic' }, developer: 'D4TE Company', category: 'Books',
      rating: 4.8, ratingCount: '8 Ratings', ageRating: '13+', price: 'Free',
      description: { tr: 'Ücretsiz. Reklamsız. Jetonsuz. Bluma’da bir hikâyeye başladıysan sonuna kadar okursun.' },
    },
    scenes,
  };
  fs.mkdirSync(`${HERE}${dir}`, { recursive: true });
  fs.writeFileSync(`${HERE}${dir}/goldie.config.ts`,
    `// Üretildi: goldie-v4/make-configs.mjs (${dir}). Elle düzenleme; üreticiyi değiştir.\nexport default ${JSON.stringify(config, null, 2)};\n`);
}
// Play (Google Play telefon, 1080x1920): A yönünün kopyası, Android ham kareleriyle; süsler art/a-gece-play.
if (!only || only === 'a-gece-play') {
  const src = fs.readFileSync(`${HERE}a-gece/goldie.config.ts`, 'utf8');
  const cfg = JSON.parse(src.slice(src.indexOf('{'), src.lastIndexOf('}') + 1));
  cfg.devices = ['pixel-10-pro'];
  cfg.android = { appPath: `${ROOT}/goldie-v4/build/bluma-local.apk`, applicationId: 'com.d4tecompany.bluma.local' };
  for (const sc of cfg.scenes) sc.decorations = [{ kind: 'image', src: `../art/a-gece-play/${sc.id}.png`, x: 0, y: 0, width: 1 }];
  fs.mkdirSync(`${HERE}a-gece-play`, { recursive: true });
  fs.writeFileSync(`${HERE}a-gece-play/goldie.config.ts`,
    `// Üretildi: goldie-v4/make-configs.mjs (a-gece-play). Elle düzenleme; üreticiyi değiştir.\nexport default ${JSON.stringify(cfg, null, 2)};\n`);
}
console.log(`configs: ${only || Object.keys(DIRECTIONS).join(', ')} · ${count} sahne`);

// 3. tur: her (cihaz, dil) için ayrı klasör (goldie ham kareyi cihaz başına tutar, dil başına değil).
// `node goldie-v4/make-configs.mjs 8 r3` → a-gece-en, a-gece-63, a-gece-63-en, a-gece-play-en
if (only === 'r3') {
  const src = fs.readFileSync(`${HERE}a-gece/goldie.config.ts`, 'utf8');
  const base = JSON.parse(src.slice(src.indexOf('{'), src.lastIndexOf('}') + 1));
  const SETS = {
    'a-gece-en': { device: 'iphone-6.9', locale: 'en-US' },
    'a-gece-63': { device: 'iphone-6.3', locale: 'tr' },
    'a-gece-63-en': { device: 'iphone-6.3', locale: 'en-US' },
    'a-gece-play-en': { device: 'pixel-10-pro', locale: 'en-US' },
  };
  for (const [dir, { device, locale }] of Object.entries(SETS)) {
    const copy = locale === 'tr' ? SCENES : SCENES_EN;
    const cfg = structuredClone(base);
    cfg.devices = [device];
    cfg.locales = [locale];
    if (device === 'pixel-10-pro') cfg.android = { appPath: `${ROOT}/goldie-v4/build/bluma-local.apk`, applicationId: 'com.d4tecompany.bluma.local' };
    if (locale !== 'tr') {
      cfg.store.subtitle = { [locale]: 'Read and write stories' };
      cfg.store.description = { [locale]: 'Free. No ads. No coins. Start a story on Bluma and read it to the end.' };
    }
    cfg.scenes = copy.map(([id, headline, subhead]) => ({
      kind: 'screenshot', id, flow: `${locale === 'tr' ? 'v4' : 'v4en'}-${id}`,
      headline: { [locale]: headline }, subhead: { [locale]: subhead },
      decorations: [{ kind: 'image', src: `../art/${dir}/${id}.png`, x: 0, y: 0, width: 1 }],
      ...(SCENE_LAYOUT['a-gece'][id] ? { layout: SCENE_LAYOUT['a-gece'][id] } : {}),
    }));
    fs.mkdirSync(`${HERE}${dir}`, { recursive: true });
    fs.writeFileSync(`${HERE}${dir}/goldie.config.ts`,
      `// Üretildi: goldie-v4/make-configs.mjs (${dir}, r3). Elle düzenleme; üreticiyi değiştir.\nexport default ${JSON.stringify(cfg, null, 2)};\n`);
  }
}
