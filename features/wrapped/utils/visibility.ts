import { toMillis } from '@/utils/time';
import type { WrappedClosingNote, WrappedConfigDoc } from '../types';
import { parseClosingNote } from './closingNote';

/** 20 Aralık 2026 00:00 – 16 Ocak 2027 00:00 (İstanbul). Config belgesi yoksa geçerli pencere. */
export const DEFAULT_STARTS_AT = Date.UTC(2026, 11, 19, 21);
export const DEFAULT_ENDS_AT = Date.UTC(2027, 0, 15, 21);

export interface WrappedWindow {
  enabled: boolean;
  startsAt: number;
  endsAt: number;
  /** Pencereden bağımsız gören hesaplar; enabled=false onları da kapatır. */
  testers: string[];
  /** Akışın sonundaki not; yoksa ya da geçersizse null (kart çıkmaz). */
  closingNote: WrappedClosingNote | null;
}

/**
 * config/wrapped'i güvenli pencereye çevirir. Tarihler ISO metin ya da konsoldan
 * girilmiş Timestamp olabilir; okunamayan tarih varsayılana düşer.
 */
export function parseWrappedConfig(data?: Record<string, unknown> | null): WrappedWindow {
  if (!data) return { enabled: true, startsAt: DEFAULT_STARTS_AT, endsAt: DEFAULT_ENDS_AT, testers: [], closingNote: null };
  const testers = Array.isArray(data.testers) ? data.testers.filter((id): id is string => typeof id === 'string' && id.length > 0) : [];
  return {
    enabled: data.enabled === true,
    startsAt: toMillis(data.startsAt as WrappedConfigDoc['startsAt']) || DEFAULT_STARTS_AT,
    endsAt: toMillis(data.endsAt as WrappedConfigDoc['endsAt']) || DEFAULT_ENDS_AT,
    testers,
    closingNote: parseClosingNote(data.closingNote),
  };
}

/** Wrapped 2026 metinleri Türkçe dilbilgisine bağlı: bu yıl yalnız Türkçe arayüzde. */
export const WRAPPED_LANGUAGE = 'tr';

/**
 * Bayrak açık, [startsAt, endsAt) içinde ve uygulama dili Türkçeyse görünür.
 * `uid` testers listesindeyse tarih penceresi aranmaz (bayrak ve dil yine aranır);
 * misafirde uid yok, liste etkisiz.
 */
export function isWrappedVisible(window: WrappedWindow, now: number, language: string, uid?: string | null): boolean {
  if (language !== WRAPPED_LANGUAGE || !window.enabled) return false;
  if (uid && window.testers.includes(uid)) return true;
  return now >= window.startsAt && now < window.endsAt;
}

/**
 * Üyenin giriş noktaları (Profil satırı, Ana Sayfa kartının üye hâli): üye
 * (misafir değil, uid var), kart planı dolu özet var ve isWrappedVisible.
 * Ana Sayfa'daki "×" bayrağını bilerek almaz: Profil girişi sezon boyunca durur.
 */
export function isMemberEntryVisible(input: {
  guest: boolean;
  uid: string | null;
  cardCount: number;
  window: WrappedWindow | null;
  now: number;
  language: string;
}): boolean {
  const { guest, uid, cardCount, window, now, language } = input;
  if (guest || !uid || cardCount === 0 || !window) return false;
  return isWrappedVisible(window, now, language, uid);
}

/**
 * Ana Sayfa kartı: "×" bayrağı okunmuş ve kapalı (null = henüz okunmadı),
 * misafirde yalnız pencere, üyede isMemberEntryVisible.
 */
export function isHomeEntryVisible(input: { hidden: boolean | null; guest: boolean; guestWindowOpen: boolean; memberVisible: boolean }): boolean {
  if (input.hidden !== false) return false;
  return input.guest ? input.guestWindowOpen : input.memberVisible;
}
