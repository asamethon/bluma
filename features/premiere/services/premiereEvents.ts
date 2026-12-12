import { logger } from '@/utils/logger';
import { getAnalytics, logEvent } from '@react-native-firebase/analytics';

// Prömiyer ölçümü (docs/V4-FAZ4-PLANI.md §9). Fire-and-forget, kişisel veri yok;
// mesaj metni asla gönderilmez.
const log = (name: string, params: Record<string, string | number> = {}) => {
  logger.debug('[analytics]', name, params);
  logEvent(getAnalytics(), name, params).catch(() => {});
};

export type JoinSource = 'chapter_end' | 'banner' | 'feed' | 'notification';

/** `premiere_join`: odaya giriş (Faz 3 olayı, kaynak genişledi). */
export function trackPremiereJoin(source: JoinSource) {
  log('premiere_join', { src: source });
}

/** `premiere_message`: odaya mesaj yazıldı. */
export function trackPremiereMessage(hasQuote: boolean, role: 'author' | 'reader') {
  log('premiere_message', { has_quote: hasQuote ? 1 : 0, role });
}

/** `premiere_locked_view`: bölümü bitirmeyen okur kilitli odayı gördü. */
export function trackPremiereLockedView() {
  log('premiere_locked_view');
}

/** `first_reader_share`: İlk okurlar sayfası gösterildi, paylaşıldı ya da sohbete geçildi. */
export function trackFirstReaderShare(action: 'shown' | 'share' | 'join_chat') {
  log('first_reader_share', { action });
}

/** `premiere_summary_open` / `premiere_thank`: yazar özeti açtı / Akış'ta teşekkür taslağını açtı. */
export function trackPremiereSummary(event: 'open' | 'thank') {
  log(event === 'open' ? 'premiere_summary_open' : 'premiere_thank');
}
