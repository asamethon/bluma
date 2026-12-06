import type { Block, ModelInput } from './cardModelBase';
import { eyebrow, label, monthYear, say, trNumber } from './cardModelBase';

/** Kart 7. Okuru olmayan yazar (Arda) için "0 okur" yazılmaz: ilk hikâye varyantı. */
export function writerModel({ doc, voice }: ModelInput): Block[] {
  const w = doc.writer!;
  const count = trNumber(w.publishedStories);
  const opener = w.publishedStories === 1 ? (w.readers === 0 ? 'writer.first' : 'writer.one') : 'writer.published';

  if (w.readers === 0) {
    const story = w.firstStory;
    return [
      eyebrow(voice, 'writer'),
      { kind: 'title', text: say(voice, opener, { count }), size: 40 },
      {
        kind: 'body',
        size: 17,
        lines: [say(voice, 'writer.rare'), ...(story ? [say(voice, 'writer.youDid', { title: story.title, chapters: trNumber(story.chapterCount) })] : [])],
      },
      ...(story ? [{
        kind: 'story' as const,
        story,
        eyebrow: { key: 'wrapped.tile.genreLive', params: { genre: `$t(genres.${story.genre ?? 'other'})` } },
        meta: story.createdAt
          ? { key: 'wrapped.tile.chaptersDated', params: { chapters: trNumber(story.chapterCount), date: monthYear(story.createdAt) } }
          : { key: 'wrapped.tile.chapters', params: { chapters: trNumber(story.chapterCount) } },
      }] : []),
      ...(voice === 'you' ? [{ kind: 'body' as const, lines: [say(voice, 'writer.lateReaders')], size: 15 as const }] : []),
    ];
  }

  const followers = w.newFollowers ?? 0;
  return [
    eyebrow(voice, 'writer'),
    { kind: 'stats', size: 56, items: [
      { value: count, label: label('stories') },
      { value: trNumber(w.publishedChapters), label: label('chapters') },
    ] },
    { kind: 'body', lines: [say(voice, opener, { count }), say(voice, 'writer.rare')], size: 17 },
    { kind: 'divider' },
    { kind: 'stats', size: 56, items: [
      { value: trNumber(w.readers), label: label('readers'), accent: true },
      // Takipçi 0 ise sayı da cümle de gizlenir.
      ...(followers > 0 ? [{ value: trNumber(followers), label: label('followers'), accent: true }] : []),
    ] },
    {
      kind: 'body',
      size: 17,
      lines: [
        say(voice, 'writer.readers', { readers: trNumber(w.readers) }),
        ...(followers > 0 ? [say(voice, 'writer.followers', { followers: trNumber(followers) })] : []),
      ],
    },
  ];
}
