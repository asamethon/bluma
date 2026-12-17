import { computeWrapped } from '@/server/push-worker/wrapped/compute.js';
import { likeKind } from '@/server/push-worker/wrapped/collect.js';

const NOW = Date.parse('2026-12-18T09:00:00.000Z');
const IN = Date.parse('2026-05-01T12:00:00.000Z');
const LAST_YEAR = Date.parse('2025-11-01T12:00:00.000Z');

const user = (id: string, data: Record<string, unknown> = {}) => ({ id, data: { displayName: id, username: id, ...data } });
const story = (id: string, authorId: string, data: Record<string, unknown> = {}) => ({
  id, data: { authorId, title: id, category: 'mystery', isPublished: true, chaptersCount: 3, viewsCount: 10, ...data },
});
const view = (uid: string, storyId: string, count = 1, at: number | null = IN) => ({ uid, storyId, count, at });

function raw(over: Record<string, unknown> = {}) {
  const auth = new Map([
    ['okur', { disabled: false, createdAt: LAST_YEAR }],
    ['isik', { disabled: false, createdAt: LAST_YEAR }],
    ['gizli', { disabled: false, createdAt: LAST_YEAR }],
    ['banli', { disabled: true, createdAt: LAST_YEAR }],
    ['engelli', { disabled: false, createdAt: LAST_YEAR }],
  ]);
  return {
    users: [user('okur', { createdAt: LAST_YEAR, memberNumber: 347 }), user('isik'),
      user('gizli', { privacy: { privateAccount: true } }), user('banli'), user('engelli'), user('silinmis')],
    stories: [story('son-tren', 'isik'), story('kayip-kuyu', 'isik', { category: 'drama' }), story('gizli-defter', 'gizli'),
      story('engelli-hikaye', 'engelli'), story('kendi', 'okur', { createdAt: IN }), story('taslak', 'okur', { isPublished: false })],
    views: [view('okur', 'son-tren', 3), view('okur', 'kayip-kuyu', 2), view('okur', 'gizli-defter', 3), view('okur', 'gizli-defter', 3),
      view('okur', 'engelli-hikaye', 3), view('okur', 'kendi', 3), view('isik', 'kendi', 1), view('banli', 'kendi', 1),
      view('silinmis', 'kendi', 1), view('isik', 'son-tren', 1, LAST_YEAR), view('gizli', 'son-tren', 1, null)],
    likes: [{ uid: 'okur', at: IN }, { uid: 'okur', at: LAST_YEAR }, { uid: 'okur', at: null }],
    comments: [{ uid: 'okur', at: IN }],
    follows: [{ from: 'okur', to: 'isik', at: IN }, { from: 'isik', to: 'okur', at: IN }, { from: 'gizli', to: 'okur', at: LAST_YEAR }],
    blocks: [{ from: 'engelli', to: 'okur' }],
    auth,
    reads: 0,
    ...over,
  };
}

describe('computeWrapped', () => {
  const result = computeWrapped(raw(), { now: NOW });
  const okur = result.docs.get('okur');

  it('üye: users + Auth kaydı var ve kapalı değil (banlı ve silinmiş sayılmaz)', () => {
    expect([...result.docs.keys()].sort()).toEqual(['engelli', 'gizli', 'isik', 'okur']);
    expect(result.community).toMatchObject({ year: 2026, members: 4, publishedStories: 5 });
  });

  it('ziyaret: kendi hikâyesi hariç, yalnız 2026 tarihli; tarihsizler raporlanır', () => {
    expect(okur.visitedStories).toBe(4);
    expect(okur.visitedByGenre).toEqual({ mystery: 3, drama: 1 });
    expect(result.undated).toMatchObject({ views: 1, likes: 1 });
  });

  it('favori yazar: gizli ve engelleyen hesap aday olmaz, kendisi olmaz', () => {
    expect(okur.topAuthor).toMatchObject({ id: 'isik', visits: 5, stories: 2 });
  });

  it('en sevilen türün hikâyesi gösterilebilir olmalı (gizli/engelli yazarınki değil)', () => {
    expect(okur.topGenre).toBe('mystery');
    expect(okur.topGenreStory?.id).toBe('son-tren');
  });

  it('beğeni/yorum/takip yalnız 2026; takip yalnız yazar hedefte sayılır', () => {
    expect(okur.likesGiven).toBe(1);
    expect(okur.commentsWritten).toBe(1);
    expect(okur.followedAuthors).toBe(1);
    expect(result.docs.get('isik').followedAuthors).toBe(1);
  });

  it('yazar: yayındaki hikâyeler, okur = 2026\'da açan farklı üye (yazar hariç)', () => {
    expect(okur.writer).toMatchObject({ publishedStories: 1, publishedChapters: 3, readers: 1, newFollowers: 1 });
    expect(okur.writer.firstStory.id).toBe('kendi');
    expect(result.docs.get('engelli').writer.readers).toBe(1);
  });

  it('Kurucu numarası ve katılım tarihi (users.createdAt, yoksa Auth)', () => {
    expect(okur.founderNumber).toBe(347);
    expect(okur.joinedAt).toBe(new Date(LAST_YEAR).toISOString());
    expect(result.docs.get('isik').joinedAt).toBe(new Date(LAST_YEAR).toISOString());
    expect(result.joinedFromAuth).toBe(3);
  });

  it('tek ziyaret: onlyStory dolar; gösterilemeyen hikâyede boş kalır', () => {
    const one = computeWrapped(raw({ views: [view('okur', 'son-tren', 1)] }), { now: NOW }).docs.get('okur');
    expect(one.onlyStory?.title).toBe('son-tren');
    const hidden = computeWrapped(raw({ views: [view('okur', 'gizli-defter', 1)] }), { now: NOW }).docs.get('okur');
    expect(hidden.visitedStories).toBe(1);
    expect(hidden.onlyStory).toBeNull();
  });
});

describe('tarih süzmesi', () => {
  it('2026 öncesi kayıt varsa açık: en eski kayıt raporlanır', () => {
    const result = computeWrapped(raw(), { now: NOW });
    expect(result.dateFilter).toBe(true);
    expect(result.oldest.at).toBe(LAST_YEAR);
  });

  it('2026 öncesi kayıt yoksa kapalı: tarihsiz kayıtlar da sayılır', () => {
    const auth = new Map([['okur', { disabled: false, createdAt: IN }], ['isik', { disabled: false, createdAt: IN }]]);
    const result = computeWrapped(raw({
      auth,
      users: [user('okur', { createdAt: IN }), user('isik', { createdAt: IN })],
      views: [view('okur', 'son-tren', 1, null), view('okur', 'kayip-kuyu', 1)],
      likes: [{ uid: 'okur', at: null }, { uid: 'okur', at: IN }],
      comments: [], follows: [{ from: 'okur', to: 'isik', at: null }], blocks: [],
    }), { now: NOW });
    expect(result.dateFilter).toBe(false);
    expect(result.oldest).toEqual({ at: IN, source: 'views' });
    expect(result.docs.get('okur')).toMatchObject({ visitedStories: 2, likesGiven: 2, followedAuthors: 1 });
    expect(result.undated).toMatchObject({ views: 1, likes: 1, follows: 1 });
  });
});

describe('favori yazar', () => {
  it('en çok farklı hikâyesine uğranan yazar; çok açılan tek hikâye onu geçemez', () => {
    const result = computeWrapped(raw({
      stories: [story('a1', 'isik'), story('a2', 'isik'), story('b1', 'engelli')], blocks: [],
      views: [view('okur', 'a1', 1), view('okur', 'a2', 1), view('okur', 'b1', 3)],
    }), { now: NOW });
    expect(result.docs.get('okur').topAuthor).toMatchObject({ id: 'isik', stories: 2, visits: 2 });
  });

  it('hikâye sayısı eşitse toplam açılış', () => {
    const result = computeWrapped(raw({
      stories: [story('a1', 'isik'), story('b1', 'engelli')], blocks: [],
      views: [view('okur', 'a1', 1), view('okur', 'b1', 3)],
    }), { now: NOW });
    expect(result.docs.get('okur').topAuthor).toMatchObject({ id: 'engelli', visits: 3 });
  });
});

describe('likeKind', () => {
  it('hikâye, bölüm ve yorum beğenileri sayılır; sohbet beğenileri sayılmaz', () => {
    expect(likeKind('stories/s/likes/u'.split('/'))).toBe('story');
    expect(likeKind('stories/s/chapterStats/c/likes/u'.split('/'))).toBe('chapter');
    expect(likeKind('stories/s/chapters/1/likes/u'.split('/'))).toBe('chapter');
    expect(likeKind('stories/s/comments/c/likes/u'.split('/'))).toBe('comment');
    expect(likeKind('posts/p/likes/u'.split('/'))).toBeNull();
  });
});
