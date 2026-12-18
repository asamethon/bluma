/**
 * Alternatif uygulama ikonları (sezon + kalıcı koleksiyonlar). Liste tek
 * kaynaktan okunur: `assets/app-icons/icons.json`; görseller
 * `assets/app-icons/<id>/`. Koleksiyon (`collection`) yalnız uygulamayı
 * ilgilendirir; binary'ye hepsi aynı biçimde girer.
 *
 * iOS: her ikon `Images.xcassets/AppIcon-<id>.appiconset` olur. `ios-light.png`
 * zorunlu; `ios-dark.png` / `ios-tinted.png` yoksa o görünüm yazılmaz ve sistem
 * kendi koyu/tonlu hâlini üretir. `CFBundleAlternateIcons`'ı derleyici yazar:
 * ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES build ayarı yeter.
 *
 * Android (`android: true` ise): başlatıcıdaki her ikon bir activity-alias.
 * Varsayılan ikonun bileşen adı `.MainActivity` KALIR: gerçek aktivite sınıfı
 * `MainActivityImpl` olur, `.MainActivity` ona bakan açık bir alias'a dönüşür.
 * Başlatıcılar ana ekran kısayolunu bileşen adıyla tuttuğu için 3.0.1 → 3.0.2
 * güncellemesinde ikon yerinde kalır. Alternatifler `.AppIcon_<id>` (kapalı).
 * Gerçek aktivite hedef olduğu için hiçbir zaman kapatılmaz.
 *
 * `legacy`: binary'den çıkarılmış eski alternatifler. iOS'ta set yazılmaz.
 * Android'de ikonsuz (uygulamanın ana ikonunu gösteren), kapalı bir alias
 * kalır: o ikonu seçmiş cihazda `.MainActivity` kapalıdır; alias silinseydi
 * güncellemeden sonra başlatıcıda hiç ikon kalmazdı. Uygulama bu kimliği
 * "default" sayar (features/appIcon/constants.ts).
 *
 * `notificationIcon` (Android): bildirim küçük ikonu bu ikonun kaynağına
 * bağlanır. Verilmezse expo-notifications uygulama ikonunu (`ic_launcher`)
 * kullanır; ana ikon değişince bildirim ikonu da değişirdi.
 */
const { withAndroidManifest, withDangerousMod, withMainActivity, withXcodeProject } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const ICON_DIR = 'assets/app-icons';
const MAIN = '.MainActivity';
const IMPL = '.MainActivityImpl';

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function readConfig(projectRoot) {
  const { icons, legacy = [] } = JSON.parse(fs.readFileSync(path.join(projectRoot, ICON_DIR, 'icons.json'), 'utf8'));
  for (const id of [...icons.map(icon => icon.id), ...legacy]) {
    if (!ID.test(id)) throw new Error(`withAppIcons: geçersiz ikon kimliği "${id}"`);
    if (legacy.includes(id) && icons.some(icon => icon.id === id)) throw new Error(`withAppIcons: "${id}" hem ikon hem legacy`);
  }
  return { icons, legacy };
}

const readIcons = projectRoot => readConfig(projectRoot).icons;

const iosName = id => `AppIcon-${id}`;
const androidAlias = id => `.AppIcon_${id.replace(/-/g, '_')}`;
const androidRes = id => `ic_launcher_${id.replace(/-/g, '_')}`;

// --- iOS ---------------------------------------------------------------------

const APPEARANCES = [
  { file: 'ios-light.png' },
  { file: 'ios-dark.png', appearance: 'dark' },
  { file: 'ios-tinted.png', appearance: 'tinted' },
];

function withIosIconSets(config) {
  return withDangerousMod(config, ['ios', config => {
    const { platformProjectRoot, projectName, projectRoot } = config.modRequest;
    for (const { id } of readIcons(projectRoot)) {
      const target = path.join(platformProjectRoot, projectName, 'Images.xcassets', `${iosName(id)}.appiconset`);
      fs.rmSync(target, { recursive: true, force: true });
      fs.mkdirSync(target, { recursive: true });
      const images = APPEARANCES.filter(({ file }) => fs.existsSync(path.join(projectRoot, ICON_DIR, id, file))).map(({ file, appearance }) => {
        fs.copyFileSync(path.join(projectRoot, ICON_DIR, id, file), path.join(target, file));
        const entry = { filename: file, idiom: 'universal', platform: 'ios', size: '1024x1024' };
        if (appearance) entry.appearances = [{ appearance: 'luminosity', value: appearance }];
        return entry;
      });
      fs.writeFileSync(path.join(target, 'Contents.json'),
        JSON.stringify({ images, info: { author: 'expo', version: 1 } }, null, 2));
    }
    return config;
  }]);
}

function withIosBuildSetting(config) {
  return withXcodeProject(config, config => {
    const names = readIcons(config.modRequest.projectRoot).map(({ id }) => iosName(id)).join(' ');
    const configurations = config.modResults.pbxXCBuildConfigurationSection();
    for (const entry of Object.values(configurations)) {
      // Yalnız uygulama hedefi: ana ikonu tanımlayan yapılandırmalar.
      if (entry?.buildSettings?.ASSETCATALOG_COMPILER_APPICON_NAME === undefined) continue;
      entry.buildSettings.ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES = `"${names}"`;
      entry.buildSettings.ASSETCATALOG_COMPILER_INCLUDE_ALL_APPICON_ASSETS = 'NO';
    }
    return config;
  });
}

// --- Android -----------------------------------------------------------------

function withRenamedMainActivity(config) {
  return withMainActivity(config, config => {
    // Kotlin'de sınıf adı dosya adından bağımsız; dosya MainActivity.kt kalır.
    config.modResults.contents = config.modResults.contents
      .replace(/\bclass MainActivity\b/, 'class MainActivityImpl');
    return config;
  });
}

const isLauncher = filter =>
  (filter.action ?? []).some(a => a.$['android:name'] === 'android.intent.action.MAIN')
  && (filter.category ?? []).some(c => c.$['android:name'] === 'android.intent.category.LAUNCHER');

function withAndroidAliases(config, notificationIcon) {
  return withAndroidManifest(config, config => {
    const { icons, legacy } = readConfig(config.modRequest.projectRoot);
    const app = config.modResults.manifest.application[0];
    const main = app.activity.find(a => a.$['android:name'] === MAIN || a.$['android:name'] === IMPL);
    if (!main) throw new Error('withAppIcons: MainActivity bulunamadı');
    main.$['android:name'] = IMPL;
    const launcher = (main['intent-filter'] ?? []).filter(isLauncher);
    main['intent-filter'] = (main['intent-filter'] ?? []).filter(filter => !isLauncher(filter));
    const filters = launcher.length ? launcher : app['activity-alias']?.find(a => a.$['android:name'] === MAIN)?.['intent-filter'];
    const alias = (name, enabled, icon) => ({
      $: {
        'android:name': name,
        'android:targetActivity': IMPL,
        'android:enabled': String(enabled),
        'android:exported': 'true',
        ...(icon ? { 'android:icon': `@mipmap/${icon}`, 'android:roundIcon': `@mipmap/${icon}` } : {}),
      },
      'intent-filter': filters,
    });
    app['activity-alias'] = [
      alias(MAIN, true),
      ...icons.map(({ id }) => alias(androidAlias(id), false, androidRes(id))),
      ...legacy.map(id => alias(androidAlias(id), false)),
    ];
    if (notificationIcon) {
      if (!icons.some(icon => icon.id === notificationIcon)) throw new Error(`withAppIcons: bildirim ikonu "${notificationIcon}" yok`);
      const value = `@mipmap/${androidRes(notificationIcon)}`;
      const keys = ['expo.modules.notifications.default_notification_icon', 'com.google.firebase.messaging.default_notification_icon'];
      app['meta-data'] = [
        ...(app['meta-data'] ?? []).filter(entry => !keys.includes(entry.$['android:name'])),
        ...keys.map(name => ({ $: { 'android:name': name, 'android:resource': value } })),
      ];
    }
    return config;
  });
}

// Adaptive ikon katmanları 108dp; tasarım dosyaları 432 px = xxxhdpi.
// `monochrome` (Android 13 tema ikonları) isteğe bağlı: yoksa ikon temalanmaz.
const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

function withAndroidIconResources(config) {
  return withDangerousMod(config, ['android', async config => {
    // Expo'nun kendi ikon üreticisi (sharp/jimp); expo ile gelir.
    const { compositeImagesAsync, generateImageAsync } = require(
      require.resolve('@expo/image-utils', { paths: [require.resolve('expo/package.json')] }));
    const { platformProjectRoot, projectRoot } = config.modRequest;
    const res = path.join(platformProjectRoot, 'app/src/main/res');
    const write = (folder, file, buffer) => {
      fs.mkdirSync(path.join(res, folder), { recursive: true });
      fs.writeFileSync(path.join(res, folder, file), buffer);
    };
    const resize = async (src, size) => (await generateImageAsync(
      { projectRoot, cacheType: 'bluma-app-icons' },
      { src, width: size, height: size, resizeMode: 'cover' })).source;

    for (const { id } of readIcons(projectRoot)) {
      const name = androidRes(id);
      const source = layer => path.join(projectRoot, ICON_DIR, id, `android-${layer}.png`);
      const layers = ['foreground', 'background', 'monochrome'].filter(layer => fs.existsSync(source(layer)));
      for (const [density, scale] of Object.entries(DENSITIES)) {
        for (const layer of layers) {
          write(`mipmap-${density}`, `${name}_${layer}.png`, await resize(source(layer), 108 * scale));
        }
        // API 24-25 (adaptive yok): katmanlar üst üste, 48dp düz ikon.
        const legacy = await compositeImagesAsync({
          background: await resize(source('background'), 48 * scale),
          foreground: await resize(source('foreground'), 48 * scale),
        });
        write(`mipmap-${density}`, `${name}.png`, legacy);
      }
      write('mipmap-anydpi-v26', `${name}.xml`, [
        '<?xml version="1.0" encoding="utf-8"?>',
        '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">',
        `  <background android:drawable="@mipmap/${name}_background"/>`,
        `  <foreground android:drawable="@mipmap/${name}_foreground"/>`,
        ...(layers.includes('monochrome') ? [`  <monochrome android:drawable="@mipmap/${name}_monochrome"/>`] : []),
        '</adaptive-icon>',
        '',
      ].join('\n'));
    }
    return config;
  }]);
}

module.exports = function withAppIcons(config, { android = false, notificationIcon } = {}) {
  config = withIosIconSets(config);
  config = withIosBuildSetting(config);
  if (!android) return config;
  config = withRenamedMainActivity(config);
  config = withAndroidAliases(config, notificationIcon);
  return withAndroidIconResources(config);
};
