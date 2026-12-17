import { useAppSelector } from '@/store/hooks';
import { useEffect } from 'react';
import { ensureLoyalReaders } from '../services/loyalActions';
import { useLoyalEnabled } from './useLoyalEnabled';

/**
 * Bu kişi bu hikâyenin Sadık Okuru mu (yorum, paragraf yorumu, Akış). Liste
 * hikâye başına bir kez alınır; her satır aynı store girdisini okur.
 */
export function useIsLoyalReader(storyId: string | null | undefined, userId: string | null | undefined): boolean {
  const enabled = useLoyalEnabled() && !!storyId && !!userId;
  const listed = useAppSelector(state => (storyId && userId
    ? !!state.loyal.lists[storyId]?.list?.readers.some(reader => reader.user.id === userId) : false));

  useEffect(() => {
    if (enabled && storyId) void ensureLoyalReaders(storyId);
  }, [enabled, storyId]);

  return enabled && listed;
}
