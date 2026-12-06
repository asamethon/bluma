import type { WrappedAuthorRef, WrappedCardId, WrappedCommunityDoc, WrappedPlan, WrappedStoryRef, WrappedUserDoc } from '../types';

/**
 * Kartın bildirimsel düzeni: hangi blok, hangi metin anahtarı, hangi değer.
 * Ekrandaki kart ("sen" dili) ve paylaşım görseli ("ben" dili) aynı modeli
 * aynı çizerle çizer; yalnız ses değişir. Saf: çeviri ve renk çizerde.
 * Hikâye verisi ziyaret verisidir: hiçbir anahtar "okudun" demez.
 */
export type Voice = 'you' | 'me';
export type CopyLine = { key: string; params?: Record<string, string | number> };

export type Block =
  | { kind: 'eyebrow'; text: CopyLine; badge?: boolean }
  | { kind: 'number'; value: string; size: number; prefix?: string; unit?: CopyLine; unitIcon?: 'heart' | 'chat'; accent?: boolean }
  | { kind: 'title'; text: CopyLine; size: number }
  | { kind: 'body'; lines: CopyLine[]; size: 17 | 15 | 13 }
  | { kind: 'stats'; items: { value: string; label: CopyLine; accent?: boolean }[]; size: number }
  | { kind: 'story'; story: WrappedStoryRef; eyebrow: CopyLine; meta: CopyLine }
  | { kind: 'shelf'; colors: string[]; more: number; caption: CopyLine }
  | { kind: 'author'; author: WrappedAuthorRef }
  | { kind: 'divider' }
  | { kind: 'mark' };

export interface CardModel {
  id: WrappedCardId;
  align: 'left' | 'center';
  blocks: Block[];
}

export interface ModelInput {
  doc: WrappedUserDoc;
  community: WrappedCommunityDoc | null;
  plan: WrappedPlan;
  /** Kartta görünen ad (Kart 1 "Hoş geldin, Can", Kart 8). */
  name: string;
  now: Date;
  voice: Voice;
}

const DAY = 86_400_000;
export const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

export const trNumber = (n: number) => n.toLocaleString('tr-TR');
export const monthYear = (iso: string) => {
  const date = new Date(iso);
  return `${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
};
export const daysSince = (joinedAt: string, now: Date) =>
  Math.max(0, Math.floor((now.getTime() - Date.parse(joinedAt)) / DAY));

/** Ses anahtarı: wrapped.you.* ya da wrapped.me.*; ortak etiketler wrapped.label.*. */
export const say = (voice: Voice, key: string, params?: CopyLine['params']): CopyLine => ({ key: `wrapped.${voice}.${key}`, params });
export const label = (key: string): CopyLine => ({ key: `wrapped.label.${key}` });
export const eyebrow = (voice: Voice, key: string, badge = false): Block => ({ kind: 'eyebrow', text: say(voice, `eyebrow.${key}`), badge });
