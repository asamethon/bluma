import type { Comment } from '@/types';
import {
  commentsScreenReducer as reduce,
  initialCommentsScreen,
} from '@/features/story/hooks/commentsScreenState';
import { withSending } from '@/features/story/utils/commentSending';
import { nextLike, shownLikes } from '@/features/story/utils/commentLikes';

const comment = (id: string, parentId?: string, replies: Comment[] = []): Comment => ({
  id, storyId: 's', userId: 'u', user: { id: 'u', email: '', displayName: 'u', authProvider: 'email' },
  content: id, likesCount: 0, createdAt: new Date(), ...(parentId ? { parentId } : {}), replies,
});

describe('iyimser gönderim', () => {
  const roots = [comment('a', undefined, [comment('a1', 'a')]), comment('b')];

  test('gönderim listede anında görünür, girdi temizlenir; okurun yanıtı sabitlenir', () => {
    const state = reduce({ ...initialCommentsScreen(false), content: 'merhaba', replyTo: { rootId: 'a', commentId: 'a1', name: '@x' } },
      { type: 'send', comment: comment('p', 'a') });
    expect(state.content).toBe('');
    expect(state.replyTo).toBeNull();
    expect(state.mine).toEqual(['p']);
    expect(withSending(roots, state.sending)[0].replies?.map(item => item.id)).toEqual(['a1', 'p']);
  });

  test('kök yorum en üste; dinleyici aynı kimliği getirince kopya eklenmez', () => {
    expect(withSending(roots, [comment('p')]).map(item => item.id)).toEqual(['p', 'a', 'b']);
    expect(withSending(roots, [comment('a1', 'a')])).toBe(roots);
  });

  test('hata: satır kalkar, metin ve yanıt hedefi geri gelir', () => {
    const replyTo = { rootId: 'a', commentId: 'a1', name: '@x' };
    let state = reduce(initialCommentsScreen(false), { type: 'send', comment: comment('p', 'a') });
    state = reduce(state, { type: 'sendFailed', id: 'p', content: '@x merhaba', replyTo });
    expect(state.sending).toEqual([]);
    expect(state.mine).toEqual([]);
    expect(state.content).toBe('@x merhaba');
    expect(state.replyTo).toEqual(replyTo);
  });

  test('hata anında okur yeni bir şey yazdıysa ezilmez', () => {
    let state = reduce(initialCommentsScreen(false), { type: 'send', comment: comment('p') });
    state = reduce(state, { type: 'content', value: 'yeni' });
    expect(reduce(state, { type: 'sendFailed', id: 'p', content: 'eski', replyTo: null }).content).toBe('yeni');
  });

  test('başarı: bekleyen kopya düşer', () => {
    const state = reduce(reduce(initialCommentsScreen(false), { type: 'send', comment: comment('p') }), { type: 'sent', id: 'p' });
    expect(state.sending).toEqual([]);
    expect(state.mine).toEqual(['p']);
  });

  test('thread aç/kapa', () => {
    const open = reduce(initialCommentsScreen(false), { type: 'toggle', rootId: 'a' });
    expect(open.expanded).toEqual({ a: true });
    expect(reduce(open, { type: 'toggle', rootId: 'a' }).expanded).toEqual({});
  });
});

describe('iyimser beğeni', () => {
  test('beğen: +1, hata: geri', () => {
    let state = reduce(initialCommentsScreen(false), { type: 'like', id: 'c', liked: true, base: 4 });
    expect(shownLikes(4, state.likes.c)).toBe(5);
    state = reduce(state, { type: 'likeFailed', id: 'c' });
    expect(shownLikes(4, state.likes.c)).toBe(4);
  });
  test('beğen ve sunucu yanıtlamadan geri al: sayı yerinde', () => {
    const liked = nextLike(undefined, 4, false, true);
    expect(shownLikes(4, nextLike(liked, 4, true, false))).toBe(4);
  });
  test('sunucu sayısı değişince sunucuya güvenilir', () => {
    expect(shownLikes(5, nextLike(undefined, 4, false, true))).toBe(5);
  });
});

describe('yanıt hedefi', () => {
  const target = { rootId: 'a', commentId: 'a1', name: 'Ayşe Kaya', mention: 'ayse' };
  test('yanıta yanıt: başa @etiket, önceki etiket değişir, yazılan kalır', () => {
    let state = reduce({ ...initialCommentsScreen(false), content: 'harika' }, { type: 'reply', value: target, mention: 'ayse' });
    expect(state.content).toBe('@ayse harika');
    state = reduce(state, { type: 'reply', value: { ...target, name: 'Mert', mention: 'mert' }, mention: 'mert' });
    expect(state.content).toBe('@mert harika');
  });
  test('köke yanıt metne dokunmaz', () => {
    expect(reduce({ ...initialCommentsScreen(false), content: 'x' }, { type: 'reply', value: target }).content).toBe('x');
  });
});

describe('yanıt iptali', () => {
  const target = { rootId: 'a', commentId: 'a1', name: 'Ayşe Kaya', mention: 'ayse' };
  test('yalnız otomatik @etiket kaldıysa girdi temizlenir; yazılan kalır', () => {
    const tagged = reduce(initialCommentsScreen(false), { type: 'reply', value: target, mention: 'ayse' });
    expect(reduce(tagged, { type: 'reply', value: null }).content).toBe('');
    expect(reduce({ ...tagged, content: '@ayse selam' }, { type: 'reply', value: null }).content).toBe('@ayse selam');
  });
});
