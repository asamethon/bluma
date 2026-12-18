import type { Comment } from '@/types';
import { draftForReply, replyTargetOf } from '@/features/story/utils/commentReply';

const comment = (id: string, extra: Partial<Comment> = {}): Comment => ({
  id, storyId: 's', userId: `u-${id}`, content: id, likesCount: 0, createdAt: new Date(),
  user: { id: `u-${id}`, username: `user_${id}`, displayName: id.toUpperCase() },
  ...extra,
} as Comment);

describe('replyTargetOf', () => {
  const reply = comment('r1', { parentId: 'root' });
  const roots = [{ ...comment('root'), replies: [reply] }];
  it('kök yoruma yanıt: etiket yok, hedef kökün kendisi', () => {
    expect(replyTargetOf(roots, roots[0], 'me')).toEqual({ value: { rootId: 'root', commentId: 'root', name: 'ROOT' } });
  });
  it('başkasının yanıtına yanıt: hedef thread kökü + @etiket', () => {
    const result = replyTargetOf(roots, reply, 'me');
    expect(result.value.rootId).toBe('root');
    expect(result.mention).toBe('user_r1');
  });
  it('şeritte görünen ad, yoksa @kullanıcıadı; @etiket hedefte de saklanır', () => {
    expect(replyTargetOf(roots, reply, 'me').value).toEqual({ rootId: 'root', commentId: 'r1', name: 'R1', mention: 'user_r1' });
    const noName = { ...reply, user: { ...reply.user, displayName: '' } } as Comment;
    expect(replyTargetOf(roots, noName, 'me').value.name).toBe('@user_r1');
  });
  it('kendi yanıtına yanıt etiketsiz', () => {
    expect(replyTargetOf(roots, reply, 'u-r1').mention).toBeUndefined();
  });
});

describe('draftForReply', () => {
  const target = { rootId: 'a', commentId: 'b', name: 'Ali', mention: 'ali' };
  it('yeni etiket öncekinin yerine geçer, yazılan metin kalır', () => {
    expect(draftForReply('@ali merhaba', target, target, 'veli')).toBe('@veli merhaba');
  });
  it('iptalde yalnız otomatik etiket kaldıysa girdi boşalır; metin varsa kalır', () => {
    expect(draftForReply('@ali ', target, null)).toBe('');
    expect(draftForReply('@ali selam', target, null)).toBe('@ali selam');
  });
});
