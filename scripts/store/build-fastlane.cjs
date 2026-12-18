#!/usr/bin/env node
// 4.0.0 App Store metinlerini ve görsellerini fastlane deliver düzenine yazar.
//   node scripts/store/build-fastlane.cjs           → üret + doğrula
//   node scripts/store/build-fastlane.cjs --check   → yalnız mevcut fastlane/ klasörünü doğrula
// Metinler docs/V4-MAGAZA-GONDERIM.md §6 ve §6b'den, tr dışındaki 12 dilin Name/Subtitle'ı
// docs/BLUMA-3.0.0-MAGAZA-METINLERI.md'den ayrıştırılır (elle kopya yok). tr'nin adına ve
// listemiz dışındaki dillere (zh-Hans) dokunulmaz.
// Görseller: tr → tr seti, diğer 12 dil → en-US seti. Videolar burada değil: upload-previews.cjs
const fs = require('fs');
const path = require('path');
const { buildStoreTexts, checkLimits, LIMITS } = require('./lib/asoParse.cjs');
const { buildAppInfoNames, parseNameSections, keywordOverlaps } = require('./lib/appInfoParse.cjs');
const { SLOTS, SHOTS_PER_SLOT, REPO_ROOT, defaultMediaDir, pngSize, listShots } = require('./lib/storeMedia.cjs');

const DOC = path.join(REPO_ROOT, 'docs/V4-MAGAZA-GONDERIM.md');
const DOC_NAMES = path.join(REPO_ROOT, 'docs/BLUMA-3.0.0-MAGAZA-METINLERI.md');
const OUT = path.join(REPO_ROOT, 'fastlane');
const FILES = {
  keywords: 'keywords.txt',
  promotionalText: 'promotional_text.txt',
  description: 'description.txt',
  releaseNotes: 'release_notes.txt',
  name: 'name.txt',
  subtitle: 'subtitle.txt',
};

function privacyUrl() {
  const src = fs.readFileSync(path.join(REPO_ROOT, 'constants/config.ts'), 'utf8');
  const m = /PRIVACY_POLICY_URL\s*=\s*'([^']+)'/.exec(src);
  if (!m) throw new Error('constants/config.ts içinde PRIVACY_POLICY_URL yok');
  return m[1];
}

const shotName = (slot, file) => `${slot.prefix}_${file}`;

function build(locales, mediaDir) {
  for (const sub of ['metadata', 'screenshots']) fs.rmSync(path.join(OUT, sub), { recursive: true, force: true });
  for (const loc of locales) {
    const metaDir = path.join(OUT, 'metadata', loc.asc);
    fs.mkdirSync(metaDir, { recursive: true });
    for (const [key, v] of Object.entries(loc.fields)) fs.writeFileSync(path.join(metaDir, FILES[key]), v.text);
    if (loc.asc === 'en-GB') fs.writeFileSync(path.join(metaDir, 'privacy_url.txt'), privacyUrl());

    const shotDir = path.join(OUT, 'screenshots', loc.asc);
    fs.mkdirSync(shotDir, { recursive: true });
    for (const slot of SLOTS) {
      const src = path.join(mediaDir, slot.dir, loc.media);
      const files = listShots(src);
      if (files.length !== SHOTS_PER_SLOT) throw new Error(`${src}: ${files.length} görsel (8 bekleniyor)`);
      for (const f of files) {
        fs.copyFileSync(path.join(src, f), path.join(shotDir, shotName(slot, f)), fs.constants.COPYFILE_FICLONE);
      }
    }
  }
  console.log(`Yazıldı: ${path.relative(REPO_ROOT, OUT)}/metadata ve /screenshots (${locales.length} dil)\n`);
}

// Bir dilin görsellerini doğrular: sayı, boyut, en-US ile byte eşitliği (tr hariç)
function checkShots(loc) {
  const dir = path.join(OUT, 'screenshots', loc.asc);
  const all = fs.existsSync(dir) ? fs.readdirSync(dir).sort() : [];
  const problems = [];
  const counts = SLOTS.map((slot) => {
    const mine = all.filter((f) => f.startsWith(`${slot.prefix}_`));
    for (const f of mine) {
      const s = pngSize(path.join(dir, f));
      if (s.width !== slot.width || s.height !== slot.height) problems.push(`${f} ${s.width}x${s.height}`);
    }
    return mine.length;
  });
  let sameAsEn = '-';
  if (loc.asc !== 'tr') {
    const enDir = path.join(OUT, 'screenshots', 'en-US');
    const diff = all.filter((f) => {
      const en = path.join(enDir, f);
      return !fs.existsSync(en) || !fs.readFileSync(en).equals(fs.readFileSync(path.join(dir, f)));
    });
    sameAsEn = diff.length ? `HAYIR (${diff.length})` : 'evet';
    if (diff.length) problems.push(`en-US'den farklı: ${diff.join(', ')}`);
  }
  if (all.length !== counts.reduce((a, b) => a + b, 0)) problems.push('tanınmayan dosya var');
  counts.forEach((c) => c !== SHOTS_PER_SLOT && problems.push(`yuvada ${c} görsel`));
  return { counts, sameAsEn, problems };
}

// Diskteki metin dosyalarını okuyup sınırları ve belgeyle aynılığı kontrol eder
function checkTexts(loc) {
  const dir = path.join(OUT, 'metadata', loc.asc);
  const problems = [];
  const onDisk = {};
  for (const [key, v] of Object.entries(loc.fields)) {
    const file = path.join(dir, FILES[key]);
    const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    if (text !== v.text) problems.push(`${FILES[key]} belgeyle aynı değil`);
    onDisk[key] = { text };
  }
  const limits = checkLimits(onDisk);
  limits.filter((l) => !l.ok).forEach((l) => problems.push(`${l.field} ${l.length}>${l.limit}`));
  const extra = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => !Object.values(FILES).includes(f)) : [];
  const expectedExtra = loc.asc === 'en-GB' ? ['privacy_url.txt'] : [];
  if (extra.join() !== expectedExtra.join()) problems.push(`beklenmeyen dosyalar: ${extra.join(', ') || 'yok'}`);
  if (loc.asc === 'tr' && ['name.txt', 'subtitle.txt'].some((f) => fs.existsSync(path.join(dir, f)))) {
    problems.push('tr name/subtitle yazılmamalı');
  }
  if (loc.asc !== 'tr' && !loc.fields.name) problems.push('name/subtitle eksik');
  return { limits: Object.fromEntries(limits.map((l) => [l.field, l.length])), problems, onDisk };
}

function check(locales, trName) {
  const cols = ['keywords', 'promotionalText', 'description', 'releaseNotes', 'name', 'subtitle'];
  const head = ['dil', 'kw/100', 'promo/170', 'desc/4000', 'notes/4000', 'ad/30', 'alt/30', '6.9', '6.3', 'en-US=', 'kw∩ad', 'durum'];
  const rows = locales.map((loc) => {
    const t = checkTexts(loc);
    const s = checkShots(loc);
    const problems = [...t.problems, ...s.problems];
    const nm = loc.fields.name ? { name: loc.fields.name.text, subtitle: loc.fields.subtitle.text } : trName;
    const overlaps = keywordOverlaps(t.onDisk.keywords.text, nm.name, nm.subtitle, loc.asc.split('-')[0]);
    return {
      cells: [loc.asc, ...cols.map((c) => (t.limits[c] === undefined ? '-' : String(t.limits[c]))),
        ...s.counts.map(String), s.sameAsEn, String(overlaps.length), problems.length ? 'HATA' : 'OK'],
      problems,
      overlaps,
    };
  });
  const widths = head.map((h, i) => Math.max(h.length, ...rows.map((r) => r.cells[i].length)));
  const fmt = (cells) => cells.map((c, i) => c.padEnd(widths[i])).join('  ');
  console.log(fmt(head));
  console.log(widths.map((w) => '-'.repeat(w)).join('  '));
  rows.forEach((r) => console.log(fmt(r.cells)));
  const bad = rows.filter((r) => r.problems.length);
  for (const r of bad) console.log(`\n${r.cells[0]}: ${r.problems.join('; ')}`);
  const overlapping = rows.filter((r) => r.overlaps.length);
  if (overlapping.length) {
    console.log('\nUYARI · keyword ile Name/Subtitle arasında ortak kelime (karar Samet\'in, başarısızlık sayılmaz):');
    for (const r of overlapping) {
      console.log(`  ${r.cells[0]}: ${r.overlaps.map((o) => (o.keyword === o.word ? o.word : `${o.keyword} (${o.word})`)).join(', ')}`);
    }
  } else {
    console.log('\nkw∩ad: hiçbir dilde keyword ile Name/Subtitle ortak kelime yok.');
  }
  const stray = fs.existsSync(path.join(OUT, 'metadata')) ? fs.readdirSync(path.join(OUT, 'metadata')) : [];
  const outside = stray.filter((d) => !locales.some((l) => l.asc === d));
  if (outside.length) {
    console.log(`\n✗ Listemiz dışında klasör var (deliver'a gitmemeli): ${outside.join(', ')}`);
    return false;
  }
  console.log('zh-Hans ve listemiz dışındaki diller: dokunulmaz (klasör yok).');
  console.log(`\nSınırlar: ${Object.entries(LIMITS).map(([k, v]) => `${k} ≤${v}`).join(', ')}`);
  console.log(bad.length ? `\n✗ ${bad.length} dilde sorun var.` : `\n✓ ${rows.length} dil hazır.`);
  return bad.length === 0;
}

function main() {
  const namesMd = fs.readFileSync(DOC_NAMES, 'utf8');
  const locales = buildStoreTexts(fs.readFileSync(DOC, 'utf8'), buildAppInfoNames(namesMd));
  // tr'nin adı yalnız çakışma kontrolü için okunur, yazılmaz
  const turkish = Object.entries(parseNameSections(namesMd)).find(([k]) => k.startsWith('Turkish'));
  if (!turkish) throw new Error('3.0.0 belgesinde Turkish bölümü yok');
  const trName = { name: turkish[1].name.text, subtitle: turkish[1].subtitle.text };
  if (!process.argv.includes('--check')) {
    const mediaDir = defaultMediaDir();
    console.log(`Görsel kaynağı: ${mediaDir}`);
    build(locales, mediaDir);
  }
  process.exit(check(locales, trName) ? 0 : 1);
}

main();
