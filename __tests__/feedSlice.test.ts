import type { Page, Post } from '@/features/feed/types';
import reducer, {
  listKeysRestored, listReceived, listRequested, pollWithVote, postPrepended, postsRemoved,
  reactionApplied, reactionSettled,
} from '@/store/slices/feedSlice';

const user = (id: string) => ({ id, username: id, displayName: id, profileImage: null });

function post(id: string, over: Partial<Post> = {}): Post {
  return {
    id, kind: 'post', eventType: null, author: user('a'), body: id, tags: [], mentions: [], media: null,
    story: null, chapter: null, quote: null, song: null, poll: null, chapterLink: null, spoiler: false,
    theory: false, authorLiked: false, quotedPost: null, parentId: null, rootId: null, depth: 0,
    replyPolicy: 'everyone', canReply: true, counts: { likes: 0, replies: 0, reposts: 0, quotes: 0 },
    viewer: { liked: false, reposted: false }, createdAt: '2026-12-01T10:00:00.000Z', ...over,
  };
}

const page = (posts: Post[], nextCursor: string | null = null): Page => ({
  items: posts.map(p => ({ type: 'post' as const, key: `p:${p.id}`, post: p })),
  nextCursor,
});

const load = (posts: Post[], mode: 'initial' | 'more' = 'initial', list = 'forYou', cursor: string | null = 'c') =>
  (state = reducer(undefined, { type: 'init' })) =>
    reducer(reducer(state, listRequested({ list, mode })), listReceived({ list, mode, page: page(posts, cursor) }));

describe('feedSlice', () => {
  it('sonraki sayfa tekrarları atlar, newestAt en yeniyi tutar', () => {
    let state = load([post('1', { createdAt: '2026-12-02T00:00:00.000Z' }), post('2')])();
    state = load([post('2'), post('3')], 'more', 'forYou', null)(state);
    expect(state.lists.forYou.keys).toEqual(['p:1', 'p:2', 'p:3']);
    expect(state.lists.forYou.exhausted).toBe(true);
    expect(state.lists.forYou.newestAt).toBe('2026-12-02T00:00:00.000Z');
  });

  it('aynı gönderi farklı öğeyle (yeniden paylaşım) gelse de listede bir kez', () => {
    const repost = (p: Post, by: string, others = 0) =>
      ({ type: 'repost' as const, key: `r:${p.id}:${by}`, by: user(by), others, at: '2026-12-03T00:00:00.000Z', post: p });
    const received = (items: Page['items'], mode: 'initial' | 'more') => (state: ReturnType<typeof reducer>) =>
      reducer(reducer(state, listRequested({ list: 'following', mode })),
        listReceived({ list: 'following', mode, page: { items, nextCursor: 'c' } }));
    let state = received([repost(post('1'), 'ece', 2), { type: 'post', key: 'p:1', post: post('1') }, { type: 'post', key: 'p:2', post: post('2') }], 'initial')(reducer(undefined, { type: 'init' }));
    expect(state.lists.following.keys).toEqual(['r:1:ece', 'p:2']);
    expect(state.items['r:1:ece']).toMatchObject({ type: 'repost', others: 2 });
    state = received([repost(post('2'), 'su'), { type: 'post', key: 'p:3', post: post('3') }], 'more')(state);
    expect(state.lists.following.keys).toEqual(['r:1:ece', 'p:2', 'p:3']);
  });

  it('yenileme listeyi değiştirir ve newestAt baştan hesaplanır', () => {
    let state = load([post('1', { createdAt: '2026-12-03T00:00:00.000Z' })])();
    state = load([post('2')], 'initial')(state);
    expect(state.lists.forYou.keys).toEqual(['p:2']);
    expect(state.lists.forYou.newestAt).toBe('2026-12-01T10:00:00.000Z');
  });

  it('optimistic beğeni sayacı yalnız durum değişince oynar; sunucu son sözü söyler', () => {
    let state = load([post('1')])();
    state = reducer(state, reactionApplied({ postId: '1', kind: 'like', on: true }));
    state = reducer(state, reactionApplied({ postId: '1', kind: 'like', on: true }));
    expect(state.posts['1'].counts.likes).toBe(1);
    state = reducer(state, reactionSettled({ postId: '1', kind: 'like', active: true, count: 7 }));
    expect(state.posts['1'].counts.likes).toBe(7);
    state = reducer(state, reactionApplied({ postId: '1', kind: 'repost', on: false }));
    expect(state.posts['1'].counts.reposts).toBe(0);
  });

  it('yazara, etikete ve kimliğe göre düşürür; geri yükleme listeyi döndürür', () => {
    let state = load([post('1'), post('2', { author: user('b') }), post('3', { tags: ['fantastik'] })])();
    const before = state.lists.forYou.keys;
    state = reducer(state, postsRemoved({ authorId: 'b' }));
    expect(state.lists.forYou.keys).toEqual(['p:1', 'p:3']);
    state = reducer(state, postsRemoved({ tag: 'fantastik' }));
    state = reducer(state, postsRemoved({ postIds: ['1'] }));
    expect(state.lists.forYou.keys).toEqual([]);
    state = reducer(state, listKeysRestored({ forYou: before, gone: ['x'] }));
    expect(state.lists.forYou.keys).toEqual(before);
    expect(state.lists.gone).toBeUndefined();
  });

  it('kendi gönderin başa eklenir, iki kez eklenmez', () => {
    let state = load([post('1')])();
    state = reducer(state, postPrepended({ list: 'forYou', post: post('9') }));
    state = reducer(state, postPrepended({ list: 'forYou', post: post('9') }));
    expect(state.lists.forYou.keys).toEqual(['p:9', 'p:1']);
  });

  it('pollWithVote seçeneğe ve toplama bir ekler', () => {
    const poll = { options: [{ label: 'A', votes: 2 }, { label: 'B', votes: 1 }], totalVotes: 3, endsAt: null, closed: false, myVote: null };
    expect(pollWithVote(poll, 1)).toEqual({ ...poll, myVote: 1, totalVotes: 4, options: [{ label: 'A', votes: 2 }, { label: 'B', votes: 2 }] });
  });
});
