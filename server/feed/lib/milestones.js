// Dönüm noktaları (v4 Faz 4, PR 4.12; plan §6.6, karar §12-7). Saf fonksiyonlar.
//   story_readers  hikâyenin farklı okuru (stories/{id}/views doküman sayısı)
//   followers      yazarın takipçisi (follows aynası)
//   chapters       hikâyenin yayındaki bölüm sayısı
// Bildirim kimliği deterministik: milestone_<uid>_<tür>_<eşik>[_<storyId>]. Aynı eşik iki kez
// kutlanmaz (milestones_reached anahtarı + createOnce). Önek istemciye kapalı (firestore.rules).
// Dokununca istemci kutlama ekranını açar (data.metric, data.value, data.storyId, data.days).

export const THRESHOLDS = {
  story_readers: [10, 50, 100, 500, 1000],
  followers: [10, 50, 100, 500],
  chapters: [10, 25, 50, 100],
};

/** Veritabanı türü → istemcinin kart ölçüsü (features/sharecards/types.ts MilestoneMetric). */
export const METRIC = { story_readers: 'readers', followers: 'followers', chapters: 'chapters' };

/** `value`'ya kadar geçilmiş eşikler (küçükten büyüğe). */
export const reachedThresholds = (kind, value) =>
  THRESHOLDS[kind].filter(threshold => Number.isFinite(value) && value >= threshold);

/** `reached` dışındaki en küçük eşik; hepsi geçildiyse null. */
export const nextThreshold = (kind, reached) =>
  THRESHOLDS[kind].find(threshold => !reached.includes(threshold)) ?? null;

export const milestoneNoticeId = ({ userId, kind, threshold, storyId }) =>
  `milestone_${userId}_${METRIC[kind]}_${threshold}${storyId ? `_${storyId}` : ''}`;

const fmt = value => new Intl.NumberFormat('tr-TR').format(value);

const COPY = {
  story_readers: ({ value, story }) => ({
    title: `Hikâyen ${value} okura ulaştı`,
    message: `"${story}" hikâyesini ${value} farklı kişi okudu.`,
    titleKey: 'notifications.milestoneReadersTitle', messageKey: 'notifications.milestoneReadersMessage',
  }),
  followers: ({ value }) => ({
    title: `İlk ${value} takipçin`,
    message: `Artık ${value} kişi seni takip ediyor.`,
    titleKey: 'notifications.milestoneFollowersTitle', messageKey: 'notifications.milestoneFollowersMessage',
  }),
  chapters: ({ value, story }) => ({
    title: `${value}. bölümünü yayınladın`,
    message: `"${story}" hikâyesinin ${value}. bölümü yayında.`,
    titleKey: 'notifications.milestoneChaptersTitle', messageKey: 'notifications.milestoneChaptersMessage',
  }),
};

/**
 * Yazara `milestone` bildirimi. `author`: { name, handle } (kartın künyesi), `story`: { id, title,
 * coverImage } ya da null (takipçi), `days`: ilk bölümden bu yana gün (bilinmiyorsa null).
 */
export function milestoneNotice({ userId, kind, threshold, story = null, author, days = null }) {
  // Yazılı metin (eski istemci) Türkçe biçimli; tarifte ham sayı, istemci `{{value, number}}` ile biçimler.
  const params = { value: threshold, story: story?.title ?? '' };
  const { titleKey, messageKey, ...text } = COPY[kind]({ ...params, value: fmt(threshold) });
  const data = {
    metric: METRIC[kind], value: threshold, days,
    authorName: author?.name ?? '', handle: author?.handle ?? null,
    i18n: { titleKey, messageKey, params },
  };
  if (story) Object.assign(data, { storyId: story.id, storyTitle: story.title, coverImage: story.coverImage ?? null });
  return {
    id: milestoneNoticeId({ userId, kind, threshold, storyId: story?.id }),
    doc: { userId, senderId: userId, type: 'milestone', isRead: false, ...text, data },
  };
}

/** Bugüne kadar geçen tam gün (`since` yoksa null). */
export function daysSince(since, now = new Date()) {
  if (!(since instanceof Date) || Number.isNaN(since.getTime())) return null;
  return Math.max(0, Math.floor((now.getTime() - since.getTime()) / 86_400_000));
}
