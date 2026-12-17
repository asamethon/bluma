import { logger } from '@/utils/logger';
import { getAnalytics, logEvent } from '@react-native-firebase/analytics';
import type { LoyalOpenSource } from '../types';

// Sadık Okur ölçümü (docs/V4-FAZ4-PLANI.md §9). Fire-and-forget, kişisel veri yok.

/** `loyal_readers_open`: Sadık Okurlar ekranı açıldı (hikâye sayfası · kutlama · yazar istatistikleri). */
export function trackLoyalReadersOpen(src: LoyalOpenSource) {
  logger.debug('[analytics]', 'loyal_readers_open', { src });
  logEvent(getAnalytics(), 'loyal_readers_open', { src }).catch(() => {});
}
