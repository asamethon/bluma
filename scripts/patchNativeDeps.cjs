// Native bağımlılık yamalarını KURULUM sırasında uygular.
//
// Neden: `plugins/withIosDetachedWriteTab.js` yamayı prebuild sırasında
// node_modules içine yazıyordu. `fingerprint` runtime politikası node_modules'ü
// de hashlediği için prebuild ÖNCESİ ve SONRASI fingerprint farklı çıkıyor,
// EAS build "Runtime version mismatch" ile düşüyordu (eas-cli değeri prebuild
// öncesinde, build değeri prebuild sonrasında hesaplar).
//
// Yama postinstall'da uygulanınca node_modules her iki hesaplamada da aynı
// durumda olur; prebuild mod'u idempotent olduğu için artık yazma yapmaz.
const fs = require('node:fs');
const path = require('node:path');
const { patchController, patchState, SCREENS_VERSION } = require('../plugins/withIosDetachedWriteTab');
const { patchUITextView } = require('./nativePatches/uitextview.cjs');

function patchReactNativeScreens() {
  let metadataPath;
  try {
    metadataPath = require.resolve('react-native-screens/package.json', { paths: [path.join(__dirname, '..')] });
  } catch {
    console.log('patchNativeDeps: react-native-screens kurulu değil, atlandı.');
    return;
  }
  const { version } = JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
  if (version !== SCREENS_VERSION) {
    throw new Error(`Ayrı Yaz sekmesi yamasını react-native-screens ${version} için gözden geçir (beklenen ${SCREENS_VERSION}).`);
  }
  const file = path.join(path.dirname(metadataPath), 'ios/tabs/host/RNSTabBarController.mm');
  // Yamasız kopya yanında saklanır: .inc değişince yama ondan yeniden kurulur.
  // EAS'te de aynı dosyalar oluştuğu için fingerprint iki tarafta aynı kalır.
  const pristineFile = `${file}.orig`;
  let current = fs.readFileSync(file, 'utf8');
  const state = patchState(current);
  if (state === 'current') return;
  if (state === 'stale') {
    if (!fs.existsSync(pristineFile)) {
      throw new Error('Ayrı Yaz sekmesi yaması bayat ve yamasız kopya yok: `rm -rf node_modules/react-native-screens && yarn install` çalıştır.');
    }
    current = fs.readFileSync(pristineFile, 'utf8');
  } else {
    fs.writeFileSync(pristineFile, current);
  }
  fs.writeFileSync(file, patchController(current));
  console.log('patchNativeDeps: ayrı Yaz sekmesi yaması uygulandı (react-native-screens).');
}

patchReactNativeScreens();
// expo-notifications delegate kilidi yaması SDK 57'de kalktı: 57.0.26 aynı kilidi
// (NotificationDelegateRegistry, expo/expo#49554) kendisi içeriyor.
patchUITextView(path.join(__dirname, '..'));
