// Yazara Sor bildirimleri (v4 Faz 4, PR 4.10; plan §5). Saf fonksiyonlar.
//   question_received  yazara: yeni soru. Günde ilk 3 soru ayrı bildirim; 4. ve sonrası
//                      günlük tek "N yeni soru daha" dokümanında birleşir (üstüne yazılır).
//   question_answered  sorana: sorun yanıtlandı (anonim soruda da; bildirim sorana gider).
//
// GİZLİLİK: question_received dokümanında gönderenin kimliği YOK — `senderId` yazılmaz,
// `data`'da soran kimliği yok; adlı soruda yalnız görünen ad metinde ve i18n
// parametresinde. Anonim soruda ad da yok. Soru metni bildirime girmez (push'ta görünmesin).
//
// Kimlikler deterministik; önekler istemciye kapalı olmalı (firestore.rules, ayrı PR):
//   questionReceived_<soru>_<alıcı>, questions_<alıcı>_<gün>, questionAnswered_<soru>_<soran>.

/** Günde ayrı bildirim alan soru sayısı; sonrası günlük özette. */
const DAILY_SINGLE_NOTICES = 3;

/** Europe/Istanbul günü, YYYY-MM-DD. */
const istanbulDay = (date = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(date);

/**
 * Alıcıya yeni soru bildirimi. `nthToday`: alıcının bugün aldığı kaçıncı soru (bu dahil).
 * `askerName`: yalnız adlı soruda (anonimde null). Dönen: { id, doc, upsert }.
 */
export function questionReceivedNotice({ questionId, recipientId, askerName, nthToday, day = istanbulDay() }) {
  if (nthToday > DAILY_SINGLE_NOTICES) {
    const count = nthToday - DAILY_SINGLE_NOTICES;
    return {
      id: `questions_${recipientId}_${day}`,
      upsert: true,
      doc: {
        userId: recipientId, type: 'question_received', isRead: false,
        title: 'Yeni soruların var', message: `Bugün ${count} yeni soru daha geldi. Gelen sorulara bak.`,
        data: { digest: true, count, i18n: {
          titleKey: 'notifications.questionsDigestTitle', messageKey: 'notifications.questionsDigestMessage',
          params: { count } } },
      },
    };
  }
  const named = typeof askerName === 'string' && askerName.length > 0;
  return {
    id: `questionReceived_${questionId}_${recipientId}`,
    upsert: false,
    doc: {
      userId: recipientId, type: 'question_received', isRead: false,
      title: 'Yeni bir soru', message: named ? `${askerName} sana bir soru sordu.` : 'Biri sana bir soru sordu.',
      data: { questionId: String(questionId), i18n: {
        titleKey: 'notifications.questionReceivedTitle',
        messageKey: named ? 'notifications.questionReceivedNamedMessage' : 'notifications.questionReceivedMessage',
        params: named ? { name: askerName } : {} } },
    },
  };
}

/** Sorana: yanıt Akış'ta. `authorName`: yanıtlayan yazar. */
export function questionAnsweredNotice({ questionId, askerId, authorId, authorName, postId }) {
  return {
    id: `questionAnswered_${questionId}_${askerId}`,
    upsert: false,
    doc: {
      userId: askerId, senderId: authorId, type: 'question_answered', isRead: false,
      title: 'Sorun yanıtlandı', message: `${authorName} soruna yanıt verdi.`,
      data: { questionId: String(questionId), postId: String(postId), i18n: {
        titleKey: 'notifications.questionAnsweredTitle', messageKey: 'notifications.questionAnsweredMessage',
        params: { name: authorName } } },
    },
  };
}
