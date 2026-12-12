import type { JoinSource } from '../services/premiereEvents';
import type { RoomLabel } from '../types';

/**
 * Oda rotası. Künye (hikâye adı, bölüm) sunucu yanıtında yok; giriş noktası
 * bildiği için parametreyle taşınır (bildirim, Akış kartı ve bölüm sonu hepsi bilir).
 */
export function premiereRoomHref(chapterId: string, label: RoomLabel, src: JoinSource) {
  return {
    pathname: '/premiere/[chapterId]' as const,
    params: {
      chapterId,
      story: label.storyId,
      title: label.storyTitle,
      n: String(label.chapterNumber),
      ...(label.chapterTitle ? { ct: label.chapterTitle } : {}),
      src,
    },
  };
}

/** Yazar özeti rotası (bildirim ve oda başlığı). */
export function premiereSummaryHref(chapterId: string, label: RoomLabel) {
  return {
    pathname: '/premiere/[chapterId]/summary' as const,
    params: { chapterId, story: label.storyId, title: label.storyTitle, n: String(label.chapterNumber) },
  };
}

export type RoomParams = { chapterId?: string; story?: string; title?: string; n?: string; ct?: string; src?: string };

/** Rota parametrelerinden künye; eksik alanlar boş geçer (ekran yine açılır). */
export function labelFromParams(params: RoomParams): RoomLabel {
  const number = Number(params.n);
  return {
    storyId: params.story ?? '',
    storyTitle: params.title ?? '',
    chapterNumber: Number.isInteger(number) && number > 0 ? number : 0,
    chapterTitle: params.ct || null,
  };
}

/** Bildirimden gelen rota dizgisi (notificationTarget yalnız dizgi döndürür). */
export function premiereRoomPath(chapterId: string, data: { storyId: string; storyTitle?: string; chapterNumber?: number },
  screen: 'room' | 'summary', src: JoinSource = 'notification'): string {
  const query = [
    `story=${encodeURIComponent(data.storyId)}`,
    data.storyTitle ? `title=${encodeURIComponent(data.storyTitle)}` : null,
    data.chapterNumber ? `n=${data.chapterNumber}` : null,
    screen === 'room' ? `src=${src}` : null,
  ].filter(Boolean).join('&');
  const base = `/premiere/${encodeURIComponent(chapterId)}${screen === 'summary' ? '/summary' : ''}`;
  return `${base}?${query}`;
}
