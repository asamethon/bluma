import AsyncStorage from '@react-native-async-storage/async-storage';
import { loadReaderPreferences, readerPreferenceActions } from '@/store/readerPreferences';
import { store } from '@/store/index';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));
jest.mock('@/store/index', () => ({ store: { dispatch: jest.fn() } }));

const saved = (values: Record<string, string>) => {
  jest.mocked(AsyncStorage.getItem).mockImplementation(async key => values[key] ?? null);
};

beforeEach(() => jest.clearAllMocks());

describe('Okurken tercihleri', () => {
  it('kayıt yoksa ikisi açık, şarkı yolu seçilmemiş (ilk ▶ sorar)', async () => {
    saved({});
    expect(await loadReaderPreferences()).toEqual({ paragraphComments: true, moodSuggestion: true, songPath: null });
  });

  it('kayıtlı değerleri okur, bilinmeyen yolu yok sayar', async () => {
    saved({ pref_paragraphComments: 'false', pref_moodSuggestion: 'true', pref_songPath: 'spotify' });
    expect(await loadReaderPreferences()).toEqual({ paragraphComments: false, moodSuggestion: true, songPath: 'spotify' });
    saved({ pref_songPath: 'tidal' });
    expect((await loadReaderPreferences()).songPath).toBeNull();
  });

  it('değişiklik store\'a anında, diske arkadan yazılır; yolu sıfırlamak kaydı siler', async () => {
    await readerPreferenceActions.setParagraphComments(false);
    expect(store.dispatch).toHaveBeenCalledWith(expect.objectContaining({ payload: { paragraphComments: false } }));
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('pref_paragraphComments', 'false');
    await readerPreferenceActions.setSongPath('youtube');
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('pref_songPath', 'youtube');
    await readerPreferenceActions.setSongPath(null);
    expect(AsyncStorage.removeItem).toHaveBeenCalledWith('pref_songPath');
  });

  it('disk hatası akışı bozmaz', async () => {
    jest.mocked(AsyncStorage.setItem).mockRejectedValue(new Error('disk'));
    await expect(readerPreferenceActions.setMoodSuggestion(false)).resolves.toBeUndefined();
  });
});
