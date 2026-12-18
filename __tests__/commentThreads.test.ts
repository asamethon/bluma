import type { Comment } from '@/types';
import {
  countThreads,
  flattenThreads,
  rootIdOf,
  threadOf,
  threadRows,
  visibleReplies,
} from '@/features/story/utils/commentThreads';

const comment = (id: string, parentId?: string, minute = 0, extra: Partial<Comment> = {}): Comment => ({
  id,
  storyId: 's',
  userId: `u-${id}`,
  user: { id: `u-${id}`, email: '', displayName: id, authProvider: 'email' },
  content: id,
  likesCount: 0,
  createdAt: new Date(2026, 11, 1, 12, minute),
  ...(parentId ? { parentId } : {}),
  ...extra,
});

describe('rootIdOf (kök atası)', () => {
  const list = [comment('a'), comment('a1', 'a'), comment('a2', 'a1'), comment('a3', 'a2')];
  const byId = new Map(list.map(item => [item.id, item]));

  test('kök kendisini döndürür', () => expect(rootIdOf('a', byId)).toBe('a'));
  test('4 seviyeli eski zincirin her halkası köke bağlanır', () => {
    expect(['a1', 'a2', 'a3'].map(id => rootIdOf(id, byId))).toEqual(['a', 'a', 'a']);
  });
  test('ata listede yoksa (silinmiş / sonraki sayfa) null', () => {
    expect(rootIdOf('x', new Map([['x', comment('x', 'yok')]]))).toBeNull();
  });
  test('döngü sonsuza gitmez', () => {
    const loop = new Map([['p', comment('p', 'q')], ['q', comment('q', 'p')]]);
    expect(rootIdOf('p', loop)).toBeNull();
  });
});

describe('flattenThreads (iki seviye)', () => {
  // Liste sunucudan yeniden eskiye gelir.
  const list = [
    comment('b', undefined, 50),
    comment('a3', 'a2', 40),
    comment('a2', 'a1', 30),
    comment('b1', 'b', 55),
    comment('a1', 'a', 20),
    comment('a', undefined, 10),
    comment('orphan', 'silinmis', 5),
  ];
  const threads = flattenThreads(list);

  test('kökler gelen sırada, yetim yanıt gizli', () => {
    expect(threads.map(item => item.id)).toEqual(['b', 'a']);
  });
  test('derin zincir kökün altında düz ve kronolojik', () => {
    expect(threads[1].replies?.map(item => item.id)).toEqual(['a1', 'a2', 'a3']);
    expect(threads[1].replies?.every(item => !item.replies?.length)).toBe(true);
  });
  test('özgün parentId korunur (silmede soy bulunur)', () => {
    expect(threads[1].replies?.find(item => item.id === 'a3')?.parentId).toBe('a2');
  });
  test('sunucu saati yazılmamış (gönderiliyor) yanıt sona düşer', () => {
    const pending = comment('p', 'b', 0, { createdAt: null as unknown as Date });
    expect(flattenThreads([...list, pending])[0].replies?.map(item => item.id)).toEqual(['b1', 'p']);
  });
  test('toplam ve thread arama', () => {
    expect(countThreads(threads)).toBe(6);
    expect(threadOf(threads, 'a2')?.id).toBe('a');
    expect(threadOf(threads, 'yok')).toBeNull();
  });
});

describe('visibleReplies (katlama)', () => {
  const replies = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'].map((id, index) => comment(id, 'a', index));
  const none = new Set<string>();

  test('2 ve altı yanıt her zaman açık', () => {
    expect(visibleReplies(replies.slice(0, 2), false, none)).toEqual({ shown: replies.slice(0, 2), hidden: 0 });
  });
  test('2den fazlaysa katlıyken yalnız ilk yanıt', () => {
    const result = visibleReplies(replies, false, none);
    expect(result.shown.map(item => item.id)).toEqual(['r1']);
    expect(result.hidden).toBe(5);
  });
  test('açıkken hepsi', () => {
    expect(visibleReplies(replies, true, none)).toEqual({ shown: replies, hidden: 0 });
  });
  test('okurun kendi yanıtı ve bildirim hedefi katlıyken de görünür', () => {
    const result = visibleReplies(replies, false, new Set(['r4', 'r6']));
    expect(result.shown.map(item => item.id)).toEqual(['r1', 'r4', 'r6']);
    expect(result.hidden).toBe(3);
  });
});

describe('threadRows (liste satırları)', () => {
  const roots = flattenThreads([
    comment('a', undefined, 0),
    ...['a1', 'a2', 'a3'].map((id, index) => comment(id, 'a', index + 1)),
    comment('b', undefined, 0),
    comment('b1', 'b', 1),
  ]);
  const types = (rows: ReturnType<typeof threadRows>) => rows.map(row => (row.type === 'toggle' ? `toggle:${row.hidden}` : row.key));

  test('katlı thread: kök, ilk yanıt, "2 yanıtı gör"', () => {
    expect(types(threadRows(roots, () => false, new Set()))).toEqual(['a', 'a1', 'toggle:2', 'b', 'b1']);
  });
  test('açık thread sonunda "yanıtları gizle"', () => {
    expect(types(threadRows(roots, id => id === 'a', new Set()))).toEqual(['a', 'a1', 'a2', 'a3', 'toggle:0', 'b', 'b1']);
  });
  test('bütün yanıtlar sabitlenmişse düğme yok', () => {
    expect(types(threadRows(roots, () => false, new Set(['a2', 'a3'])))).toEqual(['a', 'a1', 'a2', 'a3', 'b', 'b1']);
  });
});
