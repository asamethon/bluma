import { commentPruneReason } from '../server/push-worker/commentPrune';

describe('yorum budama kararı', () => {
  const ids = new Set(['a', 'r1', 'gone-user', 'r2', 'orphan']);
  const dead = new Set(['gone-user']);
  const reason = (id: string, parentId?: string) => commentPruneReason(id, { parentId }, { ids, dead });

  it('canlı üst yorum ve canlı yoruma yanıt kalır', () => {
    expect(reason('a')).toBeNull();
    expect(reason('r1', 'a')).toBeNull();
  });
  it('silinmiş kullanıcının yorumu ve ona gelen yanıt budanır', () => {
    expect(reason('gone-user')).toBe('silinmiş kullanıcı');
    expect(reason('r2', 'gone-user')).toBe('silinmiş yoruma yanıt');
  });
  it('ana yorumu olmayan yanıt (3.0.1 silme yarışının yetimi) budanır', () => {
    expect(reason('orphan', 'deleted-parent')).toBe('yetim yanıt (ana yorum yok)');
  });
});
