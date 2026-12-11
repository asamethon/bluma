// İstemcinin bölüm üstverisi hesaplarının JS kopyası (planlı yayın, services/scheduledPublish.js).
// Kaynaklar (birebir aynı kalmalı; __tests__/chapterMetaPort.test.ts karşılaştırır):
//   features/story/utils/mediaToken.ts        stripMediaTokens
//   features/story/utils/textStats.ts         wordCount, readingMinutes
//   features/story/utils/chapterContent.ts    joinChapters (`\n§§\n`)
//   features/story/utils/chapterIdentity.ts   chapterHash, chapterIdentityFields
//   features/story/services/chapterMetadata.ts chapterMetadata, chapterPublication
// Bölüm: { id, title, content } (id = kalıcı kimlik, sourceId).

const WORDS_PER_MINUTE = 200;
const CHAPTER_SEP = '\n§§\n';
const TOKEN_GLOBAL_RE = /\n{0,2}\[\[img:.+?\]\]\n{0,2}/g;

/** Kelime/karakter sayımı ve okuma süresi medyayı saymaz. */
function stripMediaTokens(content) {
  return content.replace(TOKEN_GLOBAL_RE, '\n\n');
}

export function wordCount(text) {
  const t = stripMediaTokens(text).trim();
  return t ? t.split(/\s+/).length : 0;
}

export function readingMinutes(text) {
  return Math.max(1, Math.ceil(wordCount(text) / WORDS_PER_MINUTE));
}

function joinChapters(chapters) {
  return chapters.map(chapter => chapter.content).join(CHAPTER_SEP);
}

/** Bölüm metninin kısa özeti (FNV-1a 32 bit, 8 hex). Kriptografik değil. */
export function chapterHash(content) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < content.length; i++) {
    hash ^= content.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export function chapterMetadata(chapters) {
  return {
    chapterTitles: chapters.map(chapter => chapter.title),
    chapterWordCounts: chapters.map(chapter => wordCount(chapter.content)),
    chaptersCount: chapters.length,
    isBook: chapters.length > 1,
    readingTime: readingMinutes(joinChapters(chapters)),
    chaptersInSubcollection: true,
  };
}

/** Yayında hikâye dokümanına yazılan kimlik alanları. */
export function chapterIdentityFields(chapters) {
  return {
    chapterIds: chapters.map(chapter => chapter.id),
    chapterHashes: chapters.map(chapter => chapterHash(chapter.content)),
  };
}

/** Silip tekrar eklemek, daha önce duyurulmuş bölüm sayısını geriye çekmez. */
export function chapterPublication(current, count) {
  const previous = Math.max(current.lastNotifiedChapterCount || 0, current.isPublished ? current.chaptersCount || 1 : 0);
  return {
    firstPublish: !current.isPublished,
    newChapterNumber: current.isPublished && count > previous ? count : undefined,
    lastNotifiedChapterCount: Math.max(previous, count),
  };
}
