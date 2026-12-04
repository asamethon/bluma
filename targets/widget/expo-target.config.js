/**
 * v4 iOS widget hedefi (@bacons/apple-targets). İçerik Faz 5'te; şimdilik
 * binary'nin native yüzeyini hazırlar. App Group, app.json'daki
 * `ios.entitlements` değerinden aynalanır (yerel build'de `.local` grubu).
 * @type {import('@bacons/apple-targets/app.plugin').ConfigFunction}
 */
module.exports = config => ({
  type: 'widget',
  name: 'BlumaWidget',
  bundleIdentifier: '.widget',
  deploymentTarget: '17.0',
  entitlements: {
    'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'],
  },
});
