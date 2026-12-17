// Wrapped 2026: taranan kayıtlardan kullanıcı başına ham sayılar (saf, Firestore'suz).
// Sözleşme: features/wrapped/types.ts (WrappedUserDoc, WrappedCommunityDoc).
import { ms } from './collect.js';
import { buildIndex, storyRef } from './index.js';
import { addMoment } from './readerType.js';

const YEAR = 2026;
const YEAR_START = Date.UTC(2025, 11, 31, 21); // 1 Ocak 2026 00:00 İstanbul
/** Tür eşitliğinde sabit sıra: constants/categories.ts ile aynı. */
const GENRES = ['romance', 'fantasy', 'mystery', 'drama', 'adventure', 'horror', 'comedy', 'poetry', 'sci_fi', 'other'];

const bump = (map, key, by = 1) => map.set(key, (map.get(key) ?? 0) + by);
const pickMax = (entries, better) => entries.reduce((best, item) => (best === null || better(item, best) ? item : best), null);

/**
 * En eski tarihli kayıt (etkinlik + hesap + hikâye). Bluma 2026'da yayına çıktı:
 * bundan eski kayıt yoksa tarih süzmesi gereksiz, tarihsiz kayıtlar da sayılır.
 */
function oldestRecord(raw) {
  const sources = {
    views: raw.views.map((v) => v.at), likes: raw.likes.map((l) => l.at),
    comments: raw.comments.map((c) => c.at), follows: raw.follows.map((f) => f.at),
    users: raw.users.map((u) => ms(u.data.createdAt)), stories: raw.stories.map((s) => ms(s.data.createdAt)),
    auth: [...raw.auth.values()].map((a) => a.createdAt ?? null),
  };
  let oldest = null;
  let source = null;
  for (const [name, list] of Object.entries(sources)) {
    for (const at of list) if (at !== null && (oldest === null || at < oldest)) [oldest, source] = [at, name];
  }
  return { at: oldest, source };
}

export function computeWrapped(raw, { now }) {
  const ix = buildIndex(raw);
  const oldest = oldestRecord(raw);
  const dateFilter = oldest.at !== null && oldest.at < YEAR_START;
  const inYear = (at) => (dateFilter ? at !== null && at >= YEAR_START && at <= now : true);
  const undated = { views: 0, likes: 0, comments: 0, follows: 0 };
  const stamp = (kind, at) => {
    if (at === null) undated[kind] += 1;
    return inYear(at);
  };

  // Ziyaret: hikâye sayfası açılışı (okuma değil). Kendi hikâyesi sayılmaz.
  const rhythm = new Map(); // uid → { moments, night, weekend }: okur tipi kartı
  const visitsByUser = new Map(); // uid → Map(storyId → açılış sayısı, en fazla 3)
  const readersByStory = new Map(); // storyId → Set(uid)
  for (const v of raw.views) {
    const story = ix.stories.get(v.storyId);
    if (!story || !ix.eligible.has(v.uid) || !stamp('views', v.at)) continue;
    if (story.authorId === v.uid) continue;
    addMoment(rhythm, v.uid, v.at);
    if (!visitsByUser.has(v.uid)) visitsByUser.set(v.uid, new Map());
    visitsByUser.get(v.uid).set(v.storyId, v.count);
    if (!readersByStory.has(v.storyId)) readersByStory.set(v.storyId, new Set());
    readersByStory.get(v.storyId).add(v.uid);
  }

  const likes = new Map();
  for (const l of raw.likes) {
    if (!stamp('likes', l.at)) continue;
    bump(likes, l.uid);
    addMoment(rhythm, l.uid, l.at);
  }
  const comments = new Map();
  for (const c of raw.comments) {
    if (!stamp('comments', c.at)) continue;
    bump(comments, c.uid);
    addMoment(rhythm, c.uid, c.at);
  }

  const followedAuthors = new Map();
  const newFollowers = new Map();
  for (const f of raw.follows) {
    if (!stamp('follows', f.at) || !ix.eligible.has(f.from) || !ix.eligible.has(f.to)) continue;
    if (ix.writers.has(f.to)) bump(followedAuthors, f.from);
    bump(newFollowers, f.to);
  }

  const docs = new Map();
  for (const uid of ix.eligible) {
    const visits = visitsByUser.get(uid) ?? new Map();
    const byGenre = new Map();
    const byAuthor = new Map(); // authorId → { weight, stories, top: [storyId, açılış] }
    for (const [storyId, count] of visits) {
      const story = ix.stories.get(storyId);
      bump(byGenre, story.genre);
      const a = byAuthor.get(story.authorId) ?? { weight: 0, stories: 0, top: null };
      // Kartın künyesi ("@yazar · Son Tren"): yazarın en çok açılan, gösterilebilir hikâyesi.
      const top = ix.showable(storyId, uid) && (!a.top || count > a.top[1]) ? [storyId, count] : a.top;
      byAuthor.set(story.authorId, { weight: a.weight + count, stories: a.stories + 1, top });
    }

    const topGenre = pickMax([...byGenre], ([g, n], [bg, bn]) => n > bn || (n === bn && GENRES.indexOf(g) < GENRES.indexOf(bg)))?.[0] ?? null;
    const shown = (id) => ix.showable(id, uid);
    const genreStory = pickMax(
      [...visits].filter(([id]) => ix.stories.get(id).genre === topGenre && shown(id)),
      ([id, n], [bid, bn]) => n > bn || (n === bn && ix.stories.get(id).views > ix.stories.get(bid).views),
    );
    const onlyId = visits.size === 1 ? [...visits.keys()][0] : null;
    const author = pickMax(
      [...byAuthor].filter(([id]) => ix.canFeature(id, uid)),
      // Favori yazar: en çok FARKLI hikâyesine uğranan; eşitlikte toplam açılış.
      ([, a], [, b]) => a.stories > b.stories || (a.stories === b.stories && a.weight > b.weight),
    );

    docs.set(uid, {
      version: 1,
      year: YEAR,
      joinedAt: ix.joinedAt(uid),
      founderNumber: ix.founderNumber(uid),
      visitedStories: visits.size,
      visitedByGenre: Object.fromEntries(byGenre),
      topGenre,
      topGenreStory: genreStory ? storyRef(ix, genreStory[0]) : null,
      onlyStory: onlyId && shown(onlyId) ? storyRef(ix, onlyId) : null,
      topAuthor: author ? {
        ...ix.person(author[0]),
        visits: author[1].weight,
        stories: author[1].stories,
        topStoryTitle: author[1].top ? ix.stories.get(author[1].top[0]).title : null,
      } : null,
      followedAuthors: followedAuthors.get(uid) ?? 0,
      likesGiven: likes.get(uid) ?? 0,
      commentsWritten: comments.get(uid) ?? 0,
      writer: writerStats(ix, uid, readersByStory, newFollowers.get(uid) ?? 0),
      rhythm: rhythm.get(uid) ?? { moments: 0, night: 0, weekend: 0 },
      computedAt: new Date(now).toISOString(),
    });
  }

  const community = {
    year: YEAR,
    members: ix.eligible.size,
    publishedStories: [...ix.stories.values()].filter((s) => s.published).length,
    computedAt: new Date(now).toISOString(),
  };
  return { docs, community, undated, joinedFromAuth: ix.joinedFromAuth, oldest, dateFilter };
}

function writerStats(ix, uid, readersByStory, followers) {
  const own = [...ix.stories.values()].filter((s) => s.authorId === uid && s.published);
  if (!own.length) return null;
  const readers = new Set();
  for (const s of own) for (const r of readersByStory.get(s.id) ?? []) readers.add(r);
  const first = own.reduce((a, b) => ((b.createdAt ?? Infinity) < (a.createdAt ?? Infinity) ? b : a));
  return {
    publishedStories: own.length,
    publishedChapters: own.reduce((sum, s) => sum + s.chapters, 0),
    readers: readers.size,
    newFollowers: followers,
    firstStory: storyRef(ix, first.id),
  };
}
