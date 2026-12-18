/* eslint-disable @typescript-eslint/no-require-imports */
const { platformFromArgv, freezeAndroidSection, fileHookTransform } = require('../fingerprint.config.js');

const node = ['/usr/bin/node', '/x/node_modules/expo-updates/bin/cli.js'];

describe('fingerprint.config.js › iOS-Android dondurması', () => {
  test('platform yalnız kesin argümandan okunur', () => {
    expect(platformFromArgv([...node, 'fingerprint:generate', '--platform', 'ios'])).toBe('ios');
    expect(platformFromArgv([...node, 'runtimeversion:resolve', '--platform=ios', '--workflow', 'managed'])).toBe('ios');
    expect(platformFromArgv([...node, 'fingerprint:generate', '--platform', 'android'])).toBe('android');
    expect(platformFromArgv(['/usr/bin/node', '/x/utils/build/createUpdatesResources.js', 'ios', '/p', '/d']))
      .toBe('ios');
  });

  test('belirsiz platformda dönüşüm yok', () => {
    expect(platformFromArgv([...node, 'fingerprint:generate'])).toBeNull();
    expect(platformFromArgv([...node, '--platform', 'ios', '--platform', 'android'])).toBeNull();
    expect(platformFromArgv(['/usr/bin/node', '/x/other.js', 'ios'])).toBeNull();
  });

  test('yalnız android bölümü donmuş hâliyle değişir, gerisi aynen kalır', () => {
    const frozen = { package: 'p', versionCode: 27 };
    const current = JSON.stringify({ android: { package: 'p', versionCode: 28, blockedPermissions: ['x'] },
      ios: { buildNumber: '34' }, name: 'bluma' });
    expect(JSON.parse(freezeAndroidSection(current, frozen)))
      .toEqual({ android: frozen, ios: { buildNumber: '34' }, name: 'bluma' });
  });

  test('android donmuş hâlle aynıysa çıktı Expo sıralı JSON ile bayt bayt aynı', () => {
    const sorted = '{"android":{"package":"p","versionCode":27},"ios":{"buildNumber":"34"},"plugins":["a","b"]}';
    expect(freezeAndroidSection(sorted, { versionCode: 27, package: 'p' })).toBe(sorted);
  });

  test('bozuk içerik ya da donmuş bölüm yoksa içerik olduğu gibi döner', () => {
    expect(freezeAndroidSection('not json', { a: 1 })).toBe('not json');
    expect(freezeAndroidSection('{"android":{}}', null)).toBe('{"android":{}}');
  });

  test('jest sürecinde (platform yok) kanca hiçbir şeyi değiştirmez', () => {
    const contents = '{"android":{"versionCode":28}}';
    expect(fileHookTransform({ type: 'contents', id: 'expoConfig' }, contents)).toBe(contents);
  });
});
