import type { Block, ModelInput } from './cardModelBase';
import { eyebrow, label, say, trNumber } from './cardModelBase';
import { genreVisits } from './selectCards';
import { commonPast, properPossessive } from './turkish';

/** Ekin bağlanacağı Türkçe cins isim (constants/categories anahtarları). */
const GENRE_WORD: Record<string, string> = {
  romance: 'romantik', fantasy: 'fantastik', mystery: 'gizem', drama: 'dram', adventure: 'macera',
  horror: 'korku', comedy: 'komedi', poetry: 'şiir', sci_fi: 'bilim kurgu',
};

export function genreModel({ doc, voice }: ModelInput): Block[] {
  const key = doc.topGenre!;
  const word = GENRE_WORD[key];
  const lines = [say(voice, `genre.${word ? key : 'other'}`)];
  if (word && doc.visitedStories >= 3) {
    lines.push(say(voice, 'genre.share', {
      total: trNumber(doc.visitedStories), part: properPossessive(trNumber(genreVisits(doc))), genreWas: commonPast(word),
    }));
  }
  const story = doc.topGenreStory;
  return [
    eyebrow(voice, 'genre'),
    { kind: 'title', text: { key: `genres.${key}` }, size: 88 },
    { kind: 'body', lines, size: 17 },
    ...(story ? [{
      kind: 'story' as const,
      story,
      eyebrow: say(voice, 'genre.shelf', { genre: `$t(genres.${key})` }),
      meta: voice === 'you'
        ? { key: 'wrapped.tile.byChaptersLive', params: { author: story.authorName ?? '', chapters: trNumber(story.chapterCount) } }
        : { key: 'wrapped.tile.byChapters', params: { author: story.authorName ?? '', chapters: trNumber(story.chapterCount) } },
    }] : []),
  ];
}

function follows(input: ModelInput, withComment: boolean): Block[] {
  const count = input.doc.followedAuthors ?? 0;
  if (count <= 0) return [];
  return [
    { kind: 'divider' },
    { kind: 'stats', size: 56, items: [{ value: trNumber(count), label: say(input.voice, 'follows.label'), accent: true }] },
    ...(withComment && input.voice === 'you'
      ? [{ kind: 'body' as const, lines: [say('you', count <= 5 ? 'follows.few' : 'follows.many')], size: 15 as const }]
      : []),
  ];
}

export function authorModel(input: ModelInput): Block[] {
  return [
    eyebrow(input.voice, 'author'),
    { kind: 'author', author: input.doc.topAuthor! },
    { kind: 'body', lines: [say(input.voice, 'author.title')], size: 17 },
    ...follows(input, true),
  ];
}

export function tracesModel(input: ModelInput): Block[] {
  const { doc, voice, plan } = input;
  const likes = doc.likesGiven ?? 0;
  const comments = doc.commentsWritten ?? 0;
  const lines = [
    ...(likes > 0 ? [say(voice, likes <= 30 ? 'likes.few' : likes <= 200 ? 'likes.generous' : 'likes.lots')] : []),
    // Yorum 0 ise yorum satırı (ve rakamı) çizilmez.
    ...(comments > 0 ? [say(voice, comments <= 10 ? 'comments.few' : 'comments.many')] : []),
  ];
  return [
    eyebrow(voice, 'traces'),
    ...(likes > 0 ? [{ kind: 'number' as const, value: trNumber(likes), size: 112, unit: label('likes'), unitIcon: 'heart' as const }] : []),
    ...(comments > 0 ? [{ kind: 'number' as const, value: trNumber(comments), size: 112, unit: label('comments'), unitIcon: 'chat' as const }] : []),
    { kind: 'body', lines, size: 17 },
    // Yazar kartı yoksa takip sayısı buraya taşınır.
    ...(plan.followsOnTraces ? follows(input, true) : []),
  ];
}
