import { privacyActions } from '@/features/privacy/services/privacyService';
import { readingProgressActions } from '@/features/story/services/readingProgress';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import { messagingActions } from '@/store/messagingStore';
import { notificationActions } from '@/store/notificationStore';
import { moderationActions } from '@/store/moderationStore';
import { preferencesActions } from '@/store/preferencesStore';
import { useStoryVisibility } from '@/features/story/hooks/useStoryVisibility';
import { useAppSelector } from '@/store/hooks';
import { storyActions } from '@/store/storyStore';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';

export function useHomeFeed() {
  const currentUser = useAppSelector(state => state.auth.user);
  const isGuest = useAppSelector(state => state.auth.isGuest);
  const rawStories = useAppSelector(state => state.story.stories);
  const rawFollowing = useAppSelector(state => state.story.followingStories);
  const network = useNetworkStatus();
  const offlineCount = useAppSelector(state => state.story.offlineStories.length);
  const [refreshing, setRefreshing] = useState(false);
  const userId = currentUser?.id;

  useEffect(() => {
    void preferencesActions.load();
    if (userId) {
      storyActions.initializeRealTimeListeners();
      void moderationActions.loadBlockedUsers();
      void privacyActions.load();
      messagingActions.startThreadsListener(userId);
      // Zildeki okunmamış sayısı bu dinleyiciden gelir. Eskiden yalnız
      // bildirimler ekranı açınca kuruluyordu, rozet ancak oraya girince
      // görünüyordu. Dinleyici kullanıcı başına tekil; çıkışta kapanır.
      void notificationActions.initializeNotifications(userId);
    } else if (isGuest) {
      void storyActions.loadStoriesFeed();
    }
    return () => {
      storyActions.cleanupRealTimeListeners();
      messagingActions.stopThreadsListener();
    };
  }, [isGuest, userId]);

  // Sekmeye her dönüşte çağrılır ama ucuzdur: akış 10 dk, raf 5 dk içinde
  // (ya da okuyucuda bölüm değişmediyse) tekrar okunmaz. Beğeniler zaten
  // canlı dinleniyor.
  useFocusEffect(useCallback(() => {
    void storyActions.loadStoriesFeed();
    if (!userId) return;
    void storyActions.loadOfflineStories();
    void readingProgressActions.loadContinueReadingShelf();
  }, [userId]));

  // Ana akış ve takip rafı aynı görünürlük zincirinden geçer (useStoryVisibility).
  const visible = useStoryVisibility();
  const stories = useMemo(() => visible(rawStories), [rawStories, visible]);
  const following = useMemo(() => visible(rawFollowing), [rawFollowing, visible]);

  // Aşağı çekmek önbellekleri atlayıp akışı ve kişisel rafları sunucudan tazeler.
  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      if (network.isOffline) {
        await storyActions.loadOfflineStories();
      } else {
        await Promise.all([
          storyActions.loadStoriesFeed({ force: true }),
          ...(userId ? [
            storyActions.loadFollowingStories({ force: true }),
            readingProgressActions.loadContinueReadingShelf(5, { force: true }),
          ] : []),
        ]);
      }
    } finally {
      setRefreshing(false);
    }
  }, [network.isOffline, userId]);

  return {
    currentUser,
    following,
    isGuest,
    network,
    offlineCount,
    refresh,
    refreshing,
    stories,
  };
}
