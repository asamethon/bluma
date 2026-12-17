import AsyncStorage from '@react-native-async-storage/async-storage';
import { store } from './index';
import { patchPreferences, type SongPath } from './slices/preferencesSlice';

/**
 * Okuma Ayarları › Okurken tercihleri (v4 Faz 3): paragraf yorumları, ambiyans
 * önerisi, şarkı çalma yolu. Cihazda kalıcı (AsyncStorage), hesaba bağlı değil.
 * `preferencesActions.load` açılışta bunları da yükler.
 */
const PARAGRAPH_COMMENTS_KEY = 'pref_paragraphComments';
const MOOD_SUGGESTION_KEY = 'pref_moodSuggestion';
const SONG_PATH_KEY = 'pref_songPath';

const SONG_PATHS: readonly SongPath[] = ['appleMusic', 'appleMusicLink', 'youtube', 'spotify'];

/** Kayıtlı değerleri okur; bozuk ya da eksikse varsayılan (açık, yol seçilmedi). */
export async function loadReaderPreferences() {
  const [paragraphComments, moodSuggestion, songPath] = await Promise.all([
    AsyncStorage.getItem(PARAGRAPH_COMMENTS_KEY),
    AsyncStorage.getItem(MOOD_SUGGESTION_KEY),
    AsyncStorage.getItem(SONG_PATH_KEY),
  ]);
  return {
    paragraphComments: paragraphComments !== 'false',
    moodSuggestion: moodSuggestion !== 'false',
    songPath: SONG_PATHS.includes(songPath as SongPath) ? (songPath as SongPath) : null,
  };
}

async function persist(key: string, value: string | null) {
  try {
    if (value === null) await AsyncStorage.removeItem(key);
    else await AsyncStorage.setItem(key, value);
  } catch {}
}

export const readerPreferenceActions = {
  setParagraphComments(value: boolean) {
    store.dispatch(patchPreferences({ paragraphComments: value }));
    return persist(PARAGRAPH_COMMENTS_KEY, String(value));
  },
  setMoodSuggestion(value: boolean) {
    store.dispatch(patchPreferences({ moodSuggestion: value }));
    return persist(MOOD_SUGGESTION_KEY, String(value));
  },
  setSongPath(value: SongPath | null) {
    store.dispatch(patchPreferences({ songPath: value }));
    return persist(SONG_PATH_KEY, value);
  },
};
