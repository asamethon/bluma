const { basename } = require('node:path');

/**
 * GEÇİCİ — iOS-Android dondurması. Bir sonraki iOS native build'inde (4.1, SDK 57)
 * kaldırılacak: `fileHookTransform`'u ve scripts/ota/ios-frozen-android-config.json'u
 * sil (docs/EAS-OTA.md › iOS-Android dondurması).
 *
 * Expo fingerprint'i iOS için de app.json'un `android` bölümünü hash'liyor.
 * Android 4.0.0 (28) yalnız Android'i değiştirdi (versionCode, ön plan hizmeti
 * izinleri); iOS 4.0.0 (34) mağazada 8ee9e651 runtime'ında. Dönüşüm YALNIZ iOS
 * hesabında ve YALNIZ `expoConfig.android` bölümünü 7121a4b'deki (34/27) hâliyle
 * sayar; Android hesabına hiç dokunmaz. Platform argümanlardan kesin
 * anlaşılamazsa ya da donmuş bölüm okunamazsa dönüşüm uygulanmaz: tam hash
 * çıkar, iOS OTA koruması durur (yanlış OTA gitmez).
 *
 * Bu dosya fingerprint kaynağı değildir; içinde hata olursa Expo onu sessizce
 * yok sayar (extraSources dahil), o yüzden yükleme hiçbir koşulda fırlatmaz.
 */
function platformFromArgv(argv) {
  const found = new Set();
  argv.forEach((arg, index) => {
    if (arg === '--platform') found.add(argv[index + 1]);
    else if (typeof arg === 'string' && arg.startsWith('--platform=')) found.add(arg.slice('--platform='.length));
  });
  // Build sırasında expo-updates: `createUpdatesResources.js <platform> <kök> ...`
  if (argv[1] && basename(argv[1]) === 'createUpdatesResources.js') found.add(argv[2]);
  return found.size === 1 ? [...found][0] : null;
}

/** @expo/fingerprint'in `stringifyJsonSorted`'ının aynısı (sourcer/Utils.js). */
function sortJson(json) {
  if (Array.isArray(json)) {
    return json.sort((a, b) => {
      const left = stringifyJsonSorted(a);
      const right = stringifyJsonSorted(b);
      return left < right ? -1 : left > right ? 1 : 0;
    });
  }
  if (json != null && typeof json === 'object') {
    return Object.keys(json).sort().reduce((sorted, key) => {
      sorted[key] = json[key];
      return sorted;
    }, {});
  }
  return json;
}

function stringifyJsonSorted(target) {
  return JSON.stringify(target, (_, value) => sortJson(value));
}

function readFrozenAndroid() {
  try {
    return require('./scripts/ota/ios-frozen-android-config.json');
  } catch {
    return null;
  }
}

/** iOS hesabındaki `expoConfig` içeriği: `android` bölümü donmuş hâliyle. */
function freezeAndroidSection(contents, frozenAndroid) {
  try {
    const config = JSON.parse(contents);
    if (!config || typeof config !== 'object' || !frozenAndroid) return contents;
    return stringifyJsonSorted({ ...config, android: frozenAndroid });
  } catch {
    return contents;
  }
}

const frozen = platformFromArgv(process.argv) === 'ios' ? readFrozenAndroid() : null;

/** @type {import('expo/fingerprint').Config} */
module.exports = {
  /**
   * Alternatif uygulama ikonları (assets/app-icons) yalnız plugins/withAppIcons.js
   * ile binary'ye girer; fingerprint onları kendiliğinden görmez. İkon eklemek ya
   * da değiştirmek yeni native build ister, runtime da değişmeli.
   */
  extraSources: [{ type: 'dir', filePath: 'assets/app-icons', reasons: ['bluma-app-icons'] }],
  fileHookTransform: (source, chunk) => (
    frozen && source.type === 'contents' && source.id === 'expoConfig'
      ? freezeAndroidSection(chunk, frozen) : chunk
  ),
};

module.exports.platformFromArgv = platformFromArgv;
module.exports.freezeAndroidSection = freezeAndroidSection;
