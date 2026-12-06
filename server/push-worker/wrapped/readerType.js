// Okur tipi: kural tabanlı, TEK KAYNAK. Sunucu (kuru çalıştırma raporu) VE
// istemci kartı (features/wrapped/services/readerType.ts) bu dosyayı kullanır;
// eşik ve kural başka yerde tekrar edilmez. İstemci de paketlediği için burada
// Node/Firestore importu YOK, yalnız saf JS.

/** Öncelik: ilk uyan kazanır. Nadir tipler önde, yaygın olanlar onları yutmasın. */
export const READER_ORDER = /** @type {const} */ (['night_owl', 'weekend', 'loyal', 'explorer', 'pen', 'heart', 'devotee', 'hunter']);

/**
 * Aday eşik setleri. Alanlar:
 * - minMoments: gece/hafta sonu oranına bakmak için en az saatli an (az veride oran yanıltır)
 * - night: 00:00-04:59 payı (günün %21'i) · weekend: cumartesi-pazar payı (haftanın %29'u)
 * - genres: farklı tür sayısı ("diğer" sayılmaz, 9 tür)
 * - loyalStories + loyalShare: tek yazardan en az bu kadar hikâye VE uğranılanların bu payı
 * - heart: beğeni + yorum toplamı
 * - devoteeStories + devoteeShare: en az bu kadar hikâye VE tek türün ("diğer" değil) payı
 */
export const READER_SETS = {
  A: { minMoments: 8, night: 0.4, weekend: 0.5, genres: 5, loyalStories: 3, loyalShare: 0.5, heart: 10, devoteeStories: 2, devoteeShare: 0.75 },
  B: { minMoments: 4, night: 0.4, weekend: 0.6, genres: 4, loyalStories: 2, loyalShare: 0.6, heart: 5, devoteeStories: 2, devoteeShare: 0.6 },
  C: { minMoments: 3, night: 0.4, weekend: 0.6, genres: 3, loyalStories: 2, loyalShare: 0.6, heart: 3, devoteeStories: 2, devoteeShare: 0.5 },
  // D: B, ama Tür Tutkunu en az 3 hikâye ister. 2 hikâyede tek tür sık ve
  // "tutku" demek için az; tutkunun yaygın tipe dönüşmesini önler.
  D: { minMoments: 4, night: 0.4, weekend: 0.6, genres: 4, loyalStories: 2, loyalShare: 0.6, heart: 5, devoteeStories: 3, devoteeShare: 0.6 },
};

/** Kartın ve uygulamanın kullandığı set. Seçim kuru çalıştırma raporuna göre. */
export const ACTIVE_READER_SET = 'A';

const percent = (part, whole) => Math.round((part / whole) * 100);

/** En çok uğranılan tür ("diğer" hariç). Eşitlikte sunucunun topGenre'si (sabit tür sırası). */
function topRealGenre(d) {
  const byGenre = d.visitedByGenre ?? {};
  if (d.topGenre && d.topGenre !== 'other') return [d.topGenre, byGenre[d.topGenre] ?? 0];
  let best = null;
  for (const [genre, n] of Object.entries(byGenre)) {
    if (genre !== 'other' && n > 0 && (best === null || n > best[1])) best = [genre, n];
  }
  return best;
}

/**
 * Dokümana göre okur tipi. value: tipi hak ettiren sayı (yüzde ya da adet);
 * total: Sadık Okur ve Tür Tutkunu'nda uğranan hikâye; genre: Tür Tutkunu'nun türü.
 * @param {any} d WrappedUserDoc
 * @param {typeof READER_SETS.A} [t]
 * @returns {{ key: (typeof READER_ORDER)[number], value: number, total?: number, genre?: string }}
 */
export function readerTypeOf(d, t = READER_SETS[ACTIVE_READER_SET]) {
  const r = d.rhythm && d.rhythm.moments >= t.minMoments ? d.rhythm : null;
  const visited = d.visitedStories ?? 0;
  if (r && r.night / r.moments >= t.night) return { key: 'night_owl', value: percent(r.night, r.moments) };
  if (r && r.weekend / r.moments >= t.weekend) return { key: 'weekend', value: percent(r.weekend, r.moments) };
  const a = d.topAuthor;
  if (a && a.stories >= t.loyalStories && visited > 0 && a.stories / visited >= t.loyalShare) {
    return { key: 'loyal', value: a.stories, total: visited };
  }
  const genres = Object.entries(d.visitedByGenre ?? {}).filter(([g, n]) => g !== 'other' && n > 0).length;
  if (genres >= t.genres) return { key: 'explorer', value: genres };
  if (d.writer && d.writer.publishedStories >= 1) return { key: 'pen', value: d.writer.publishedStories };
  const hearts = (d.likesGiven ?? 0) + (d.commentsWritten ?? 0);
  if (hearts >= t.heart) return { key: 'heart', value: hearts };
  const top = topRealGenre(d);
  if (top && visited >= t.devoteeStories && top[1] / visited >= t.devoteeShare) {
    return { key: 'devotee', value: top[1], total: visited, genre: top[0] };
  }
  return { key: 'hunter', value: visited };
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
