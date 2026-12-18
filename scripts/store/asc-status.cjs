#!/usr/bin/env node
// App Store Connect'te 4.0.0'ın bugünkü durumu. YALNIZ OKUR, hiçbir şeyi değiştirmez.
//   node scripts/store/asc-status.cjs
// Gösterir: 13 dilin hangileri açık (sürüm + App Information), dil başına iPhone/iPad
// görsel setleri, önizleme videoları, en-US gizlilik URL'si.
const { createClient, findVersion } = require('./lib/ascClient.cjs');
const { LOCALES } = require('./lib/asoParse.cjs');
const { screenshotSets, previewSets, isIphoneAppSet, isIpadSet, summarize, untouchedLocales } = require('./lib/ascSets.cjs');

const VERSION = '4.0.0';

async function appInfoLocalizations(api, appId) {
  const infos = (await api.getAll(`/v1/apps/${appId}/appInfos`)).data;
  const live = new Set(['READY_FOR_DISTRIBUTION', 'READY_FOR_SALE']);
  const info = infos.find((i) => !live.has(i.attributes.state || i.attributes.appStoreState)) || infos[0];
  const locs = (await api.getAll(`/v1/appInfos/${info.id}/appInfoLocalizations?limit=50`)).data;
  return Object.fromEntries(locs.map((l) => [l.attributes.locale, l.attributes]));
}

async function main() {
  const api = createClient();
  const { app, version, byLocale } = await findVersion(api, VERSION);
  const infoLocs = await appInfoLocalizations(api, app.id);
  const a = version.attributes;
  console.log(`Uygulama ${app.attributes.name} (${app.id}) · iOS ${VERSION}: ${a.appVersionState || a.appStoreState}\n`);

  const rows = [['dil', 'sürüm', 'ad (App Info)', 'alt başlık', 'iPhone görsel', 'iPad görsel', 'önizleme']];
  let ipadTotal = 0;
  for (const loc of LOCALES) {
    const v = byLocale[loc.asc];
    const info = infoLocs[loc.asc];
    if (!v) {
      rows.push([loc.asc, 'YOK', info ? info.name : 'YOK', info ? info.subtitle || '-' : 'YOK', '-', '-', '-']);
      continue;
    }
    const sets = await screenshotSets(api, v.id);
    const previews = await previewSets(api, v.id);
    const ipad = sets.filter((s) => isIpadSet(s.type));
    ipadTotal += ipad.reduce((n, s) => n + s.count, 0);
    rows.push([
      loc.asc,
      'var',
      info ? info.name : 'YOK',
      info ? info.subtitle || '-' : 'YOK',
      summarize(sets.filter((s) => isIphoneAppSet(s.type))),
      summarize(ipad),
      previews.map((p) => `${p.type}:${p.previews.length}`).join(' ') || '-',
    ]);
  }
  const widths = rows[0].map((_, i) => Math.max(...rows.map((r) => String(r[i]).length)));
  rows.forEach((r, i) => {
    console.log(r.map((c, j) => String(c).padEnd(widths[j])).join('  '));
    if (i === 0) console.log(widths.map((w) => '-'.repeat(w)).join('  '));
  });

  const missing = LOCALES.filter((l) => !byLocale[l.asc]).map((l) => l.asc);
  const extra = untouchedLocales(byLocale, LOCALES);
  console.log(`\nSürümde olmayan (deliver oluşturacak): ${missing.join(', ') || 'yok'}`);
  console.log(`App Information'da adı olmayan: ${LOCALES.filter((l) => !infoLocs[l.asc]).map((l) => l.asc).join(', ') || 'yok'}`);
  const trName = (infoLocs.tr || {}).name;
  const trNamed = LOCALES.filter((l) => l.asc !== 'tr' && trName && (infoLocs[l.asc] || {}).name === trName);
  console.log(`Türkçe adla duran (deliver yerel adla değiştirir): ${trNamed.map((l) => l.asc).join(', ') || 'yok'}`);
  console.log(`Listemiz dışında açık diller (dokunulmaz): ${extra.join(', ') || 'yok'}`);
  console.log(`iPad görseli toplam: ${ipadTotal} (clear-iphone-screenshots bunlara dokunmaz)`);
  console.log(`en-US gizlilik URL'si: ${(infoLocs['en-US'] || {}).privacyPolicyUrl || '-'}`);
}

main().catch((e) => {
  console.error(`✗ ${e.message}`);
  process.exit(1);
});
