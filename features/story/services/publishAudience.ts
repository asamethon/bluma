import { MIN_READER_VIEWS } from '@/features/notifications/utils/announcementRecipients';
import { logger } from '@/utils/logger';
import { collection, doc, getCountFromServer, getDoc, getFirestore, query, where } from '@react-native-firebase/firestore';

export type PublishAudience = { followers: number; readers: number };

/**
 * PublishSheet'in "kim haber alır" sayısı: takipçi sayacı (kullanıcı dokümanı) ve
 * hikâyeyi en az MIN_READER_VIEWS kez açan okurlar (`views` üzerinde `count()`
 * toplama sorgusu, doküman okumaz). Yeni bölüm duyurusunun alıcılarıyla aynı ölçüt.
 * İlk yayında okur yoktur; sorgu atılmaz. Hata sayıyı 0'a düşürür, yayını engellemez.
 */
export async function loadPublishAudience(authorId: string, storyId: string, withReaders: boolean): Promise<PublishAudience> {
  const db = getFirestore();
  const followers = getDoc(doc(db, 'users', authorId))
    .then(snapshot => Math.max(0, Number(snapshot.data()?.followersCount) || 0))
    .catch(error => { logger.debug('[publishAudience] followers', error); return 0; });
  const readers = withReaders
    ? getCountFromServer(query(collection(db, 'stories', storyId, 'views'), where('count', '>=', MIN_READER_VIEWS)))
      .then(snapshot => snapshot.data().count)
      .catch(error => { logger.debug('[publishAudience] readers', error); return 0; })
    : Promise.resolve(0);
  const [followerCount, readerCount] = await Promise.all([followers, readers]);
  return { followers: followerCount, readers: readerCount };
}
