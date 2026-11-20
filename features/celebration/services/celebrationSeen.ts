import AsyncStorage from '@react-native-async-storage/async-storage';

// Afiş, kutlama başına (başlangıç anı anahtar) cihazda bir kez kendiliğinden açılır.
const key = (startsAt: number) => `celebration-poster-seen:${startsAt}`;

export async function hasSeenPoster(startsAt: number): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(key(startsAt))) === '1';
  } catch {
    return true;
  }
}

export function markPosterSeen(startsAt: number) {
  AsyncStorage.setItem(key(startsAt), '1').catch(() => {});
}
