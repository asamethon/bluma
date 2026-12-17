import { useAppSelector } from '@/store/hooks';
import { DEFAULT_ICON, SEASON_ICON_IDS, STAR_ICON_IDS } from '../constants';
import { isSeasonOpen } from '../utils/season';

/**
 * Seçicide ve Ayarlar'da gösterilecek seçenekler, iki bölüm:
 * - `main`: Normal + (sezon açıksa) sezon ikonları. Sezon kapalıyken yalnız
 *   sezon ikonundaki kişiye kendi ikonu (Normal'e dönebilsin diye).
 * - `stars`: "Yıldızlar" koleksiyonu; config/appIcons'ta açıksa beşi de.
 *   Kapalıyken yalnız o an yıldız ikonundaki kişiye kendi ikonu: zorla
 *   değiştirilmez, Normal'e kendisi dönebilir; başkasına hiç görünmez.
 * Normal dışında seçenek yoksa `visible` false: satır ve sayfa gizli.
 */
export function useAppIconChoices() {
  const supported = useAppSelector(s => s.appIcon.supported);
  const season = useAppSelector(s => s.appIcon.season);
  const starsOn = useAppSelector(s => s.appIcon.collections.stars);
  const current = useAppSelector(s => s.appIcon.current);
  const pending = useAppSelector(s => s.appIcon.pending);
  const uid = useAppSelector(s => s.auth.user?.id);

  const own = (ids: readonly string[]) => (ids.includes(current) ? [current] : []);
  const open = !!season && isSeasonOpen(season, Date.now(), uid);
  const main = supported ? [DEFAULT_ICON, ...(open ? season.icons : own(SEASON_ICON_IDS))] : [];
  const stars = supported ? (starsOn ? [...STAR_ICON_IDS] : own(STAR_ICON_IDS)) : [];
  return { main, stars, visible: main.length + stars.length > 1, current, pending };
}
