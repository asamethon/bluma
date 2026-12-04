/**
 * Senin İçin'e serpiştirilen hikâye öneri kartları (docs/V4-KODLAMA-PLANI.md:
 * "her 5-6 gönderide bir, istemcide mevcut keşif verisinden"). Saf: hikâye
 * havuzu ve sıralama arayan tarafından verilir.
 *
 * Satır anahtarı `s:<neden>:<hikâye>`; neden `r` (zevkine göre) ya da `p`
 * (popüler). Anahtar hikâyeye bağlı olduğundan sayfa eklendikçe kart yer
 * değiştirmez, FlashList satırı yeniden kurmaz.
 */
import type { Story } from '@/types';

export type SuggestionReason = 'r' | 'p';
export type Suggestion = { story: Story; reason: SuggestionReason };

const PREFIX = 's:';
/** İlk kart ikinci öğeden sonra (az içerikte de görünsün), sonra her 5 öğede bir. */
const FIRST_AFTER = 2;
const EVERY = 5;

export const suggestionKey = ({ story, reason }: Suggestion) => `${PREFIX}${reason}:${story.id}`;
export const isSuggestionKey = (key: string) => key.startsWith(PREFIX);

export function parseSuggestionKey(key: string): { reason: SuggestionReason; storyId: string } | null {
  if (!isSuggestionKey(key)) return null;
  const reason = key.charAt(PREFIX.length);
  if (reason !== 'r' && reason !== 'p') return null;
  return { reason, storyId: key.slice(PREFIX.length + 2) };
}

/**
 * Akıştaki hikâyeleri, okumakta olduklarını ve kendi hikâyelerini çıkarır;
 * önce zevke göre önerilenler, sonra popülerler. Her hikâye bir kez.
 */
export function pickSuggestions(input: {
  recommended: Story[];
  popular: Story[];
  exclude: ReadonlySet<string>;
  ownId?: string;
}): Suggestion[] {
  const seen = new Set(input.exclude);
  const out: Suggestion[] = [];
  const take = (stories: Story[], reason: SuggestionReason) => {
    for (const story of stories) {
      if (seen.has(story.id) || (input.ownId && story.authorId === input.ownId)) continue;
      seen.add(story.id);
      out.push({ story, reason });
    }
  };
  take(input.recommended, 'r');
  take(input.popular, 'p');
  return out;
}

/**
 * Öneri anahtarlarını listeye serpiştirir: 2. öğeden sonra, ardından her 5
 * öğede bir. Liste boşsa da bir kart çıkar (az içerik hâli).
 */
export function interleaveSuggestions(keys: string[], suggestionKeys: string[]): string[] {
  const out: string[] = [];
  let next = Math.min(FIRST_AFTER, keys.length);
  let used = 0;
  for (let index = 0; index <= keys.length; index += 1) {
    if (index === next && used < suggestionKeys.length) {
      out.push(suggestionKeys[used]);
      used += 1;
      next += EVERY;
    }
    if (index < keys.length) out.push(keys[index]);
  }
  return out;
}

/** Kaç öneri kartı gerekir (interleaveSuggestions ile aynı aralık). */
export const suggestionSlots = (itemCount: number) =>
  itemCount <= FIRST_AFTER ? 1 : 1 + Math.floor((itemCount - FIRST_AFTER) / EVERY);
