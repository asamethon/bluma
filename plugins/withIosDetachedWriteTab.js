const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { withDangerousMod } = require('expo/config-plugins');

const METHODS = fs.readFileSync(path.join(__dirname, 'ios/DetachedWriteTab.inc'), 'utf8');
const MARKER_PREFIX = '// === Bluma detached write tab';
// İşaret yamanın içeriğine bağlı: .inc değişince eski yama "bayat" sayılır
// (yoksa yerel node_modules eski yamada kalır, EAS'in fingerprint'i tutmaz).
const MARKER = `${MARKER_PREFIX} ${crypto.createHash('sha1').update(METHODS).digest('hex').slice(0, 12)} ===`;
/** Yamanın sınandığı tek sürüm; başka sürümde kurulum bilinçli olarak durur. */
const SCREENS_VERSION = '4.26.2';
const CHILDREN = '[self setViewControllers:_tabScreenControllers animated:[[self viewControllers] count] != 0];';

/** Yamalı dosya güncel mi, bayat mı (eski .inc ile yamalanmış), yoksa yamasız mı. */
function patchState(source) {
  if (source.includes(MARKER)) return 'current';
  return source.includes(MARKER_PREFIX) ? 'stale' : 'pristine';
}

function patchController(source) {
  const state = patchState(source);
  if (state === 'current') return source;
  if (state === 'stale') throw new Error('Ayrı Yaz sekmesi yaması bayat: scripts/patchNativeDeps.cjs yamasız kopyadan yeniden uygular.');
  for (const anchor of [CHILDREN, '#pragma mark - Public API', '  [self updateTabBarA11yIfNeeded];']) {
    if (!source.includes(anchor)) throw new Error(`Ayrı Yaz sekmesi native uyumluluğu değişti: ${anchor}`);
  }
  return source
    .replace(CHILDREN, `if (![self bluma_updateModernTabs]) {\n    ${CHILDREN}\n  }`)
    // UITab API'si viewControllers dizisini doldurmaz; RNS kendi ekran dizisini kullanır.
    .replaceAll('self.viewControllers', 'self.blumaViewControllers')
    .replaceAll('[self viewControllers]', '[self blumaViewControllers]')
    .replace('  [self updateTabBarA11yIfNeeded];', '  [self updateTabBarA11yIfNeeded];\n  [self bluma_updateModernTabAppearance];')
    .replace('#pragma mark - Public API', `${MARKER}\n${METHODS}\n#pragma mark - Public API`);
}

module.exports = config => withDangerousMod(config, ['ios', cfg => {
  const metadataPath = require.resolve('react-native-screens/package.json', { paths: [cfg.modRequest.projectRoot] });
  const metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
  if (metadata.version !== SCREENS_VERSION) throw new Error('Ayrı Yaz sekmesi yamasını yeni react-native-screens sürümünde gözden geçir.');
  const file = path.join(path.dirname(metadataPath), 'ios/tabs/host/RNSTabBarController.mm');
  const original = fs.readFileSync(file, 'utf8');
  const patched = patchController(original);
  if (patched !== original) fs.writeFileSync(file, patched);
  return cfg;
}]);
module.exports.patchController = patchController;
module.exports.patchState = patchState;
module.exports.SCREENS_VERSION = SCREENS_VERSION;
