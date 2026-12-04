// Firestore → Postgres yansıtma süreci (ayrı systemd birimi: bluma-feed-sync).
//
// Açılışta her kaynağı tam eşitler, sonra canlı dinler. Akış servisi bu
// tablolara YAZMAZ; gerçek kaynak Firestore'dur (docs/V4-KODLAMA-PLANI.md §2).
//
// Kaynaklar:
//   users                          → users
//   users/*/following  (grup)      → follows
//   users/*/blocked    (grup)      → blocks
//   conversations                  → conversations (profil panosu)
//   stories (yayındakiler)         → stories + olay kartları (sync/events.js)
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { createPool } from '../db.js';
import { storyEventHooks } from './events.js';
import { blockRow, conversationRow, followRow, storyRow, userRow } from './mappers.js';
import { mirrorSource } from './mirrorSource.js';

const HEARTBEAT_MS = 60_000;

// Emülatörde (FIRESTORE_EMULATOR_HOST) kimlik bilgisi gerekmez.
const firebase = initializeApp(process.env.FIRESTORE_EMULATOR_HOST
  ? { projectId: process.env.GCLOUD_PROJECT || 'demo-bluma' }
  : { credential: applicationDefault() });
const firestore = getFirestore(firebase);
const pool = createPool();
pool.on('error', error => console.error('[pg] boşta bağlantı hatası:', error.message));

// Hikâyelerde yalnız kartın ve olayın gereken alanları istenir: `content`
// (eski hikâyelerde bütün metin) her okunma sayacı değişiminde yeniden
// indirilmesin. Okuma ücreti doküman başınadır, değişmez; kazanç bant
// genişliği. Emülatörde denendi; canlıda dinleyici alan maskesini reddederse
// STORIES_FULL_DOCS=1 ile maskesiz dinlenir.
const STORY_FIELDS = ['authorId', 'title', 'coverImage', 'category', 'chaptersCount', 'viewsCount', 'readingTime',
  'isCompleted', 'targetAudience', 'isHidden', 'deletingAt', 'chapterIds', 'chapterTitles', 'createdAt', 'updatedAt'];
const storiesQuery = firestore.collection('stories').where('isPublished', '==', true);
const publishedStories = process.env.STORIES_FULL_DOCS === '1' ? storiesQuery : storiesQuery.select(...STORY_FIELDS);

const mirrors = [
  mirrorSource(pool, { source: 'users', table: 'users', query: firestore.collection('users'), toRow: userRow }),
  mirrorSource(pool, { source: 'follows', table: 'follows', query: firestore.collectionGroup('following'), toRow: followRow }),
  mirrorSource(pool, { source: 'blocks', table: 'blocks', query: firestore.collectionGroup('blocked'), toRow: blockRow }),
  mirrorSource(pool, { source: 'conversations', table: 'conversations', query: firestore.collection('conversations'), toRow: conversationRow }),
  mirrorSource(pool, { source: 'stories', table: 'stories', query: publishedStories, toRow: storyRow, hooks: storyEventHooks(pool) }),
];

const timer = setInterval(() => {
  for (const mirror of mirrors) {
    mirror.heartbeat().catch(error => console.error(`[${mirror.source}] nabız yazılamadı:`, error.message));
  }
}, HEARTBEAT_MS);

console.log('Bluma Akış sync başladı: users, follows, blocks, conversations, stories.');

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    clearInterval(timer);
    void pool.end().finally(() => process.exit(0));
  });
}
