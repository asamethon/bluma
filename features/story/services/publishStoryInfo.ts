import { storyActions } from '@/store/storyStore';
import type { StoryCategory } from '@/types';
import { resolveCoverUrl } from './coverImage';

/** Yayın sayfasında tamamlanan eksik hikâye bilgisi (yalnız değişen alanlar). */
export type StoryInfoFix = { title?: string; category?: StoryCategory; coverImage?: string | null };

/**
 * İlk yayında sayfa içinde sorulan başlık, tür ve kapağı yayından ÖNCE yazar.
 * Kapak yüklenemezse (moderasyon dahil) kullanıcı sebebini görür, yayın kapaksız sürer.
 */
export async function applyStoryInfoFix(storyId: string, fix: StoryInfoFix): Promise<{ success: boolean; error?: string }> {
  const coverImage = fix.coverImage ? await resolveCoverUrl(fix.coverImage) : undefined;
  const update = {
    ...(fix.title ? { title: fix.title.trim() } : {}),
    ...(fix.category ? { category: fix.category } : {}),
    ...(coverImage ? { coverImage } : {}),
  };
  if (Object.keys(update).length === 0) return { success: true };
  return storyActions.updateStory(storyId, update);
}
