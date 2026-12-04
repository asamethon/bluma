// "Senin İçin" sıralaması (docs/V4-KODLAMA-PLANI.md §3): makine öğrenmesi yok.
// Önce son 72 saat skor sırasıyla, ardından 30 güne kadar eskiler aynı formülle.
//   skor = (beğeni + 2·yanıt + yeniden paylaşım + 1) / (yaş_saat + 2)^1.5
// Yaş, sayfalamanın başındaki `asOf` anına göre ölçülür: aynı oturumdaki
// sayfalar aynı saate göre sıralanır, imleç kaymaz.

export const FOR_YOU_WINDOW_HOURS = Number(process.env.FOR_YOU_WINDOW_HOURS || 72);
/** 72 saat bitince akış bu güne kadar eski gönderilerle (aynı formül) sürer. */
export const FOR_YOU_FALLBACK_DAYS = Number(process.env.FOR_YOU_FALLBACK_DAYS || 30);

/** JS karşılığı (test ve belgeleme için; SQL ile birebir aynı formül). */
export function forYouScore({ likes, replies, reposts }, ageHours) {
  return (likes + 2 * replies + reposts + 1) / (Math.max(ageHours, 0) + 2) ** 1.5;
}

/** SQL ifadesi: `p` gönderi takma adı, `asOf` timestamptz parametresi. */
export const scoreSql = (p, asOf) => `((${p}.likes_count + 2 * ${p}.replies_count + ${p}.reposts_count + 1)::float8
  / power(greatest(extract(epoch FROM (${asOf} - ${p}.created_at)), 0) / 3600.0 + 2, 1.5))`;

/** Etiket sayfası "Popüler": yaşsız etkileşim toplamı. */
export const engagementSql = p => `(${p}.likes_count + 2 * ${p}.replies_count + ${p}.reposts_count)`;
