/**
 * Vitrin sıralamasının sürümü. Bölüm sırası, ağırlıklar ya da aday havuzu her
 * değiştiğinde artırılır; analytics olaylarına `algo_version` olarak gider ve
 * önce/sonra karşılaştırmasını mümkün kılar (bkz. docs/KESFET-ALGORITMASI.md).
 *
 * 0: Faz 0, istemci tarafı sıralama, bölümler arası tekrar kaldırıldı.
 * 1: Wattpad modeli — tür gezintisi, günlük hıza göre sıralama, kapaksız
 *    hikâyeler elenmek yerine satır sonuna iniyor, ana sayfanın sonu yok.
 */
export const ALGO_VERSION = 1;

/** Okumayı başlatan vitrin. Analytics'te `section` / `src` değeri olarak gider. */
export type FeedSource =
  | 'continue_reading'
  | 'following'
  | 'editors_pick'
  | 'for_you'
  | 'popular_now'
  | 'new_arrivals'
  | 'most_read'
  | 'categories'
  | 'category'
  | 'all_stories'
  | 'search';

/** Takip butonunun bulunduğu yer. */
/** feed_empty: boş Takip'teki "Sana uygun yazarlar"; post_detail: gönderi detayı künyesi; chapter_end: okuyucu bölüm sonu. */
export type FollowSource = 'search' | 'profile' | 'reader' | 'feed_empty' | 'post_detail' | 'chapter_end' | 'post_engagers';
