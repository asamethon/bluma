import { useAppSelector } from '@/store/hooks';
import { DEFAULT_ICON } from '../constants';
import { isSeasonOpen } from '../utils/season';

/**
 * Seçicide ve Ayarlar'da gösterilecek seçenekler. Sezon açıksa Normal + sezon
 * ikonları; sezon kapalıyken yalnız alternatif ikondaki kişiye Normal + şu anki
 * ikon (geri dönebilsin diye). Hiçbiri değilse boş: satır ve sayfa gizli.
 */
export function useAppIconChoices() {
  const supported = useAppSelector(s => s.appIcon.supported);
  const season = useAppSelector(s => s.appIcon.season);
  const current = useAppSelector(s => s.appIcon.current);
  const pending = useAppSelector(s => s.appIcon.pending);
  const uid = useAppSelector(s => s.auth.user?.id);

  const open = !!season && isSeasonOpen(season, Date.now(), uid);
  let choices: string[] = [];
  if (supported && open) choices = [DEFAULT_ICON, ...season.icons];
  else if (supported && current !== DEFAULT_ICON) choices = [DEFAULT_ICON, current];
  return { choices, current, pending };
}
