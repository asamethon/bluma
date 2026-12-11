import type { ChapterPoll } from '@/types';

/** Editördeki bölüm anketi taslağı (sunucuya `PUT /v1/chapters/:id/poll` ile gider). */
export type PollDraft = { question: string; options: string[]; revealNext: boolean };

export const POLL_MIN_OPTIONS = 2;
export const POLL_MAX_OPTIONS = 4;
export const POLL_QUESTION_MAX = 200;

const clean = (value: string) => value.trim().replace(/\s+/g, ' ');

export const emptyPollDraft = (): PollDraft => ({ question: '', options: ['', ''], revealNext: true });

/** Kayıtlı anketten düzenleme taslağı. */
export function pollDraftFrom(poll: ChapterPoll | null | undefined): PollDraft {
  if (!poll) return emptyPollDraft();
  return { question: poll.question, options: poll.options.map(option => option.label), revealNext: poll.revealNext };
}

/**
 * Gönderilecek gövde ya da null (sunucunun `parsePoll` kuralı: soru dolu,
 * 2-4 dolu ve birbirinden farklı seçenek). Boş bırakılan seçenek satırı
 * gönderilmez; kalanlar en az iki olmalı.
 */
export function pollDraftBody(draft: PollDraft): PollDraft | null {
  const question = clean(draft.question).slice(0, POLL_QUESTION_MAX);
  const options = draft.options.map(clean).filter(Boolean);
  if (!question || options.length < POLL_MIN_OPTIONS || options.length > POLL_MAX_OPTIONS) return null;
  if (new Set(options.map(option => option.toLocaleLowerCase('tr'))).size !== options.length) return null;
  return { question, options, revealNext: draft.revealNext };
}
