// "Senin İçin" sıralaması (docs/V4-KODLAMA-PLANI.md §3): makine öğrenmesi yok.
// Önce son 72 saat skor sırasıyla, ardından 30 güne kadar eskiler aynı formülle.
//   skor = ağırlık · (beğeni + 2·yanıt + yeniden paylaşım + 1) / (yaş_saat + 2)^1.5
//   ağırlık: otomatik olay kartında (kind = 'event') EVENT_WEIGHT, gönderide 1
// Yaş, sayfalamanın başındaki `asOf` anına göre ölçülür: aynı oturumdaki
// sayfalar aynı saate göre sıralanır, imleç kaymaz.

export const FOR_YOU_WINDOW_HOURS = Number(process.env.FOR_YOU_WINDOW_HOURS || 72);
/** 72 saat bitince akış bu güne kadar eski gönderilerle (aynı formül) sürer. */
export const FOR_YOU_FALLBACK_DAYS = Number(process.env.FOR_YOU_FALLBACK_DAYS || 30);
/** Olay kartı skor çarpanı: aynı yaştaki etkileşimsiz gönderi hep kartın üstünde kalsın. */
export const EVENT_WEIGHT = Number(process.env.EVENT_WEIGHT || 0.25);

/** JS karşılığı (test ve belgeleme için; SQL ile birebir aynı formül). */
export function forYouScore({ kind = 'post', likes, replies, reposts }, ageHours) {
  const weight = kind === 'event' ? EVENT_WEIGHT : 1;
  return weight * (likes + 2 * replies + reposts + 1) / (Math.max(ageHours, 0) + 2) ** 1.5;
}

/** SQL ifadesi: `p` gönderi takma adı, `asOf` timestamptz parametresi. */
export const scoreSql = (p, asOf) => `(CASE WHEN ${p}.kind = 'event' THEN ${EVENT_WEIGHT}::float8 ELSE 1 END
  * (${p}.likes_count + 2 * ${p}.replies_count + ${p}.reposts_count + 1)::float8
  / power(greatest(extract(epoch FROM (${asOf} - ${p}.created_at)), 0) / 3600.0 + 2, 1.5))`;

/**
 * Hikâye başına tek olay kartı: 1 = görünür (kullanıcı gönderisi hep 1; olayda
 * hikâyenin en yenisi). Senin İçin ve balon sayımı aynı kuralı buradan alır.
 */
export const eventRankSql = p => `CASE WHEN ${p}.kind = 'event' THEN row_number() OVER (
  PARTITION BY ${p}.kind, ${p}.story_id ORDER BY ${p}.created_at DESC, ${p}.id DESC) ELSE 1 END`;

/** Etiket sayfası "Popüler": yaşsız etkileşim toplamı. */
export const engagementSql = p => `(${p}.likes_count + 2 * ${p}.replies_count + ${p}.reposts_count)`;
