import { logger } from '@/utils/logger';
import { getAnalytics, logEvent } from '@react-native-firebase/analytics';

// Hikâye sayfası ölçümü (docs/V4-FAZ4-PLANI.md §9). Fire-and-forget, kişisel veri yok.
const log = (name: string, params: Record<string, string | number>) => {
  logger.debug('[analytics]', name, params);
  logEvent(getAnalytics(), name, params).catch(() => {});
};

/** `story_notifications_mute`: taşma menüsünde hikâyenin bildirimleri kapatıldı (1) ya da açıldı (0). */
export function trackStoryMute(on: boolean) {
  log('story_notifications_mute', { on: on ? 1 : 0 });
}

/** `soundtrack_play`: Soundtrack satırına dokunuldu (bölüm okuyucuda şarkı kartıyla açılır). */
export function trackSoundtrackPlay() {
  log('soundtrack_play', { src: 'story_page' });
}
