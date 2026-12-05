import type { NewPostInput } from '../types';

/** Ölçüm için gönderinin türü: ilk eşleşen belirler (ekler sunucuda tekildir). */
export function postKind(input: NewPostInput) {
  if (input.replyTo) return 'reply';
  if (input.chapterLink?.theory) return 'theory';
  if (input.poll) return 'poll';
  if (input.media) return 'media';
  if (input.song) return 'song';
  if (input.quotedPostId || input.quote) return 'quote';
  if (input.storyId) return 'story';
  return 'text';
}
