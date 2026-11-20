import { useAppSelector } from '@/store/hooks';
import { activeCelebration } from '../utils/activeCelebration';

/** Oturumdaki kullanıcının şu an yürürlükteki kutlaması (yoksa null). */
export function useOwnCelebration() {
  const raw = useAppSelector(s => s.auth.user?.celebration);
  return activeCelebration(raw);
}
