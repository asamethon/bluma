const assert = require('node:assert/strict');
const { writeFileSync, mkdirSync } = require('node:fs');
const { parseArgs } = require('node:util');
const { run, eas, easJson } = require('./eas.cjs');
const { assertGroup, assertGroupStoreBuild, assertBuild, assertChannel, storeEntries } = require('./guards.cjs');
const {
  assertMatchesPreview, assertMatchesStore, pinStoreRuntime, readStore, recordBuild,
} = require('./fingerprint.cjs');

const action = process.argv[2];
const { values: options } = parseArgs({
  args: process.argv.slice(3),
  options: {
    ...Object.fromEntries(['channel', 'message', 'group', 'percentage', 'runtime', 'platform', 'build',
      'pin-store-runtime', 'store-build'].map(name => [name, { type: 'string' }])),
    'new-runtime': { type: 'boolean' },
    'dry-run': { type: 'boolean' },
  },
});
const platform = options.platform ?? 'all';
assert.ok(['all', 'ios', 'android'].includes(platform), 'Platform: all, ios veya android.');
const percentage = options.percentage ?? '10';
assert.ok(/^(?:[1-9]|[1-9]\d|100)$/.test(percentage), 'Yüzde 1–100 arası tam sayı olmalı.');
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validateChannel(name) {
  const { currentPage } = easJson(['channel:view', name, '--non-interactive']);
  assertChannel(currentPage, name);
}

function getGroup(branch) {
  assert.ok(uuid.test(options.group ?? ''), '--group ile güncelleme grubu UUID gerekli.');
  const updates = assertGroup(easJson(['update:view', options.group]), {
    group: options.group, branch, platform,
  });
  // İki mağaza runtime'ı (3.0.1 + 4.0.0) aynı production dalında: grup doğru build'in mi?
  if (options['store-build'] !== undefined) assertGroupStoreBuild(updates, readStore(), options['store-build']);
  return updates;
}

// Build'ler yerelde alındığı için EAS'ta kaydı yok: önce mağaza kaydına bakılır.
function validateProductionBuilds(updates) {
  const store = readStore();
  for (const update of updates) {
    if (storeEntries(store, update.platform).some(entry => entry.runtime === update.runtimeVersion)) continue;
    const builds = easJson(['build:list', '--channel', 'production', '--status', 'finished',
      '--runtime-version', update.runtimeVersion, '--platform', update.platform,
      '--limit', '1', '--non-interactive']);
    assertBuild(builds, update);
  }
}

function saveResult(result) {
  mkdirSync('.ota', { recursive: true });
  writeFileSync('.ota/release.json', JSON.stringify({
    action, commit: run('git', ['rev-parse', 'HEAD'], true).trim(),
    createdAt: new Date().toISOString(), result,
  }, null, 2));
  console.log(JSON.stringify(result, null, 2));
}

function publish() {
  const channel = options.channel ?? 'preview';
  assert.ok(['preview', 'production-candidate'].includes(channel),
    'Doğrudan production yayını kapalı; test edilmiş grubu promote edin.');
  assert.ok(options.message?.trim(), '--message gerekli.');
  assert.ok(!options['new-runtime'] || channel === 'preview', '--new-runtime yalnız preview içindir.');
  assert.equal(run('git', ['status', '--porcelain'], true).trim(), '',
    'Yayın için çalışma ağacı temiz olmalı; değişiklikleri commit edin.');
  run('node', ['scripts/ota/check-config.cjs']);
  // AMBIENCE_FILES'taki adlar sunucuda yoksa paket çıkmaz (docs/EAS-OTA.md › Ambiyans).
  run('node', ['scripts/ota/check-ambience.cjs']);
  run('yarn', ['run', 'check']);
  run('yarn', ['test', '--runInBand']);
  validateChannel(channel);
  // Mağazaya inmeyecek paket hiç üretilmez (preview build'leri farklı olabilir).
  if (channel === 'production-candidate') {
    // --pin-store-runtime 4.0.0: hangi mağaza build'ine sabitleneceği açıkça seçilir.
    if (options['pin-store-runtime'] !== undefined) pinStoreRuntime(platform, options['pin-store-runtime']);
    else assertMatchesStore(platform);
  } else if (options['new-runtime']) {
    console.warn('--new-runtime: preview runtime koruması atlandı; paket yalnız bu runtime\'ı taşıyan build\'lere iner.');
  } else {
    assertMatchesPreview(platform, target => easJson(['build:list', '--channel', 'preview',
      '--build-profile', 'preview', '--status', 'finished', '--platform', target,
      '--limit', '20', '--non-interactive']));
  }
  const environment = channel === 'preview' ? 'preview' : 'production';
  eas(['env:exec', environment, 'node scripts/ota/check-env.cjs', '--non-interactive']);
  const upload = !!process.env.SENTRY_AUTH_TOKEN;
  if (channel === 'production-candidate') {
    for (const name of ['SENTRY_AUTH_TOKEN', 'SENTRY_ORG', 'SENTRY_PROJECT']) {
      assert.ok(process.env[name], `${name} gerekli; aday paketin source map'i izlenebilir olmalı.`);
    }
  }
  // Source map yüklemesi başarısızsa güncelleme henüz yayınlanmamıştır.
  eas(['env:exec', environment,
    'npx expo export --platform ios --platform android --output-dir dist --source-maps',
    '--non-interactive']);
  run('node', ['scripts/ota/check-export.cjs', 'dist']);
  if (upload) run('node', ['node_modules/@sentry/react-native/scripts/expo-upload-sourcemaps.js', 'dist']);
  saveResult(easJson(['update', '--channel', channel, '--environment', environment,
    '--message', options.message, '--platform', platform,
    '--skip-bundler', '--input-dir', 'dist', '--non-interactive']));
}

// eas-cli yalnızca 0–99 kabul ediyor; %100 bayraksız demek.
const rolloutArgs = value => (value === '100' ? [] : ['--rollout-percentage', value]);

function republish(rollback) {
  const updates = getGroup(rollback ? 'production' : 'production-candidate');
  validateChannel('production');
  validateProductionBuilds(updates);
  assert.ok(options.message?.trim(), '--message gerekli.');
  const args = ['update:republish', '--group', options.group,
    '--destination-channel', 'production', '--platform', platform,
    '--message', options.message, ...rolloutArgs(rollback ? '100' : percentage),
    '--non-interactive'];
  if (rollback) args.push('--force-end-active-rollout');
  saveResult(easJson(args));
}

function rollout() {
  // --pin-store-runtime platformları ayrı gruplara yayınlar: tek platformlu grupta
  // --platform verilebilir, karışık grupta yüzde tüm gruba uygulandığı için verilemez.
  const updates = easJson(['update:view', options.group]);
  assert.ok(platform === 'all' || updates.every(update => update.platform === platform),
    'Rollout yüzdesi tüm gruba uygulanır; karışık grupta --platform kullanılamaz.');
  getGroup('production');
  validateChannel('production');
  saveResult(easJson(['update:edit', options.group, '--rollout-percentage', percentage,
    '--non-interactive']));
}

function embedded() {
  assert.ok(options.runtime?.trim(), '--runtime gerekli.');
  assert.ok(options.message?.trim(), '--message gerekli.');
  validateChannel('production');
  validateProductionBuilds((platform === 'all' ? ['ios', 'android'] : [platform])
    .map(target => ({ platform: target, runtimeVersion: options.runtime })));
  saveResult(easJson(['update:roll-back-to-embedded', '--channel', 'production',
    '--runtime-version', options.runtime, '--platform', platform, '--message', options.message,
    '--force-end-active-rollout', '--non-interactive']));
}

// `ota:record-build` adlı yarn betiği kasten yok: package.json `scripts` fingerprint
// girdisi, eklemek runtime'ı değiştirir (iOS 7e12ed6c → 2f6ca3ad, 18 Ara 2026 denendi).
function recordStoreBuild() {
  assert.ok(options.build?.trim(), '--build gerekli, örn. --build "4.0.0 (32)".');
  assert.ok(options.runtime === undefined || platform !== 'all',
    '--runtime platforma özgü: --platform ios ya da --platform android ile verin.');
  if (!options['dry-run']) {
    // Kaydın kendi yazdığı dosyalar hariç (iOS ve Android ayrı komutla kaydedilir).
    const dirty = run('git', ['status', '--porcelain', '--', '.', ':!scripts/ota/store-runtimes.json',
      ':!scripts/ota/fingerprints'], true).trim();
    assert.equal(dirty, '', 'Kayıt için çalışma ağacı temiz olmalı (nativeCommit bu commit olarak yazılır).');
  }
  recordBuild(platform, options.build.trim(), { expected: options.runtime, dryRun: !!options['dry-run'] });
}

const commands = { publish, promote: () => republish(false), rollout,
  rollback: () => republish(true), embedded, 'record-build': recordStoreBuild,
  // Salt okunur: bu commit'in paketi mağazadaki hangi build'e iner? (EAS'a istek yok.)
  'store-match': () => assertMatchesStore(platform) };
assert.ok(Object.hasOwn(commands, action),
  'İşlem: publish, promote, rollout, rollback, embedded, record-build, store-match.');
commands[action]();
