import type { WrappedCard, WrappedCardId, WrappedClosingNote, WrappedCommunityDoc, WrappedPlan, WrappedUserDoc } from '../types';

/** Tasarım "Kart sırası ve durumlar": sıra sabit, kaynağı boş kart atlanır. */
const ORDER: WrappedCardId[] = ['joined', 'founder', 'stories', 'genre', 'reader', 'author', 'traces', 'writer', 'community'];

export const MIN_AUTHOR_STORIES = 2;
export const MIN_GENRE_VISITS = 3;
/** Bu sayıda ya da daha az kartta otomatik ilerleme kapalı. */
export const MANUAL_MAX_CARDS = 3;
/** Bu sayıda ya da daha az hikâyeye uğrayan "yeni gelen" sayılır. */
export const NEWCOMER_MAX_STORIES = 1;

const positive = (value: number | null | undefined): value is number => typeof value === 'number' && value > 0;

export const isFounder = (n: number | null) => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 1000;

/** Tür kartı: en sevilen türde en az 3 uğranan hikâye ("{N} hikâyenin {M}'i ..."). */
export const genreVisits = (doc: WrappedUserDoc) => (doc.topGenre ? doc.visitedByGenre[doc.topGenre] ?? 0 : 0);

function has(id: WrappedCardId, doc: WrappedUserDoc, community: WrappedCommunityDoc | null): boolean {
  switch (id) {
    case 'joined': return !!doc.joinedAt && !Number.isNaN(Date.parse(doc.joinedAt));
    case 'founder': return isFounder(doc.founderNumber);
    case 'stories': return doc.visitedStories >= 1;
    case 'genre': return genreVisits(doc) >= MIN_GENRE_VISITS;
    // Okur tipi: yeni gelene (0-1 hikâye) gösterilmez; diğer herkes bir tipe düşer.
    case 'reader': return doc.visitedStories > NEWCOMER_MAX_STORIES;
    case 'author': return !!doc.topAuthor && doc.topAuthor.stories >= MIN_AUTHOR_STORIES;
    case 'traces': return positive(doc.likesGiven) || positive(doc.commentsWritten);
    case 'writer': return !!doc.writer && doc.writer.publishedStories >= 1;
    case 'community': return !!community && community.members > 0;
    // Not kartı veriden değil config'den gelir; sona selectCards ekler.
    case 'note': return false;
  }
}

/**
 * Kart planı. Geçerli kapanış notu varsa 'note' her zaman en sona eklenir; içerik
 * kartı yoksa eklenmez (yalnız nottan oluşan akış açılmaz). Otomatik ilerleme
 * eşiği içerik kartlarıyla hesaplanır: not, akışın bugünkü davranışını değiştirmez.
 */
export function selectCards(doc: WrappedUserDoc, community: WrappedCommunityDoc | null, note: WrappedClosingNote | null = null): WrappedPlan {
  const ids = ORDER.filter(id => has(id, doc, community));
  const cards: WrappedCard[] = ids.map((id, index) => ({ id, opener: index === 0 }));
  if (note && cards.length > 0) cards.push({ id: 'note', opener: false });
  return {
    cards,
    autoAdvance: ids.length > MANUAL_MAX_CARDS,
    followsOnTraces: !ids.includes('author') && ids.includes('traces') && positive(doc.followedAuthors),
    newcomer: doc.visitedStories <= NEWCOMER_MAX_STORIES,
  };
}
