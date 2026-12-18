import type { Comment } from '@/types';
import { withoutDeleting } from '@/features/story/utils/deletingComments';

const c = (id: string, replies: Comment[] = []) => ({ id, replies } as unknown as Comment);

describe('withoutDeleting (iyimser yorum silme)', () => {
  const list = [c('a', [c('a1'), c('a2')]), c('b')];

  test('silinen yok: aynı dizi (satırlar yeniden çizilmez)', () => {
    expect(withoutDeleting(list, {})).toBe(list);
  });

  test('silinen ana yorum yanıtlarıyla birlikte kaybolur', () => {
    expect(withoutDeleting(list, { a: true }).map(item => item.id)).toEqual(['b']);
  });

  test('silinen yanıt yalnız kendisi kaybolur; dokunulmayan yorum aynı nesne', () => {
    const result = withoutDeleting(list, { a2: true });
    expect(result[0].replies?.map(item => item.id)).toEqual(['a1']);
    expect(result[1]).toBe(list[1]);
  });
});

describe('withoutDeleting (düzleştirilmiş eski zincir)', () => {
  const reply = (id: string, parentId: string) => ({ id, parentId } as unknown as Comment);
  const list = [c('a', [reply('a1', 'a'), reply('a2', 'a1'), reply('a3', 'a2'), reply('a4', 'a')])];

  test('silinen yanıtın dolaylı yanıtları da gizlenir, kardeşi kalır', () => {
    expect(withoutDeleting(list, { a1: true })[0].replies?.map(item => item.id)).toEqual(['a4']);
  });
});
