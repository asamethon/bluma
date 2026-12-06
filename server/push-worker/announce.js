// Toplu duyuru — sürüm çıktığında tüm kullanıcılara haber vermek için.
//
// Her güncellemede değil, YALNIZCA istendiğinde elle çalıştırılır.
//
//   node announce.js --tag v2.1 --title "..." --message "..." --dry-run
//   node announce.js --tag v2.1 --title "..." --message "..." --url <store>
//   node announce.js ... --locale tr     # yalnız uygulama dili Türkçe olanlar
//
// --locale: dil önce userPushTokens.language'dan (uygulama her oturumda güncel
// arayüz dilini yazar), yoksa users/{uid}/private/account.signupLanguage'dan
// okunur. Dili hiç bilinmeyen kullanıcı (ikisi de yok ya da "unknown") DAHİL
// edilir: Bluma ağırlıkla Türkçe. Kuru çalıştırma üç sayıyı da yazar.
//
// Push'u kendisi gönderir (100'lük gruplar hâlinde) ve uygulama içi bildirim
// kaydını `pushSent: true` ile yazar; worker'ın limit(50) dinleyicisi toplu
// yazımda kaçırdığı için ondan geçmiyoruz.
//
// `--tag` aynı duyurunun iki kez gitmesini önler: etiketi alan kullanıcı
// atlanır, yani script'i güvenle tekrar çalıştırabilirsin.
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { sendExpoPushBatch } from './expoPush.js';

const app = initializeApp({ credential: applicationDefault() });
const db = getFirestore(app);

const DRY_RUN = process.argv.includes('--dry-run');
const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? null : process.argv[i + 1];
};

const TAG = arg('tag');
const TITLE = arg('title');
const MESSAGE = arg('message');
const URL = arg('url');       // mağaza bağlantısı — harici açılır
const ROUTE = arg('route') || (!URL ? '/notifications' : null); // varsayılan: duyuru listesi
const LOCALE = arg('locale');
const localeCount = { match: 0, other: 0, unknown: 0, otherByLanguage: {} };

/** 'tr' filtresi 'tr' ve 'tr-TR'yi kabul eder; 'pt' filtresi 'pt-BR'yi de. */
const sameLanguage = (lang, wanted) => lang === wanted || lang.startsWith(`${wanted}-`);

/** Küçük harfe çevrilmiş dil kodu; boş ya da "unknown" → null. */
const known = (value) => {
  const lang = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return lang && lang !== 'unknown' ? lang : null;
};

async function languageOf(userId, tokenData) {
  const fromToken = known(tokenData.language);
  if (fromToken) return fromToken;
  const account = await db.doc(`users/${userId}/private/account`).get();
  return known(account.exists ? account.data().signupLanguage : null);
}

/** Bu duyuruyu zaten alan kullanıcılar (etikete göre). */
async function alreadyNotified() {
  const snap = await db.collection('notifications')
    .where('type', '==', 'announcement')
    .where('data.tag', '==', TAG)
    .get();
  return new Set(snap.docs.map((d) => d.data().userId));
}

/** Push token'ı olan ve push'u kapatmamış kullanıcılar. */
async function recipients(skip) {
  const tokens = await db.collection('userPushTokens').get();
  const out = [];
  for (const doc of tokens.docs) {
    if (skip.has(doc.id)) continue;
    const token = doc.data().expoPushToken;
    if (!token) continue;

    const settings = await db.collection('notificationSettings').doc(doc.id).get();
    if (settings.exists && settings.data().pushNotifications === false) continue;

    if (LOCALE) {
      const lang = await languageOf(doc.id, doc.data());
      if (lang === null) localeCount.unknown += 1;
      else if (sameLanguage(lang, LOCALE.toLowerCase())) localeCount.match += 1;
      else {
        localeCount.other += 1;
        localeCount.otherByLanguage[lang] = (localeCount.otherByLanguage[lang] ?? 0) + 1;
        continue;
      }
    }

    out.push({ userId: doc.id, token });
  }
  return out;
}

async function main() {
  if (!TAG || !TITLE || !MESSAGE) {
    console.log('Kullanım: --tag <etiket> --title "..." --message "..." [--url <adres>] [--route </ekran>] [--locale tr] [--dry-run]');
    return;
  }

  const skip = await alreadyNotified();
  const targets = await recipients(skip);
  console.log(
    `${targets.length} alıcı (${skip.size} kişi "${TAG}" duyurusunu zaten aldı).` +
    (DRY_RUN ? ' DRY RUN — hiçbir şey gönderilmeyecek.' : '')
  );
  if (LOCALE) {
    const others = Object.entries(localeCount.otherByLanguage).sort((a, b) => b[1] - a[1]).map(([l, n]) => `${l} ${n}`).join(', ');
    console.log(`Dil "${LOCALE}": ${localeCount.match} kişi ${LOCALE} (dahil), ${localeCount.unknown} kişi bilinmeyen (dahil), ${localeCount.other} kişi başka dil (atlandı${others ? `: ${others}` : ''}).`);
  }
  console.log(`Başlık : ${TITLE}\nMesaj  : ${MESSAGE}`);
  if (ROUTE) console.log(`Rota   : ${ROUTE}`);
  if (URL) console.log(`Bağlantı: ${URL}`);
  if (DRY_RUN || targets.length === 0) return;

  const data = { type: 'announcement', tag: TAG, ...(URL ? { url: URL } : {}), ...(ROUTE ? { route: ROUTE } : {}) };

  const results = await sendExpoPushBatch(
    targets.map((t) => ({ to: t.token, title: TITLE, body: MESSAGE, data }))
  );
  const delivered = results.filter((r) => r?.status === 'ok').length;

  // Uygulama içi kayıt: push kaçsa bile bildirim listesinde görünür.
  for (let i = 0; i < targets.length; i += 400) {
    const batch = db.batch();
    for (const t of targets.slice(i, i + 400)) {
      batch.set(db.collection('notifications').doc(), {
        userId: t.userId,
        senderId: t.userId,
        type: 'announcement',
        title: TITLE,
        message: MESSAGE,
        data,
        isRead: false,
        pushSent: true,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
    await batch.commit();
  }

  console.log(`\nBitti. Push ulaşan: ${delivered}/${targets.length}. Uygulama içi kayıt: ${targets.length}.`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Duyuru başarısız:', error);
    process.exit(1);
  });
