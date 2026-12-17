import i18n from '@/i18n';

import { compactCount } from './compactCount';

/**
 * Sayaç gösterimi. Geçmiş yarışlardan kalan eksi değerler ("-1 beğeni")
 * kullanıcıya gösterilmez; kaynak sunucu anlık görüntüsü bile olsa 0'a kırpılır.
 */
export const safeCount = (value?: number | null) => Math.max(0, value ?? 0);

/** Kısaltılmış sayaç, uygulama diline göre (tr "1,2 bin", en "1.2K"); bkz. `compactCount`. */
export function formatCount(n?: number | null, language: string = i18n.language) {
  return compactCount(n, language);
}
