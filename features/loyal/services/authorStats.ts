import { collection, getCountFromServer, getFirestore } from '@react-native-firebase/firestore';

/**
 * Yazar istatistiklerinin "Farklı okur" sayısı: `stories/{id}/views` doküman
 * sayısı (okur başına tek doküman; `count()` toplama sorgusu, doküman okumaz).
 * Okunma ve Yorum hikâye dokümanındaki atomik sayaçlardan gelir (yeni uç yok).
 */
export async function loadDistinctReaders(storyId: string): Promise<number> {
  const snapshot = await getCountFromServer(collection(getFirestore(), 'stories', storyId, 'views'));
  return snapshot.data().count;
}
