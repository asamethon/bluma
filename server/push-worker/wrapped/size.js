// Wrapped 2026: kullanıcı özeti dokümanının tahmini boyutu (saf).

/**
 * Firestore'un doküman sınırı 1 MiB (1.048.576 bayt). JSON uzunluğu Firestore'un
 * kendi hesabına yakın (biraz fazlası); 900 KiB üstü yazılmaz, payı korur.
 */
export const MAX_DOC_BYTES = 900 * 1024;

export const docBytes = (doc) => Buffer.byteLength(JSON.stringify(doc));

/** En büyük n doküman: [uid, bayt], büyükten küçüğe. */
export function largestDocs(docs, n = 5) {
  return [...docs].map(([uid, doc]) => [uid, docBytes(doc)]).sort((a, b) => b[1] - a[1]).slice(0, n);
}

/** Sınırı aşanlar: [uid, bayt]. */
export function oversizedDocs(docs) {
  return [...docs].map(([uid, doc]) => [uid, docBytes(doc)]).filter(([, bytes]) => bytes > MAX_DOC_BYTES);
}
