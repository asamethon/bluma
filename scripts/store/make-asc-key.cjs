#!/usr/bin/env node
// .p8 dosyasından fastlane'in api_key_path biçiminde JSON üretir (izin 600).
//   node scripts/store/make-asc-key.cjs ~/.app-store/AuthKey_XXXXXXXXXX.p8 <issuer_id>
// fastlane bu JSON'da "key" alanını (p8 içeriği) ister; "key_filepath"i okumaz.
// key_id dosya adından alınır. Anahtarın içeriği ekrana basılmaz.
const fs = require('fs');
const path = require('path');
const { loadKey, makeToken, DEFAULT_KEY_PATH } = require('./lib/ascClient.cjs');

const [p8, issuerId] = process.argv.slice(2);
if (!p8 || !issuerId) {
  console.error('Kullanım: node scripts/store/make-asc-key.cjs <AuthKey_XXXX.p8> <issuer_id>');
  console.error('issuer_id: App Store Connect › Users and Access › Integrations › App Store Connect API (üstte)');
  process.exit(1);
}
const m = /AuthKey_([A-Z0-9]+)\.p8$/.exec(path.basename(p8));
if (!m) throw new Error('Dosya adı AuthKey_<KEY_ID>.p8 biçiminde olmalı');
if (!/^[0-9a-f-]{36}$/i.test(issuerId)) throw new Error('issuer_id bir UUID olmalı');

const out = process.env.ASC_API_KEY_PATH || DEFAULT_KEY_PATH;
const json = { key_id: m[1], issuer_id: issuerId, key: fs.readFileSync(p8, 'utf8').trim(), in_house: false };
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `${JSON.stringify(json, null, 2)}\n`, { mode: 0o600 });
fs.chmodSync(out, 0o600);

// Yerel imza denemesi (ağ yok): anahtar ES256 ile imzalayabiliyor mu?
makeToken(loadKey(out));
console.log(`✓ ${out} yazıldı (key_id ${m[1]}, izin 600). İmza denemesi başarılı.`);
