import i18n from '@/i18n';

/** Dile duyarlı büyük harf: textTransform Türkçede "i"yi "I" yapar ("ANONİM" değil "ANONIM"). */
export const upper = (text: string) => text.toLocaleUpperCase(i18n.language || 'tr');
