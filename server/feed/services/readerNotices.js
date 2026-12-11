// Okuyucu bildirimleri (v4 Faz 3, karar §10-13: kişi başına TEK bildirim).
//   chapter_reminder   "Hatırlat" dediğin bölüm yayında (varsa anket sonucu da içinde)
//   poll_result        "Haber ver" dediğin anket kapandı (sonraki bölüm ya da 30 gün)
// v4 Faz 4 (PR 4.2):
//   new_chapter        planlı bölüm yayında (sunucu duyurusu; hemen yayında istemci duyurur
//                      ve aynı i18n anahtarlarını kullanır)
//   chapter_postponed  "Hatırlat" dediğin planlı bölüm ertelendi (yazar planı iptal etti)
//   schedule_failed    yazara: planlı bölüm 3 denemede yayınlanamadı
// v4 Faz 4 (PR 4.8, prömiyer; `premiere` bayrağı açıkken):
//   premiere_started   planlı prömiyer yayında: takipçi/okur duyurusunun prömiyer metni
//                      (new_chapter yerine; Hatırlat diyen yine chapter_reminder alır)
//   premiere_summary   yazara: prömiyer sohbeti kapandı, özet hazır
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
  new_chapter: {
    title: 'Yeni Bölüm',
    message: ({ author, story, chapter }) => `${author}, "${story}" hikâyesine yeni bir bölüm ekledi (${chapter}. bölüm)`,
    titleKey: 'notifications.newChapterTitle',
    messageKey: 'notifications.newChapterMessageNumbered',
  },
  chapter_postponed: {
    title: 'Beklediğin bölüm ertelendi',
    message: ({ story }) => `${story}: Yazar bu bölümün planını iptal etti. Yeni zaman belli olunca hikâye sayfasında görünür.`,
    titleKey: 'notifications.chapterPostponedTitle',
    messageKey: 'notifications.chapterPostponedMessage',
  },
  schedule_failed: {
    title: 'Planlı bölüm yayınlanamadı',
    message: ({ story }) => `${story}: Planladığın bölüm zamanında yayınlanamadı. Stüdyo'dan şimdi yayınlayabilirsin.`,
    titleKey: 'notifications.scheduleFailedTitle',
    messageKey: 'notifications.scheduleFailedMessage',
  },
  premiere_started: {
    title: 'Prömiyer başladı',
    message: ({ author, story, chapter }) => `${author}, "${story}" hikâyesinin ${chapter}. bölümünü yayınladı. Prömiyer sohbeti 1 saat açık.`,
    titleKey: 'notifications.premiereStartedTitle',
    messageKey: 'notifications.premiereStartedMessage',
  },
  premiere_summary: {
    title: 'Prömiyer özetin hazır',
    message: ({ story, chapter }) => `${story}: ${chapter}. bölümün prömiyer sohbeti bitti. Özete bak.`,
    titleKey: 'notifications.premiereSummaryTitle',
    messageKey: 'notifications.premiereSummaryMessage',
  },
};

// Kimlik önekleri istemciye kapalı olmalı (firestore.rules notifications: PR 4.1).
const ID_PREFIX = {
  chapter_reminder: 'chapterReminder', poll_result: 'pollResult',
  new_chapter: 'newChapter', chapter_postponed: 'chapterPostponed', schedule_failed: 'scheduleFailed',
  premiere_started: 'premiereStarted', premiere_summary: 'premiereSummary',
};

/**
 * Bildirim dokümanının kimliği: tür + anahtar + alıcı başına tek. Anahtar çoğunlukla
 * bölüm kimliği; aynı bölüm yeniden planlanabildiği için ertelendi/başarısız türlerinde
 * plan zamanı da anahtara girer (`c12-1765000000`).
 */
export function readerNoticeId(type, key, userId) {
  return `${ID_PREFIX[type]}_${key}_${userId}`;
}

/**
 * Bir izleyiciye gidecek bildirim: `id` doküman kimliği, `doc` alanları (zaman
 * damgaları hariç). `chapterId`: dokununca açılacak bölüm (hatırlatmada yeni
 * bölüm, ankette anketin bölümü); `chapterNumber` biliniyorsa okuyucu o sıraya açılır.
 */
export function readerNotice({ userId, authorId, type, storyId, chapterId, story, chapter, chapterNumber, author, key }) {
  const copy = COPY[type];
  if (!copy) throw new Error(`bilinmeyen tür: ${type}`);
  const params = { story, chapter: chapter ?? '', ...(author ? { author } : {}) };
  const data = { storyId, chapterId, i18n: { titleKey: copy.titleKey, messageKey: copy.messageKey, params } };
  if (type === 'new_chapter' || type === 'premiere_started') data.storyTitle = story;
  if (type === 'premiere_started' || type === 'premiere_summary') data.premiere = true;
  if (Number.isInteger(chapterNumber) && chapterNumber > 0) data.chapterNumber = chapterNumber;
  return {
    id: readerNoticeId(type, key ?? chapterId, userId),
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
