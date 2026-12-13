import type { WrappedCardId, WrappedClosingNote } from '../types';

/** Karakter sınırları (Unicode kod noktası): aşan alan yok sayılır. */
export const NOTE_LIMITS = { title: 60, body: 400, ctaLabel: 30 } as const;
/** Bağlantı için makul üst sınır; daha uzunu yok sayılır. */
const MAX_URL = 2048;

/** Not kartında otomatik ilerleme en az 8 sn; uzun metinde kelime başına 300 ms uzar. */
export const NOTE_MIN_DURATION = 8000;
const NOTE_BASE_MS = 2000;
const NOTE_WORD_MS = 300;

/** Tipi metin değilse, boşsa ya da sınırı aşıyorsa null. */
function text(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || Array.from(trimmed).length > max) return null;
  return trimmed;
}

/** Yalnız `https://` ile başlayan, boşluksuz bağlantı; değilse düğme yok. */
function httpsUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const url = value.trim();
  if (!url.startsWith('https://') || url.length <= 'https://'.length || url.length > MAX_URL || /\s/.test(url)) return null;
  return url;
}

/**
 * config/wrapped.closingNote'u güvenli nota çevirir. Alan yoksa, nesne değilse,
 * enabled !== true ise ya da body geçersizse null: kart hiç görünmez.
 * title/ctaLabel bozuksa yalnız o alan düşer; ctaUrl https değilse düğme düşer.
 */
export function parseClosingNote(raw: unknown): WrappedClosingNote | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const data = raw as Record<string, unknown>;
  if (data.enabled !== true) return null;
  const body = text(data.body, NOTE_LIMITS.body);
  if (!body) return null;
  const url = httpsUrl(data.ctaUrl);
  return {
    title: text(data.title, NOTE_LIMITS.title),
    body,
    cta: url ? { label: text(data.ctaLabel, NOTE_LIMITS.ctaLabel), url } : null,
  };
}

/** Not kartının otomatik ilerleme süresi (ms): okuma hızına göre, en az 8 sn. */
export function noteDuration(note: WrappedClosingNote): number {
  const words = `${note.title ?? ''} ${note.body}`.split(/\s+/).filter(Boolean).length;
  return Math.max(NOTE_MIN_DURATION, NOTE_BASE_MS + words * NOTE_WORD_MS);
}

/** Paylaşım görseli üretilen kartlar: not kartı tek tek de, "Tümünü paylaş"ta da yok. */
export const isShareableCard = (id: WrappedCardId) => id !== 'note';

export function shareableCards<T extends { id: WrappedCardId }>(cards: T[]): T[] {
  return cards.filter(card => isShareableCard(card.id));
}
