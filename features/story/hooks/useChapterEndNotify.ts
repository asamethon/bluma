import { useGuestGate } from '@/contexts/GuestContext';
import { offerPushPrompt } from '@/features/notifications/services/pushPermission';
import { useAppSelector } from '@/store/hooks';
import type { Story } from '@/types';
import { useCallback, useEffect, useState } from 'react';
import { trackStorySubscribe } from '../services/readerEvents';
import { loadStorySubscription, setStoryNotify } from '../services/storySubscriptions';
import { chapterEndNotifyMode } from '../utils/chapterEndNotify';

/**
 * Bölüm sonu "Yeni bölüm gelince haber verelim mi?" satırı (kural:
 * `chapterEndNotifyMode`). Dokununca abonelik iyimser açılır (kapatınca hikâye
 * susturulur: `setStoryNotify`); bildirim cihaza
 * tam ulaşmıyorsa (sorulmadı, iOS geçici izni, Ayarlar'da kapalı) izin kartı
 * `chapter_end` gerekçesiyle açılır. Misafirde giriş kapısı.
 */
export function useChapterEndNotify(story: Story, countdownShown: boolean) {
  const { requireAuth } = useGuestGate();
  const storyId = story.id;
  const ownStory = useAppSelector(state => !!state.auth.user?.id && state.auth.user.id === story.authorId);
  const signedIn = useAppSelector(state => !state.auth.isGuest && !!state.auth.user?.id);
  // Misafir abone değildir (dokununca giriş kapısı); oturumda kayıt okunana dek undefined.
  const subscribed = useAppSelector(state => (signedIn ? state.authorSchedule.subscribed[storyId] : false));
  const muted = useAppSelector(state => (signedIn ? state.authorSchedule.muted[storyId] : false));
  const permission = useAppSelector(state => state.notification.pushPermission);
  // Okur bu bölüm sonunda dokundu: onay hâli ("Haber vereceğiz") ekranda kalsın.
  const [touched, setTouched] = useState(false);
  const completed = story.isCompleted === true;

  useEffect(() => {
    // Dış servisten tek seferlik okuma (store'da hikâye başına bir kez); misafirde okunmaz.
    if (!completed && signedIn) void loadStorySubscription(storyId);
  }, [completed, signedIn, storyId]);

  const mode = chapterEndNotifyMode({ completed, ownStory, countdownShown, subscribed, muted, permission, touched });

  const press = useCallback(() => {
    if (!requireAuth('follow')) return;
    setTouched(true);
    // `on` → kapat; `offer`/`off` → aç; `upgrade` → abone kalır, yalnız izin istenir.
    const next = mode !== 'on';
    if (next !== subscribed || next === !!muted) {
      trackStorySubscribe(next, storyId, 'chapter_end');
      void setStoryNotify(storyId, next, 'chapter_end');
    }
    const needsPermission = permission === 'askable' || permission === 'blocked' || permission === 'provisional';
    if (next && needsPermission) void offerPushPrompt('chapter_end');
  }, [mode, muted, permission, requireAuth, storyId, subscribed]);

  return { mode, press };
}
