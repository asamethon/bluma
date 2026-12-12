import type { PremiereMoment } from '../types';

/**
 * "En çok konuşulan an": paragraf yorumu sayacı en yüksek satır; sayaç yoksa
 * sohbette en çok anılan paragraf. Sohbet sayısı yalnız aynı satırsa eklenir.
 * Satır metni bulunamazsa (bölüm değişti, anahtar kaydı) an gösterilmez.
 */
export function pickMoment(lines: readonly string[], keys: readonly (string | null)[],
  counts: Readonly<Record<string, number>>, chat: { paragraphKey: string; messages: number } | null,
): PremiereMoment['top'] {
  let best: string | null = null;
  for (const [key, count] of Object.entries(counts)) {
    if (count > 0 && (best === null || count > counts[best])) best = key;
  }
  const key = best ?? chat?.paragraphKey ?? null;
  if (!key) return null;
  const index = keys.indexOf(key);
  const text = index >= 0 ? lines[index]?.trim() : '';
  if (!text) return null;
  return {
    text,
    paragraphComments: counts[key] ?? 0,
    chatMentions: chat && chat.paragraphKey === key ? chat.messages : 0,
  };
}
