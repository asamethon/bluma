import type { PushPermission, PushPromptReason } from '@/types';

const DAY_MS = 24 * 60 * 60 * 1000;

/** İki yumuşak kart arasında en az bu kadar beklenir. */
export const PROMPT_COOLDOWN_MS = 3 * DAY_MS;
/** Kart en fazla bu kadar gösterilir; sonrasında yalnızca şerit kalır. */
export const PROMPT_MAX_SHOWS = 3;
/** Ana sayfa şeridi "Şimdi değil" denince bu kadar gizlenir. */
export const BANNER_SNOOZE_MS = 7 * DAY_MS;

export type PushPromptRecord = {
  shows: number;
  lastShownAt: number;
  bannerUntil: number;
  /** Bildirimler ekranındaki "Ayarlardan aç" satırı (yalnız `blocked`) kapatıldı mı. */
  settingsRowHidden: boolean;
};

export const EMPTY_PROMPT_RECORD: PushPromptRecord = {
  shows: 0, lastShownAt: 0, bannerUntil: 0, settingsRowHidden: false,
};

/** Okunamayan kayıt: hiçbir şey gösterilmez (ısrar etmek susmaktan kötü). */
export const SILENT_PROMPT_RECORD: PushPromptRecord = {
  shows: PROMPT_MAX_SHOWS,
  lastShownAt: Number.MAX_SAFE_INTEGER,
  bannerUntil: Number.MAX_SAFE_INTEGER,
  settingsRowHidden: true,
};

/** iOS `UNAuthorizationStatus.provisional`: expo bunu `status: 'undetermined'` olarak döndürür. */
const IOS_PROVISIONAL = 3;

type PermissionSnapshot = {
  status: string;
  canAskAgain: boolean;
  ios?: { status?: number } | null;
};

export function toPushPermission(snapshot: PermissionSnapshot): PushPermission {
  // Önce bakılır: geçici izinde genel durum 'undetermined', canAskAgain true gelir.
  if (snapshot.ios?.status === IOS_PROVISIONAL) return 'provisional';
  if (snapshot.status === 'granted') return 'granted';
  return snapshot.canAskAgain ? 'askable' : 'blocked';
}

/** Bildirim cihaza ulaşır mı (geçici izin de teslim eder, sessizce). Token bununla kaydedilir. */
export const deliversPush = (permission: PushPermission | null) =>
  permission === 'granted' || permission === 'provisional';

const isOff = (permission: PushPermission | null) => permission === 'askable' || permission === 'blocked';

/** Okurun kendi isteğiyle açılan kart: sıklık sınırı uygulanmaz, geçici izin de yükseltilir. */
const EXPLICIT_REASONS: ReadonlySet<PushPromptReason> = new Set<PushPromptReason>(['chapter_end']);

/**
 * Yumuşak kart açılabilir mi. Değer anlarında (takip, yorum) izin kapalıysa,
 * sınır dolmadıysa ve bekleme süresi geçtiyse. Açık istekte (`chapter_end`)
 * izin tam değilse her zaman: okur "Haber ver" dedi, kartı kendisi istedi.
 */
export function canOfferPrompt(
  record: PushPromptRecord,
  permission: PushPermission | null,
  now: number,
  reason: PushPromptReason = 'follow',
) {
  if (EXPLICIT_REASONS.has(reason)) return isOff(permission) || permission === 'provisional';
  if (!isOff(permission) || record.shows >= PROMPT_MAX_SHOWS) return false;
  return now - record.lastShownAt >= PROMPT_COOLDOWN_MS;
}

export type BannerPlace = 'home' | 'notifications';

/**
 * "Bildirimler kapalı" şeridi. Yalnız sorulabilir izinde (`askable`): ana
 * sayfada "Şimdi değil" bir hafta gizler, bildirimler ekranında hep görünür.
 * `blocked` kullanıcıya şerit hiç çıkmaz (Ayarlar'a gönderen şerit kabul
 * görmüyordu); onun yeri bildirimler ekranındaki tek satır (`canShowSettingsRow`).
 */
export function canShowBanner(record: PushPromptRecord, permission: PushPermission | null, now: number, place: BannerPlace) {
  if (permission !== 'askable') return false;
  return place === 'notifications' || now >= record.bannerUntil;
}

/** Bildirimler ekranında, izni Ayarlar'da kapalı kullanıcıya kapatılabilen "Ayarlardan aç" satırı. */
export function canShowSettingsRow(record: PushPromptRecord, permission: PushPermission | null) {
  return permission === 'blocked' && !record.settingsRowHidden;
}

type ProvisionalInput = {
  platform: string;
  permission: PushPermission | null;
  signedIn: boolean;
  onboarded: boolean;
};

/**
 * iOS geçici izni sessizce istenir mi: oturum açık, onboarding bitti ve izin
 * hiç sorulmadı (`askable` iOS'ta yalnız "henüz sorulmadı" demek). Pencere
 * çıkmaz; bildirimler Bildirim Merkezi'ne sessizce düşer.
 */
export function shouldRequestProvisional({ platform, permission, signedIn, onboarded }: ProvisionalInput) {
  return platform === 'ios' && signedIn && onboarded && permission === 'askable';
}
