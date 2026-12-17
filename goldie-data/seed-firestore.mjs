// YALNIZ YEREL EMÜLATÖR: mağaza kareleri için demo dünyası (Firestore + Auth).
// Kimlikler server/feed/scripts/demoContent.js ile aynı (demo_*), görüntüleyen goldie_lal.
//   node goldie-data/seed-firestore.mjs
import { createRequire } from 'node:module';
import * as TR from './prose.mjs';

// SEED_LANG=en: İngilizce demo dünyası (aynı kimlikler; içerik en/content.mjs).
const EN = process.env.SEED_LANG === 'en' ? await import('./en/content.mjs') : null;
const { ADANIN_18, KIRIK_24, SONTREN_11, SONTREN_12, filler } = EN ?? TR;

process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8787';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
const ROOT = new URL('..', import.meta.url).pathname;
const require = createRequire(ROOT + 'package.json');
const jiti = require('jiti')(ROOT, { alias: { '@': ROOT } });
const { chapterHash } = jiti('./features/story/utils/chapterIdentity.ts');
const { chapterLines } = jiti('./features/story/utils/paragraphAnchors.ts');
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');

const app = initializeApp({ projectId: 'demo-bluma-local' });
const db = getFirestore(app);
const IMG = 'http://127.0.0.1:8799';
const ASSETS = IMG + (EN?.ASSET_PREFIX ?? '');
const now = Date.now();
const ago = min => Timestamp.fromMillis(now - min * 60_000);
const VIEWER = 'goldie_lal';

const USERS = [
  [VIEWER, 'lalokur', 'Lal', 'reader', 'Gece okurum, sabah yazarım. Şimdilik iki hikâye.'],
  ['demo_isik', 'isiksokak', 'Işık', 'isik'], ['demo_defne', 'defnedeniz', 'Defne', 'defne', 'Ada, deniz ve eski defterler.'],
  ['demo_mert', 'mertyazar', 'Mert', 'mert', 'Son Tren’in yazarı. Bölümler cuma 21:00’de.'],
  ['demo_elif', 'elifkalem', 'Elif', 'elif', 'Kırık Camlar bitti. Sıradaki kışa.'],
  ['demo_ece', 'eceokur', 'Ece', 'ece'], ['demo_baran', 'baranokuyor', 'Baran', 'baran'], ['demo_su', 'suyunsesi', 'Su', 'su'],
  ['demo_kaan', 'kaangece', 'Kaan', 'kaan'], ['demo_ada', 'adaokuyor', 'Ada', 'ada'], ['demo_nehir', 'nehirsatir', 'Nehir', 'nehir'],
  ['demo_deniz', 'denizdalga', 'Deniz', 'deniz'], ['demo_zeynep', 'zeynepmasal', 'Zeynep', 'zeynep'],
];

// [id, yazar, başlık, kategori, bölüm, görüntülenme, dk, kapak, açıklama, ek]
const STORIES = [
  ['demo_sontren', 'demo_mert', 'Son Tren', 'mystery', 12, 1200, 96, 'son-tren', 'Gece yarısı kalkan tren, haritada olmayan duraklar ve iki kez delinmiş bir bilet.', { titles: { 7: 'Delinmiş Bilet', 11: 'Gece Yarısı', 12: 'Üçüncü Durak' }, text: { 11: SONTREN_11, 12: SONTREN_12 } }],
  ['demo_adanin', 'demo_defne', 'Adanın Defteri', 'drama', 18, 5400, 140, 'adanin-defteri', 'Annesinden kalan defter, Nehir’i yıllar sonra adaya geri çağırıyor.', { titles: { 18: 'Fener' }, text: { 18: ADANIN_18 }, pick: true }],
  ['demo_kirik', 'demo_elif', 'Kırık Camlar', 'romance', 24, 8100, 180, 'kirik-camlar', 'Yedi kış boyunca kilitlenmeyen bir kapı ve geri dönmesi beklenen biri.', { titles: { 24: 'Kar' }, text: { 24: KIRIK_24 }, completed: true, pick: true }],
  ['demo_gece', 'demo_kaan', 'Gece Vardiyası', 'horror', 7, 910, 40, 'gece-vardiyasi', 'Saat üçten sonra hastanenin dördüncü katında kimse kalmamalı.', {}],
  ['demo_sisli', 'demo_zeynep', 'Sisli Orman', 'fantasy', 9, 640, 54, 'sisli-orman', 'Ağaçların hatırladığı bir orman ve kaybolan bir köy.', {}],
  ['demo_kizil', 'demo_baran', 'Kızıl Gezegen', 'sci_fi', 6, 2300, 48, 'kizil-gezegen', 'Dönüş bileti olmayan bir yolculuk.', {}],
  ['demo_ucseker', 'demo_su', 'Üç Şekerli Kahve', 'comedy', 11, 1900, 70, 'uc-sekerli-kahve', 'Nazlı teyze mahallenin bütün sırlarını bilir. Neredeyse.', {}],
  ['goldie_mavikapi', VIEWER, 'Mavi Kapı', 'fantasy', 6, 430, 38, 'mavi-kapi', 'Büyükannemin evinde hiç açılmayan bir kapı vardı.', { titles: { 1: 'Anahtar', 2: 'Eşik', 3: 'Öteki Oda', 4: 'Saatler', 5: 'Mavi', 6: 'Dönüş' } }],
  ['goldie_yazsonu', VIEWER, 'Yaz Sonu', 'romance', 3, 120, 18, 'yaz-sonu', 'Bir eylül mektubu ve cevapsız kalan üç soru.', { titles: { 1: 'Mektup', 2: 'İskele', 3: 'Eylül' } }],
];

const SONGS = {
  demo_adanin_c18: { title: 'Fener', artist: 'Ayaz Kıyı', art: 'deniz-feneri', trackId: 900000101, mood: 'sea' },
  demo_sontren_c11: { title: 'Gece Treni', artist: 'Kuzey Sesi', art: 'gece-treni', trackId: 900000102, mood: 'night' },
  demo_sontren_c12: { title: 'Son Durak', artist: 'Ayaz Kıyı', art: 'son-durak', trackId: 900000103, mood: 'night' },
  goldie_mavikapi_c6: { title: 'Peron', artist: 'Kuzey Sesi', art: 'peron', trackId: 900000104, mood: 'rain' },
};

// Kırık Camlar 24: paragraf yorumları. [satır sırası, [yazar, metin, beğeni, dakika önce][]]
const PARAGRAPH_COMMENTS = [
  [1, [
    ['demo_ada', 'Bu cümleyi okuyunca telefonu bırakıp pencereye baktım. Gerçekten.', 212, 50],
    ['demo_ece', 'Bütün hikâyenin özeti bu satır.', 148, 140],
    ['demo_nehir', 'Ekran görüntüsünü aldım, defterime yazacağım.', 96, 300],
    ['demo_isik', 'Elif, bunu nasıl yazdın? Üç kez okudum.', 71, 420],
    ['demo_su', 'Kırık camdan içeri dolan soğuk… yedi kışın hepsi bu cümlede.', 54, 600],
    ['demo_baran', 'Bu satırla başlayan bir şarkı olmalı.', 33, 900],
  ], 128],
  [3, [['demo_deniz', 'Yedi kış boyunca kapıyı açık bırakmak. Ağladım.', 88, 80], ['demo_zeynep', 'Kilitlemediği için mi döndü, yoksa döneceğini bildiği için mi kilitlemedi?', 41, 200]], 37],
  [6, [['demo_kaan', '“Kilitli değilmiş.” En sade, en ağır cümle.', 64, 30]], 52],
  [8, [['demo_ada', 'Son satır. Bu kez içeri soğuk dolmadı. Teşekkürler Elif.', 120, 20]], 89],
];

function chapterText(storyId, title, index, extra) {
  const paragraphs = extra.text?.[index] ?? filler(title, index);
  return paragraphs.join('\n\n');
}

const D = EN ? { USERS: EN.USERS, STORIES: EN.STORIES, SONGS: EN.SONGS, PARAGRAPH_COMMENTS: EN.PARAGRAPH_COMMENTS }
  : { USERS, STORIES, SONGS, PARAGRAPH_COMMENTS };

async function main() {
  const { USERS, STORIES, SONGS, PARAGRAPH_COMMENTS } = D;
  const auth = getAuth(app);
  const batchOps = [];
  const set = (ref, data, opts) => batchOps.push([ref, data, opts]);

  // Auth: görüntüleyen + yazarlar (parola yalnız yerel emülatör içindir).
  for (const [uid, , name] of USERS) {
    const values = { email: `${uid.replace('demo_', '').replace('goldie_', '')}@bluma.test`, password: 'BlumaTest123!', displayName: name, emailVerified: true };
    await auth.getUser(uid).then(() => auth.updateUser(uid, values), () => auth.createUser({ uid, ...values }));
  }

  for (const [uid, username, displayName, avatar, bio] of USERS) {
    const own = STORIES.filter(s => s[1] === uid).length;
    set(db.doc(`users/${uid}`), {
      displayName, username, authProvider: 'email', bio: bio ?? '', interests: ['romance', 'mystery', 'fantasy', 'drama'],
      intent: uid === VIEWER ? 'both' : 'writer', profileImage: `${IMG}/avatars/${avatar}.png`,
      // EN: 1000 altı; profil istatistiği İngilizcede 'b' (bin) ekiyle '1.2b' gösteriyor (ProfileStatCell).
      followersCount: uid === VIEWER ? 48 : EN ? 600 + (username.length * 41) % 390 : 300 + username.length * 97, followingCount: uid === VIEWER ? 12 : 40,
      storiesCount: own, privacy: { privateAccount: false, showActivity: true, allowMessages: true, discoverable: true, boardPosts: 'everyone' },
      createdAt: ago(60 * 24 * 300), updatedAt: ago(60),
    });
    set(db.doc(`users/${uid}/private/account`), { email: `${username}@bluma.test` }, { merge: true });
  }
  // Görüntüleyen bütün yazarları takip eder.
  for (const [uid] of USERS.slice(1)) {
    set(db.doc(`users/${VIEWER}/following/${uid}`), { createdAt: ago(60 * 24 * 20) });
    set(db.doc(`users/${uid}/followers/${VIEWER}`), { createdAt: ago(60 * 24 * 20) });
  }

  for (const [i, [id, authorId, title, category, count, views, minutes, cover, description, extra]] of STORIES.entries()) {
    const chapters = Array.from({ length: count }, (_, k) => {
      const n = k + 1;
      const content = chapterText(id, title, n, extra);
      return { id: `${id}_c${n}`, n, title: extra.titles?.[n] ?? (EN ? EN.chapterTitle(n) : `${n}. Bölüm`), content };
    });
    const draft = id === 'goldie_yazsonu';
    set(db.doc(`stories/${id}`), {
      title, description, content: '', authorId, coverImage: `${ASSETS}/covers/${cover}.png`, category,
      tags: [category], isCompleted: !!extra.completed, isPublished: !draft, isPremium: false, isEditorsPick: !!extra.pick,
      chaptersCount: count, chaptersInSubcollection: true, chapterTitles: chapters.map(c => c.title),
      chapterIds: chapters.map(c => c.id), chapterHashes: chapters.map(c => chapterHash(c.content)),
      chapterWordCounts: chapters.map(c => c.content.split(/\s+/).length),
      readingTime: minutes, likesCount: Math.round(views / 9), commentsCount: Math.round(views / 25), viewsCount: views,
      language: EN?.LANGUAGE ?? 'tr', targetAudience: id === 'demo_gece' ? 'teen' : 'all', lastNotifiedChapterCount: count,
      createdAt: ago(60 * 24 * (40 + i * 9)), updatedAt: ago(60 * (i + 2)),
    });
    for (const c of chapters) {
      set(db.doc(`stories/${id}/chapters/${c.n - 1}`), { title: c.title, content: c.content, order: c.n - 1,
        wordCount: c.content.split(/\s+/).length, likesCount: 20 + c.n * 3, sourceId: c.id });
      const song = SONGS[c.id];
      if (song) {
        set(db.doc(`stories/${id}/chapterExtras/${c.id}`), {
          song: { provider: 'itunes', trackId: song.trackId, title: song.title, artist: song.artist,
            artworkUrl: `${ASSETS}/songs/${song.art}.png`, durationMs: 214000, appleMusicUrl: null, storefront: EN?.STOREFRONT ?? 'tr' },
          mood: song.mood, hasPoll: false, updatedAt: ago(90),
        });
      }
    }
    if (id === 'demo_kirik') {
      const last = chapters.at(-1);
      const lines = chapterLines(KIRIK_24).flat();
      const counts = {}; let total = 0;
      for (const [order, comments, shown] of PARAGRAPH_COMMENTS) {
        const key = lines[order].key; counts[key] = shown; total += shown;
        for (const [ci, [userId, content, likesCount, min]] of comments.entries()) {
          set(db.doc(`stories/${id}/comments/goldie_p${order}_${ci}`), {
            storyId: id, userId, content, likesCount, createdAt: ago(min), chapterId: last.id, chapterIndex: last.n - 1,
            paragraphKey: key, paragraphOrder: order, paragraphExcerpt: KIRIK_24[order].slice(0, 120),
          });
        }
      }
      set(db.doc(`stories/${id}/chapterStats/${last.id}`), { commentsCount: total + 64, paragraphCounts: counts, paragraphAnchors: {}, lastParagraphKey: lines[1].key });
    }
  }

  if (EN) {
    const [id, , title, , count, , minutes, , , extra] = STORIES.find(s => s[0] === EN.DRAFT.storyId);
    const drafts = Array.from({ length: count }, (_, k) => ({ title: extra.titles[k + 1], content: chapterText(id, title, k + 1, extra), sourceId: `${id}_c${k + 1}` }));
    drafts.push({ title: EN.DRAFT.title, content: EN.DRAFT.content, sourceId: EN.DRAFT.sourceId });
    const words = drafts.map(d => d.content.split(/\s+/).length);
    drafts.forEach((d, order) => set(db.doc(`stories/${id}/draftChapters/${order}`), { ...d, order, wordCount: words[order], updatedAt: ago(30) }));
    set(db.doc(`stories/${id}/draftChapters/_meta`), { chapterTitles: drafts.map(d => d.title), chapterWordCounts: words, chaptersCount: drafts.length,
      isBook: true, readingTime: minutes > 0 ? 3 : 0, chaptersInSubcollection: true, updatedAt: ago(30) });
  }

  // Okumaya devam: Kırık Camlar son bölüm, Adanın Defteri 18, Son Tren 11.
  for (const [storyId, chapterIndex, scrollRatio, min] of [['demo_kirik', 23, 0.1, 5], ['demo_adanin', 17, 0.05, 30], ['demo_sontren', 10, 0.4, 90]]) {
    set(db.doc(`users/${VIEWER}/readingProgress/${storyId}`), { chapterIndex, chapterId: `${storyId}_c${chapterIndex + 1}`, scrollRatio, updatedAt: ago(min) });
  }

  // Sezon tanıtımları kapalı (yılbaşı ikonu şeridi, Wrapped kartı).
  set(db.doc('config/seasonalIcon'), { enabled: false });
  set(db.doc('config/wrapped'), { enabled: false });

  for (let i = 0; i < batchOps.length; i += 400) {
    const batch = db.batch();
    for (const [ref, data, opts] of batchOps.slice(i, i + 400)) batch.set(ref, data, opts ?? {});
    await batch.commit();
  }
  console.log(`seed-firestore: ${batchOps.length} belge, ${USERS.length} kullanıcı, ${STORIES.length} hikâye.`);
}

main().then(() => process.exit(0), error => { console.error(error); process.exit(1); });
