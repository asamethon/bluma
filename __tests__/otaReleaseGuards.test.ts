/* eslint-disable @typescript-eslint/no-require-imports */
const { assertGroup, assertBuild, assertChannel, assertStoreRuntime, nativeInputChanges } = require('../scripts/ota/guards.cjs');
const { readdirSync, readFileSync, statSync } = require('node:fs');
const { join } = require('node:path');

const update = { group: 'group', branch: 'production-candidate',
  platform: 'ios', runtimeVersion: 'native-hash', isRollBackToEmbedded: false };
const options = { group: 'group', branch: 'production-candidate', platform: 'ios' };
// eas-cli 24 build:list yanıtındaki gerçek GraphQL alanları.
const build = { status: 'FINISHED', platform: 'IOS', updateChannel: { name: 'production' },
  runtime: { version: 'native-hash' } };
const channel = { name: 'production', isPaused: false,
  branchMapping: JSON.stringify({ data: [{ branchId: 'branch', branchMappingLogic: 'true' }] }),
  updateBranches: [{ id: 'branch', name: 'production' }] };

describe('OTA yayın korumaları', () => {
  it('preview ortamında üretilmiş paketi production adayı kabul etmez', () => {
    expect(() => assertGroup([{ ...update, branch: 'preview' }], options)).toThrow();
  });
  it('platform güncelleme ID yerine grup ID gerektirir', () => {
    expect(() => assertGroup([update], { ...options, group: 'platform-id' })).toThrow();
  });
  it('iki platform istendiğinde eksik platformu sessizce atlamaz', () => {
    expect(() => assertGroup([update], { ...options, platform: 'all' })).toThrow();
    expect(assertGroup([update, { ...update, platform: 'android' }], { ...options, platform: 'all' })).toHaveLength(2);
  });
  it('uyumlu production binary olmadan OTA üretime taşınmaz', () => {
    expect(() => assertBuild([{ ...build, runtime: { version: 'old-native' } }], update)).toThrow();
    expect(() => assertBuild([{ ...build, status: 'ERRORED' }], update)).toThrow();
    expect(() => assertBuild([{ ...build, updateChannel: { name: 'preview' } }], update)).toThrow();
    expect(() => assertBuild([build], update)).not.toThrow();
  });
  it('yanlış dala bağlı ve duraklatılmış kanallara yayın yapmaz', () => {
    expect(() => assertChannel({ ...channel, isPaused: true }, 'production')).toThrow();
    expect(() => assertChannel({ ...channel, updateBranches: [{ id: 'branch', name: 'preview' }] }, 'production')).toThrow();
    expect(() => assertChannel(channel, 'production')).not.toThrow();
  });

  it('mağazadaki build\'e inmeyecek paketi yüklemeden durdurur', () => {
    const store = { ios: { runtime: 'store-hash', build: '3.0.1 (29)' } };
    expect(() => assertStoreRuntime('ios', 'drifted-hash', store)).toThrow(/uyuşmuyor/);
    expect(() => assertStoreRuntime('android', 'store-hash', store)).toThrow(/kayd/);
    expect(() => assertStoreRuntime('ios', 'store-hash', store)).not.toThrow();
  });
});

/** Depodaki ham native yapılandırma: app.json, app.config.js ve plugins/ (çözülmüş yapılandırma betikte). */
function repoNativeConfig() {
  const root = process.cwd();
  const walk = (dir: string): string[] => readdirSync(dir).flatMap((name: string) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
  return [join(root, 'app.json'), join(root, 'app.config.js'), ...walk(join(root, 'plugins'))]
    .map(file => readFileSync(file, 'utf8')).join('\n');
}

describe('Pin kaçış kapağı: native girdi değişiklikleri', () => {
  const music = 'assets/sounds/wrapped-2026-bg.m4a';

  it('yapılandırmada adı geçmeyen JS sesi (Wrapped müziği) pin\'i bozmaz', () => {
    expect(repoNativeConfig()).not.toContain('wrapped-2026-bg');
    expect(nativeInputChanges([music], repoNativeConfig())).toEqual([]);
  });

  it('yapılandırmada adı geçen ses native kalır (ör. expo-notifications "sounds")', () => {
    const config = JSON.stringify({ plugins: [['expo-notifications', { sounds: ['./assets/sounds/ding.wav'] }]] });
    expect(nativeInputChanges(['assets/sounds/ding.wav', music], config)).toEqual(['assets/sounds/ding.wav']);
  });

  it('görseller ve diğer native girdiler her zaman native kalır', () => {
    const changed = ['assets/images/icon.png', 'assets/images/unused.png', 'package.json', 'plugins/withWriteTabIcon.js'];
    expect(nativeInputChanges(changed, '')).toEqual(changed);
  });

  it('assets dışındaki ses dosyası istisnaya girmez', () => {
    expect(nativeInputChanges(['modules/x/sound.m4a'], '')).toEqual(['modules/x/sound.m4a']);
  });
});

