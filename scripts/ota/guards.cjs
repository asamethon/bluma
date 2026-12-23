const assert = require('node:assert/strict');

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
 * Mağazadaki build'ler: platform başına liste. Güncellemeyen kullanıcılar eski
 * binary'de kaldığı için birden çok mağaza build'i aynı anda yaşar (3.0.1 ve
 * 4.0.0). Eski biçim (tek nesne) tek elemanlı listeye çevrilir.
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

/** Mağaza build'i sürüm adıyla seçilir ("4.0.0" ya da "4.0.0 (32)"); tam bir eşleşme şart. */
function selectStoreEntry(platform, store, version) {
  assert.ok(version?.trim(), 'Mağaza sürümü gerekli, örn. --pin-store-runtime 4.0.0 / --store-build 4.0.0');
  const matches = storeEntries(store, platform).filter(entry =>
    entry.build === version || entry.build?.startsWith(`${version} `));
  assert.equal(matches.length, 1, `${platform}: mağaza kaydında "${version}" için tek bir build bulunmalı (bulunan: ${matches.length}).`);
  return matches[0];
}

/** Aynı build adı yeniden kaydedilirse günceller, değilse ekler (eski build'lerin kaydı silinmez). */
function upsertStoreEntry(store, platform, entry) {
  const rest = storeEntries(store, platform).filter(existing => existing.build !== entry.build);
  return { ...store, [platform]: [...rest, entry] };
}

/**
 * `--store-build 4.0.0`: promote / rollout / rollback yalnız o mağaza build'inin
 * runtime'ını taşıyan grupta çalışır. 3.0.1 grubunun UUID'si yanlışlıkla v4
 * komutuna verilirse (ya da tersi) EAS'a hiçbir istek gitmeden durur.
 */
function assertGroupStoreBuild(updates, store, version) {
  for (const update of updates) {
    const entry = selectStoreEntry(update.platform, store, version);
    assert.equal(update.runtimeVersion, entry.runtime,
      `${update.platform} güncellemesinin runtime'ı ${update.runtimeVersion}, ${entry.build} build'i ${entry.runtime}. `
      + 'Bu grup başka bir mağaza build\'ine ait.');
  }
}

/** `record-build --runtime <hash>`: hesaplanan runtime, EAS'ın build için gösterdiğiyle aynı olmalı. */
function assertExpectedRuntime(platform, runtime, expected) {
  if (expected === undefined) return;
  assert.ok(/^[0-9a-f]{8,40}$/i.test(expected), '--runtime en az 8 haneli onaltılık runtime olmalı.');
  assert.ok(runtime.startsWith(expected.toLowerCase()),
    `${platform}: bu commit'in runtime'ı ${runtime}, build'inki ${expected}. Build'in commit'inde, temiz kurulumla çalıştırın.`);
}

/**
 * Preview paketi telefondaki bir preview build'ine inmeli. Yalnız `preview`
 * profili sayılır: aynı kanala giden simülatör build'i telefonu temsil etmez.
 * 7 Aralık 2026'da paket bb924a30'a gitti, telefon 705b15b'deydi; fark
 * yayından sonra görüldü.
 *
 * Aynı kanalda farklı runtime'lı preview build'leri birlikte yaşayabilir (SDK
 * yükseltmesi ayrı daldan denenirken eski build telefonlarda kalır). Bu yüzden
 * yalnız en yeni build'e değil, runtime'ı tutan en yeni build'e bakılır.
 */
function assertPreviewRuntime(platform, runtime, builds) {
  const finished = (Array.isArray(builds) ? builds : []).filter(build =>
    build.status === 'FINISHED' && build.buildProfile === 'preview'
    && build.platform?.toLowerCase() === platform);
  const hint = 'Native değişiklik bilerek yapıldıysa yeni preview build alın ya da '
    + '`--new-runtime` ile yayınlayın (paket yalnız o runtime\'ı taşıyan build\'lere iner). Fark: '
    + `.ota/fingerprint-${platform}.json ile \`npx expo-updates fingerprint:generate\` (build commit'inde).`;
  const latest = finished[0];
  assert.ok(latest?.runtime?.version, `${platform} için bitmiş preview build'i yok. ${hint}`);
  const match = finished.find(build => build.runtime?.version === runtime);
  assert.ok(match,
    `${platform}: yayınlanacak runtime ${runtime}, hiçbir preview build'iyle tutmuyor; son build `
    + `(${latest.id ?? '?'}, ${latest.gitCommitHash?.slice(0, 7) ?? '?'}, ${latest.completedAt ?? '?'}) `
    + `${latest.runtime.version}. Bu paket telefona inmez. ${hint}`);
  return match;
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

module.exports = { assertGroup, assertBuild, assertChannel, assertExpectedRuntime, assertGroupStoreBuild,
  assertPreviewRuntime, assertStoreRuntime, selectStoreEntry, storeEntries, upsertStoreEntry };
