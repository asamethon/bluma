// Mağaza görsel/video kaynakları: goldie çıktısının yeri, yuvalar ve PNG boyutu.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

// goldie çıktı klasöründeki iPhone yuvaları. prefix, deliver'ın sıralaması için dosya adının başı.
const SLOTS = [
  { dir: 'app-store-6.9', displayType: 'APP_IPHONE_67', prefix: 'iPhone69', width: 1320, height: 2868 },
  { dir: 'app-store-6.3', displayType: 'APP_IPHONE_61', prefix: 'iPhone63', width: 1206, height: 2622 },
];
const SHOTS_PER_SLOT = 8;
const PREVIEW = { displayType: 'APP_IPHONE_67', width: 886, height: 1920, frameTimeCode: '00:00:02:00' };

const REPO_ROOT = path.resolve(__dirname, '../../..');

// goldie/out gitignore'da: worktree'de yoksa ana checkout'takini kullan.
function defaultMediaDir() {
  if (process.env.STORE_MEDIA_DIR) return path.resolve(process.env.STORE_MEDIA_DIR);
  const local = path.join(REPO_ROOT, 'goldie/out/v4-gece');
  if (fs.existsSync(local)) return local;
  try {
    const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    }).trim();
    return path.join(path.dirname(common), 'goldie/out/v4-gece');
  } catch {
    return local;
  }
}

// PNG IHDR'den genişlik/yükseklik (sips'e gerek kalmadan)
function pngSize(file) {
  const fd = fs.openSync(file, 'r');
  const buf = Buffer.alloc(24);
  fs.readSync(fd, buf, 0, 24, 0);
  fs.closeSync(fd);
  if (buf.toString('ascii', 12, 16) !== 'IHDR') throw new Error(`PNG değil: ${file}`);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

// "01-reader.png" → ["01-reader.png", ...] sıralı
function listShots(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => /^\d{2}-.+\.png$/.test(f)).sort();
}

function previewFile(mediaDir, mediaLocale) {
  return path.join(mediaDir, 'app-preview', mediaLocale, `bluma-preview-${mediaLocale}-886x1920.mp4`);
}

module.exports = { SLOTS, SHOTS_PER_SLOT, PREVIEW, REPO_ROOT, defaultMediaDir, pngSize, listShots, previewFile };
