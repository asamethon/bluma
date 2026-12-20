import type { PushPermission } from '@/types';

/**
 * Bölüm sonundaki "Yeni bölüm gelince haber verelim mi?" satırının hâli.
 * `offer`: abone değil, teklif edilir. `upgrade`: abone ama bildirim cihaza
 * tam ulaşmıyor (izin sorulmadı ya da iOS geçici izni): izin teklif edilir.
 * `on`: abone ve izin tamam; yalnız okur bu bölümde dokunduysa onay olarak kalır.
 */
export type ChapterEndNotifyMode = 'hidden' | 'offer' | 'upgrade' | 'on';

export type ChapterEndNotifyInput = {
  /** Hikâye tamamlandı: yeni bölüm gelmeyecek. */
  completed: boolean;
  /** Okuyan hikâyenin yazarı. */
  ownStory: boolean;
  /** Geri sayım kartı görünüyor: onun "Hatırlat"ı bu işi görüyor. */
  countdownShown: boolean;
  /** Abonelik; `undefined` = henüz okunmadı (satır o sırada çizilmez). */
  subscribed: boolean | undefined;
  permission: PushPermission | null;
  /** Okur bu bölüm sonunda satıra dokundu (onay hâli kaybolmasın). */
  touched: boolean;
};

export function chapterEndNotifyMode(input: ChapterEndNotifyInput): ChapterEndNotifyMode {
  const { completed, ownStory, countdownShown, subscribed, permission, touched } = input;
  if (completed || ownStory || countdownShown || subscribed === undefined) return 'hidden';
  if (!subscribed) return 'offer';
  if (permission === 'askable' || permission === 'provisional') return 'upgrade';
  return touched ? 'on' : 'hidden';
}
