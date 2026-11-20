// Kişiye özel, süreli profil rozeti: users/{uid}.celebration
//
//   node scripts/celebration/celebration.cjs --username=ecealtin            → kuru çalışma, kimi bulduğunu gösterir
//   node scripts/celebration/celebration.cjs --username=ecealtin --apply    → rozeti yazar
//   node scripts/celebration/celebration.cjs --uid=XXXX --apply --off        → rozeti hemen söndürür
//   node scripts/celebration/celebration.cjs --username=ecealtin --notify --apply → push + uygulama içi bildirim
//
// Afiş: --poster=https://... (varsayılan aşağıda). Yazmadan önce adresin açıldığı denetlenir;
// görsel sunucusu /i/ altını 365 gün önbelleğe aldığı için afiş değişirse DOSYA ADINI değiştir.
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
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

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
  poster: 'https://blumaimg.d4tecompany.com/i/celebration/altin-bolum-19.png',
  notifyTitle: 'Bugün senin günün 💜',
  notifyMessage: 'On dokuzuncu bölüm başladı. Bluma’da yalnızca sana ait bir şey var.',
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

/** Afiş adresi açılmıyorsa rozet afişsiz yazılmaz: hata ver, yanlış adres sessizce gitmesin. */
async function checkedPoster(url) {
  if (url === 'none') return undefined;
  const res = await fetch(url, { method: 'HEAD' });
  if (!res.ok) throw new Error(`Afiş açılmıyor (${res.status}): ${url}\nYükle ya da --poster=none ver.`);
  return url;
}

/** Push worker yeni bildirim kaydını görür ve telefona iletir (pushSent:false). */
async function notify(snap) {
  const doc = {
    userId: snap.id,
    senderId: snap.id,
    type: 'announcement',
    title: arg('title') ?? DEFAULTS.notifyTitle,
    message: arg('message') ?? DEFAULTS.notifyMessage,
    // Profil sekmesi eski sürümde de var: güncelleme inmemiş olsa da kırılmaz.
    data: { route: '/(tabs)/profile', tag: 'celebration' },
    isRead: false,
    pushSent: false,
  };
  console.log({ title: doc.title, message: doc.message, route: doc.data.route });
  if (!flag('apply')) return console.log('\nKuru çalışma. Göndermek için --apply ekle.');
  await getFirestore().collection('notifications').add({
    ...doc, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
  });
  console.log('Bildirim yazıldı; push worker birkaç saniye içinde gönderir.');
}

async function main() {
  const keyFile = fs.readdirSync(path.join(ROOT, 'firebase')).find(f => f.includes('adminsdk') && f.endsWith('.json'));
  initializeApp({ credential: cert(require(path.join(ROOT, 'firebase', keyFile))) });
  const db = getFirestore();
  const snap = await findUser(db);
  const user = snap.data();
  console.log(`Hedef: ${user.displayName} (@${user.username}) uid=${snap.id}`);

  if (flag('notify')) return notify(snap);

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
      posterUrl: await checkedPoster(arg('poster') ?? DEFAULTS.poster),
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
