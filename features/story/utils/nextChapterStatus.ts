import type { NextChapterStatus, ReaderUserRef } from '@/types';

/**
 * Planlı bölümün hatırlatma durumunun saf mantığı (CountdownCard, docs/V4-FAZ3-PLANI.md
 * §7): sunucu yanıtının doğrulanması, iyimser hatırlatma ve demo verisi.
 */

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw => !!value && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown) => (typeof value === 'string' && value ? value : null);

function userRef(raw: unknown): ReaderUserRef | null {
  if (!isRecord(raw) || !text(raw.id)) return null;
  return {
    id: raw.id as string,
    username: text(raw.username),
    displayName: typeof raw.displayName === 'string' ? raw.displayName : '',
    profileImage: text(raw.profileImage),
  };
}

/** Sunucu yanıtı → durum ve sunucunun o anki saati (ms; yoksa null). Şekil bozuksa null. */
export function parseNextChapterStatus(raw: unknown): { status: NextChapterStatus; serverNow: number | null } | null {
  if (!isRecord(raw) || !text(raw.chapterId)) return null;
  const waiting = typeof raw.waiting === 'number' && Number.isInteger(raw.waiting) && raw.waiting > 0 ? raw.waiting : null;
  const avatars = Array.isArray(raw.waitingAvatars) ? raw.waitingAvatars.map(userRef).filter(Boolean) : [];
  const serverNow = typeof raw.now === 'string' ? Date.parse(raw.now) : NaN;
  return {
    status: {
      chapterId: raw.chapterId as string,
      waiting,
      waitingAvatars: (avatars as ReaderUserRef[]).slice(0, 3),
      reminded: raw.reminded === true,
    },
    serverNow: Number.isFinite(serverNow) ? serverNow : null,
  };
}

/**
 * İyimser hatırlatma: işaret hemen değişir. Sayı görünüyorsa ±1; 3'ün altında
 * sayı hiç görünmediği için (sunucu kuralı) bilinmeyen sayı tahmin edilmez.
 */
export function withReminder(status: NextChapterStatus, on: boolean): NextChapterStatus {
  if (status.reminded === on) return status;
  const waiting = status.waiting === null ? null : Math.max(0, status.waiting + (on ? 1 : -1));
  return { ...status, reminded: on, waiting };
}

/** Demo verisi (iç build): "42 kişi bekliyor", takip edilen üç kişinin baş harfleri. */
export function demoNextChapterStatus(chapterId: string): NextChapterStatus {
  const avatar = (id: string, displayName: string): ReaderUserRef => ({ id, username: null, displayName, profileImage: null });
  return {
    chapterId,
    waiting: 42,
    waitingAvatars: [avatar('demo-ece', 'Ece'), avatar('demo-baran', 'Baran'), avatar('demo-su', 'Su')],
    reminded: false,
  };
}
