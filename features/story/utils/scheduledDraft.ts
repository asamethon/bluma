import type { ScheduledChapterInfo } from '@/types';
import { toMillis } from '@/utils/time';
import type { StudioChapter } from './chapterContent';
import { wordCount } from './textStats';

/**
 * Planlı bölümün saf mantığı (docs/V4-FAZ4-PLANI.md §2-3). Planlanan bölüm
 * `draftChapters`'ta DURMAZ: eski 3.0.x editörü taslağı olduğu gibi yayınlıyor,
 * planlı bölüm orada kalsaydı zamansız yayına girerdi. Editör listesinde ise
 * sonda, `schedule` bilgisiyle durur; düzenlemesi `scheduledChapters`'a gider.
 */

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
/** En erken şimdi + 15 dk (kural saat kayması payıyla daha gevşek). */
export const MIN_SCHEDULE_LEAD_MS = 15 * MINUTE_MS;
/** En geç 30 gün sonrası. */
export const MAX_SCHEDULE_LEAD_MS = 30 * DAY_MS;

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw => !!value && typeof value === 'object' && !Array.isArray(value);

/** Firestore dokümanı → planlı bölüm; şekil bozuksa null. */
export function parseScheduledChapter(id: string, raw: unknown): ScheduledChapterInfo | null {
  if (!isRecord(raw)) return null;
  const publishAt = toMillis(raw.publishAt);
  if (!publishAt || typeof raw.content !== 'string') return null;
  return {
    chapterId: typeof raw.sourceId === 'string' && raw.sourceId ? raw.sourceId : id,
    title: typeof raw.title === 'string' ? raw.title : '',
    content: raw.content,
    wordCount: typeof raw.wordCount === 'number' ? raw.wordCount : wordCount(raw.content),
    publishAt,
    premiere: raw.premiere === true,
  };
}

const plain = ({ id, title, content }: StudioChapter): StudioChapter => ({ id, title, content });

export type ScheduledSplit = { draft: StudioChapter[]; scheduled: StudioChapter | null };

/**
 * Editör listesini taslak ve planlı bölüm olarak ayırır. Ölçüt sunucudaki
 * plandır (`scheduledId`), bölümdeki işaret değil: plan başka cihazda iptal
 * edildiyse ya da sunucu bölümü yayınladıysa işaretli bölüm taslağa döner;
 * planı bilmeyen eski bir liste de planlı bölümü taslağa sızdıramaz.
 */
export function splitScheduled(chapters: StudioChapter[], scheduledId: string | null): ScheduledSplit {
  const scheduled = scheduledId ? chapters.find(chapter => chapter.id === scheduledId) ?? null : null;
  return {
    draft: chapters.filter(chapter => chapter !== scheduled).map(plain),
    scheduled: scheduled ? plain(scheduled) : null,
  };
}

/** Taslak + planlı bölüm: planlı bölüm sonda, durum bilgisiyle; taslakta aynı kimlik varsa tekrarlanmaz. */
export function mergeScheduled(draft: StudioChapter[], scheduled: ScheduledChapterInfo | null): StudioChapter[] {
  if (!scheduled) return draft;
  return [
    ...draft.filter(chapter => chapter.id !== scheduled.chapterId),
    { id: scheduled.chapterId, title: scheduled.title, content: scheduled.content,
      schedule: { publishAt: scheduled.publishAt, premiere: scheduled.premiere } },
  ];
}

/** Editördeki planlı bölüm, sunucudaki hâlinden farklı mı (otomatik kayıt yalnız o zaman yazar). */
export function scheduledEdited(chapter: StudioChapter, saved: ScheduledChapterInfo): boolean {
  return chapter.title !== saved.title || chapter.content !== saved.content;
}

/** Planlı dokümanın metin alanları (zaman ve prömiyer ayrı yazılır). */
export function scheduledBody(chapter: StudioChapter) {
  return { sourceId: chapter.id, title: chapter.title, content: chapter.content, wordCount: wordCount(chapter.content) };
}

export type ScheduleBlocker = 'not_published' | 'not_last' | 'not_new' | 'empty' | 'exists';

/**
 * Bölüm planlanabilir mi: yalnız yayındaki hikâyeye eklenen, taslağın sonundaki
 * YENİ bölüm; hikâye başına tek plan. İlk bölüm planlanamaz (§12-9).
 */
export function scheduleBlocker(params: {
  chapters: StudioChapter[];
  chapterId: string;
  story: { isPublished?: boolean; chapterIds?: string[]; chaptersCount?: number };
  scheduledId: string | null;
}): ScheduleBlocker | null {
  const { chapters, chapterId, story, scheduledId } = params;
  if (!story.isPublished) return 'not_published';
  if (scheduledId) return 'exists';
  const index = chapters.findIndex(chapter => chapter.id === chapterId);
  if (index < 0 || index !== chapters.length - 1) return 'not_last';
  const published = story.chapterIds
    ? story.chapterIds.includes(chapterId)
    : index < (story.chaptersCount ?? 0);
  if (published) return 'not_new';
  if (!chapters[index].content.trim()) return 'empty';
  return null;
}

export type PublishTimeError = 'too_soon' | 'too_late';

export function publishTimeError(publishAt: number, now: number, minLead = MIN_SCHEDULE_LEAD_MS): PublishTimeError | null {
  if (!Number.isFinite(publishAt) || publishAt < now + minLead) return 'too_soon';
  if (publishAt > now + MAX_SCHEDULE_LEAD_MS) return 'too_late';
  return null;
}

/** Hikâye dokümanındaki `nextChapter` (Faz 3 şekli); `number` görüntü içindir, sunucu yayında yeniden sayar. */
export function nextChapterOf(chapter: Pick<StudioChapter, 'id' | 'title'>, number: number,
  schedule: { publishAt: number; premiere: boolean }) {
  return { chapterId: chapter.id, number: Math.max(1, number), title: chapter.title.slice(0, 200),
    publishAt: schedule.publishAt, premiere: schedule.premiere };
}

/**
 * Yayın sayfası künyesindeki bölüm numarası. Planlı (ya da Planla sekmesinde planlanmakta olan)
 * bölüm editörde sonda durur ama sunucu onu yayındakilerin hemen arkasına yazar (`draftWith`);
 * numarası taslaktaki yeri değil, yayındaki bölüm sayısı + 1'dir (okurun geri sayımındaki "Bölüm N").
 */
export function imprintNumber(chapters: StudioChapter[], index: number, published: Pick<StudioChapter, 'id'>[],
  planning = false) {
  const chapter = chapters[index];
  if (!chapter || (!chapter.schedule && !planning)) return index + 1;
  return published.filter(item => item.id !== chapter.id).length + 1;
}

/** Yeni bölüm planlı bölümün ÖNÜNE eklenir (planlı bölüm hep sonda kalır). */
export function insertChapter(chapters: StudioChapter[], chapter: StudioChapter) {
  const last = chapters[chapters.length - 1];
  const index = last?.schedule ? chapters.length - 1 : chapters.length;
  return { chapters: [...chapters.slice(0, index), chapter, ...chapters.slice(index)], index };
}

/**
 * Planlı bölüm sunucuda "Şimdi yayınla" ile yayına girdi: editörde `schedule` işareti kalkar ve bölüm
 * yayındakilerin hemen arkasına taşınır (sunucunun taslağa yazdığı sıra, server/feed
 * scheduledChapterWrite.js `draftWith`). Taslaktaki diğer bölümler yerinde kalır. Dönen `published`
 * yeni yayın listesi, `index` açık bölümün yeni yeri.
 */
export function withScheduledPublished(chapters: StudioChapter[], published: StudioChapter[], chapterId: string,
  openId: string | undefined) {
  const planned = chapters.find(chapter => chapter.id === chapterId);
  if (!planned) return null;
  const plain = { id: planned.id, title: planned.title, content: planned.content };
  const live = new Set(published.map(chapter => chapter.id));
  const rest = chapters.filter(chapter => chapter.id !== chapterId);
  let at = 0;
  rest.forEach((chapter, index) => { if (live.has(chapter.id)) at = index + 1; });
  const next = [...rest.slice(0, at), plain, ...rest.slice(at)];
  return {
    chapters: next,
    published: [...published.filter(chapter => chapter.id !== chapterId), plain],
    index: Math.max(0, next.findIndex(chapter => chapter.id === openId)),
  };
}
