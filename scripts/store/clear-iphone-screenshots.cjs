#!/usr/bin/env node
// 4.0.0'da 13 dilin YALNIZ iPhone uygulama görsel setlerini (APP_IPHONE_*) siler.
// iPad, iMessage ve önizleme videolarına dokunmaz. deliver bu yüzden overwrite_screenshots
// kapalı çalışır (açık olsaydı aynı dildeki iPad görsellerini de silerdi; supportsTablet: true).
//   node scripts/store/clear-iphone-screenshots.cjs --dry   → yalnız listeler
//   node scripts/store/clear-iphone-screenshots.cjs         → siler
const { createClient, findVersion } = require('./lib/ascClient.cjs');
const { LOCALES } = require('./lib/asoParse.cjs');
const { screenshotSets, isIphoneAppSet, summarize, printUntouched } = require('./lib/ascSets.cjs');

const VERSION = '4.0.0';
const DRY = process.argv.includes('--dry');

async function main() {
  const api = createClient();
  const { version, byLocale } = await findVersion(api, VERSION);
  const state = version.attributes.appVersionState || version.attributes.appStoreState;
  console.log(`iOS ${VERSION} (${state}) · ${DRY ? 'KURU ÇALIŞMA, hiçbir şey silinmez' : 'SİLİNİYOR'}\n`);

  let total = 0;
  for (const loc of LOCALES) {
    const v = byLocale[loc.asc];
    if (!v) {
      console.log(`${loc.asc.padEnd(8)} sürümde yok, atlandı (deliver oluşturacak)`);
      continue;
    }
    const sets = await screenshotSets(api, v.id);
    const iphone = sets.filter((s) => isIphoneAppSet(s.type));
    const kept = sets.filter((s) => !isIphoneAppSet(s.type));
    total += iphone.reduce((n, s) => n + s.count, 0);
    console.log(`${loc.asc.padEnd(8)} silinecek: ${summarize(iphone).padEnd(32)} kalacak: ${summarize(kept)}`);
    if (DRY) continue;
    for (const s of iphone) await api.request('DELETE', `/v1/appScreenshotSets/${s.id}`);
  }
  printUntouched(byLocale, LOCALES);
  console.log(`\n${DRY ? 'Silinecek' : 'Silinen'} iPhone görseli: ${total}`);
  if (DRY) console.log('Gerçekten silmek için --dry olmadan çalıştır.');
}

main().catch((e) => {
  console.error(`✗ ${e.message}`);
  process.exit(1);
});
