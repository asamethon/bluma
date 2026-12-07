// Demo betiklerinin ortak güvenlik kapısı: yalnız yerel geliştirme veritabanı.
//   - NODE_ENV production olmamalı,
//   - DATABASE_URL'in sunucusu localhost/127.0.0.1/::1 olmalı,
//   - veritabanı adında "dev" geçmeli.
export function assertLocalDevDb(url) {
  if (process.env.NODE_ENV === 'production') throw new Error('NODE_ENV=production: demo verisi yazılmaz.');
  let parsed;
  try { parsed = new URL(url); } catch { throw new Error('DATABASE_URL geçersiz ya da yok.'); }
  const host = parsed.hostname.replace(/^\[|\]$/g, '');
  const db = parsed.pathname.slice(1);
  if (!['localhost', '127.0.0.1', '::1'].includes(host)) throw new Error(`Yerel olmayan sunucu (${host}): durdu.`);
  if (!/dev/.test(db)) throw new Error(`Veritabanı adında "dev" yok (${db}): durdu.`);
}
