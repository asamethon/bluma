// Okur tipinin sunucu aynası: YALNIZ kuru çalıştırma raporundaki dağılım için.
// Asıl karar istemcide (features/wrapped/services/readerType.ts); eşlik
// __tests__/wrappedReaderType.test.ts ile korunur. Eşikler orada gerekçeli.
const T = { minMoments: 8, night: 0.4, genres: 5, loyalStories: 3, loyalShare: 0.5, weekend: 0.5 };

export function readerTypeKey(d) {
  const r = d.rhythm && d.rhythm.moments >= T.minMoments ? d.rhythm : null;
  if (r && r.night / r.moments >= T.night) return 'night_owl';
  const genres = Object.entries(d.visitedByGenre).filter(([g, n]) => g !== 'other' && n > 0).length;
  if (genres >= T.genres) return 'explorer';
  const a = d.topAuthor;
  if (a && a.stories >= T.loyalStories && d.visitedStories > 0 && a.stories / d.visitedStories >= T.loyalShare) return 'loyal';
  if (r && r.weekend / r.moments >= T.weekend) return 'weekend';
  if (d.writer && d.writer.publishedStories >= 1) return 'pen';
  return 'hunter';
}

/** Saatli anın İstanbul (UTC+3, yaz saati yok) saati ve günü. */
export function addMoment(rhythm, uid, at) {
  if (at === null) return;
  const local = new Date(at + 3 * 3_600_000);
  const day = local.getUTCDay();
  const r = rhythm.get(uid) ?? { moments: 0, night: 0, weekend: 0 };
  r.moments += 1;
  if (local.getUTCHours() < 5) r.night += 1;
  if (day === 0 || day === 6) r.weekend += 1;
  rhythm.set(uid, r);
}
