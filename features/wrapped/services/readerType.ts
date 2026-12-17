import { ACTIVE_READER_SET, READER_ORDER, READER_SETS, readerTypeOf } from '@/server/push-worker/wrapped/readerType.js';
import type { WrappedUserDoc } from '../types';

/**
 * Okur tipi: kural tabanlı, yapay zekâ yok. Kurallar ve eşik setleri TEK
 * kaynakta, sunucu betiğiyle ortak: server/push-worker/wrapped/readerType.js.
 * "Maratoncu" yok: okuma oturumu verisi tutulmuyor.
 */
export type ReaderTypeKey = (typeof READER_ORDER)[number];

/** Uygulamanın kullandığı eşikler (etkin set). */
export const READER_THRESHOLDS = READER_SETS[ACTIVE_READER_SET];

export interface ReaderType {
  key: ReaderTypeKey;
  /** Tipi hak ettiren sayı: yüzde (gece, hafta sonu) ya da adet. */
  value: number;
  /** Sadık Okur ve Tür Tutkunu'nda uğranan toplam hikâye ("9 hikâyenin 6'sı"); Gece Kuşu ve Hafta Sonu'nda saatli an. */
  total?: number;
  /** Gece Kuşu ve Hafta Sonu'nda gece / hafta sonu düşen an ("5 anının 3'ü"). */
  part?: number;
  /** Tür Tutkunu'nun türü ("diğer" asla). */
  genre?: string;
}

export const readerType = (doc: WrappedUserDoc): ReaderType => readerTypeOf(doc);
