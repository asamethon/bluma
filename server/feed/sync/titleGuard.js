// Adında ağır küfür olan hikâyeyi kendiliğinden gizler (elle moderasyon gerekmesin).
//
//   ad küfürlü        → stories/{id}.isHidden = true, yazara tek bildirim, kayıt düşülür
//   ad düzeltildi     → isHidden = false, kayıt silinir
//
// Kayıt `titleGuardHides/{storyId}`: yalnız BURADAN gizlenen hikâye geri açılır, elle
// gizlenen açılmaz. Yazar değiştiremesin diye hikâye dokümanında tutulmaz; koleksiyonun
// kuralı yok, istemciye kapalıdır.
//
// Yeni istemci küfürlü adı zaten kaydettirmez (features/moderation/utils/blockedTitle.ts);
// burası eski sürümler içindir. Hikâye metnine bakılmaz.
import { FieldValue } from 'firebase-admin/firestore';
import { isBlockedTitle } from '../../shared/blockedTitle.js';

const COPY = {
  tr: {
    title: 'Kitabın gizlendi',
    message: 'Kitabının adında küfür olduğu için diğer okurlara görünmüyor. Adını değiştirince kendiliğinden yeniden görünür.',
  },
  en: {
    title: 'Your story is hidden',
    message: 'Its title contains profanity, so other readers can\'t see it. Change the title and it will reappear automatically.',
  },
};

/** Küfürlü ad aynaya baştan gizli yazılır: Akış'ta "yeni hikâye" kartı hiç doğmaz. */
export const hideBlockedTitle = row => (row && isBlockedTitle(row.title) ? { ...row, is_hidden: true } : row);

export function titleGuardNotice(authorId, storyId, language) {
  const copy = !language || language.startsWith('tr') ? COPY.tr : COPY.en;
  return {
    id: `title_hidden_${storyId}_${Date.now()}`,
    // Gönderen alıcının kendisi (services/reportNotices.js ile aynı desen).
    doc: { userId: authorId, senderId: authorId, type: 'story_hidden', ...copy, data: { storyId }, isRead: false },
  };
}

/** Dönen: 'hidden' | 'restored' | null. Karar transaction içinde, dokümanın SON hâliyle verilir. */
export async function applyTitleGuard(firestore, row) {
  const story = firestore.collection('stories').doc(row.id);
  const record = firestore.collection('titleGuardHides').doc(row.id);
  return firestore.runTransaction(async tx => {
    const [current, hide] = await Promise.all([tx.get(story), tx.get(record)]);
    if (!current.exists) {
      if (hide.exists) tx.delete(record);
      return null;
    }
    const { title, isHidden } = current.data();
    if (isBlockedTitle(title)) {
      if (isHidden === true) return null;
      tx.update(story, { isHidden: true });
      tx.set(record, { title, authorId: row.author_id, hiddenAt: FieldValue.serverTimestamp() });
      return 'hidden';
    }
    if (!hide.exists) return null;
    tx.delete(record);
    if (isHidden !== true) return null;
    tx.update(story, { isHidden: false });
    return 'restored';
  });
}

/** mirrorSource kancaları: satır yazıldıktan sonra. Hata aynayı durdurmaz. */
export function titleGuardHooks(firestore, notifier) {
  const check = async row => {
    // Görünür ve adı temiz hikâyede (hemen hepsi) Firestore'a hiç gidilmez.
    if (!row.is_hidden) return;
    try {
      const result = await applyTitleGuard(firestore, row);
      if (!result) return;
      console.log(`[titleGuard] ${row.id} ${result === 'hidden' ? 'gizlendi' : 'yeniden açıldı'}`);
      if (result !== 'hidden') return;
      const profiles = await notifier.recipientProfiles([row.author_id]);
      await notifier.readerNotices([titleGuardNotice(row.author_id, row.id, profiles.get(row.author_id)?.language)]);
    } catch (error) {
      console.error(`[titleGuard] ${row.id} işlenemedi:`, error.message);
    }
  };
  return {
    afterUpsert: check,
    afterFull: async rows => { for (const row of rows) await check(row); },
  };
}
