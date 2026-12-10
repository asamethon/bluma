// Firestore → Postgres yansıtma süreci (ayrı systemd birimi: bluma-feed-sync).
//
// Açılışta her kaynağı tam eşitler, sonra canlı dinler. Akış servisi bu
// tablolara YAZMAZ; gerçek kaynak Firestore'dur (docs/V4-KODLAMA-PLANI.md §2).
//
// Kaynaklar:
//   users                          → users (silinince Akış izleri de: sync/userHooks.js)
//   users/*/following  (grup)      → follows
//   users/*/blocked    (grup)      → blocks
//   conversations                  → conversations (profil panosu)
//   stories (yayındakiler)         → stories + olay kartları (sync/events.js)
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { createPool } from '../db.js';
import { firestoreNotifier } from '../lib/firestoreNotifier.js';
import { storyEventHooks } from './events.js';
import { blockRow, conversationRow, followRow, storyRow, userRow } from './mappers.js';
import { mirrorSource } from './mirrorSource.js';
import { userPurgeHooks } from './userHooks.js';

const HEARTBEAT_MS = 60_000;

// Emülatörde (FIRESTORE_EMULATOR_HOST) kimlik bilgisi gerekmez.
const firebase = initializeApp(process.env.FIRESTORE_EMULATOR_HOST
  ? { projectId: process.env.GCLOUD_PROJECT || 'demo-bluma' }
  : { credential: applicationDefault() });
const firestore = getFirestore(firebase);
const pool = createPool();
pool.on('error', error => console.error('[pg] boşta bağlantı hatası:', error.message));

// Hikâyeler tam doküman olarak dinlenir: üretim Firestore'u canlı dinleyicide
// alan maskesini (select) desteklemiyor. Mapper yalnız gereken alanları okur.
const publishedStories = firestore.collection('stories').where('isPublished', '==', true);

const mirrors = [
  mirrorSource(pool, { source: 'users', table: 'users', query: firestore.collection('users'), toRow: userRow, hooks: userPurgeHooks(pool) }),
  mirrorSource(pool, { source: 'follows', table: 'follows', query: firestore.collectionGroup('following'), toRow: followRow }),
  mirrorSource(pool, { source: 'blocks', table: 'blocks', query: firestore.collectionGroup('blocked'), toRow: blockRow }),
  mirrorSource(pool, { source: 'conversations', table: 'conversations', query: firestore.collection('conversations'), toRow: conversationRow }),
  mirrorSource(pool, { source: 'stories', table: 'stories', query: publishedStories, toRow: storyRow, hooks: storyEventHooks(pool, { notifier: firestoreNotifier }) }),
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
