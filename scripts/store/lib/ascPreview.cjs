// Önizleme videosu: set bul/oluştur, yükle (upload operations), işlenmeyi bekle.
const fs = require('fs');
const path = require('path');
const { runUploadOperations, md5, sleep } = require('./ascClient.cjs');
const { previewSets } = require('./ascSets.cjs');

const WAIT_MS = 20 * 60 * 1000;

async function findSet(api, locId, previewType) {
  return (await previewSets(api, locId)).find((s) => s.type === previewType);
}

async function createSet(api, locId, previewType) {
  const res = await api.request('POST', '/v1/appPreviewSets', {
    data: {
      type: 'appPreviewSets',
      attributes: { previewType },
      relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: locId } } },
    },
  });
  return { id: res.data.id, type: previewType, previews: [] };
}

async function uploadPreview(api, setId, file, frameTimeCode) {
  const size = fs.statSync(file).size;
  const created = await api.request('POST', '/v1/appPreviews', {
    data: {
      type: 'appPreviews',
      attributes: { fileName: path.basename(file), fileSize: size, mimeType: 'video/mp4', previewFrameTimeCode: frameTimeCode },
      relationships: { appPreviewSet: { data: { type: 'appPreviewSets', id: setId } } },
    },
  });
  const id = created.data.id;
  await runUploadOperations(file, created.data.attributes.uploadOperations);
  await api.request('PATCH', `/v1/appPreviews/${id}`, {
    data: { type: 'appPreviews', id, attributes: { uploaded: true, sourceFileChecksum: md5(file), previewFrameTimeCode: frameTimeCode } },
  });
  return id;
}

// assetDeliveryState COMPLETE ya da FAILED olana (veya süre dolana) kadar bekler.
// COMPLETE = Apple videoyu bu yuva için kabul etti; ayrıntıya poster boyutu yazılır.
async function waitProcessed(api, id, label) {
  const start = Date.now();
  let last = '';
  for (;;) {
    const a = (await api.request('GET', `/v1/appPreviews/${id}`)).data.attributes;
    const state = (a.assetDeliveryState || {}).state || '?';
    const video = (a.videoDeliveryState || {}).state;
    const shown = video ? `${state} / video ${video}` : state;
    if (shown !== last) console.log(`  ${label}: ${shown}`);
    last = shown;
    if (state === 'FAILED' || video === 'FAILED') {
      const errs = [...((a.assetDeliveryState || {}).errors || []), ...((a.videoDeliveryState || {}).errors || [])];
      return { state: 'FAILED', detail: errs.map((e) => `${e.code || ''} ${e.description || ''}`.trim()).join('; ') || 'gerekçe yok' };
    }
    if (state === 'COMPLETE' && (!video || video === 'COMPLETE')) {
      const img = a.previewImage;
      return { state: 'COMPLETE', detail: img ? `kabul, poster ${img.width}×${img.height}` : 'kabul' };
    }
    if (Date.now() - start > WAIT_MS) return { state: 'TIMEOUT', detail: `son durum ${shown}` };
    await sleep(10000);
  }
}

module.exports = { findSet, createSet, uploadPreview, waitProcessed };
