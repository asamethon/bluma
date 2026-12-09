import { getAnalytics, logEvent, setUserProperty } from '@react-native-firebase/analytics';

/**
 * Sezon ikonu ölçüm olayları; hepsi fire-and-forget. `icon` seçilen ikonun
 * kimliği ("default" = Normal), `season` config/seasonalIcon'daki sezon.
 */
export type IconSource = 'prompt' | 'settings' | 'season_end';

const track = (name: string, params: Record<string, string>) => {
  logEvent(getAnalytics(), name, params).catch(() => {});
};

export const trackPromptShown = (season: string) => track('seasonal_icon_prompt_shown', { season });
export const trackPromptAccept = (season: string) => track('seasonal_icon_prompt_accept', { season });
export const trackPromptDismiss = (season: string) => track('seasonal_icon_prompt_dismiss', { season });

/** Native değişim sonuçlandığında (Android: seçim kaydedildiğinde; uygulama arka planda değişir). */
export function trackIconSet(params: { icon: string; season: string; source: IconSource; result: 'ok' | 'error' }) {
  track('seasonal_icon_set', params);
  if (params.result === 'ok') setUserProperty(getAnalytics(), 'app_icon', params.icon).catch(() => {});
}
