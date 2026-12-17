// Okur tipi: kural tabanlı, TEK KAYNAK. Sunucu (kuru çalıştırma raporu) VE
// istemci kartı (features/wrapped/services/readerType.ts) bu dosyayı kullanır;
// eşik ve kural başka yerde tekrar edilmez. İstemci de paketlediği için burada
// Node/Firestore importu YOK, yalnız saf JS.

/** Varsayılan öncelik: ilk uyan kazanır. Nadir tipler önde, yaygın olanlar onları yutmasın. */
export const READER_ORDER = /** @type {const} */ (['night_owl', 'weekend', 'loyal', 'explorer', 'pen', 'heart', 'devotee', 'hunter']);

/**
 * E/F sırası: yazar önce (kendi hikâyesini yayınlamak en ayırt edici iz), kalp
 * sadık okur ve kâşiften önce; Tür Tutkunu yaygın olduğu için sondan bir önce.
 */
const PEN_FIRST = /** @type {const} */ (['pen', 'night_owl', 'weekend', 'heart', 'loyal', 'explorer', 'devotee', 'hunter']);

/**
 * Aday eşik setleri. Alanlar:
 * - minMoments: gece/hafta sonu oranına bakmak için en az saatli an (az veride oran yanıltır)
 * - night: 00:00-04:59 payı (günün %21'i) · weekend: cumartesi-pazar payı (haftanın %29'u)
 * - genres: farklı tür sayısı ("diğer" sayılmaz, 9 tür)
 * - loyalStories + loyalShare: tek yazardan en az bu kadar hikâye VE uğranılanların bu payı
 * - heart: beğeni + yorum toplamı
 * - devoteeStories + devoteeShare: en az bu kadar hikâye VE tek türün ("diğer" değil) payı
 * - order (isteğe bağlı): bu setin öncelik sırası; yoksa READER_ORDER
 */
export const READER_SETS = {
  A: { minMoments: 8, night: 0.4, weekend: 0.5, genres: 5, loyalStories: 3, loyalShare: 0.5, heart: 10, devoteeStories: 2, devoteeShare: 0.75 },
  B: { minMoments: 4, night: 0.4, weekend: 0.6, genres: 4, loyalStories: 2, loyalShare: 0.6, heart: 5, devoteeStories: 2, devoteeShare: 0.6 },
  C: { minMoments: 3, night: 0.4, weekend: 0.6, genres: 3, loyalStories: 2, loyalShare: 0.6, heart: 3, devoteeStories: 2, devoteeShare: 0.5 },
  // D: B, ama Tür Tutkunu en az 3 hikâye ister. 2 hikâyede tek tür sık ve
  // "tutku" demek için az; tutkunun yaygın tipe dönüşmesini önler.
  D: { minMoments: 4, night: 0.4, weekend: 0.6, genres: 4, loyalStories: 2, loyalShare: 0.6, heart: 5, devoteeStories: 3, devoteeShare: 0.6 },
  // E: B'nin eşikleri, kalem önde sıra, kalp 3.
  E: { minMoments: 4, night: 0.4, weekend: 0.6, genres: 4, loyalStories: 2, loyalShare: 0.6, heart: 3, devoteeStories: 2, devoteeShare: 0.6, order: PEN_FIRST },
  // F: E, ama gece/hafta sonu için 3 an ve kâşif için 3 tür yeter.
  F: { minMoments: 3, night: 0.4, weekend: 0.6, genres: 3, loyalStories: 2, loyalShare: 0.6, heart: 3, devoteeStories: 2, devoteeShare: 0.6, order: PEN_FIRST },
};

/** Kartın ve uygulamanın kullandığı set. Seçim kuru çalıştırma raporuna göre. */
export const ACTIVE_READER_SET = 'F';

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

/** Her tipin kuralı: uyarsa sonucu, uymazsa null döner. */
const RULES = {
  night_owl: (d, t, r) => (r && r.night / r.moments >= t.night ? { value: percent(r.night, r.moments), part: r.night, total: r.moments } : null),
  weekend: (d, t, r) => (r && r.weekend / r.moments >= t.weekend ? { value: percent(r.weekend, r.moments), part: r.weekend, total: r.moments } : null),
  loyal: (d, t) => {
    const a = d.topAuthor;
    const visited = d.visitedStories ?? 0;
    return a && a.stories >= t.loyalStories && visited > 0 && a.stories / visited >= t.loyalShare
      ? { value: a.stories, total: visited } : null;
  },
  explorer: (d, t) => {
    const genres = Object.entries(d.visitedByGenre ?? {}).filter(([g, n]) => g !== 'other' && n > 0).length;
    return genres >= t.genres ? { value: genres } : null;
  },
  pen: (d) => (d.writer && d.writer.publishedStories >= 1 ? { value: d.writer.publishedStories } : null),
  heart: (d, t) => {
    const hearts = (d.likesGiven ?? 0) + (d.commentsWritten ?? 0);
    return hearts >= t.heart ? { value: hearts } : null;
  },
  devotee: (d, t) => {
    const top = topRealGenre(d);
    const visited = d.visitedStories ?? 0;
    return top && visited >= t.devoteeStories && top[1] / visited >= t.devoteeShare
      ? { value: top[1], total: visited, genre: top[0] } : null;
  },
  hunter: (d) => ({ value: d.visitedStories ?? 0 }),
};

/**
 * Dokümana göre okur tipi: setin sırasında ilk uyan kural. value: tipi hak
 * ettiren sayı (yüzde ya da adet); total: Sadık Okur ve Tür Tutkunu'nda uğranan
 * hikâye, Gece Kuşu ve Hafta Sonu'nda saatli an (part: o anların gece/hafta
 * sonu olanı); genre: Tür Tutkunu'nun türü.
 * @param {any} d WrappedUserDoc
 * @param {{ order?: readonly (typeof READER_ORDER)[number][] } & typeof READER_SETS.A} [t]
 * @returns {{ key: (typeof READER_ORDER)[number], value: number, part?: number, total?: number, genre?: string }}
 */
export function readerTypeOf(d, t = READER_SETS[ACTIVE_READER_SET]) {
  const r = d.rhythm && d.rhythm.moments >= t.minMoments ? d.rhythm : null;
  for (const key of t.order ?? READER_ORDER) {
    const hit = RULES[key](d, t, r);
    if (hit) return { key, ...hit };
  }
  return { key: 'hunter', value: d.visitedStories ?? 0 };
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
