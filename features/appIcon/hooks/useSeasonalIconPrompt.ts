import { useAppSelector } from '@/store/hooks';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { closePrompt, markPromptShown } from '../services/appIconService';
import { isSeasonOpen, shouldPrompt } from '../utils/season';

/**
 * Ana Sayfa "Kış ikonunu seç" kartı. Sezon başına bir kez: ilk çizildiği an
 * kaydedilir. Misafire gösterilmez: misafirin Ayarlar'ı yok, seçtiği ikondan
 * uygulama içinden dönemezdi.
 */
export function useSeasonalIconPrompt() {
  const router = useRouter();
  const prompt = useAppSelector(s => s.appIcon.prompt);
  const supported = useAppSelector(s => s.appIcon.supported);
  const current = useAppSelector(s => s.appIcon.current);
  const season = useAppSelector(s => s.appIcon.season);
  const uid = useAppSelector(s => (s.auth.isGuest ? undefined : s.auth.user?.id));

  const open = !!season && isSeasonOpen(season, Date.now(), uid);
  const visible = !!uid && (prompt === 'showing'
    || shouldPrompt({ supported, open, current, seen: prompt !== 'unseen' }));

  // Gösterim kaydı + analitik (dış sistem): kart ekrana geldiği an, bir kez.
  useEffect(() => {
    if (visible) markPromptShown();
  }, [visible]);

  return {
    visible,
    accept: () => {
      closePrompt(true);
      router.push({ pathname: '/app-icon', params: { from: 'prompt' } });
    },
    dismiss: () => closePrompt(false),
  };
}
