import { useAppSelector } from '@/store/hooks';
import { useEffect, useMemo } from 'react';
import { loadWrapped } from '../services/wrappedService';
import { selectCards } from '../utils/selectCards';
import { isWrappedVisible } from '../utils/visibility';

/**
 * Giriş yapmış kullanıcının Wrapped verisi + kart planı. Okuma bir kez yapılır
 * (bağımlılık primitive uid). `visible` false ise giriş noktaları gizlenir:
 * pencere dışında, bayrak kapalıyken ya da kullanıcının özeti yokken.
 */
export function useWrapped(now: number = Date.now()) {
  const uid = useAppSelector(s => (s.auth.isGuest ? null : s.auth.user?.id ?? null));
  const status = useAppSelector(s => s.wrapped.status);
  const doc = useAppSelector(s => s.wrapped.doc);
  const community = useAppSelector(s => s.wrapped.community);
  const timeWindow = useAppSelector(s => s.wrapped.window);

  useEffect(() => {
    if (uid) void loadWrapped(uid);
  }, [uid]);

  const plan = useMemo(() => (doc ? selectCards(doc, community) : null), [doc, community]);
  const visible = !!plan && plan.cards.length > 0 && !!timeWindow && isWrappedVisible(timeWindow, now);
  return { status, doc, community, plan, visible };
}
