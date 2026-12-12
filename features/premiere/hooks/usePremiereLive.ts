import { useServerNow } from '@/features/story/hooks/useServerNow';
import { PREMIERE_WINDOW_MS, premiereMinutesLeft } from '@/features/story/utils/countdown';
import { useAppSelector } from '@/store/hooks';

/**
 * Bölümün prömiyeri şu an sürüyor mu (`premiere` bayrağı açık ve 1 saatlik
 * pencerenin içinde): okuyucu üst çubuğundaki "· prömiyer" işareti. Pencere
 * bitince kendiliğinden kalkar.
 */
export function usePremiereLive(startsAt: number | null): boolean {
  const enabled = useAppSelector(state => state.flags.values.premiere);
  const active = enabled && startsAt !== null;
  const now = useServerNow(active ? startsAt + PREMIERE_WINDOW_MS : null);
  return active && premiereMinutesLeft(startsAt, now) !== null;
}
