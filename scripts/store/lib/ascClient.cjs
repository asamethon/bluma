// App Store Connect API istemcisi: JWT (ES256), istek, sayfalama, yükleme operasyonları.
// Anahtar: ~/.app-store/asc-api-key.json (fastlane biçimi: key_id, issuer_id, key | key_filepath).
// Bağımlılık yok: Node 18+ crypto + fetch.
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const API = 'https://api.appstoreconnect.apple.com';
const DEFAULT_KEY_PATH = path.join(os.homedir(), '.app-store/asc-api-key.json');
const expandHome = (p) => (p.startsWith('~/') ? path.join(os.homedir(), p.slice(2)) : p);

function loadKey(keyPath = process.env.ASC_API_KEY_PATH || DEFAULT_KEY_PATH) {
  const file = expandHome(keyPath);
  if (!fs.existsSync(file)) throw new Error(`Anahtar dosyası yok: ${file} (şablon: scripts/store/asc-api-key.example.json)`);
  const cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!cfg.key_id || !cfg.issuer_id) throw new Error(`${file}: key_id ve issuer_id gerekli`);
  let pem = cfg.key;
  if (!pem && cfg.key_filepath) pem = fs.readFileSync(path.resolve(path.dirname(file), expandHome(cfg.key_filepath)), 'utf8');
  if (!pem) throw new Error(`${file}: key ya da key_filepath gerekli`);
  return { keyId: cfg.key_id, issuerId: cfg.issuer_id, pem: pem.replace(/\\n/g, '\n') };
}

const b64url = (buf) => Buffer.from(buf).toString('base64url');

function makeToken({ keyId, issuerId, pem }) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'ES256', kid: keyId, typ: 'JWT' }));
  const payload = b64url(JSON.stringify({ iss: issuerId, iat: now, exp: now + 15 * 60, aud: 'appstoreconnect-v1' }));
  const sig = crypto.sign('sha256', Buffer.from(`${header}.${payload}`), { key: pem, dsaEncoding: 'ieee-p1363' });
  return { token: `${header}.${payload}.${b64url(sig)}`, until: now + 12 * 60 };
}

function createClient(key = loadKey()) {
  let auth = makeToken(key);
  const bearer = () => {
    if (Date.now() / 1000 > auth.until) auth = makeToken(key);
    return auth.token;
  };

  async function request(method, urlOrPath, body) {
    const url = urlOrPath.startsWith('http') ? urlOrPath : `${API}${urlOrPath}`;
    for (let attempt = 1; ; attempt++) {
      const res = await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${bearer()}`, 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      });
      if ((res.status === 429 || res.status >= 500) && attempt < 4) {
        await sleep(2000 * attempt);
        continue;
      }
      const text = await res.text();
      const json = text ? JSON.parse(text) : {};
      if (!res.ok) {
        const detail = (json.errors || []).map((e) => `${e.title}: ${e.detail}`).join(' | ');
        throw new Error(`${method} ${url.replace(API, '')} → ${res.status} ${detail}`);
      }
      return json;
    }
  }

  // GET + links.next sayfalaması; { data, included }
  async function getAll(p) {
    const data = [];
    const included = [];
    let next = p;
    while (next) {
      const page = await request('GET', next);
      data.push(...(page.data || []));
      included.push(...(page.included || []));
      next = page.links && page.links.next;
    }
    return { data, included };
  }

  return { request, getAll };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function bundleId() {
  const app = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../app.json'), 'utf8'));
  return app.expo.ios.bundleIdentifier;
}

// Uygulama + iOS sürümü + sürüm yerelleştirmeleri (locale → kayıt)
async function findVersion(api, versionString) {
  const apps = await api.request('GET', `/v1/apps?filter[bundleId]=${encodeURIComponent(bundleId())}`);
  const app = (apps.data || [])[0];
  if (!app) throw new Error(`Uygulama bulunamadı: ${bundleId()}`);
  const vs = await api.request(
    'GET',
    `/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&filter[versionString]=${versionString}`
  );
  const version = (vs.data || [])[0];
  if (!version) throw new Error(`iOS ${versionString} sürümü App Store Connect'te yok`);
  const locs = await api.getAll(`/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations?limit=50`);
  const byLocale = Object.fromEntries(locs.data.map((l) => [l.attributes.locale, l]));
  return { app, version, byLocale };
}

// uploadOperations'ı dosyadan parça parça PUT eder
async function runUploadOperations(file, operations) {
  const fd = fs.openSync(file, 'r');
  try {
    for (const op of operations) {
      const chunk = Buffer.alloc(op.length);
      fs.readSync(fd, chunk, 0, op.length, op.offset);
      const headers = Object.fromEntries((op.requestHeaders || []).map((h) => [h.name, h.value]));
      const res = await fetch(op.url, { method: op.method, headers, body: chunk });
      if (!res.ok) throw new Error(`Parça yüklenemedi (offset ${op.offset}): ${res.status}`);
    }
  } finally {
    fs.closeSync(fd);
  }
}

const md5 = (file) => crypto.createHash('md5').update(fs.readFileSync(file)).digest('hex');

module.exports = { createClient, loadKey, makeToken, findVersion, runUploadOperations, md5, sleep, bundleId, DEFAULT_KEY_PATH };
