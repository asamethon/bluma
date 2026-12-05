import reducer, { postRevealed, progressKnown, progressRequested } from '@/store/slices/spoilerSlice';
import { feedReset } from '@/store/slices/feedSlice';
import { initialDraft } from '@/features/feed/utils/composeDraft';
import { isVeiled, reachedFrom, veiledTheoryCount } from '@/features/feed/utils/spoiler';

const base = { spoiler: true, link: { chapterNumber: 9, storyAuthorId: 'mert' }, authorId: 'ece', viewerId: 'okur' };

describe('spoiler kalkanı', () => {
  it('okurun bölümü bağlı bölümden gerideyse örter', () => {
    expect(isVeiled({ ...base, reached: 7 })).toBe(true);
    expect(isVeiled({ ...base, reached: 9 })).toBe(false);
    expect(isVeiled({ ...base, reached: 12 })).toBe(false);
  });

  it('ilerleme bilinmiyorken güvenli tarafta kalır; hiç okumadıysa örter', () => {
    expect(isVeiled({ ...base, reached: undefined })).toBe(true);
    expect(isVeiled({ ...base, reached: 0 })).toBe(true);
  });

  it('spoiler değilse, bölüm sırası yoksa, yazarın kendisi ya da hikâyenin yazarıysa örtmez', () => {
    expect(isVeiled({ ...base, spoiler: false, reached: 0 })).toBe(false);
    expect(isVeiled({ ...base, link: { chapterNumber: null, storyAuthorId: 'mert' }, reached: 0 })).toBe(false);
    expect(isVeiled({ ...base, viewerId: 'ece', reached: 0 })).toBe(false);
    expect(isVeiled({ ...base, viewerId: 'mert', reached: 0 })).toBe(false);
    expect(isVeiled({ ...base, link: null, reached: 0 })).toBe(false);
  });

  it('vardığı bölüm: kayıt yoksa 0, varsa 1 tabanlı', () => {
    expect(reachedFrom(null)).toBe(0);
    expect(reachedFrom(0)).toBe(1);
    expect(reachedFrom(6)).toBe(7);
  });

  it('Teoriler şeridi: okurun bölümünden sonrakileri sayar', () => {
    const chapters = [{ number: 5, count: 2 }, { number: 7, count: 3 }, { number: 9, count: 4 }, { number: 11, count: 5 }];
    expect(veiledTheoryCount(chapters, 7)).toBe(9);
    expect(veiledTheoryCount(chapters, 0)).toBe(14);
    expect(veiledTheoryCount([], 3)).toBe(0);
  });
});

describe('spoilerSlice', () => {
  it('vardığı bölüm geri gitmez; "Yine de göster" oturumda kalır, oturum değişince sıfırlanır', () => {
    let state = reducer(undefined, progressRequested('s1'));
    state = reducer(state, progressKnown({ storyId: 's1', reached: 9 }));
    state = reducer(state, progressKnown({ storyId: 's1', reached: 4 }));
    state = reducer(state, postRevealed('42'));
    expect(state.reached.s1).toBe(9);
    expect(state.pending.s1).toBeUndefined();
    expect(state.revealed['42']).toBe(true);
    expect(reducer(state, feedReset())).toEqual({ reached: {}, pending: {}, revealed: {} });
  });
});

describe('oluşturma rota parametreleri', () => {
  it('etiketle yaz: gövde etiketle başlar', () => {
    expect(initialDraft({ tag: 'sontren' })).toEqual({ body: '#sontren ' });
  });

  it('teorini paylaş: bölüm bağı Teori ve spoiler açık gelir; eksikse bağ yok', () => {
    expect(initialDraft({ theoryStory: 's1', storyTitle: 'Son Tren', chapterId: 'c7', chapterNumber: '7' }).chapterLink)
      .toEqual({ storyId: 's1', storyTitle: 'Son Tren', chapterId: 'c7', chapterNumber: 7, spoiler: true, theory: true });
    expect(initialDraft({ theoryStory: 's1', chapterNumber: '7' })).toEqual({});
  });
});
