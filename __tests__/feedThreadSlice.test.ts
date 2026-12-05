import { feedReset } from '@/store/slices/feedSlice';
import reducer, {
  replyAdded, subRepliesReceived, threadReceived, threadRequested,
} from '@/store/slices/feedThreadSlice';

const page = (ids: string[], cursor: string | null) => ({
  entries: ids.map(postId => ({ postId, replyIds: [], more: 0 })), cursor,
});

describe('feedThreadSlice', () => {
  it('sayfaları tekrarsız ekler, son sayfada biter', () => {
    let state = reducer({}, threadRequested({ rootId: 'r', more: false }));
    state = reducer(state, threadReceived({ rootId: 'r', more: false, page: page(['a', 'b'], 'c1') }));
    state = reducer(state, threadReceived({ rootId: 'r', more: true, page: page(['b', 'c'], null) }));
    expect(state.r.entries.map(e => e.postId)).toEqual(['a', 'b', 'c']);
    expect(state.r.exhausted).toBe(true);
    expect(state.r.status).toBe('idle');
  });

  it('kendi yanıtın köke ya da dala eklenir; alt yanıta yanıt aynı dala düşer', () => {
    let state = reducer({}, threadReceived({ rootId: 'r', more: false, page: page(['a'], null) }));
    state = reducer(state, replyAdded({ rootId: 'r', parentId: 'r', postId: 'n' }));
    state = reducer(state, replyAdded({ rootId: 'r', parentId: 'a', postId: 'a1' }));
    state = reducer(state, replyAdded({ rootId: 'r', parentId: 'a1', postId: 'a2' }));
    expect(state.r.entries.map(e => e.postId)).toEqual(['a', 'n']);
    expect(state.r.entries[0].replyIds).toEqual(['a1', 'a2']);
  });

  it('"N yanıt daha" alt yanıtları ekler ve kalan sayıyı yazar', () => {
    let state = reducer({}, threadReceived({
      rootId: 'r', more: false, page: { entries: [{ postId: 'a', replyIds: ['x'], more: 2 }], cursor: null },
    }));
    state = reducer(state, subRepliesReceived({ rootId: 'r', parentId: 'a', ids: ['x', 'y', 'z'], more: 0 }));
    expect(state.r.entries[0]).toEqual({ postId: 'a', replyIds: ['x', 'y', 'z'], more: 0 });
  });

  it('çıkışta temizlenir', () => {
    const state = reducer({}, threadRequested({ rootId: 'r', more: false }));
    expect(reducer(state, feedReset())).toEqual({});
  });
});
