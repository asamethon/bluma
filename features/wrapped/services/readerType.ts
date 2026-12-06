import type { WrappedUserDoc } from '../types';

/**
 * Okur tipi: kural tabanlı, yapay zekâ yok. Sıra önceliktir, ilk uyan kazanır;
 * hiçbiri uymazsa Hikâye Avcısı. "Maratoncu" yok: okuma oturumu verisi tutulmuyor.
 * Sunucu raporundaki ayna: server/push-worker/wrapped/readerType.js (testle eş).
 */
export type ReaderTypeKey = 'night_owl' | 'explorer' | 'loyal' | 'weekend' | 'pen' | 'hunter';

export const READER_THRESHOLDS = {
  /** Saat oranına bakmak için en az bu kadar tarihli an: az veride oran yanıltır. */
  minMoments: 8,
  /** 00:00-04:59 payı. Günün %21'i; bunun iki katına yakını "gece kuşu". */
  night: 0.4,
  /** Farklı tür ("diğer" sayılmaz; 9 türün 5'i). */
  genres: 5,
  /** Tek yazardan en az bu kadar farklı hikâye... */
  loyalStories: 3,
  /** ...ve uğranan hikâyelerin en az yarısı. */
  loyalShare: 0.5,
  /** Cumartesi-pazar payı. Haftanın %29'u; yarısı ve fazlası "hafta sonu". */
  weekend: 0.5,
} as const;

export interface ReaderType {
  key: ReaderTypeKey;
  /** Tipi hak ettiren sayı: yüzde (gece, hafta sonu) ya da adet. */
  value: number;
  /** Sadık Okur'da uğranan toplam hikâye ("9 hikâyenin 6'sı"). */
  total?: number;
}

const percent = (part: number, whole: number) => Math.round((part / whole) * 100);

export function readerType(doc: WrappedUserDoc): ReaderType {
  const t = READER_THRESHOLDS;
  const rhythm = doc.rhythm && doc.rhythm.moments >= t.minMoments ? doc.rhythm : null;
  if (rhythm && rhythm.night / rhythm.moments >= t.night) {
    return { key: 'night_owl', value: percent(rhythm.night, rhythm.moments) };
  }
  const genres = Object.entries(doc.visitedByGenre).filter(([genre, n]) => genre !== 'other' && n > 0).length;
  if (genres >= t.genres) return { key: 'explorer', value: genres };
  const author = doc.topAuthor;
  if (author && author.stories >= t.loyalStories && doc.visitedStories > 0 && author.stories / doc.visitedStories >= t.loyalShare) {
    return { key: 'loyal', value: author.stories, total: doc.visitedStories };
  }
  if (rhythm && rhythm.weekend / rhythm.moments >= t.weekend) {
    return { key: 'weekend', value: percent(rhythm.weekend, rhythm.moments) };
  }
  if (doc.writer && doc.writer.publishedStories >= 1) return { key: 'pen', value: doc.writer.publishedStories };
  return { key: 'hunter', value: doc.visitedStories };
}
