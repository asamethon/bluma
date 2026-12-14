import type { WrappedCardId, WrappedClosingNote, WrappedNoteStyle } from '../types';

/** Karakter sınırları (Unicode kod noktası): aşan alan yok sayılır. */
export const NOTE_LIMITS = { title: 60, body: 400, ctaLabel: 30 } as const;
/** Bağlantı için makul üst sınır; daha uzunu yok sayılır. */
const MAX_URL = 2048;

export const NOTE_STYLES: readonly WrappedNoteStyle[] = ['tatreez', 'karpuz', 'ucurtma'];
export const DEFAULT_NOTE_STYLE: WrappedNoteStyle = 'tatreez';

const chars = (text: string) => Array.from(text).length;

/** Tipi metin değilse, boşsa ya da sınırı aşıyorsa null. */
function text(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || chars(trimmed) > max) return null;
  return trimmed;
}

/** Yalnız `https://` ile başlayan, boşluksuz bağlantı; değilse düğme yok. */
function httpsUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const url = value.trim();
  if (!url.startsWith('https://') || url.length <= 'https://'.length || url.length > MAX_URL || /\s/.test(url)) return null;
  return url;
}

/** Bilinmeyen, eksik ya da tipi yanlış yön Tatreez'e düşer. */
export function parseNoteStyle(value: unknown): WrappedNoteStyle {
  return NOTE_STYLES.includes(value as WrappedNoteStyle) ? (value as WrappedNoteStyle) : DEFAULT_NOTE_STYLE;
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
    style: parseNoteStyle(data.style),
  };
}

/**
 * Düzen ölçüleri tasarım çerçevesinde (440 pt, metin genişliği 384). Satır
 * tahmini kasıtlı olarak kötümser: harf genişliği 0,5 em sayılır (Spectral
 * Türkçe metinde ~0,45 em ölçülüyor), kelime kırılması payı buradan gelir.
 */
const TEXT_WIDTH = 384;
const lineCount = (value: string, fontSize: number) => Math.ceil(chars(value) / Math.floor(TEXT_WIDTH / (fontSize * 0.5)));
/** Düğme (8 pt üst pay + 48) ve alt satır (8 + 16), gövdeyle arası 14 pt. */
const CTA_HEIGHT = 14 + 8 + 48 + 8 + 16;

/** Tam (büyük) yazıyla metin bloğunun tahmini yüksekliği: başlık 30/39, gövde 18/27. */
export function fullNoteHeight(note: Pick<WrappedClosingNote, 'title' | 'body' | 'cta'>): number {
  const title = note.title ? lineCount(note.title, 30) * 39 + 14 : 0;
  return title + lineCount(note.body, 18) * 27 + (note.cta ? CTA_HEIGHT : 0);
}

/**
 * "En uzun" düzeni (başlık 24, gövde 16, çizim küçük) bu yüksekliği aşan notta
 * devreye girer. En dar alan Uçurtma'nın yer kısmı: tasarımda 340 pt; iPhone SE
 * (375×667) çerçevesinde dikey ölçek yataydan küçük olduğundan ≈300 pt'ye iner.
 */
export const COMPACT_NOTE_HEIGHT = 300;

export const isCompactNote = (note: Pick<WrappedClosingNote, 'title' | 'body' | 'cta'>) =>
  fullNoteHeight(note) > COMPACT_NOTE_HEIGHT;

/** Başlıksız, düğmesiz kısa not ("Kısa" tasarımı): gövde tek başına başlık boyunda (34). */
export const isHeadlineNote = (note: Pick<WrappedClosingNote, 'title' | 'body' | 'cta'>) =>
  !note.title && !note.cta && chars(note.body) <= NOTE_LIMITS.title;

/** Paylaşım görseli üretilen kartlar: not kartı tek tek de, "Tümünü paylaş"ta da yok. */
export const isShareableCard = (id: WrappedCardId) => id !== 'note';

export function shareableCards<T extends { id: WrappedCardId }>(cards: T[]): T[] {
  return cards.filter(card => isShareableCard(card.id));
}

/** Yazı çarpanının alt sınırı: daha küçüğü okunmaz; 400 karakter sınırı buna göre seçildi. */
export const MIN_NOTE_FIT = 0.6;

/**
 * Taşan metin için bir sonraki yazı çarpanı. Yazı küçüldükçe satır sayısı
 * azalır, yükseklik en az doğrusal düşer; oranla çarpmak birkaç adımda sığdırır.
 * Sığıyorsa çarpan aynı kalır (1 pt pay).
 */
export function nextNoteFit(fit: number, contentHeight: number, regionHeight: number): number {
  if (contentHeight <= regionHeight + 1) return fit;
  return Math.max(MIN_NOTE_FIT, fit * Math.max(0.85, (regionHeight / contentHeight) * 0.98));
}
