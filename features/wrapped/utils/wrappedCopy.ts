import type { WrappedCardId, WrappedCommunityDoc, WrappedPlan, WrappedUserDoc } from '../types';
import { genreVisits } from './selectCards';
import { commonPast, properLocative, properPast, properPossessive } from './turkish';

/**
 * Kart metinleri: tasarım "Metin varyantları" aralıkları + 6 Ara düzeltmeleri.
 * Saf fonksiyon; i18n anahtarı ve parametre döner, çeviriyi arayüz yapar.
 * Hikâye verisi ziyaret verisidir: "okudun" hiçbir anahtarda yok.
 */
export type CopyLine = { key: string; params?: Record<string, string | number> };
export type CardCopy = Record<WrappedCardId, CopyLine[]>;

const DAY = 86_400_000;
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
/** Türkçe cins isim (ek için): uygulamanın tür anahtarları, constants/categories. */
const GENRE_WORD: Record<string, string> = {
  romance: 'romantik', fantasy: 'fantastik', mystery: 'gizem', drama: 'dram', adventure: 'macera',
  horror: 'korku', comedy: 'komedi', poetry: 'şiir', sci_fi: 'bilim kurgu',
};

export const trNumber = (n: number) => n.toLocaleString('tr-TR');

/** Katılımdan bu yana tam gün (İstanbul saatine gerek yok: gün farkı yeterince kaba). */
export const daysSince = (joinedAt: string, now: Date) =>
  Math.max(0, Math.floor((now.getTime() - Date.parse(joinedAt)) / DAY));

const line = (key: string, params?: CopyLine['params']): CopyLine => ({ key: `wrapped.copy.${key}`, params });

function joined(doc: WrappedUserDoc, name: string, now: Date): CopyLine[] {
  const days = daysSince(doc.joinedAt!, now);
  const date = new Date(doc.joinedAt!);
  const params = { days: trNumber(days), name, cameOn: properLocative(`${date.getDate()} ${MONTHS[date.getMonth()]}`) };
  if (days <= 30) {
    // "Bu ay katılan" (Can) varyantı: hoş geldin + kaç kapak araladığı.
    const welcome = [line('joined.welcome', params)];
    return doc.visitedStories > 0
      ? [...welcome, line('joined.welcomeStories', { count: trNumber(doc.visitedStories) })]
      : welcome;
  }
  return [line('joined.cameOn', params), line(days <= 180 ? 'joined.warm' : 'joined.early', params)];
}

function stories(doc: WrappedUserDoc): CopyLine[] {
  const n = doc.visitedStories;
  if (n === 1) {
    return doc.onlyStory
      ? [line('stories.one'), line('stories.oneStory', { storyWas: properPast(doc.onlyStory.title) }), line('stories.oneOutro')]
      : [line('stories.one'), line('stories.oneOutro')];
  }
  const count = trNumber(n);
  if (n <= 5) return [line('stories.few', { count })];
  if (n <= 15) return [line('stories.shelf', { count })];
  return [line('stories.many', { count })];
}

function genre(doc: WrappedUserDoc): CopyLine[] {
  const key = doc.topGenre!;
  const lines = [line(`genre.${GENRE_WORD[key] ? key : 'other'}`)];
  const word = GENRE_WORD[key];
  if (word && doc.visitedStories >= 3) {
    lines.push(line('genre.share', {
      total: trNumber(doc.visitedStories), part: properPossessive(trNumber(genreVisits(doc))), genreWas: commonPast(word),
    }));
  }
  return lines;
}

function follows(count: number | null): CopyLine[] {
  if (!count) return [];
  return [line(count <= 5 ? 'follows.few' : 'follows.many', { count: trNumber(count) })];
}

function traces(doc: WrappedUserDoc, plan: WrappedPlan): CopyLine[] {
  const lines: CopyLine[] = [];
  const likes = doc.likesGiven ?? 0;
  const comments = doc.commentsWritten ?? 0;
  if (likes > 0) lines.push(line(likes <= 30 ? 'likes.few' : likes <= 200 ? 'likes.generous' : 'likes.lots', { count: trNumber(likes) }));
  if (comments > 0) lines.push(line(comments <= 10 ? 'comments.few' : 'comments.many', { count: trNumber(comments) }));
  return plan.followsOnTraces ? [...lines, ...follows(doc.followedAuthors)] : lines;
}

function writer(doc: WrappedUserDoc): CopyLine[] {
  const w = doc.writer!;
  if (w.readers === 0) {
    const story = w.firstStory;
    return [
      line(w.publishedStories === 1 ? 'writer.first' : 'writer.published', { count: trNumber(w.publishedStories) }),
      line('writer.rare'),
      ...(story ? [line('writer.youDid', { title: story.title, chapters: trNumber(story.chapterCount) })] : []),
      line('writer.lateReaders'),
    ];
  }
  return [
    line(w.publishedStories === 1 ? 'writer.one' : 'writer.published', { count: trNumber(w.publishedStories) }),
    line('writer.rare'),
    line('writer.readers', { readers: trNumber(w.readers) }),
    ...(w.newFollowers ? [line('writer.followers', { followers: trNumber(w.newFollowers) })] : []),
  ];
}

/** Planda olan her kartın metin satırları; planda olmayan kart boş dizi. */
export function wrappedCopy(input: {
  doc: WrappedUserDoc;
  community: WrappedCommunityDoc | null;
  plan: WrappedPlan;
  name: string;
  now: Date;
}): CardCopy {
  const { doc, community, plan, name, now } = input;
  const shown = new Set(plan.cards.map(card => card.id));
  const build: Record<WrappedCardId, () => CopyLine[]> = {
    joined: () => joined(doc, name, now),
    founder: () => [line(doc.founderNumber! <= 100 ? 'founder.first100' : 'founder.first1000')],
    stories: () => stories(doc),
    genre: () => genre(doc),
    author: () => [line('author.title'), ...follows(doc.followedAuthors)],
    traces: () => traces(doc, plan),
    writer: () => writer(doc),
    community: () => [
      line('community.line', { name }),
      line('community.about', { members: trNumber(community!.members) }),
    ],
  };
  return Object.fromEntries(
    (Object.keys(build) as WrappedCardId[]).map(id => [id, shown.has(id) ? build[id]() : []]),
  ) as CardCopy;
}
