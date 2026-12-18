// Bir sürüm yerelleştirmesinin görsel ve önizleme setleri (yalnız okuma).

// iPhone uygulama görselleri: APP_IPHONE_67, APP_IPHONE_61, APP_IPHONE_65 ...
// iPad (APP_IPAD_*), iMessage, Watch, TV, Mac setlerine dokunulmaz.
const isIphoneAppSet = (type) => /^APP_IPHONE_/.test(type);
const isIpadSet = (type) => /IPAD/.test(type);

async function screenshotSets(api, locId) {
  const res = await api.getAll(
    `/v1/appStoreVersionLocalizations/${locId}/appScreenshotSets?include=appScreenshots&limit[appScreenshots]=50`
  );
  return res.data.map((s) => ({
    id: s.id,
    type: s.attributes.screenshotDisplayType,
    count: ((s.relationships.appScreenshots || {}).data || []).length,
  }));
}

async function previewSets(api, locId) {
  const res = await api.getAll(
    `/v1/appStoreVersionLocalizations/${locId}/appPreviewSets?include=appPreviews&limit[appPreviews]=50`
  );
  const byId = Object.fromEntries(res.included.map((p) => [p.id, p]));
  return res.data.map((s) => {
    const ids = ((s.relationships.appPreviews || {}).data || []).map((d) => d.id);
    return { id: s.id, type: s.attributes.previewType, previews: ids.map((id) => byId[id] || { id }) };
  });
}

// "APP_IPHONE_67:8 APP_IPAD_PRO_3GEN_129:5" gibi kısa özet
const summarize = (sets) => sets.map((s) => `${s.type.replace(/^APP_/, '')}:${s.count}`).join(' ') || '-';

// Sürümde açık ama 13 dilimizin dışında olan diller (ör. zh-Hans): hiçbir script dokunmaz
const untouchedLocales = (byLocale, locales) => Object.keys(byLocale).filter((l) => !locales.some((x) => x.asc === l));

function printUntouched(byLocale, locales) {
  for (const l of untouchedLocales(byLocale, locales)) console.log(`${l.padEnd(8)} dokunulmaz (13 dilimizin dışında)`);
}

module.exports = { isIphoneAppSet, isIpadSet, screenshotSets, previewSets, summarize, untouchedLocales, printUntouched };
