import { privacyActions } from '@/features/privacy/services/privacyService';
import { moderationActions } from '@/store/moderationStore';
import { preferencesActions } from '@/store/preferencesStore';
import { useAppSelector } from '@/store/hooks';
import type { Story } from '@/types';
import { useCallback } from 'react';

/**
 * Vitrinlerin ortak görünürlük zinciri: engel → gizli hesap → moderasyon →
 * +18 tercihi. Ana Sayfa ve Akış öneri kartları aynı süzgeçten geçer.
 */
export function useStoryVisibility() {
  const isGuest = useAppSelector(state => state.auth.isGuest);
  const blockedIds = useAppSelector(state => state.moderation.blockedUserIds);
  const matureContent = useAppSelector(state => state.preferences.showMatureContent);
  const followingIds = useAppSelector(state => state.privacy.followingIds);

  return useCallback((items: Story[]) => preferencesActions.filterMature(
    moderationActions.filterHidden(
      privacyActions.filterPrivateContent(
        moderationActions.filterBlocked(items, blockedIds),
        followingIds,
      ),
    ),
    matureContent,
    isGuest,
  ), [blockedIds, followingIds, isGuest, matureContent]);
}
