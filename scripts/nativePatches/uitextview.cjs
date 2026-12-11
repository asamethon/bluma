// react-native-uitextview 2.7.1 (iOS seçilebilir metin, Bluesky): okuyucunun seçim menüsü için
// yamalı. Yamalı dosyalar bu klasörün altındaki uitextview/ içinde durur, kurulumda (postinstall)
// orijinallerin yerine yazılır. Eklenenler: sistem menüsüne madde (onMenuAction), sistem menüsünü
// gizleme (hideSystemMenu), seçimin pencere dikdörtgeni, son satır konumu, clearSelectionToken;
// 3.11.2: satır başlangıç/konumları (onTextLayout), paragraf başına VoiceOver öğeleri ve "Yorum yaz"
// özel eylemi (accessibilityParagraphStarts, onAccessibilityComment).
//
// Paket kendi ürettiği codegen çıktısını da (ios/generated) taşıyor; uygulama codegen'i aynı
// spesifikasyondan yeniden ürettiği için bu bayat kopya silinir (yoksa eski Props derlenirdi).
// Yalnız sınanmış orijinal (sürüm + içerik özeti) yamalanır; başka bir şey görürse kurulum durur.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const VERSION = '2.7.1';
const SPEC_SHA256 = '122c7650df6103b20fbdf06389b61458f333a9de966124ac71fb140724dc7758';
const TARGETS = [
  { relative: 'ios/RNUITextView.mm', patch: 'RNUITextView.mm', pristine: '0bf0d37612701f565c0e0997b88523ee2faa511dd76443414b611c515bb089cf' },
  { relative: 'src/RNUITextViewNativeComponent.ts', patch: 'RNUITextViewNativeComponent.ts', pristine: SPEC_SHA256 },
  { relative: 'lib/commonjs/RNUITextViewNativeComponent.ts', patch: 'RNUITextViewNativeComponent.ts', pristine: SPEC_SHA256 },
  { relative: 'lib/module/RNUITextViewNativeComponent.ts', patch: 'RNUITextViewNativeComponent.ts', pristine: SPEC_SHA256 },
];
const STALE_DIRS = ['ios/generated', 'android/generated'];

const sha256 = text => crypto.createHash('sha256').update(text).digest('hex');

function patchUITextView(projectRoot) {
  const metadataPath = require.resolve('react-native-uitextview/package.json', { paths: [projectRoot] });
  const { version } = JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
  if (version !== VERSION) {
    throw new Error(`react-native-uitextview ${version}: seçim menüsü yaması ${VERSION} içindi, scripts/nativePatches/uitextview'u gözden geçir.`);
  }
  const root = path.dirname(metadataPath);
  let changed = false;
  for (const target of TARGETS) {
    const file = path.join(root, target.relative);
    const patched = fs.readFileSync(path.join(__dirname, 'uitextview', target.patch), 'utf8');
    const current = fs.readFileSync(file, 'utf8');
    if (current === patched) continue;
    // Yama güncellendiyse önceki yamalı dosya yerine yanında saklanan orijinalden kurulur.
    const pristineFile = `${file}.orig`;
    const original = sha256(current) === target.pristine
      ? current
      : fs.existsSync(pristineFile) ? fs.readFileSync(pristineFile, 'utf8') : null;
    if (original == null || sha256(original) !== target.pristine) {
      throw new Error(`react-native-uitextview ${target.relative} beklenmedik içerikte: \`rm -rf node_modules/react-native-uitextview && yarn install\` çalıştır.`);
    }
    fs.writeFileSync(pristineFile, original);
    fs.writeFileSync(file, patched);
    changed = true;
  }
  for (const dir of STALE_DIRS) {
    const full = path.join(root, dir);
    if (!fs.existsSync(full)) continue;
    fs.rmSync(full, { recursive: true, force: true });
    changed = true;
  }
  if (changed) console.log('patchNativeDeps: seçim menüsü yaması uygulandı (react-native-uitextview).');
}

module.exports = { patchUITextView };
