/* eslint-disable @typescript-eslint/no-require-imports */
const {
  assertGroup, assertBuild, assertChannel, assertExpectedRuntime, assertGroupStoreBuild, assertPreviewRuntime,
  assertStoreRuntime, selectStoreEntry, upsertStoreEntry,
} = require('../scripts/ota/guards.cjs');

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

  describe('iki mağaza runtime\'ı (3.0.1 + 4.0.0)', () => {
    // Gerçek değerler: 3.0.1 (29/22) ve v4 4.0.0 (32/25), b062b3e.
    const v301 = { ios: { runtime: '0e6c0a0d', build: '3.0.1 (29)' }, android: { runtime: '6faea22a', build: '3.0.1 (22)' } };
    const v400 = { ios: { runtime: '7e12ed6c', build: '4.0.0 (32)' }, android: { runtime: '3eaf249e', build: '4.0.0 (25)' } };
    const store = { ios: [v301.ios, v400.ios], android: [v301.android, v400.android] };

    it('v4 paketi 4.0.0 kaydıyla eşleşir, 3.0.1 kaydına hiç dokunmaz', () => {
      expect(assertStoreRuntime('ios', '7e12ed6c', store)).toBe(v400.ios);
      expect(assertStoreRuntime('android', '3eaf249e', store)).toBe(v400.android);
      expect(assertStoreRuntime('ios', '0e6c0a0d', store)).toBe(v301.ios);
      expect(() => assertStoreRuntime('ios', '2f6ca3ad', store)).toThrow(/3\.0\.1 \(29\).*4\.0\.0 \(32\)/);
    });
    it('eski tek nesne biçimi tek elemanlı liste sayılır', () => {
      expect(assertStoreRuntime('ios', '0e6c0a0d', { ios: v301.ios })).toBe(v301.ios);
    });
    it('sabitleme ve --store-build sürüm adıyla tek build seçer', () => {
      expect(selectStoreEntry('ios', store, '4.0.0')).toBe(v400.ios);
      expect(selectStoreEntry('android', store, '3.0.1 (22)')).toBe(v301.android);
      expect(() => selectStoreEntry('ios', store, '4.0')).toThrow();
      expect(() => selectStoreEntry('ios', store, '')).toThrow();
    });
    it('--store-build 4.0.0 verilen komut 3.0.1 grubunu reddeder (ve tersi)', () => {
      const v4Group = [{ ...update, runtimeVersion: '7e12ed6c' }, { ...update, platform: 'android', runtimeVersion: '3eaf249e' }];
      const v3Group = [{ ...update, runtimeVersion: '0e6c0a0d' }, { ...update, platform: 'android', runtimeVersion: '6faea22a' }];
      expect(() => assertGroupStoreBuild(v4Group, store, '4.0.0')).not.toThrow();
      expect(() => assertGroupStoreBuild(v3Group, store, '4.0.0')).toThrow(/başka bir mağaza build/);
      expect(() => assertGroupStoreBuild(v4Group, store, '3.0.1')).toThrow();
      expect(() => assertGroupStoreBuild(v3Group, store, '3.0.1')).not.toThrow();
    });
    it('yeni build kaydı eskisini silmez; aynı build yeniden kaydedilirse güncellenir', () => {
      const added = upsertStoreEntry({ ios: v301.ios }, 'ios', v400.ios);
      expect(added.ios).toEqual([v301.ios, v400.ios]);
      const again = upsertStoreEntry(added, 'ios', { ...v400.ios, runtime: '7e12ed6cb' });
      expect(again.ios).toHaveLength(2);
      expect(again.ios[1].runtime).toBe('7e12ed6cb');
    });
    it('record-build --runtime: hesaplanan runtime build\'inkiyle başlamalı', () => {
      expect(() => assertExpectedRuntime('ios', '7e12ed6c2dde19f4', '7e12ed6c')).not.toThrow();
      expect(() => assertExpectedRuntime('ios', '7e12ed6c2dde19f4', '7E12ED6C')).not.toThrow();
      expect(() => assertExpectedRuntime('ios', '2f6ca3ad0000', '7e12ed6c')).toThrow(/2f6ca3ad.*7e12ed6c/);
      expect(() => assertExpectedRuntime('ios', '7e12ed6c', '7e1')).toThrow();
      expect(() => assertExpectedRuntime('ios', 'anything', undefined)).not.toThrow();
    });
  });
});

describe('preview runtime koruması', () => {
  // build:list yanıtı en yeniden eskiye; 7 Aralık'taki gerçek sıra: önce simülatör build'i.
  const phone = { id: 'eca27669-x', status: 'FINISHED', platform: 'IOS', buildProfile: 'preview',
    runtime: { version: '705b15b' }, gitCommitHash: 'ce368f1aaa', completedAt: '2026-12-07T14:53:37Z' };
  const simulator = { ...phone, id: '1dbe3198-x', buildProfile: 'simulator', runtime: { version: 'afcee04' } };

  it('telefondaki preview build\'iyle aynı runtime\'a yayına izin verir, simülatör build\'ini saymaz', () => {
    expect(assertPreviewRuntime('ios', '705b15b', [simulator, phone])).toBe(phone);
  });
  it('daha yeni, başka runtime\'lı build (SDK denemesi) varken eski build\'in runtime\'ına yayına izin verir', () => {
    const sdk57 = { ...phone, id: 'abcd1234-x', runtime: { version: '9057d94' }, completedAt: '2026-12-20T10:00:00Z' };
    expect(assertPreviewRuntime('ios', '705b15b', [sdk57, phone])).toBe(phone);
    expect(assertPreviewRuntime('ios', '9057d94', [sdk57, phone])).toBe(sdk57);
  });
  it('runtime tutmazsa durur ve iki değeri yazar', () => {
    expect(() => assertPreviewRuntime('ios', 'bb924a3', [phone]))
      .toThrow(/bb924a3.*eca27669.*705b15b.*--new-runtime/s);
  });
  it('yalnız simülatör build\'i, başka platform ya da bitmemiş build varsa da durur', () => {
    expect(() => assertPreviewRuntime('ios', 'afcee04', [simulator])).toThrow(/preview build'i yok/);
    expect(() => assertPreviewRuntime('android', '705b15b', [phone])).toThrow(/preview build'i yok/);
    expect(() => assertPreviewRuntime('ios', '705b15b', [{ ...phone, status: 'ERRORED' }])).toThrow(/yok/);
    expect(() => assertPreviewRuntime('ios', '705b15b', undefined)).toThrow(/yok/);
  });
});
