const assert = require('node:assert/strict');
const { basename } = require('node:path');

function assertGroup(updates, { group, branch, platform = 'all' }) {
  assert.ok(Array.isArray(updates) && updates.length > 0, 'Güncelleme grubu bulunamadı.');
  const selected = updates.filter(update => platform === 'all' || update.platform === platform);
  const platforms = platform === 'all' ? ['ios', 'android'] : [platform];
  for (const target of platforms) {
    assert.equal(selected.filter(update => update.platform === target).length, 1,
      `${target} güncellemesi eksik veya tekrarlı.`);
  }
  for (const update of selected) {
    assert.equal(update.group, group, 'Platform güncellemesi yerine grup UUID kullanın.');
    assert.equal(update.branch, branch, `Kaynak dal ${branch} olmalı.`);
    assert.ok(update.runtimeVersion, 'Runtime bilgisi eksik.');
    assert.ok(!update.isRollBackToEmbedded, 'Bu işlem normal bir güncelleme grubu gerektirir.');
  }
  return selected;
}

function assertBuild(builds, update) {
  assert.ok(Array.isArray(builds) && builds.some(build =>
    build.status === 'FINISHED'
    && build.platform?.toLowerCase() === update.platform
    && build.updateChannel?.name === 'production'
    && build.runtime?.version === update.runtimeVersion),
  `${update.platform} / ${update.runtimeVersion} için bitmiş production build yok. Önce native build gerekir.`);
}

/**
 * Mağazadaki build'ler: platform başına liste (3.0.1 ve 3.0.2 aynı anda yaşar).
 * Eski biçim (tek nesne) tek elemanlı listeye çevrilir.
 */
function storeEntries(store, platform) {
  const value = store?.[platform];
  if (Array.isArray(value)) return value;
  return value ? [value] : [];
}

/**
 * Yüklenecek paketin runtime'ı mağazadaki build'lerden BİRİNİNKİYLE aynı olmalı.
 * Eşleşen kaydı döner: yayın hangi mağaza build'ine ineceğini yazsın.
 */
function assertStoreRuntime(platform, runtime, store) {
  const entries = storeEntries(store, platform);
  assert.ok(entries.length > 0, `${platform} için mağaza runtime kaydı yok (scripts/ota/store-runtimes.json).`);
  const match = entries.find(entry => entry.runtime === runtime);
  assert.ok(match,
    `${platform} runtime ${runtime} mağazadaki hiçbir build'le (${entries.map(e => `${e.build}: ${e.runtime}`).join(', ')}) `
    + 'uyuşmuyor; bu paket kimseye inmez. Fark: .ota/fingerprint-' + platform + '.json ile scripts/ota/fingerprints/'
    + platform + '-<build>.json. Native değişiklik varsa yeni build alıp `node scripts/ota/release.cjs record-build` çalıştırın.');
  return match;
}

/** `--pin-store-runtime 3.0.1`: sabitlenecek mağaza build'i sürüm adıyla seçilir ("3.0.1" ya da "3.0.1 (29)"). */
function selectStoreEntry(platform, store, version) {
  assert.ok(version?.trim(), '--pin-store-runtime için mağaza sürümü gerekli, örn. --pin-store-runtime 3.0.1');
  const matches = storeEntries(store, platform).filter(entry =>
    entry.build === version || entry.build?.startsWith(`${version} `));
  assert.equal(matches.length, 1, `${platform}: mağaza kaydında "${version}" için tek bir build bulunmalı (bulunan: ${matches.length}).`);
  return matches[0];
}

/** Aynı build adı yeniden kaydedilirse günceller, değilse ekler. */
function upsertStoreEntry(store, platform, entry) {
  const rest = storeEntries(store, platform).filter(existing => existing.build !== entry.build);
  return { ...store, [platform]: [...rest, entry] };
}

function assertChannel(channel, name) {
  assert.equal(channel.name, name);
  assert.ok(!channel.isPaused, `${name} kanalı duraklatılmış.`);
  const mapping = JSON.parse(channel.branchMapping);
  assert.equal(mapping.data.length, 1, 'Dal bazlı rollout açık; önce kapatın.');
  assert.equal(mapping.data[0].branchMappingLogic, 'true');
  assert.ok(channel.updateBranches.some(branch =>
    branch.id === mapping.data[0].branchId && branch.name === name),
  `${name} kanalı aynı adlı dala bağlı olmalı.`);
}

const AUDIO = /\.(wav|mp3|m4a|aac|caf|aiff?|ogg|flac)$/i;

/**
 * Pin kaçış kapağı için native girdi değişiklikleri. `assets/` altındaki SES
 * dosyası native yapılandırmada (app.json, app.config, plugin ayarları,
 * çözülmüş Expo yapılandırması) adıyla hiç geçmiyorsa yalnız JS'ten
 * `require` edilir ve OTA paketine girer: binary'yi etkilemez, listeden düşer.
 * Adı geçen ses (ör. expo-notifications "sounds") ve her görsel native kalır.
 * Ad eşleşmesi kasten geniş: yol hangi biçimde yazılırsa yazılsın yakalanır.
 */
function nativeInputChanges(changed, nativeConfigText) {
  return changed.filter(file =>
    !(file.startsWith('assets/') && AUDIO.test(file) && !nativeConfigText.includes(basename(file))));
}

module.exports = { assertGroup, assertBuild, assertChannel, assertStoreRuntime, nativeInputChanges,
  selectStoreEntry, storeEntries, upsertStoreEntry };
