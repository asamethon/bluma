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

/** Yüklenecek paketin runtime'ı mağazadaki build'inkiyle aynı olmalı. */
function assertStoreRuntime(platform, runtime, store) {
  const entry = store?.[platform];
  assert.ok(entry?.runtime, `${platform} için mağaza runtime kaydı yok (scripts/ota/store-runtimes.json).`);
  assert.equal(runtime, entry.runtime,
    `${platform} runtime ${runtime} mağazadaki ${entry.build} build'iyle (${entry.runtime}) uyuşmuyor; `
    + 'bu paket kimseye inmez. Fark: .ota/fingerprint-' + platform + '.json ile scripts/ota/fingerprints/'
    + platform + '.json. Native değişiklik varsa yeni build alıp `yarn ota:record-build` çalıştırın.');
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

module.exports = { assertGroup, assertBuild, assertChannel, assertPreviewRuntime, assertStoreRuntime };
