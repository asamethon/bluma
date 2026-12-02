// Bölüm kimliği çözümlemesinin sunucu kopyası.
// features/story/utils/chapterIdentity.ts ile BİREBİR aynı davranmalı:
// istemci ve sunucu aynı bölüme aynı kimliği vermezse beğeniler yanlış
// sayaca yansır. Değiştirirsen ikisini birlikte değiştir.

/** Bölüm metninin kısa özeti (FNV-1a 32 bit, 8 hex). */
export function chapterHash(content) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < content.length; i++) {
    hash ^= content.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

/** Kimlik çözülemezse null (eski sıra numaralı yol kullanılır). */
export function resolveChapterId(identity, index, content) {
  const ids = identity.chapterIds;
  const hashes = identity.chapterHashes;
  if (!Array.isArray(ids) || !ids.length || !Array.isArray(hashes) || hashes.length !== ids.length) return null;
  const hash = chapterHash(content);
  if (hashes[index] === hash) return ids[index] ?? null;
  const matches = hashes.reduce((found, value, i) => (value === hash ? [...found, i] : found), []);
  if (matches.length === 1) return ids[matches[0]];
  if (matches.length > 1) return null;
  if (identity.chaptersCount === ids.length && index < ids.length) return ids[index];
  return null;
}
