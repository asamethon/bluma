import { store } from '@/store';
import { setDismissedMoods } from '@/store/slices/readerAudioSlice';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * "Bu bölümün ruh hali" önerisinin × ile kapatıldığı bölümler: o bölümde bir
 * daha çıkmaz, cihazda kalıcı (karar §10-5). Liste sınırlı; en eskiler düşer.
 */
const KEY = 'reader_dismissedMoods';
const LIMIT = 300;

export async function loadDismissedMoods() {
  if (store.getState().readerAudio.dismissedLoaded) return;
  let list: string[] = [];
  try {
    const parsed: unknown = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]');
    if (Array.isArray(parsed)) list = parsed.filter((item): item is string => typeof item === 'string');
  } catch {}
  store.dispatch(setDismissedMoods(list));
}

export function dismissMood(chapterId: string) {
  const current = store.getState().readerAudio.dismissedMoods.filter(id => id !== chapterId);
  const next = [...current, chapterId].slice(-LIMIT);
  store.dispatch(setDismissedMoods(next));
  AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
}
