import { useAppSelector } from '@/store/hooks';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useEffect } from 'react';
import { hasSeenPoster, markPosterSeen } from '../services/celebrationSeen';
import { useOwnCelebration } from './useOwnCelebration';

/**
 * Kökte bir kez kurulur (1K kapısıyla aynı desen). Kullanıcının yürürlükte,
 * afişli bir kutlaması varsa afiş ekranını cihaz başına BİR KEZ açar.
 */
export function useCelebrationGate(appReady: boolean) {
  const router = useRouter();
  const eligible = useAppSelector(s => s.auth.sessionResolved && s.auth.isAuthenticated && !s.auth.isGuest);
  const celebration = useOwnCelebration();
  const startsAt = celebration?.posterUrl ? celebration.startsAt : 0;

  useEffect(() => {
    if (!appReady || !eligible || !startsAt) return;
    const run = { cancelled: false };
    void (async () => {
      if ((await hasSeenPoster(startsAt)) || run.cancelled) return;
      markPosterSeen(startsAt);
      router.push('/celebration' as never);
    })();
    return () => { run.cancelled = true; };
  }, [appReady, eligible, startsAt, router]);
}
