// Eski sürümün bölüm beğenilerini yeni yola yansıtır (tek yönlü, eskiden yeniye).
//
//   eski:  stories/{s}/chapters/{index}/likes/{uid}         (mağazadaki sürüm yazar)
//   yeni:  stories/{s}/chapterStats/{chapterId}/likes/{uid} (+ likesCount)
//
// Eşleme hikâyedeki chapterIds/chapterHashes ile, istemciyle AYNI çözümleyiciyle
// (chapterIdentity.js). Kimliği çözülemeyen bölüm yansıtılmaz: istemci de o
// bölümde eski yolu kullanır.
//
// Tekrarsızlık: yansıma kaydı `mirroredFrom` (eski kaydın yolu) taşır ve her
// yazım transaction içinde "kayıt yoksa oluştur + sayaç +1" / "kayıt bu eski
// kayıttan geldiyse sil + sayaç -1" olarak yapılır. Aynı olay iki kez gelse
// de, süreç yeniden başlasa da sayaç bir kez oynar.
//
// Kapalıyken kaçanlar: `likes` koleksiyon grubu FİLTRESİZ dinlenir (watchAdded
// gibi "son 50" penceresiyle değil; pencereden düşen kayıt silinmiş görünürdü).
// İlk anlık görüntüde hem eski kayıtlar hem yansımalar vardır; ikisi
// karşılaştırılıp eksik yansımalar eklenir, kaynağı silinmiş yansımalar silinir.
//
// Kullanıcı yeni sürümde beğeniyi geri alırsa (yansıma silinir, eski kayıt
// durur) eski kayıt yeniden yansıtılmasın diye chapterLikeMirrorSkips'e not
// düşülür; eski kayıt silinince not da silinir. (Koleksiyon yalnızca Admin SDK
// içindir; kuralı yok, istemciye kapalı.)
import { FieldValue } from 'firebase-admin/firestore';
import { resolveChapterId } from './chapterIdentity.js';

const LEGACY = /^stories\/([^/]+)\/chapters\/(\d+)\/likes\/([^/]+)$/;
const MIRROR = /^stories\/([^/]+)\/chapterStats\/([^/]+)\/likes\/([^/]+)$/;

export function watchChapterLikeMirror(db, { onReady } = {}) {
  const state = {
    stories: new Map(),     // storyId → { chapterIds, chapterHashes, chaptersCount }
    legacy: new Map(),      // eski kayıt yolu → { storyId, index, userId, createdAt }
    mirrors: new Map(),     // eski kayıt yolu → yansıma yolu
    queue: Promise.resolve(),
  };
  const enqueue = work => {
    state.queue = state.queue.then(work).catch(error => console.error('[chapterLikes] hata:', error?.message || error));
  };
  const skipRef = path => db.collection('chapterLikeMirrorSkips').doc(path.replaceAll('/', '|'));

  /**
   * Bölüm metni TAZE okunur: eski sürüm içeriği kaydırmış olabilir, bayat
   * metin yanlış bölüme eşlerdi. Toplu uzlaştırmada aynı bölüm `memo` ile
   * bir kez okunur.
   */
  async function chapterContent(storyId, index, memo) {
    const key = `${storyId}/${index}`;
    if (memo?.has(key)) return memo.get(key);
    const snap = await db.doc(`stories/${storyId}/chapters/${index}`).get();
    const text = typeof snap.get('content') === 'string' ? snap.get('content') : null;
    memo?.set(key, text);
    return text;
  }

  async function mirror(path, memo) {
    const entry = state.legacy.get(path);
    const story = entry && state.stories.get(entry.storyId);
    if (!story?.chapterIds) return;
    const content = await chapterContent(entry.storyId, entry.index, memo);
    const chapterId = content === null ? null : resolveChapterId(story, entry.index, content);
    if (!chapterId) return;
    const stats = db.doc(`stories/${entry.storyId}/chapterStats/${chapterId}`);
    const target = stats.collection('likes').doc(entry.userId);
    const created = await db.runTransaction(async tx => {
      const [existing, skip] = await Promise.all([tx.get(target), tx.get(skipRef(path))]);
      if (existing.exists || skip.exists) return false;
      tx.create(target, { userId: entry.userId, createdAt: entry.createdAt ?? FieldValue.serverTimestamp(), mirroredFrom: path });
      tx.set(stats, { likesCount: FieldValue.increment(1) }, { merge: true });
      return true;
    });
    if (created) state.mirrors.set(path, target.path);
  }

  async function unmirror(path) {
    const targetPath = state.mirrors.get(path);
    if (targetPath) {
      const target = db.doc(targetPath);
      await db.runTransaction(async tx => {
        const existing = await tx.get(target);
        if (!existing.exists || existing.get('mirroredFrom') !== path) return;
        tx.delete(target);
        tx.set(target.parent.parent, { likesCount: FieldValue.increment(-1) }, { merge: true });
      });
      state.mirrors.delete(path);
    }
    await skipRef(path).delete();
  }

  /** İlk anlık görüntü: iki yönü karşılaştırıp uzlaştırır. */
  async function reconcile(docs) {
    state.legacy.clear();
    state.mirrors.clear();
    for (const doc of docs) track(doc);
    for (const path of [...state.mirrors.keys()]) if (!state.legacy.has(path)) await unmirror(path);
    const memo = new Map();
    for (const path of state.legacy.keys()) if (!state.mirrors.has(path)) await mirror(path, memo);
    console.log(`[chapterLikes] uzlaştırma: ${state.legacy.size} eski kayıt, ${state.mirrors.size} yansıma`);
  }

  function track(doc) {
    const legacy = LEGACY.exec(doc.ref.path);
    if (legacy) {
      state.legacy.set(doc.ref.path, { storyId: legacy[1], index: Number(legacy[2]), userId: legacy[3], createdAt: doc.get('createdAt') ?? null });
      return 'legacy';
    }
    if (MIRROR.test(doc.ref.path) && typeof doc.get('mirroredFrom') === 'string') {
      state.mirrors.set(doc.get('mirroredFrom'), doc.ref.path);
      return 'mirror';
    }
    return null;
  }

  async function onChange(change) {
    const path = change.doc.ref.path;
    if (change.type === 'added') {
      if (track(change.doc) === 'legacy' && !state.mirrors.has(path)) await mirror(path);
    } else if (change.type === 'removed') {
      if (LEGACY.test(path)) {
        state.legacy.delete(path);
        await unmirror(path);
      } else if (MIRROR.test(path)) {
        const source = change.doc.get('mirroredFrom');
        if (typeof source !== 'string' || state.mirrors.get(source) !== path) return;
        state.mirrors.delete(source);
        // Kaynak duruyorsa kullanıcı yeni sürümde beğeniyi geri aldı.
        if (state.legacy.has(source)) await skipRef(source).set({ createdAt: FieldValue.serverTimestamp() });
      }
    }
  }

  function listen(query, label, handle) {
    let first = true;
    const unsubscribe = query.onSnapshot(snapshot => {
      const isFirst = first;
      first = false;
      enqueue(() => handle(snapshot, isFirst));
    }, error => {
      console.error(`[chapterLikes] ${label} dinleyici hatası, 10 sn sonra yeniden bağlanılacak:`, error?.message || error);
      unsubscribe();
      setTimeout(() => listen(query, label, handle), 10_000);
    });
  }

  const identityOf = doc => ({ chapterIds: doc.get('chapterIds'), chapterHashes: doc.get('chapterHashes'), chaptersCount: doc.get('chaptersCount') });
  const sameIdentity = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  // Önce hikâyeler (eşleme için gerekli), sonra beğeniler.
  let likesAttached = false;
  listen(db.collection('stories'), 'stories', async snapshot => {
    for (const change of snapshot.docChanges()) {
      const id = change.doc.id;
      if (change.type === 'removed') { state.stories.delete(id); continue; }
      const next = identityOf(change.doc);
      // İlk açılışta harita boştur (değişiklik sayılmaz); yeniden bağlanınca
      // kapalıyken değişen kimlikler de yakalanır.
      const changed = state.stories.has(id) && !sameIdentity(state.stories.get(id), next);
      state.stories.set(id, next);
      if (!changed) continue;
      // Kimlik değişti (yayın ya da göç): bu hikâyenin yansıtılmamış eski kayıtları.
      const memo = new Map();
      for (const [path, entry] of state.legacy) if (entry.storyId === id && !state.mirrors.has(path)) await mirror(path, memo);
    }
    if (!likesAttached) {
      likesAttached = true;
      listen(db.collectionGroup('likes'), 'likes', async (likes, firstLikes) => {
        if (firstLikes) {
          await reconcile(likes.docs);
          onReady?.();
        } else {
          for (const change of likes.docChanges()) await onChange(change);
        }
      });
    }
  });
}
