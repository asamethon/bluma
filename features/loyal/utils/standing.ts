import type { LoyalStanding } from '../types';

/** Liste gecelik değişir; istemcide bir saat geçerli (plan §6.5). */
export const LOYAL_TTL_MS = 60 * 60 * 1000;

export const isFresh = (fetchedAt: number, now: number) => fetchedAt > 0 && now - fetchedAt < LOYAL_TTL_MS;

/**
 * İzleyicinin durumu, metne dönüşmeden önce. Motive eder, utandırmaz: sunucu
 * 20. sıranın altında `me` göndermez; o zaman sıra numarası yok, yalnız
 * "Okudukça listeye yaklaşırsın". Yazar ve misafir için durum yok.
 */
export type Standing =
  | { kind: 'listed'; rank: number }
  | { kind: 'toGo'; rank: number; toGo: number }
  | { kind: 'tonight'; rank: number }
  | { kind: 'closer'; rank: number | null }
  | { kind: 'none' };

export function viewerStanding(me: LoyalStanding | undefined, viewer: { signedIn: boolean; isAuthor: boolean }): Standing {
  if (!viewer.signedIn || viewer.isAuthor) return { kind: 'none' };
  if (!me) return { kind: 'closer', rank: null };
  if (me.listed) return { kind: 'listed', rank: me.rank };
  if (me.toGo === 0) return { kind: 'tonight', rank: me.rank };
  if (me.toGo == null) return { kind: 'closer', rank: me.rank };
  return { kind: 'toGo', rank: me.rank, toGo: me.toGo };
}

/**
 * "12 bölüm · 2 kez": hikâyeyi kaç kez baştan sona okumuş gibi (toplam bitiş /
 * farklı bölüm, yuvarlanmış). Bir kezden fazla değilse yalnız bölüm sayısı.
 */
export function readTimes(chapters: number, rereads: number): number {
  if (chapters <= 0) return 0;
  return Math.round((chapters + Math.max(0, rereads)) / chapters);
}
