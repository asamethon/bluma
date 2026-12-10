import type { Story } from '@/types';
import { logger } from '@/utils/logger';
import NetInfo from '@react-native-community/netinfo';
import { getChapter, getChapterFromCache } from '../chapters';
import { getStoryById } from '../storyApi';
import { readOfflineChapter, readOfflineStories } from './storage';

async function isOnline(): Promise<boolean> {
  const netInfo = await NetInfo.fetch().catch(() => null);
  return Boolean(netInfo?.isConnected && netInfo.isInternetReachable);
}

export async function getStoryWithOfflineFallback(storyId: string): Promise<Story | null> {
  if (await isOnline()) {
    const story = await getStoryById(storyId).catch(error => {
      logger.error('Get story with offline fallback error:', error);
      return null;
    });
    if (story) return story;
  }
  const stored = await readOfflineStories();
  return stored.find(story => story.id === storyId) ?? null;
}

export type ChapterText = { title?: string; content: string; likesCount?: number };

/**
 * Bölüm yükleme sonucu. `unavailable`: sunucuya ulaşılamadı ve bölüm ne
 * Firestore önbelleğinde ne offline kütüphanede var (internetsiz, hiç açılmamış
 * bölüm). `missing`: sunucu bölümün olmadığını söyledi.
 */
export type ChapterLoad =
  | { status: 'ok'; chapter: ChapterText }
  | { status: 'missing' }
  | { status: 'unavailable' };

/** Sunucu → Firestore önbelleği (daha önce okunmuş) → offline kütüphane. */
export async function getChapterWithOfflineFallback(storyId: string, index: number): Promise<ChapterLoad> {
  const fromServer = await getChapter(storyId, index).then(
    chapter => ({ reached: true as const, chapter }),
    (error: unknown) => {
      logger.warn('Bölüm sunucudan alınamadı, önbelleğe bakılıyor:', error);
      return { reached: false as const, chapter: null };
    },
  );
  const cached = fromServer.chapter ?? (fromServer.reached ? null : await getChapterFromCache(storyId, index));
  const chapter = cached ?? (await readOfflineChapter(storyId, index));
  if (chapter) return { status: 'ok', chapter };
  return fromServer.reached ? { status: 'missing' } : { status: 'unavailable' };
}
