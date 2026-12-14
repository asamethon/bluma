import type { WrappedCardId, WrappedClosingNote } from '../types';

type NoteCard = { id: WrappedCardId; note?: WrappedClosingNote | null };

/** Desteki notun paylaşılıp paylaşılmayacağı (not yoksa false). */
export const noteShareable = (cards: NoteCard[]) => cards.some(card => card.id === 'note' && !!card.note?.shareable);

/**
 * Paylaşım görseli üretilen kartlar (Paylaş sayfası ve "Tümünü paylaş"). Not
 * her zaman son karttır; `shareable` false ise dışarıda kalır (#60 davranışı).
 */
export function shareableCards<T extends NoteCard>(cards: T[]): T[] {
  const withNote = noteShareable(cards);
  return cards.filter(card => card.id !== 'note' || withNote);
}

/** Ölçümdeki kartlar: açılış/bitirme sayıları not paylaşılsa da notsuz kalır. */
export function contentCards<T extends NoteCard>(cards: T[]): T[] {
  return cards.filter(card => card.id !== 'note');
}

/**
 * Panoya kopyalanan bağlantı: not kartında geçerli https ctaUrl varsa o (bağış
 * bağlantısı), yoksa ve diğer bütün kartlarda bugünkü Bluma profil bağlantısı.
 */
export function shareLink(card: NoteCard, blumaLink: string): { url: string; kind: 'note' | 'bluma' } {
  const url = card.id === 'note' ? card.note?.cta?.url : undefined;
  return url && /^https:\/\/\S+$/.test(url) ? { url, kind: 'note' } : { url: blumaLink, kind: 'bluma' };
}
