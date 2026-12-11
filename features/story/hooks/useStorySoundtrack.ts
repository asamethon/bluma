import { useFlag } from '@/features/flags/hooks/useFlag';
import { useAppSelector } from '@/store/hooks';
import type { SoundtrackItem } from '@/store/slices/storyPageSlice';
import { storyActions } from '@/store/storyStore';
import { useRouter } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { loadSoundtrack } from '../services/storyPageSections';
import { trackSoundtrackPlay } from '../services/storyPageEvents';

const NONE: SoundtrackItem[] = [];

/**
 * Hikâye sayfasının Soundtrack'i (`chapterSong` bayrağı: satır okuyucunun şarkı
 * kartına götürür, kart o bayrakla görünür). Satıra dokunuş o bölümü baştan
 * açar; şarkı kartı bölümün en üstündedir. "Hepsini çal" yok (karar §12-8).
 */
export function useStorySoundtrack(storyId: string) {
  const enabled = useFlag('chapterSong');
  const router = useRouter();
  const items = useAppSelector(state => state.storyPage.soundtrack[storyId]);

  useEffect(() => {
    // Akış servisinden hikâye başına tek okuma; sonuç store'a yazılır.
    if (enabled) void loadSoundtrack(storyId);
  }, [enabled, storyId]);

  const open = useCallback((number: number) => {
    trackSoundtrackPlay();
    void storyActions.incrementStoryViews(storyId);
    // Bölüm açıkça istenir: kayıtlı okuma konumuna değil, şarkı kartının olduğu başa.
    router.push(`/story/${storyId}?chapter=${number - 1}` as never);
  }, [router, storyId]);

  return { items: enabled ? items ?? NONE : NONE, open };
}
