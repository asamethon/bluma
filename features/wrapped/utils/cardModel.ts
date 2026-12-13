import type { WrappedCardId, WrappedUserDoc } from '../types';
import { type Block, type CardModel, type ModelInput, daysSince, eyebrow, label, MONTHS, say, trNumber } from './cardModelBase';
import { authorModel, genreModel, tracesModel } from './cardModelReader';
import { readerTypeModel } from './cardModelType';
import { writerModel } from './cardModelWriter';
import { properLocative, properPast } from './turkish';

export type { Block, CardModel, ModelInput, Voice } from './cardModelBase';

function joined({ doc, name, now, voice }: ModelInput): Block[] {
  const days = daysSince(doc.joinedAt!, now);
  const date = new Date(doc.joinedAt!);
  const params = { days: trNumber(days), name, cameOn: properLocative(`${date.getDate()} ${MONTHS[date.getMonth()]}`) };
  if (days <= 30) {
    // "Bu ay katılan" (Can): rakam yerine hoş geldin başlığı.
    return [
      eyebrow(voice, 'welcome'),
      { kind: 'title', text: say(voice, 'joined.welcomeTitle', params), size: 44 },
      { kind: 'body', lines: [say(voice, 'joined.welcome', params)], size: 17 },
      ...(doc.visitedStories > 0
        ? [{ kind: 'body' as const, lines: [say(voice, 'joined.welcomeStories', { count: trNumber(doc.visitedStories) })], size: 15 as const }]
        : []),
    ];
  }
  return [
    eyebrow(voice, 'joined'),
    { kind: 'number', value: trNumber(days), size: 132, unit: label('days') },
    { kind: 'body', lines: [say(voice, 'joined.cameOn', params), say(voice, days <= 180 ? 'joined.warm' : 'joined.early')], size: 17 },
  ];
}

function founder({ doc, voice }: ModelInput): Block[] {
  const first100 = doc.founderNumber! <= 100;
  return [
    eyebrow(voice, 'founder', true),
    { kind: 'number', value: String(doc.founderNumber), prefix: '#', size: 150 },
    { kind: 'title', text: say(voice, first100 ? 'founder.title100' : 'founder.title1000'), size: 28 },
    { kind: 'body', lines: [say(voice, first100 ? 'founder.early100' : 'founder.early1000'), ...(voice === 'you' ? [say(voice, 'founder.badge')] : [])], size: 17 },
  ];
}

const SHELF_MAX = 7;
function shelf(doc: WrappedUserDoc, colorOf: (genre: string) => string): { colors: string[]; more: number } {
  const genres = Object.entries(doc.visitedByGenre).sort((a, b) => b[1] - a[1])
    .flatMap(([genre, count]) => Array.from({ length: count }, () => colorOf(genre)));
  if (genres.length <= SHELF_MAX) return { colors: genres, more: 0 };
  // Türleri sırayla dağıt: ilk altı karoda çeşit görünsün.
  const mixed = Object.entries(doc.visitedByGenre).sort((a, b) => b[1] - a[1]).map(([genre]) => colorOf(genre));
  const colors = Array.from({ length: SHELF_MAX - 1 }, (_, i) => mixed[i % mixed.length]);
  return { colors, more: doc.visitedStories - colors.length };
}

function stories(input: ModelInput, colorOf: (genre: string) => string): Block[] {
  const { doc, voice } = input;
  const n = doc.visitedStories;
  if (n === 1) {
    const story = doc.onlyStory;
    return [
      eyebrow(voice, 'firstYear'),
      { kind: 'title', text: say(voice, 'stories.one'), size: 40 },
      ...(story ? [
        { kind: 'body' as const, lines: [say(voice, 'stories.oneStory', { storyWas: properPast(story.title) })], size: 17 as const },
        { kind: 'story' as const, story, eyebrow: { key: `genres.${story.genre ?? 'other'}` }, meta: { key: 'wrapped.tile.byChapters', params: { author: story.authorName ?? '', chapters: trNumber(story.chapterCount) } } },
      ] : []),
      ...(voice === 'you' ? [{ kind: 'body' as const, lines: [say(voice, 'stories.oneOutro')], size: 15 as const }] : []),
    ];
  }
  const variant = n <= 5 ? 'few' : n <= 15 ? 'shelf' : 'many';
  return [
    eyebrow(voice, 'stories'),
    { kind: 'number', value: trNumber(n), size: 132, unit: label('stories') },
    { kind: 'body', lines: [say(voice, `stories.${variant}`, { count: trNumber(n) })], size: 17 },
    { kind: 'shelf', ...shelf(doc, colorOf), caption: say(voice, 'stories.shelfCaption') },
  ];
}

function community({ community: c, name, voice }: ModelInput): Block[] {
  return [
    { kind: 'mark' },
    eyebrow(voice, 'community'),
    { kind: 'stats', size: 72, items: [
      { value: trNumber(c!.members), label: label('members') },
      { value: trNumber(c!.publishedStories), label: label('stories'), accent: true },
    ] },
    { kind: 'title', text: say(voice, 'community.line', { name }), size: 28 },
    { kind: 'body', lines: [say(voice, 'community.about', { members: trNumber(c!.members) })], size: voice === 'you' ? 17 : 15 },
  ];
}

/** Bir kartın modeli. Kart planda değilse çağrılmamalı (veri varsayımları planla korunur). */
export function cardModel(id: WrappedCardId, input: ModelInput, colorOf: (genre: string) => string): CardModel {
  const blocks: Record<WrappedCardId, () => Block[]> = {
    joined: () => joined(input),
    founder: () => founder(input),
    stories: () => stories(input, colorOf),
    genre: () => genreModel(input),
    reader: () => readerTypeModel(input),
    author: () => authorModel(input),
    traces: () => tracesModel(input),
    writer: () => writerModel(input),
    community: () => community(input),
    // Not kartı modelden değil config metninden çizilir (ClosingNoteContent); paylaşılmaz.
    note: () => [],
  };
  return { id, align: id === 'community' || id === 'note' ? 'center' : 'left', blocks: blocks[id]() };
}
