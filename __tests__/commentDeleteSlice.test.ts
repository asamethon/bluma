import type { Comment } from '@/types';
import reducer, { commentDeleteFailed, commentDeleteStarted } from '@/store/slices/storySlice';
import { withoutDeleting } from '@/features/story/utils/deletingComments';

const comment = (id: string, parentId?: string) => ({ id, parentId, replies: [] } as unknown as Comment);

describe('iyimser yorum silme (deletingComments)', () => {
  const roots = [{ ...comment('a'), replies: [comment('a1', 'a'), comment('a2', 'a1')] }, comment('b')];

  it('başlayınca yorum ve soyu anında gizlenir; başarıda gizli kalır (dinleyici geç gelse de)', () => {
    const state = reducer(undefined, commentDeleteStarted('a1'));
    const shown = withoutDeleting(roots, state.deletingComments);
    expect(shown[0].replies?.map(item => item.id)).toEqual([]);
    expect(withoutDeleting(roots, reducer(state, commentDeleteStarted('b')).deletingComments).map(item => item.id)).toEqual(['a']);
  });

  it('sunucu hatasında yorum geri gelir', () => {
    let state = reducer(undefined, commentDeleteStarted('a'));
    expect(withoutDeleting(roots, state.deletingComments).map(item => item.id)).toEqual(['b']);
    state = reducer(state, commentDeleteFailed('a'));
    expect(withoutDeleting(roots, state.deletingComments)).toBe(roots);
  });
});
