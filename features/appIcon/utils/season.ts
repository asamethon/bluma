import { toMillis } from '@/utils/time';

/** config/seasonalIcon'ın güvenli hâli. Tarihler epoch ms. */
export interface IconSeason {
  /** Aç/kapa: false → seçici ve kart gizlenir; ikondaki kimse zorla döndürülmez. */
  enabled: boolean;
  startsAt: number;
  endsAt: number;
  /** "Bir kez" kart kaydı ve analitik bu kimliğe bağlı; yeni sezon = kart yeniden. */
  season: string;
  /** Sunulan ikonlar; binary'de olmayanlar ayıklanmış. */
  icons: string[];
  /** Pencereden bağımsız görenler (enabled=false onları da kapatır). */
  testers: string[];
}

const strings = (value: unknown) =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && item.length > 0) : null;

/**
 * Belgeyi sezona çevirir. Belge yoksa varsayılan; tarih okunamazsa varsayılan
 * tarih; `icons` hiç yoksa varsayılan liste, varsa binary'de olanlarla kesişimi.
 */
export function parseIconSeason(data: Record<string, unknown> | null | undefined, known: readonly string[], fallback: IconSeason): IconSeason {
  if (!data) return fallback;
  const icons = strings(data.icons);
  return {
    enabled: data.enabled === true,
    startsAt: toMillis(data.startsAt) || fallback.startsAt,
    endsAt: toMillis(data.endsAt) || fallback.endsAt,
    season: typeof data.season === 'string' && data.season ? data.season : fallback.season,
    icons: (icons ?? fallback.icons).filter(id => known.includes(id)),
    testers: strings(data.testers) ?? [],
  };
}

/** Seçici ve kart bu sezonda sunulur mu? */
export function isSeasonOpen(season: IconSeason, now: number, uid?: string | null): boolean {
  if (!season.enabled || season.icons.length === 0) return false;
  if (uid && season.testers.includes(uid)) return true;
  return now >= season.startsAt && now < season.endsAt;
}

/** Sezon bitti ve cihaz hâlâ alternatif ikonda: normale döndürülür. */
export function shouldRevert(season: IconSeason, now: number, current: string, uid?: string | null): boolean {
  if (current === 'default' || now < season.endsAt) return false;
  return !(uid && season.enabled && season.testers.includes(uid));
}

/** Uzak config'e gerek var mı? Sezon dışında ve normal ikonda: sıfır okuma. */
export function needsRemoteRead(now: number, current: string, endsAt: number, graceMs: number): boolean {
  return current !== 'default' || now < endsAt + graceMs;
}

/** Ana Sayfa kartı: destek var, sezon açık, normal ikonda ve bu sezon görmemiş. */
export function shouldPrompt(input: { supported: boolean; open: boolean; current: string; seen: boolean }): boolean {
  return input.supported && input.open && input.current === 'default' && !input.seen;
}

/**
 * Sezon kararlarında görülen ikon: sezon ikonu değilse (Normal ya da kalıcı
 * koleksiyon) "default" sayılır; böylece sezon sonu onu döndürmez, sezon
 * dışında da yalnız onun için config okunmaz.
 */
export function seasonalIconOf(current: string, seasonIds: readonly string[]): string {
  return seasonIds.includes(current) ? current : 'default';
}

/**
 * Native'in bildirdiği ikon: binary'den çıkarılmış eski bir alternatif
 * (`legacy`) ya da tanınmayan bir ad "default" sayılır. iOS'ta eksik setin
 * yerine ana ikon görünür; Android'de eski alias ana ikonu gösterir.
 */
export function normalizeIcon(id: string, known: readonly string[]): string {
  return known.includes(id) ? id : 'default';
}

/** config/appIcons'ın güvenli hâli: açıkça `true` olmayan koleksiyon kapalı. */
export interface IconCollections {
  stars: boolean;
}

export const HIDDEN_COLLECTIONS: IconCollections = { stars: false };

export function parseIconCollections(data: Record<string, unknown> | null | undefined): IconCollections {
  const collections = data?.collections as Record<string, { enabled?: unknown } | undefined> | undefined;
  return { stars: collections?.stars?.enabled === true };
}
