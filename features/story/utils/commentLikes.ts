/**
 * Yorum beğenisinin iyimser gösterimi (genel liste ve paragraf sayfası ortak).
 * Dokunuşta istenen durum ve o anki sunucu sayısı (`base`) saklanır; sunucudan gelen
 * sayı `base`'den farklılaşınca yazım ulaşmış sayılır ve sunucu sayısına güvenilir.
 */
export type PendingLike = {
  liked: boolean;
  base: number;
  /** `base` sayısının yansıttığı (sunucudaki) durum; beğen→geri al'da sayı yerinde kalır. */
  from?: boolean;
};

/** Ekranda görünen sayı: bekleyen dokunuş varsa ±1, sunucu sayısı değiştiyse sunucununki. */
export function shownLikes(count: number | undefined, entry: PendingLike | undefined): number {
  const server = count || 0;
  if (!entry || server !== entry.base || entry.liked === entry.from) return server;
  return Math.max(0, entry.base + (entry.liked ? 1 : -1));
}

/**
 * Yeni dokunuşun kaydı. Önceki dokunuş henüz sunucuya yansımadıysa (sayı aynı) çıkış
 * durumu korunur: beğen, sonra hemen geri al → sayı değişmez (eskiden 1 eksik görünüyordu).
 */
export function nextLike(entry: PendingLike | undefined, count: number | undefined, was: boolean, liked: boolean): PendingLike {
  const base = count || 0;
  const from = entry && entry.base === base ? (entry.from ?? !entry.liked) : was;
  return { liked, base, from };
}

/** Sunucu sayısı dokunuştakinden farklılaşan bekleyen kayıtlar düşer. */
export function settleLikes(
  pending: Readonly<Record<string, PendingLike>>,
  comments: readonly { id: string; likesCount?: number }[],
): Record<string, PendingLike> {
  const next = { ...pending };
  for (const comment of comments) {
    const entry = next[comment.id];
    if (entry && (comment.likesCount || 0) !== entry.base) delete next[comment.id];
  }
  return next;
}
