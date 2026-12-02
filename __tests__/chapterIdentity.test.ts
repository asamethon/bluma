import {
  belongsToChapter,
  chapterHash,
  chapterIdentityFields,
  chapterIndexOf,
  resolveChapterId,
} from '@/features/story/utils/chapterIdentity';

const chapters = [
  { id: 'a', content: 'Birinci bölüm' },
  { id: 'b', content: 'İkinci bölüm' },
  { id: 'c', content: 'Üçüncü bölüm' },
];
const identity = { ...chapterIdentityFields(chapters), chaptersCount: 3 };

describe('resolveChapterId', () => {
  it('normal durumda sıradaki kimliği verir', () => {
    expect(chapters.map((c, i) => resolveChapterId(identity, i, c.content))).toEqual(['a', 'b', 'c']);
  });

  it('eski sürüm ortadan bölüm silince kayan içeriği özetinden tanır', () => {
    // Eski sürüm b'yi sildi: c'nin metni 1 numaralı dokümana kaydı, alanlar eski kaldı.
    const afterLegacyDelete = { ...identity, chaptersCount: 2 };
    expect(resolveChapterId(afterLegacyDelete, 0, 'Birinci bölüm')).toBe('a');
    expect(resolveChapterId(afterLegacyDelete, 1, 'Üçüncü bölüm')).toBe('c');
  });

  it('eski sürüm metni düzeltince (sayı aynı) sıradaki kimliği korur', () => {
    expect(resolveChapterId(identity, 1, 'İkinci bölüm, düzeltilmiş')).toBe('b');
  });

  it('hem kayma hem düzeltme varsa bilinmez', () => {
    expect(resolveChapterId({ ...identity, chaptersCount: 2 }, 1, 'Üçüncü bölüm!')).toBeNull();
  });

  it('kimlik alanları yoksa ya da tutarsızsa bilinmez', () => {
    expect(resolveChapterId({ chaptersCount: 3 }, 0, 'x')).toBeNull();
    expect(resolveChapterId({ chapterIds: ['a'], chapterHashes: [], chaptersCount: 1 }, 0, 'x')).toBeNull();
  });

  it('aynı metinli iki bölüm kayma sonrası ayırt edilemez', () => {
    const twins = { ...chapterIdentityFields([{ id: 'x', content: '' }, { id: 'y', content: '' }, { id: 'z', content: 'z' }]), chaptersCount: 2 };
    expect(resolveChapterId(twins, 1, 'z')).toBe('z');
    expect(resolveChapterId({ ...twins, chaptersCount: 3 }, 1, '')).toBe('y');
  });
});

describe('chapterIndexOf', () => {
  it('kimliğin bugünkü sırasını verir, liste bayatsa null', () => {
    expect(chapterIndexOf(identity, 'c')).toBe(2);
    expect(chapterIndexOf(identity, 'yok')).toBeNull();
    expect(chapterIndexOf({ ...identity, chaptersCount: 2 }, 'c')).toBeNull();
  });

  it('özet kararlıdır', () => {
    expect(chapterHash('Merhaba')).toBe(chapterHash('Merhaba'));
    expect(chapterHash('Merhaba')).not.toBe(chapterHash('Merhaba.'));
  });
});

describe('belongsToChapter', () => {
  it('kimliği olan yorum kimlikle eşlenir; sıra kaysa da bölümünde kalır', () => {
    expect(belongsToChapter({ chapterIndex: 2, chapterId: 'c' }, 1, 'c')).toBe(true);
    expect(belongsToChapter({ chapterIndex: 1, chapterId: 'b' }, 1, 'c')).toBe(false);
  });

  it('eski yorum ya da bilinmeyen kimlik sıra numarasıyla eşlenir', () => {
    expect(belongsToChapter({ chapterIndex: 1 }, 1, 'c')).toBe(true);
    expect(belongsToChapter({ chapterIndex: 1, chapterId: 'b' }, 1, null)).toBe(true);
    expect(belongsToChapter({}, 0, 'a')).toBe(false);
  });
});
