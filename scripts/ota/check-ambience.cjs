// OTA yayınından önce: uygulamanın çalacağı ambiyans dosyaları sunucuda mı?
// AMBIENCE_FILES'a ad eklenip dosya VPS'e yüklenmeden paket çıkarsa her okur
// 404 alır ve yer tutucuyu çalar (her açılışta yeniden dener). Bu yüzden
// `release.cjs publish` önce bunu çalıştırır; tek dosya eksikse yayın durur.
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '../..');

/** ambienceCatalog.ts'teki `AMBIENCE_FILES` adları (ses → dosya). */
function parseAmbienceFiles(source) {
  const block = source.match(/export const AMBIENCE_FILES[^=]*=\s*\{([^}]*)\}/);
  if (!block) throw new Error('AMBIENCE_FILES bulunamadı (ambienceCatalog.ts).');
  return Object.fromEntries([...block[1].matchAll(/(\w+):\s*'([^']+)'/g)].map(match => [match[1], match[2]]));
}

/** constants/config.ts'teki üretim görsel servisi adresi. */
function parseImageServer(source) {
  const match = source.match(/IMAGE_SERVER_URL\s*=[^;]*'(https:\/\/[^']+)'/);
  if (!match) throw new Error('IMAGE_SERVER_URL bulunamadı (constants/config.ts).');
  return match[1].replace(/\/$/, '');
}

/** Uygulamanın kaynak dosyalarından: dosya adları ve üretim adresi. */
function readAmbienceTargets() {
  return {
    files: parseAmbienceFiles(readFileSync(join(root, 'features/story/services/ambience/ambienceCatalog.ts'), 'utf8')),
    base: parseImageServer(readFileSync(join(root, 'constants/config.ts'), 'utf8')),
  };
}

async function main() {
  const { files, base } = readAmbienceTargets();
  const missing = [];
  for (const name of Object.values(files)) {
    const url = `${base}/i/sounds/${name}`;
    const response = await fetch(url, { method: 'HEAD' }).catch(error => ({ ok: false, status: error.message }));
    const length = Number(response.headers?.get('content-length') ?? 0);
    if (!response.ok || length === 0) missing.push(`${url} (${response.status})`);
    else console.log(`ambiyans: ${name} sunucuda (${Math.round(length / 1024)} KB).`);
  }
  if (missing.length) {
    console.error(`Ambiyans dosyaları sunucuda yok; önce yükleyin (docs/EAS-OTA.md › Ambiyans):\n${missing.join('\n')}`);
    process.exit(1);
  }
}

if (require.main === module) void main();

module.exports = { readAmbienceTargets };
