import type { FeedUser } from '@/features/feed/types';

/**
 * Sadık Okurlar (v4 Faz 4, PR 4.11). Sözleşme: docs/AKIS-API.md "Sadık Okurlar".
 * Liste gecelik (03:30) hesaplanır; istemci hikâye başına bir kez alır, 1 saat geçerli.
 */
export interface LoyalReader {
  user: FeedUser;
  rank: number;
  /** Farklı bitirilen bölüm. */
  chapters: number;
  /** Yeniden okuma: toplam bitiş − bölüm. */
  rereads: number;
}

/**
 * İzleyicinin durumu (yalnız girişte ve sırası ≤ 20 ise). Listedeyse `toGo: 0`,
 * `listed: true`. Değilse `toGo`: listeye girmek için daha okunacak bölüm; bu gece
 * girecekse 0, kalan bölüm yetmiyorsa `null`.
 */
export interface LoyalStanding {
  rank: number;
  toGo: number | null;
  listed: boolean;
}

export interface LoyalList {
  readers: LoyalReader[];
  me?: LoyalStanding;
}

export type ReaderBadgeKind = 'loyal_reader' | 'first_reader';

export interface ReaderBadge {
  kind: ReaderBadgeKind;
  story: { id: string; title: string; coverImage: string | null };
  chapterId?: string;
  rank: number;
}

/**
 * `loyal_readers_open` kaynağı (plan §9). Kutlama ekranı (#57) listeye bağlanmaz:
 * tasarımda yalnız paylaş · Kaydet var (PR 4.13 kararı).
 */
export type LoyalOpenSource = 'story_page' | 'stats';
