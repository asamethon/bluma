import type { ChapterCommentStats, ChapterExtras, ChapterSong, NextChapterInfo, ReaderMood } from '@/types';
import { toMillis } from '@/utils/time';

/**
 * Bölüm ekleri ve planlı bölüm, Firestore'dan geldiği ham hâliyle
 * doğrulanarak okunur: alan eksik ya da yanlış tipteyse okuyucu o parçayı
 * göstermez (eski sürümün ya da elle yazılmış dokümanın bozuk verisi
 * ekranı düşürmez). Kurallar aynı şekli yazımda da zorlar (firestore.rules).
 */

export const READER_MOODS: readonly ReaderMood[] = ['rain', 'fireplace', 'cafe', 'night', 'sea'];

type Raw = Record<string, unknown>;

const isRecord = (value: unknown): value is Raw => !!value && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value : null);

function parseSong(raw: unknown): ChapterSong | null {
  if (!isRecord(raw) || raw.provider !== 'itunes') return null;
  const trackId = raw.trackId;
  const title = text(raw.title);
  const artist = text(raw.artist);
  const artworkUrl = text(raw.artworkUrl);
  if (typeof trackId !== 'number' || !Number.isSafeInteger(trackId) || trackId <= 0) return null;
  if (!title || !artist || !artworkUrl) return null;
  return {
    provider: 'itunes',
    trackId,
    title,
    artist,
    artworkUrl,
    durationMs: typeof raw.durationMs === 'number' && raw.durationMs > 0 ? raw.durationMs : null,
    appleMusicUrl: text(raw.appleMusicUrl),
    storefront: text(raw.storefront)?.toLowerCase() ?? 'tr',
  };
}

export function parseChapterExtras(raw: unknown): ChapterExtras {
  const data = isRecord(raw) ? raw : {};
  const mood = READER_MOODS.find(item => item === data.mood) ?? null;
  const premiere = isRecord(data.premiere) ? toMillis(data.premiere.startsAt) : 0;
  return {
    song: parseSong(data.song),
    mood,
    hasPoll: data.hasPoll === true,
    premiereStartsAt: premiere > 0 ? premiere : null,
  };
}

/** Hikâye dokümanındaki `nextChapter`; eksik ya da bozuksa null. */
export function readNextChapter(raw: unknown): NextChapterInfo | null {
  if (!isRecord(raw)) return null;
  const chapterId = text(raw.chapterId);
  const publishAt = toMillis(raw.publishAt);
  const number = raw.number;
  if (!chapterId || !publishAt || typeof number !== 'number' || !Number.isInteger(number) || number < 1) return null;
  return {
    chapterId,
    number,
    title: typeof raw.title === 'string' ? raw.title : '',
    publishAt,
    premiere: raw.premiere === true,
  };
}

function countMap(raw: unknown): Record<string, number> {
  if (!isRecord(raw)) return {};
  const result: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) result[key] = Math.floor(value);
  }
  return result;
}

function anchorMap(raw: unknown): Record<string, string> {
  if (!isRecord(raw)) return {};
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === 'string' && value) result[key] = value;
  }
  return result;
}

/** `chapterStats` dokümanındaki yorum sayaçları (beğeni okumasıyla aynı doküman). */
export function parseCommentStats(raw: unknown): ChapterCommentStats {
  const data = isRecord(raw) ? raw : {};
  const comments = data.commentsCount;
  return {
    paragraphCounts: countMap(data.paragraphCounts),
    paragraphAnchors: anchorMap(data.paragraphAnchors),
    commentsCount: typeof comments === 'number' && comments > 0 ? Math.floor(comments) : 0,
  };
}
