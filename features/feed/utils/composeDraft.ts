/**
 * Gönderi taslağı: saf durum ve kurallar. Ek kuralları sunucudakiyle aynı
 * (server/feed/lib/validate.js, docs/AKIS-API.md):
 * - görsel/GIF, şarkı, anket birbirini dışlar;
 * - hikâye eki yalnız görselle birleşir (GIF, şarkı, anketle değil);
 * - bölüm bağı her şeyle birleşir; teori yalnız bağlı gönderide.
 */
import type { FeedSong, FeedStory, NewPostInput, ReplyPolicy } from '../types';

export const MAX_BODY = 500;
export const MAX_IMAGES = 4;
export const MAX_POLL_OPTIONS = 4;
export const POLL_DURATIONS = [24, 72, 168] as const;
export type PollDuration = (typeof POLL_DURATIONS)[number];

export type DraftMediaItem = {
  localUri: string;
  url?: string;
  width: number;
  height: number;
  /** Ekran okuyucu açıklaması ("+ Açıklama"). */
  alt?: string;
  status: 'uploading' | 'done' | 'error';
};
export type DraftChapterLink = {
  storyId: string;
  storyTitle: string;
  chapterId: string;
  chapterNumber: number;
  spoiler: boolean;
  theory: boolean;
};
export type Draft = {
  body: string;
  media: { kind: 'image' | 'gif'; items: DraftMediaItem[] } | null;
  poll: { options: string[]; durationHours: PollDuration } | null;
  song: FeedSong | null;
  /** İliştirilen hikâye (kartı çizmek için tamamı; sunucuya yalnız id gider). */
  story: FeedStory | null;
  chapterLink: DraftChapterLink | null;
  replyPolicy: ReplyPolicy;
};
export type Tool = 'image' | 'gif' | 'story' | 'song' | 'poll' | 'chapter';

export const emptyDraft = (): Draft => ({
  body: '', media: null, poll: null, song: null, story: null, chapterLink: null, replyPolicy: 'everyone',
});

/** Sunucu gibi kod noktası sayar (emoji tek karakter). */
export const bodyLength = (body: string) => [...body].length;

/** Araç çubuğundaki düğme şu an kullanılabilir mi. */
export function toolEnabled(draft: Draft, tool: Tool): boolean {
  const { media, poll, song } = draft;
  switch (tool) {
    case 'image': return !poll && !song && media?.kind !== 'gif' && (media?.items.length ?? 0) < MAX_IMAGES;
    case 'gif': return !poll && !song && !media && !draft.story;
    case 'song': return !poll && !media && !draft.story;
    case 'poll': return !media && !song && !draft.story && !poll;
    case 'story': return !poll && !song && media?.kind !== 'gif';
    case 'chapter': return true;
  }
}

const pollReady = (poll: Draft['poll']) =>
  !poll || poll.options.filter(option => option.trim()).length >= 2;

/** Paylaş düğmesi: metin ya da ek var, sınır aşılmamış, yüklemeler bitmiş, anket en az iki seçenekli. */
export function canSubmit(draft: Draft): boolean {
  const length = bodyLength(draft.body.trim());
  const hasAttachment = !!(draft.media?.items.length || draft.song || draft.story);
  if (length > MAX_BODY) return false;
  if (draft.poll && !length) return false; // anketin sorusu metindir
  if (!length && !hasAttachment) return false;
  if (draft.media?.items.some(item => item.status !== 'done')) return false;
  return pollReady(draft.poll);
}

/** Taslak → API gövdesi (boş alanlar gönderilmez). */
export function toInput(draft: Draft, replyTo?: string): NewPostInput {
  const input: NewPostInput = { body: draft.body.trim() };
  if (replyTo) input.replyTo = replyTo;
  else input.replyPolicy = draft.replyPolicy;
  if (draft.media?.items.length) {
    input.media = {
      kind: draft.media.kind,
      items: draft.media.items.map(item => ({
        url: item.url ?? '', width: item.width, height: item.height, ...(item.alt?.trim() ? { alt: item.alt.trim() } : {}),
      })),
    };
  }
  if (draft.poll) {
    input.poll = { options: draft.poll.options.map(option => option.trim()).filter(Boolean), durationHours: draft.poll.durationHours };
  }
  if (draft.song) {
    const { provider: _provider, ...song } = draft.song;
    input.song = song;
  }
  if (draft.story) input.storyId = draft.story.id;
  if (draft.chapterLink && !replyTo) {
    const { storyId, chapterId, spoiler, theory } = draft.chapterLink;
    input.chapterLink = { storyId, chapterId, spoiler, theory };
  }
  return input;
}

/** Oluşturma ekranının rota parametreleri (hepsi metin). */
export type ComposeParams = {
  replyTo?: string;
  /** "Bu etiketle yaz": gövde "#etiket " ile başlar. */
  tag?: string;
  /** "Teorini paylaş": bölüm bağı + Teori + spoiler hazır gelir. */
  theoryStory?: string;
  storyTitle?: string;
  chapterId?: string;
  chapterNumber?: string;
};

export function initialDraft(params: ComposeParams): Partial<Draft> {
  const draft: Partial<Draft> = {};
  if (params.tag) draft.body = `#${params.tag} `;
  const number = Number(params.chapterNumber);
  if (params.theoryStory && params.chapterId && number > 0) {
    draft.chapterLink = {
      storyId: params.theoryStory, storyTitle: params.storyTitle ?? '', chapterId: params.chapterId,
      chapterNumber: number, spoiler: true, theory: true,
    };
  }
  return draft;
}
