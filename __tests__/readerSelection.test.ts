import { chapterLines } from '@/features/story/utils/paragraphAnchors';
import reducer, { clearReaderSelection, hideSelectionMenu, selectionChanged, selectionCleared, type ReaderSelection } from '@/store/slices/readerSelectionSlice';
import { QUOTE_LIMIT, lineAnchor, lineOffsets, lineSpans, quoteText, selectedText, selectionCommentTarget } from '@/features/story/utils/readerSelection';

const italic = { fontStyle: 'italic' as const };
const selection = (patch: Partial<ReaderSelection> = {}): ReaderSelection => ({
  key: 's:0:1:0', storyId: 's', chapterIndex: 0, text: 'bir cümle', anchor: 'abc', order: 4,
  paragraph: 2, count: 3, rect: { x: 1, y: 2, width: 3, height: 4 }, ...patch,
});

describe('readerSelection yardımcıları', () => {
  it('italik işaretleri ayrı parçaya çevrilir, işaretler gösterilmez', () => {
    expect(lineSpans('Bir _eski_ mektup', italic)).toEqual([
      { text: 'Bir ' }, { text: 'eski', style: italic }, { text: ' mektup' },
    ]);
    expect(lineSpans('düz satır', italic)).toEqual([{ text: 'düz satır' }]);
  });

  it('büyük baş harf yalnız seçim satır başından başlıyorsa eklenir', () => {
    expect(selectedText('ehrin ışıkları', 0, 5, 'Ş')).toBe('Şehrin');
    expect(selectedText('ehrin ışıkları', 6, 14, 'Ş')).toBe('ışıkları');
  });

  it('alıntı boşlukları sıkıştırır ve gönderi sınırında keser', () => {
    expect(quoteText('  a \n  b ')).toBe('a b');
    const long = quoteText('ğ'.repeat(QUOTE_LIMIT + 20));
    expect([...long]).toHaveLength(QUOTE_LIMIT);
    expect(long.endsWith('…')).toBe(true);
  });

  it('satır yuvaları bölüm boyunca sıralı; boş satırın çapası yok', () => {
    const paragraphs = ['Kısa.\n\nBu satır uzun bir satırdır.', 'İkinci paragrafın tek satırı.'];
    expect(lineOffsets(paragraphs)).toEqual([0, 3]);
    expect(typeof lineAnchor(paragraphs, 0, 0)).toBe('string');
    expect(lineAnchor(paragraphs, 0, 1)).toBeNull();
    expect(lineAnchor(paragraphs, 1, 0)).toBe(chapterLines(paragraphs)[1][0].key);
    expect(lineAnchor(paragraphs, 5, 0)).toBeNull();
  });

  it('yorum hedefi seçilen cümleyi alıntılar; çapasız satırda hedef yok', () => {
    expect(selectionCommentTarget(selection())).toEqual({ anchor: 'abc', order: 4, excerpt: 'bir cümle', paragraph: 2, count: 3 });
    expect(selectionCommentTarget(selection({ anchor: null }))).toBeNull();
  });
});

describe('readerSelection dilimi', () => {
  it('başka satırın temizlenmesi etkin seçimi düşürmez', () => {
    let state = reducer(undefined, selectionChanged(selection()));
    state = reducer(state, selectionCleared('s:0:9:9'));
    expect(state.active?.key).toBe('s:0:1:0');
    state = reducer(state, selectionCleared('s:0:1:0'));
    expect(state.active).toBeNull();
  });

  it('kaydırma menüyü gizler, yeni seçim geri getirir; temizleme sayacı artar', () => {
    let state = reducer(undefined, selectionChanged(selection()));
    state = reducer(state, hideSelectionMenu());
    expect(state.menuHidden).toBe(true);
    state = reducer(state, selectionChanged(selection({ text: 'başka' })));
    expect(state.menuHidden).toBe(false);
    state = reducer(state, clearReaderSelection());
    expect(state).toMatchObject({ active: null, clearToken: 1 });
  });
});
