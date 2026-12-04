import i18n from '@/i18n';

/**
 * Sayaç gösterimi. Geçmiş yarışlardan kalan eksi değerler ("-1 beğeni")
 * kullanıcıya gösterilmez; kaynak sunucu anlık görüntüsü bile olsa 0'a kırpılır.
 */
export const safeCount = (value?: number | null) => Math.max(0, value ?? 0);

export function formatCount(n?: number) {
  if (!n) return '0';
  if (n >= 1000) {
    // Ondalık ayracı dile göre: Türkçe "1,2b", İngilizce "1.2k".
    const digits = n >= 10000 ? 0 : 1;
    const value = new Intl.NumberFormat(i18n.language, { minimumFractionDigits: digits, maximumFractionDigits: digits })
      .format(Math.floor(n / 100) / 10);
    return `${value}${i18n.t('common.thousandSuffix')}`;
  }
  return `${n}`;
}
