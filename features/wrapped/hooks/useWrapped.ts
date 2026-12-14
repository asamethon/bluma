import { useAppSelector } from '@/store/hooks';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { loadWrapped } from '../services/wrappedService';
import { selectCards } from '../utils/selectCards';
import { isMemberEntryVisible } from '../utils/visibility';

/**
 * Giriş yapmış kullanıcının Wrapped verisi + kart planı. Okuma bir kez yapılır
 * (bağımlılık primitive uid). `visible` false ise giriş noktaları gizlenir:
 * pencere dışında, bayrak kapalıyken, dil Türkçe değilken ya da özet yokken.
 */
export function useWrapped(now: number = Date.now()) {
  const guest = useAppSelector(s => s.auth.isGuest);
  const uid = useAppSelector(s => (s.auth.isGuest ? null : s.auth.user?.id ?? null));
  const status = useAppSelector(s => s.wrapped.status);
  const doc = useAppSelector(s => s.wrapped.doc);
  const community = useAppSelector(s => s.wrapped.community);
  const timeWindow = useAppSelector(s => s.wrapped.window);
  const note = useAppSelector(s => s.wrapped.window?.closingNote ?? null);
  const { i18n } = useTranslation();

  useEffect(() => {
    if (uid) void loadWrapped(uid);
  }, [uid]);

  const plan = useMemo(() => (doc ? selectCards(doc, community, note) : null), [doc, community, note]);
  const visible = isMemberEntryVisible({
    guest, uid, cardCount: plan?.cards.length ?? 0, window: timeWindow, now, language: i18n.language,
  });
  return { uid, status, doc, community, note, plan, visible, retry: () => uid && void loadWrapped(uid) };
}
