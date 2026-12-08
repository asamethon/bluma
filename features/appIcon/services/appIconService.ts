import { getAppIcon, getPendingAppIcon, setAppIcon, supportsAlternateIcons } from '@/modules/bluma-app-icon';
import { store } from '@/store';
import { appIconLoaded, iconChanged, noticeChanged, promptChanged, seasonLoaded } from '@/store/slices/appIconSlice';
import { logger } from '@/utils/logger';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Platform } from 'react-native';
import { DEFAULT_ICON, DEFAULT_SEASON, SEASON_END_DELAY_MS, STORAGE_KEYS } from '../constants';
import { shouldRevert } from '../utils/season';
import { resolveSeason } from './appIconConfig';
import { trackIconSet, trackPromptAccept, trackPromptDismiss, trackPromptShown, type IconSource } from './appIconEvents';

const seasonId = () => store.getState().appIcon.season?.season ?? DEFAULT_SEASON.season;
const uid = () => store.getState().auth.user?.id ?? null;

/**
 * İkonu değiştirir. Optimistic: seçim anında görünür, native hata verirse geri
 * alınır ve `false` döner (çağıran hata metnini gösterir). iOS hemen uygular
 * (sistem uyarısı); Android seçimi kaydeder, uygulama arka plana geçince değişir.
 */
export async function chooseAppIcon(icon: string, source: IconSource): Promise<boolean> {
  const previous = store.getState().appIcon;
  if (previous.current === icon && !previous.pending) return true;
  store.dispatch(iconChanged({ current: icon, pending: Platform.OS === 'android' }));
  try {
    const result = await setAppIcon(icon);
    store.dispatch(iconChanged({ current: icon, pending: result === 'scheduled' }));
    trackIconSet({ icon, season: seasonId(), source, result: 'ok' });
    return true;
  } catch (error) {
    logger.debug('Uygulama ikonu değiştirilemedi', error);
    store.dispatch(iconChanged({ current: previous.current, pending: previous.pending }));
    trackIconSet({ icon, season: seasonId(), source, result: 'error' });
    return false;
  }
}

/** Kart ilk kez çizildiğinde: kayıt hemen yazılır, bu oturumda görünür kalır. */
export function markPromptShown() {
  if (store.getState().appIcon.prompt !== 'unseen') return;
  store.dispatch(promptChanged('showing'));
  void AsyncStorage.setItem(STORAGE_KEYS.prompt(seasonId()), '1').catch(() => undefined);
  trackPromptShown(seasonId());
}

export function closePrompt(accepted: boolean) {
  store.dispatch(promptChanged('done'));
  (accepted ? trackPromptAccept : trackPromptDismiss)(seasonId());
}

/** Sezon sonu: iOS'ta önce şerit, ~1,5 sn sonra dönüş (sistem uyarısı şeridin üstüne gelir). */
let revertScheduled = false;
function revertIfSeasonOver() {
  const { season, current, pending } = store.getState().appIcon;
  if (revertScheduled || !season || pending || !shouldRevert(season, Date.now(), current, uid())) return;
  revertScheduled = true;
  if (Platform.OS === 'ios') store.dispatch(noticeChanged('season-end'));
  setTimeout(() => {
    if (AppState.currentState !== 'active') {
      revertScheduled = false; // ön plana dönüşte yeniden denenir
      store.dispatch(noticeChanged(null));
      return;
    }
    void chooseAppIcon(DEFAULT_ICON, 'season_end').then(ok => {
      if (!ok) revertScheduled = false;
      setTimeout(() => store.dispatch(noticeChanged(null)), 2500);
    });
  }, Platform.OS === 'ios' ? SEASON_END_DELAY_MS : 0);
}

/** Kullanıcının gördüğü seçim: Android'de bekleyen seçim uygulanmış sayılır. */
async function readNative() {
  const [applied, pending] = await Promise.all([
    getAppIcon().catch(() => DEFAULT_ICON), getPendingAppIcon().catch(() => null),
  ]);
  return { current: pending ?? applied, pending: pending !== null };
}

/** Ön plana dönüş: Android'de arka planda uygulanan değişim store'a yansır. */
async function refresh() {
  if (!store.getState().appIcon.supported) return;
  store.dispatch(iconChanged(await readNative()));
  revertIfSeasonOver();
}

let loading: Promise<void> | null = null;
async function load() {
  const [supported, { current, pending }] = await Promise.all([supportsAlternateIcons(), readNative()]);
  if (!supported) {
    store.dispatch(appIconLoaded({ supported: false, current: DEFAULT_ICON, promptSeen: true }));
    return;
  }
  const season = await resolveSeason(current);
  const seen = await AsyncStorage.getItem(STORAGE_KEYS.prompt(season.season)).catch(() => '1');
  store.dispatch(seasonLoaded(season));
  store.dispatch(appIconLoaded({ supported, current, promptSeen: seen === '1' }));
  store.dispatch(iconChanged({ current, pending }));
  revertIfSeasonOver();
}

/**
 * Açılış tamamlanınca: native durum + sezon bir kez okunur; ön plana her
 * dönüşte yalnız sezon sonu kontrolü (başarısız iOS denemesi tekrar edilir).
 * İdempotent: ikinci çağrı yeni okuma yapmaz.
 */
export function subscribeToAppIcon(): () => void {
  loading ??= load().catch(error => logger.debug('Uygulama ikonu durumu okunamadı', error));
  const subscription = AppState.addEventListener('change', state => {
    if (state === 'active') void loading?.then(refresh);
  });
  return () => subscription.remove();
}
