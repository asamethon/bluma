/**
 * Bölüm kimliği: bölüm dokümanları sıra numarasıyla (`chapters/{index}`)
 * tutulur ve mağazadaki eski sürüm de öyle yazar. Bölüme bağlanan her şey
 * (beğeni, yorum, okuma ilerlemesi) ise bölümün kalıcı kimliğine (`sourceId`)
 * bağlanır.
 *
 * Yeni istemci her yayında hikâye dokümanına sıralı `chapterIds` ve her
 * bölüm metninin özetini (`chapterHashes`) yazar. Eski sürüm bu alanlara
 * dokunmaz; ortadan bölüm silerse içerik bir alttaki dokümana kayar ama
 * alanlar eski kalır. Çözümleme bu yüzden metin özetine bakar:
 *
 *   1. Metin, o sıradaki özetle aynı → o sıranın kimliği (normal durum).
 *   2. Metin listede başka bir sıradaki özetle aynı → o kimlik (eski sürüm
 *      bölüm sildi, içerik kaydı).
 *   3. Bölüm sayısı listeyle aynı → o sıranın kimliği (eski sürüm metni
 *      düzeltti, kayma yok).
 *   4. Hiçbiri → null: kimlik bilinmiyor, sıra numarasına dayalı eski
 *      davranışa düşülür.
 */
export type ChapterIdentity = {
  chapterIds?: string[];
  chapterHashes?: string[];
  chaptersCount?: number;
};

/** Bölüm metninin kısa özeti (FNV-1a 32 bit, 8 hex). Kriptografik değil. */
export function chapterHash(content: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < content.length; i++) {
    hash ^= content.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export function resolveChapterId(identity: ChapterIdentity, index: number, content: string): string | null {
  const ids = identity.chapterIds;
  const hashes = identity.chapterHashes;
  if (!ids?.length || !hashes || hashes.length !== ids.length) return null;
  const hash = chapterHash(content);
  if (hashes[index] === hash) return ids[index] ?? null;
  const matches = hashes.reduce<number[]>((found, value, i) => (value === hash ? [...found, i] : found), []);
  if (matches.length === 1) return ids[matches[0]];
  // Aynı metinli iki bölüm (ör. iki boş bölüm) ayırt edilemez.
  if (matches.length > 1) return null;
  if (identity.chaptersCount === ids.length && index < ids.length) return ids[index];
  return null;
}

/** Kalıcı kimliği bilinen bölümün bugünkü sırası; bulunamazsa null. */
export function chapterIndexOf(identity: ChapterIdentity, chapterId: string | undefined): number | null {
  const ids = identity.chapterIds;
  if (!chapterId || !ids || identity.chaptersCount !== ids.length) return null;
  const index = ids.indexOf(chapterId);
  return index >= 0 ? index : null;
}

/** Yayında hikâye dokümanına yazılan kimlik alanları. */
export function chapterIdentityFields(chapters: { id: string; content: string }[]) {
  return {
    chapterIds: chapters.map(chapter => chapter.id),
    chapterHashes: chapters.map(chapter => chapterHash(chapter.content)),
  };
}

/**
 * Yorum bu bölüme mi ait? Kimliği olan yorum kimlikle, eski yorum (ya da
 * kimliği bilinmeyen bölüm) sıra numarasıyla eşlenir.
 */
export function belongsToChapter(
  comment: { chapterIndex?: number; chapterId?: string },
  chapterIndex: number,
  chapterId: string | null | undefined,
): boolean {
  if (chapterId && comment.chapterId) return comment.chapterId === chapterId;
  return comment.chapterIndex === chapterIndex;
}
