import { useFlag } from '@/features/flags/hooks/useFlag';
import { useAppSelector } from '@/store/hooks';
import { storyActions } from '@/store/storyStore';
import type { Story } from '@/types';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useCallback, useEffect, useMemo } from 'react';
import { loadSoundtrack } from '../services/storyPageSections';
import { trackSoundtrackPlay } from '../services/storyPageEvents';
import { soundtrackVersion, visibleSoundtrack } from '../utils/storyPageSections';

/**
 * Hikâye sayfasının Soundtrack'i (`chapterSong` bayrağı: satır okuyucunun şarkı
 * kartına götürür, kart o bayrakla görünür). Satıra dokunuş o bölümü baştan
 * açar; şarkı kartı bölümün en üstündedir. "Hepsini çal" yok (karar §12-8).
 * Yayın listesi değişince yeniden okunur; arada silinen bölümün satırı hemen düşer.
 */
export function useStorySoundtrack(story: Story) {
  const enabled = useFlag('chapterSong');
  const router = useRouter();
  const storyId = story.id;
  const version = soundtrackVersion(story);
  const stored = useAppSelector(state => state.storyPage.soundtrack[storyId]?.items);

  useEffect(() => {
    // Akış servisinden okuma; sonuç store'a yazılır, aynı yayın listesi için tekrar okunmaz.
    if (enabled) void loadSoundtrack(storyId, version);
  }, [enabled, storyId, version]);

  const { chapterIds, chaptersCount } = story;
  const items = useMemo(() => (enabled && stored ? visibleSoundtrack(stored, { chapterIds, chaptersCount }) : []),
    [chapterIds, chaptersCount, enabled, stored]);

  const open = useCallback((number: number) => {
    trackSoundtrackPlay();
    void storyActions.incrementStoryViews(storyId);
    // Bölüm açıkça istenir: kayıtlı okuma konumuna değil, şarkı kartının olduğu başa.
    router.push(`/story/${storyId}?chapter=${number - 1}` as never);
  }, [router, storyId]);

  return { items, open };
}
