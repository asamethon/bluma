// expo-notifications 56.0.26: NotificationCenterManager'ın delegate dizisi kilitsiz.
// İki uygulama bağlamı aynı anda modül kaydedince (dev-client yeniden yüklemesi,
// Updates.reloadAsync, app.json'daki ON_ERROR_RECOVERY) addDelegate SIGSEGV veriyor.
// Düzeltme 58.0.0'da (expo/expo#49554); SDK 56'ya taşınmadı. Yamalı dosya bu klasörde
// durur, kurulumda (postinstall) orijinalin yerine yazılır.
//
// Yalnız sınanmış orijinal (sürüm + içerik özeti) yamalanır; başka bir şey görürse
// kurulum durur. SDK yükseltmesinde (expo-notifications >= 58) bu yama silinmeli.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const VERSION = '56.0.26';
const PRISTINE_SHA256 = 'e23fed57a2c13d8abd6d8cdebb0971d326aed59c98b8b2b51fded9e8a84a7437';
const RELATIVE = 'ios/ExpoNotifications/Notifications/NotificationCenterManager.swift';
const PATCHED = fs.readFileSync(path.join(__dirname, 'NotificationCenterManager.swift'), 'utf8');

const sha256 = text => crypto.createHash('sha256').update(text).digest('hex');

function patchExpoNotifications(projectRoot) {
  // Doğrudan bağımlılık: bulunamazsa sessizce atlamak yamasız derleme demek, o yüzden durur.
  const metadataPath = require.resolve('expo-notifications/package.json', { paths: [projectRoot] });
  const { version } = JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
  if (version !== VERSION) {
    throw new Error(`expo-notifications ${version}: bildirim kilidi yaması ${VERSION} içindi. 58+ ise yamayı sil (scripts/nativePatches), değilse gözden geçir.`);
  }
  const file = path.join(path.dirname(metadataPath), RELATIVE);
  const current = fs.readFileSync(file, 'utf8');
  if (current === PATCHED) return;
  if (sha256(current) !== PRISTINE_SHA256) {
    throw new Error('expo-notifications NotificationCenterManager.swift beklenmedik içerikte: `rm -rf node_modules/expo-notifications && yarn install` çalıştır.');
  }
  fs.writeFileSync(file, PATCHED);
  console.log('patchNativeDeps: bildirim delegate kilidi yaması uygulandı (expo-notifications).');
}

module.exports = { patchExpoNotifications };
