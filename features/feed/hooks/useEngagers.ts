import { useAppSelector } from '@/store/hooks';
import { engagerKey } from '@/store/slices/engagersSlice';
import { useCallback } from 'react';
import { engagerActions } from '../services/engagerActions';
import type { EngagerKind } from '../types';

/**
 * Alt sayfanın listesi: store'daki dilim + sayfa çekme. Sayfa açılırken `open` çağrılır
 * (kullanıcı aksiyonu, effect değil).
 */
export function useEngagers(postId: string, kind: EngagerKind) {
  const list = useAppSelector(s => s.engagers[engagerKey(postId, kind)]);
  const loadMore = useCallback(() => void engagerActions.loadMore(postId, kind), [kind, postId]);
  const retry = useCallback(() => void engagerActions.open(postId, kind), [kind, postId]);
  return {
    items: list?.items ?? [],
    total: list?.total ?? null,
    status: list?.status ?? 'loading',
    loadMore,
    retry,
  };
}
