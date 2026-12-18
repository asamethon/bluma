#!/usr/bin/env node
// 4.0.0 önizleme videoları (App Store Connect API). 13 dilin her birinde 6.9" (IPHONE_67) seti.
//   node scripts/store/upload-previews.cjs --dry   → hiçbir şey değiştirmeden planı listeler
//   node scripts/store/upload-previews.cjs         → yükler
// tr → tr videosu, diğer 12 dil → en-US videosu. Poster karesi 00:00:02:00.
// Güvenli sıra: yeni video önce yüklenir; COMPLETE olursa eskiler silinir, FAILED olursa eskiler
// kalır ve başarısız yükleme silinir. Sette zaten 3 video varsa (Apple sınırı) önce eskiler silinir.
const fs = require('fs');
const path = require('path');
const { createClient, findVersion, runUploadOperations, md5, sleep } = require('./lib/ascClient.cjs');
const { LOCALES } = require('./lib/asoParse.cjs');
const { previewSets } = require('./lib/ascSets.cjs');
const { PREVIEW, defaultMediaDir, previewFile } = require('./lib/storeMedia.cjs');

const VERSION = '4.0.0';
const PREVIEW_TYPE = 'IPHONE_67'; // appPreviewSets.previewType (görsellerdeki APP_IPHONE_67'nin karşılığı)
const DRY = process.argv.includes('--dry');
const WAIT_MS = 20 * 60 * 1000;

const mb = (n) => `${(n / 1048576).toFixed(1)} MB`;
const deliveryState = (p) => (p.attributes.assetDeliveryState || {}).state || '?';

async function ensureSet(api, locId) {
  const found = (await previewSets(api, locId)).find((s) => s.type === PREVIEW_TYPE);
  if (found || DRY) return found;
  const res = await api.request('POST', '/v1/appPreviewSets', {
    data: {
      type: 'appPreviewSets',
      attributes: { previewType: PREVIEW_TYPE },
      relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: locId } } },
    },
  });
  return { id: res.data.id, type: PREVIEW_TYPE, previews: [] };
}

async function upload(api, setId, file) {
  const size = fs.statSync(file).size;
  const created = await api.request('POST', '/v1/appPreviews', {
    data: {
      type: 'appPreviews',
      attributes: { fileName: path.basename(file), fileSize: size, mimeType: 'video/mp4', previewFrameTimeCode: PREVIEW.frameTimeCode },
      relationships: { appPreviewSet: { data: { type: 'appPreviewSets', id: setId } } },
    },
  });
  const id = created.data.id;
  await runUploadOperations(file, created.data.attributes.uploadOperations);
  await api.request('PATCH', `/v1/appPreviews/${id}`, {
    data: {
      type: 'appPreviews',
      id,
      attributes: { uploaded: true, sourceFileChecksum: md5(file), previewFrameTimeCode: PREVIEW.frameTimeCode },
    },
  });
  return id;
}

// assetDeliveryState COMPLETE ya da FAILED olana (veya süre dolana) kadar bekler
async function waitProcessed(api, id, label) {
  const start = Date.now();
  let last = '';
  for (;;) {
    const p = (await api.request('GET', `/v1/appPreviews/${id}`)).data;
    const state = deliveryState(p);
    const video = (p.attributes.videoDeliveryState || {}).state;
    const shown = video ? `${state} / video ${video}` : state;
    if (shown !== last) console.log(`  ${label}: ${shown}`);
    last = shown;
    if (state === 'FAILED' || video === 'FAILED') {
      const errs = (p.attributes.assetDeliveryState.errors || []).map((e) => e.description || e.code).join('; ');
      return { state: 'FAILED', detail: errs };
    }
    if (state === 'COMPLETE' && (!video || video === 'COMPLETE')) return { state: 'COMPLETE' };
    if (Date.now() - start > WAIT_MS) return { state: 'TIMEOUT', detail: `son durum ${shown}` };
    await sleep(10000);
  }
}

async function processLocale(api, loc, v, file) {
  if (!v) return { state: 'ATLANDI', detail: 'sürümde bu dil yok (önce deliver)' };
  const set = await ensureSet(api, v.id);
  const old = set ? set.previews : [];
  const oldNames = old.map((p) => (p.attributes ? p.attributes.fileName : p.id)).join(', ') || 'yok';
  console.log(`${loc.asc}: set ${set ? set.id : 'OLUŞTURULACAK'} · eski: ${oldNames} · yeni: ${path.basename(file)} (${mb(fs.statSync(file).size)})`);
  if (DRY) return { state: 'PLAN', detail: `${old.length} eski silinecek, 1 yüklenecek` };

  const deleteOld = () => Promise.all(old.map((p) => api.request('DELETE', `/v1/appPreviews/${p.id}`)));
  const full = old.length >= 3;
  if (full) await deleteOld();
  const id = await upload(api, set.id, file);
  const result = await waitProcessed(api, id, loc.asc);
  if (result.state === 'COMPLETE' && !full) await deleteOld();
  if (result.state === 'FAILED') await api.request('DELETE', `/v1/appPreviews/${id}`);
  return result;
}

async function main() {
  const mediaDir = defaultMediaDir();
  const files = Object.fromEntries(['tr', 'en-US'].map((m) => [m, previewFile(mediaDir, m)]));
  for (const f of Object.values(files)) if (!fs.existsSync(f)) throw new Error(`Video yok: ${f}`);

  const api = createClient();
  const { version, byLocale } = await findVersion(api, VERSION);
  const vState = version.attributes.appVersionState || version.attributes.appStoreState;
  console.log(`iOS ${VERSION} (${vState}) · ${DRY ? 'KURU ÇALIŞMA, hiçbir şey değişmez' : 'YÜKLENİYOR'} · poster ${PREVIEW.frameTimeCode}\n`);

  const results = [];
  for (const loc of LOCALES) {
    try {
      results.push({ loc: loc.asc, media: loc.media, ...(await processLocale(api, loc, byLocale[loc.asc], files[loc.media])) });
    } catch (e) {
      results.push({ loc: loc.asc, media: loc.media, state: 'FAILED', detail: e.message });
    }
  }

  console.log('\ndil      video  durum     ayrıntı');
  console.log('-------  -----  --------  -------');
  for (const r of results) console.log(`${r.loc.padEnd(7)}  ${r.media.padEnd(5)}  ${r.state.padEnd(8)}  ${r.detail || ''}`);
  // Kuru çalışmada eksik dil beklenir (deliver henüz oluşturmamış olabilir)
  const ok = DRY ? ['PLAN', 'ATLANDI'] : ['COMPLETE'];
  const bad = results.filter((r) => !ok.includes(r.state));
  if (bad.length) process.exit(1);
}

main().catch((e) => {
  console.error(`✗ ${e.message}`);
  process.exit(1);
});
