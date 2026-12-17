import { useAppSelector } from '@/store/hooks';
import { useEffect } from 'react';
import { ensureBadges } from '../services/loyalActions';
import type { ReaderBadge } from '../types';
import { useLoyalEnabled } from './useLoyalEnabled';

const NONE: ReaderBadge[] = [];

/** Profil rozetleri (`GET /v1/users/:id/badges`): Sadık Okur sıraları + İlk okurlardan. */
export function useProfileBadges(userId: string | undefined): ReaderBadge[] {
  const enabled = useLoyalEnabled() && !!userId;
  const items = useAppSelector(state => (userId ? state.loyal.badges[userId]?.items : undefined));

  useEffect(() => {
    if (enabled && userId) void ensureBadges(userId);
  }, [enabled, userId]);

  return enabled && items ? items : NONE;
}
