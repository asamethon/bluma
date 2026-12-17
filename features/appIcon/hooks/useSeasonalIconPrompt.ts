import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useWrappedEntry } from '@/features/wrapped/hooks/useWrappedEntry';
import { useAppSelector } from '@/store/hooks';
import { useEffect } from 'react';
import { closePrompt, markPromptShown } from '../services/appIconService';
import { isSeasonOpen, shouldPrompt } from '../utils/season';

/**
 * Ana Sayfa "Yılbaşı ikonunu seç" kartı. Sezon başına bir kez: ilk çizildiği
 * an kaydedilir. Wrapped kartı görünürken çıkmaz (aynı anda tek tanıtım kartı);
 * Wrapped durumu netleşmeden de karar verilmez, kart bir görünüp kaybolmasın.
 * Misafire gösterilmez: misafirin Ayarlar'ı yok, seçtiği ikondan uygulama
 * içinden dönemezdi.
 */
export function useSeasonalIconPrompt() {
  const router = useRouter();
  const wrapped = useWrappedEntry();
  const prompt = useAppSelector(s => s.appIcon.prompt);
  const supported = useAppSelector(s => s.appIcon.supported);
  const current = useAppSelector(s => s.appIcon.current);
  const season = useAppSelector(s => s.appIcon.season);
  const uid = useAppSelector(s => (s.auth.isGuest ? undefined : s.auth.user?.id));

  const open = !!season && isSeasonOpen(season, Date.now(), uid);
  const eligible = !!uid && (prompt === 'showing'
    || shouldPrompt({ supported, open, current, seen: prompt !== 'unseen' }));
  const visible = eligible && wrapped.settled && !wrapped.visible;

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
