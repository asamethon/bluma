import type { Comment } from '@/types';
import {
  displayedLikes,
  initialParagraphComments,
  paragraphCommentsReducer as reduce,
} from '@/features/story/hooks/paragraphCommentsState';

const comment = (likesCount: number) => ({ id: 'c', likesCount } as Comment);

describe('paragraf yorumu beğenisi (optimistic)', () => {
  it('dokunuş anında +1, sunucu sayısı gelince bekleyen kayıt düşer', () => {
    let state = reduce(initialParagraphComments, { type: 'comments', value: [comment(4)] });
    state = reduce(state, { type: 'like', id: 'c', liked: true, base: 4 });
    expect(displayedLikes(state, comment(4))).toBe(5);
    state = reduce(state, { type: 'comments', value: [comment(5)] });
    expect(state.pending).toEqual({});
    expect(displayedLikes(state, comment(5))).toBe(5);
  });
  it('hata olursa beğeni geri alınır', () => {
    let state = reduce(initialParagraphComments, { type: 'like', id: 'c', liked: true, base: 4 });
    state = reduce(state, { type: 'likeFailed', id: 'c' });
    expect(state.liked).toEqual({});
    expect(displayedLikes(state, comment(4))).toBe(4);
  });
  it('sıralama değişince liste yeniden yüklenir, gönderim taslağı ve yanıtı temizler', () => {
    let state = reduce(initialParagraphComments, { type: 'comments', value: [comment(1)] });
    state = reduce(state, { type: 'sort', value: 'recent' });
    expect(state.comments).toBeNull();
    state = reduce({ ...state, draft: 'x', replyTo: { rootId: 'c0', commentId: 'c0', name: 'A' } }, { type: 'send', comment: { id: 'n1' } as Comment });
    expect(state.draft).toBe('');
    expect(state.replyTo).toBeNull();
  });
});

describe('paragraf yorumu thread kuralları (genel listeyle aynı)', () => {
  it('yanıta yanıt: hedef thread kökü, girdinin başına @etiket; iptalde etiket gider', () => {
    const target = { rootId: 'root', commentId: 'r1', name: 'Ayşe Kaya', mention: 'ayse' };
    let state = reduce(initialParagraphComments, { type: 'reply', value: target, mention: 'ayse' });
    expect(state.replyTo?.rootId).toBe('root');
    expect(state.draft).toBe('@ayse ');
    state = reduce(state, { type: 'reply', value: null });
    expect(state.draft).toBe('');
  });
  it('katlama açılıp kapanır; gönderilen yanıt `mine` listesine girer', () => {
    let state = reduce(initialParagraphComments, { type: 'toggle', rootId: 'root' });
    expect(state.expanded).toEqual({ root: true });
    state = reduce(state, { type: 'toggle', rootId: 'root' });
    expect(state.expanded).toEqual({});
    state = reduce(state, { type: 'send', comment: { id: 'n1' } as Comment });
    expect(state.mine).toEqual(['n1']);
  });
  it('iyimser gönderim: satır hemen eklenir, onayda bekleyenden düşer, hatada metin ve hedef geri gelir', () => {
    const replyTo = { rootId: 'root', commentId: 'r1', name: 'Ayşe', mention: 'ayse' };
    let state = reduce({ ...initialParagraphComments, draft: '@ayse selam', replyTo }, { type: 'send', comment: { id: 'n1' } as Comment });
    expect(state.sending.map(item => item.id)).toEqual(['n1']);
    expect(state.draft).toBe('');
    expect(reduce(state, { type: 'sent', id: 'n1' }).sending).toEqual([]);
    state = reduce(state, { type: 'sendFailed', id: 'n1', content: '@ayse selam', replyTo });
    expect(state.sending).toEqual([]);
    expect(state.mine).toEqual([]);
    expect(state.draft).toBe('@ayse selam');
    expect(state.replyTo).toEqual(replyTo);
  });
});
