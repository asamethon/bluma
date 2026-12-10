/* eslint-disable @typescript-eslint/no-require-imports */
const {
  assertGroup, assertBuild, assertChannel, assertPreviewRuntime, assertStoreRuntime,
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
