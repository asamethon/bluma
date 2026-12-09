import reducer, {
  pageTapEffect, pageTouchStarted, selectionChanged, selectionCleared, type ReaderSelection,
} from '@/store/slices/readerSelectionSlice';

const selection = (key: string): ReaderSelection => ({
  key, storyId: 's', chapterIndex: 0, text: 'kelime', anchor: 'a', order: 0, paragraph: 1, count: 0, rect: null,
});
const at = (x: number, y: number, t: number) => ({ x, y, t });

describe('okuyucu sayfa dokunuşu (3.11.1)', () => {
  it('kısa ve kımıldamayan dokunuş: seçim varsa kapatır, yoksa çubukları açar', () => {
    let state = reducer(undefined, pageTouchStarted(at(100, 200, 1000)));
    expect(pageTapEffect(state, at(102, 201, 1120))).toBe('chrome');
    state = reducer(state, selectionChanged(selection('s:0:0:0')));
    state = reducer(state, pageTouchStarted(at(100, 200, 5000)));
    expect(pageTapEffect(state, at(100, 200, 5100))).toBe('clear');
  });

  it('uzun basış (seçim başlatma) parmak kalkınca seçimi kapatmaz', () => {
    let state = reducer(undefined, pageTouchStarted(at(100, 200, 1000)));
    state = reducer(state, selectionChanged(selection('s:0:0:0')));
    expect(pageTapEffect(state, at(100, 200, 1900))).toBe('ignore');
  });

  it('tutamaç sürükleme: seçim olayı parmak kalktıktan SONRA gelse de dokunuş sayılmaz', () => {
    let state = reducer(undefined, selectionChanged(selection('s:0:0:0')));
    state = reducer(state, pageTouchStarted(at(108, 340, 1000)));
    // iOS seçimi sürükleme bitince bildirir: bu anda dokunuşta seçim olayı yok.
    expect(pageTapEffect(state, at(230, 335, 1300))).toBe('ignore');
  });

  it('dokunuş içinde seçim kalkarsa (seçili metne dokunma) çubuklar açılmaz', () => {
    let state = reducer(undefined, selectionChanged(selection('s:0:0:0')));
    state = reducer(state, pageTouchStarted(at(100, 200, 1000)));
    state = reducer(state, selectionCleared('s:0:0:0'));
    expect(pageTapEffect(state, at(100, 200, 1080))).toBe('ignore');
  });

  it('başlangıcı bilinmeyen dokunuş sayılmaz', () => {
    expect(pageTapEffect(reducer(undefined, { type: 'init' }), at(0, 0, 1))).toBe('ignore');
  });

  it('seçim başka satıra geçince yalnız eski satırın sayacı artar', () => {
    let state = reducer(undefined, selectionChanged(selection('s:0:0:0')));
    state = reducer(state, selectionChanged(selection('s:0:0:0')));
    expect(state.dropped).toEqual({});
    state = reducer(state, selectionChanged(selection('s:0:3:1')));
    state = reducer(state, selectionChanged(selection('s:0:0:0')));
    expect(state.dropped).toEqual({ 's:0:0:0': 1, 's:0:3:1': 1 });
  });
});
