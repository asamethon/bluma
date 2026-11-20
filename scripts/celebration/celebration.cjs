// Kişiye özel, süreli profil rozeti: users/{uid}.celebration
//
//   node scripts/celebration/celebration.cjs --username=eceealtin            → kuru çalışma, kimi bulduğunu gösterir
//   node scripts/celebration/celebration.cjs --username=eceealtin --apply    → rozeti yazar
//   node scripts/celebration/celebration.cjs --uid=XXXX --apply --off        → rozeti hemen söndürür
//
// Varsayılan aralık: 21 Kasım 2026 00:00 → 22 Kasım 2026 00:00 (İstanbul).
// --start=ISO|now --end=ISO (ya da --hours=N), --label= --mark= --title= --note= ile değiştirilebilir.
//
// Alan SİLİNMEZ, --off yalnızca bitişi şimdiye çeker: eski sürümler oturum
// önbelleğindeki kopyayı profil kaydında geri yazar ve alan silinmiş olsaydı
// kural bu kaydı reddederdi. Tarihler bilerek sayı (epoch ms).
const path = require('path');
const fs = require('fs');
const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

const ROOT = path.resolve(__dirname, '..', '..');
const arg = name => process.argv.slice(2).find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const flag = name => process.argv.includes(`--${name}`);

const DEFAULTS = {
  label: 'Altın Bölüm',
  mark: '19',
  title: 'On dokuzuncu bölüm',
  note: 'Her hikâyenin bir altın bölümü olur. Seninki bugün başlıyor.\n\n'
    + 'Başkasına verilmedi, verilmeyecek de. Bazı şeyler sadece birine yakışır. 💜\n\n'
    + 'İyi ki doğdun, Ece.',
  start: '2026-11-21T00:00:00+03:00',
  end: '2026-11-22T00:00:00+03:00',
};

async function findUser(db) {
  const uid = arg('uid');
  if (uid) {
    const snap = await db.doc(`users/${uid}`).get();
    if (!snap.exists) throw new Error(`users/${uid} bulunamadı.`);
    return snap;
  }
  const username = arg('username')?.replace(/^@/, '');
  if (!username) throw new Error('--username= ya da --uid= gerekli.');
  const q = await db.collection('users').where('username', '==', username).limit(2).get();
  if (q.size !== 1) throw new Error(`@${username} için ${q.size} kullanıcı bulundu, --uid ile ver.`);
  return q.docs[0];
}

async function main() {
  const keyFile = fs.readdirSync(path.join(ROOT, 'firebase')).find(f => f.includes('adminsdk') && f.endsWith('.json'));
  initializeApp({ credential: cert(require(path.join(ROOT, 'firebase', keyFile))) });
  const db = getFirestore();
  const snap = await findUser(db);
  const user = snap.data();
  console.log(`Hedef: ${user.displayName} (@${user.username}) uid=${snap.id}`);

  let celebration;
  if (flag('off')) {
    if (!user.celebration) throw new Error('Bu kullanıcıda rozet yok.');
    celebration = { ...user.celebration, endsAt: Date.now() };
  } else {
    // Test için: --start=now --hours=2 → şimdi başlar, 2 saat sürer.
    const when = v => (v === 'now' ? Date.now() : Date.parse(v));
    const startsAt = when(arg('start') ?? DEFAULTS.start);
    const hours = Number(arg('hours'));
    const endsAt = hours > 0 ? startsAt + hours * 3600e3 : when(arg('end') ?? DEFAULTS.end);
    if (!(startsAt < endsAt)) throw new Error('Başlangıç bitişten önce olmalı.');
    celebration = {
      label: arg('label') ?? DEFAULTS.label,
      mark: arg('mark') ?? DEFAULTS.mark,
      title: arg('title') ?? DEFAULTS.title,
      note: arg('note') ?? DEFAULTS.note,
      startsAt,
      endsAt,
    };
  }
  console.log({ ...celebration, startsAt: new Date(celebration.startsAt).toISOString(), endsAt: new Date(celebration.endsAt).toISOString() });
  if (!flag('apply')) return console.log('\nKuru çalışma. Yazmak için --apply ekle.');
  await snap.ref.update({ celebration });
  console.log('Yazıldı.');
}

main().catch(err => { console.error(err.message); process.exit(1); });
