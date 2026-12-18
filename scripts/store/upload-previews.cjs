#!/usr/bin/env node
// 4.0.0 önizleme videoları (App Store Connect API). 13 dilin her birinde iki yuva:
// IPHONE_67 (6.9") ve IPHONE_61 (6.1"), ikisine aynı video. zh-Hans gibi listemiz dışındaki
// dillere dokunulmaz.
//   node scripts/store/upload-previews.cjs --dry   → hiçbir şey değiştirmeden planı listeler
//   node scripts/store/upload-previews.cjs         → yükler
// tr → tr videosu, diğer 12 dil → en-US videosu. Poster karesi 00:00:02:00.
// Her yuvada önce eski önizleme silinir, sonra yenisi yüklenir ve işlenmesi beklenir.
// 6.1 yuvasında 886×1920 reddedilirse (6.9 aynı dilde kabul edilmişken) o dilde 61 REDDEDİLDİ
// olur; sonraki dillerde 61'e dokunulmaz (eski videoları silinmez).
const fs = require('fs');
const path = require('path');
const { createClient, findVersion } = require('./lib/ascClient.cjs');
const { LOCALES } = require('./lib/asoParse.cjs');
const { printUntouched } = require('./lib/ascSets.cjs');
const { findSet, createSet, uploadPreview, waitProcessed } = require('./lib/ascPreview.cjs');
const { PREVIEW, defaultMediaDir, previewFile } = require('./lib/storeMedia.cjs');

const VERSION = '4.0.0';
const SLOTS = [
  { key: '67', type: 'IPHONE_67' },
  { key: '61', type: 'IPHONE_61' },
];
const DRY = process.argv.includes('--dry');
const mb = (n) => `${(n / 1048576).toFixed(1)} MB`;
const run = { reject61From: null }; // 61'i reddeden ilk dil

// Bir yuva: eskiyi sil, yeniyi yükle. Bekleme çağırana kalır. { id } ya da { result }
async function startSlot(api, loc, locId, slot, file) {
  if (slot.key === '61' && run.reject61From) {
    return { result: { state: 'ATLANDI', detail: `61, ${run.reject61From} dilinde reddedildi; dokunulmadı` } };
  }
  const set = await findSet(api, locId, slot.type);
  const old = set ? set.previews : [];
  const oldNames = old.map((p) => (p.attributes ? p.attributes.fileName : p.id)).join(', ') || 'yok';
  console.log(`${loc.asc.padEnd(8)} ${slot.key}: set ${set ? set.id : 'OLUŞTURULACAK'} · silinecek eski: ${oldNames} · yeni: ${path.basename(file)} (${mb(fs.statSync(file).size)})`);
  if (DRY) return { result: { state: 'PLAN', detail: `${old.length} eski silinecek, 1 yüklenecek` } };
  for (const p of old) await api.request('DELETE', `/v1/appPreviews/${p.id}`);
  try {
    const target = set || (await createSet(api, locId, slot.type));
    return { id: await uploadPreview(api, target.id, file, PREVIEW.frameTimeCode) };
  } catch (e) {
    return { result: { state: 'FAILED', detail: e.message } };
  }
}

async function processLocale(api, loc, v, file) {
  if (!v) {
    const skip = { state: 'ATLANDI', detail: 'sürümde bu dil yok' };
    return { 67: skip, 61: skip };
  }
  const started = {};
  for (const slot of SLOTS) started[slot.key] = await startSlot(api, loc, v.id, slot, file);
  const out = {};
  await Promise.all(
    SLOTS.map(async (slot) => {
      const s = started[slot.key];
      out[slot.key] = s.result || (await waitProcessed(api, s.id, `${loc.asc} ${slot.key}`));
      if (s.id && out[slot.key].state === 'FAILED') await api.request('DELETE', `/v1/appPreviews/${s.id}`);
    })
  );
  // Aynı video 67'de kabul, 61'de ret → yuvaya özgü ret
  if (out[61].state === 'FAILED' && out[67].state === 'COMPLETE') {
    out[61] = { state: 'REDDEDİLDİ', detail: out[61].detail };
    run.reject61From = loc.asc;
  }
  return out;
}

async function main() {
  const mediaDir = defaultMediaDir();
  const files = Object.fromEntries(['tr', 'en-US'].map((m) => [m, previewFile(mediaDir, m)]));
  for (const f of Object.values(files)) if (!fs.existsSync(f)) throw new Error(`Video yok: ${f}`);

  const api = createClient();
  const { version, byLocale } = await findVersion(api, VERSION);
  const vState = version.attributes.appVersionState || version.attributes.appStoreState;
  console.log(`iOS ${VERSION} (${vState}) · ${DRY ? 'KURU ÇALIŞMA, hiçbir şey değişmez' : 'YÜKLENİYOR'} · yuvalar 67 + 61 · poster ${PREVIEW.frameTimeCode}\n`);

  const results = [];
  for (const loc of LOCALES) {
    let r;
    try {
      r = await processLocale(api, loc, byLocale[loc.asc], files[loc.media]);
    } catch (e) {
      r = { 67: { state: 'FAILED', detail: e.message }, 61: { state: 'FAILED', detail: e.message } };
    }
    results.push({ loc: loc.asc, media: loc.media, ...r });
  }
  printUntouched(byLocale, LOCALES);

  console.log('\ndil      video  67          61          ayrıntı');
  console.log('-------  -----  ----------  ----------  -------');
  for (const r of results) {
    const detail = [r[67].detail && `67: ${r[67].detail}`, r[61].detail && `61: ${r[61].detail}`].filter(Boolean).join(' · ');
    console.log(`${r.loc.padEnd(7)}  ${r.media.padEnd(5)}  ${r[67].state.padEnd(10)}  ${r[61].state.padEnd(10)}  ${detail}`);
  }
  if (run.reject61From) console.log(`\n⚠ 6.1 yuvası 886×1920'yi reddetti (ilk: ${run.reject61From}); sonraki dillerde 61 atlandı.`);

  // Kuru çalışmada eksik dil beklenir; gerçek çalışmada 67 her dilde COMPLETE olmalı, 61 ret/atlama raporlanır
  const ok67 = DRY ? ['PLAN', 'ATLANDI'] : ['COMPLETE'];
  const ok61 = DRY ? ['PLAN', 'ATLANDI'] : ['COMPLETE', 'REDDEDİLDİ', 'ATLANDI'];
  if (results.some((r) => !ok67.includes(r[67].state) || !ok61.includes(r[61].state))) process.exit(1);
}

main().catch((e) => {
  console.error(`✗ ${e.message}`);
  process.exit(1);
});
