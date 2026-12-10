// Okuyucu bildirimleri (v4 Faz 3, karar §10-13: kişi başına TEK bildirim).
//   chapter_reminder  "Hatırlat" dediğin bölüm yayında (varsa anket sonucu da içinde)
//   poll_result       "Haber ver" dediğin anket kapandı (sonraki bölüm ya da 30 gün)
//
// Eski istemciler bu türleri tanımaz: genel zil ikonu ve dokümandaki yazılı
// başlık/metin görünür; push da yazılı metinle gider. v4 istemcisi metni
// `data.i18n` tarifinden okuyanın dilinde üretir (anahtarlar PR 3.13'te).
//
// Doküman kimliği deterministik (PR 3.13): aynı yayın olayı iki kez işlense de
// (sync yeniden denemesi) kişiye ikinci bildirim gitmez. İstemcinin bu önekli
// kimlikle bildirim oluşturması kurallarda reddedilir (firestore.rules).

const COPY = {
  chapter_reminder: {
    title: 'Beklediğin bölüm yayında',
    message: ({ story, chapter }) => `${story}: Bölüm ${chapter} yayında. Okumaya devam et.`,
    titleKey: 'notifications.chapterReminderTitle',
    messageKey: 'notifications.chapterReminderMessage',
  },
  poll_result: {
    title: 'Anketin sonucu belli oldu',
    message: ({ story }) => `${story} anketinin sonucunu gör.`,
    titleKey: 'notifications.pollResultTitle',
    messageKey: 'notifications.pollResultMessage',
  },
};

const ID_PREFIX = { chapter_reminder: 'chapterReminder', poll_result: 'pollResult' };

/** Bildirim dokümanının kimliği: tür + bölüm + alıcı başına tek. */
export function readerNoticeId(type, chapterId, userId) {
  return `${ID_PREFIX[type]}_${chapterId}_${userId}`;
}

/**
 * Bir izleyiciye gidecek bildirim: `id` doküman kimliği, `doc` alanları (zaman
 * damgaları hariç). `chapterId`: dokununca açılacak bölüm (hatırlatmada yeni
 * bölüm, ankette anketin bölümü); `chapterNumber` biliniyorsa okuyucu o sıraya açılır.
 */
export function readerNotice({ userId, authorId, type, storyId, chapterId, story, chapter, chapterNumber }) {
  const copy = COPY[type];
  if (!copy) throw new Error(`bilinmeyen tür: ${type}`);
  const params = { story, chapter: chapter ?? '' };
  const data = { storyId, chapterId, i18n: { titleKey: copy.titleKey, messageKey: copy.messageKey, params } };
  if (Number.isInteger(chapterNumber) && chapterNumber > 0) data.chapterNumber = chapterNumber;
  return {
    id: readerNoticeId(type, chapterId, userId),
    doc: { userId, senderId: authorId, type, title: copy.title, message: copy.message(params), data, isRead: false },
  };
}

/**
 * İzleyici satırları → kişi başına tek bildirim. Aynı kişi hem hatırlatma hem
 * anket bekliyorsa hatırlatma kazanır (yeni bölüm açılınca anket sonucu da orada).
 * rows: { user_id, reason, chapter_id }; context: hikâye ve yayınlanan bölüm;
 * `positionOf(chapterId)`: anket bölümünün sırası (bilinmiyorsa null).
 */
export function collapseWatchers(rows, { storyId, authorId, story, publishedChapterId, chapterNumber, positionOf }) {
  const byUser = new Map();
  for (const row of rows) {
    if (row.user_id === authorId) continue;
    const current = byUser.get(row.user_id);
    if (!current || (row.reason === 'reminder' && current.reason !== 'reminder')) byUser.set(row.user_id, row);
  }
  return [...byUser.values()].map(row => {
    const reminder = row.reason === 'reminder' && publishedChapterId;
    return readerNotice({
      userId: row.user_id,
      authorId,
      type: reminder ? 'chapter_reminder' : 'poll_result',
      storyId,
      chapterId: reminder ? publishedChapterId : row.chapter_id,
      story,
      chapter: reminder ? chapterNumber : null,
      chapterNumber: reminder ? chapterNumber : positionOf?.(row.chapter_id) ?? null,
    });
  });
}
