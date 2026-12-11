import type { ScheduledSummary } from '@/store/slices/authorScheduleSlice';
import type { NextChapterStatus } from '@/types';
import { demoNextChapterStatus } from './nextChapterStatus';

/**
 * Yazar demo verisi (yalnız iç build'ler, Native testler › "Yazar demo
 * verisi"): planlama ekranları gelmeden Stüdyo'nun planlı bölüm satırını ve
 * "42 kişi bekliyor"u denemek için. Firestore'a hiçbir şey yazmaz.
 */

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/** Açıldığı andan 2 gün sonra, saate yuvarlanmış prömiyerli plan. */
export function demoScheduledChapter(since: number): ScheduledSummary {
  return {
    chapterId: 'demo-scheduled',
    title: 'Üçüncü Durak',
    wordCount: 1842,
    publishAt: Math.ceil((since + 2 * DAY_MS) / HOUR_MS) * HOUR_MS,
    premiere: true,
  };
}

export const demoScheduledWaiting = (): NextChapterStatus => demoNextChapterStatus('demo-scheduled');
