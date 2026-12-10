import { FEED_API_URL } from '@/constants/config';
import { createFeedHttp } from '@/features/feed/services/feedHttp';
import { getAuth, getIdToken } from '@react-native-firebase/auth';

/**
 * Okuyucunun Akış servisi uçları (`server/feed`, docs/AKIS-API.md "Okuyucu"):
 * YouTube eşleşmesi, bölüm anketi. Girişliyse Firebase ID token gider.
 */
export const readerRequest = createFeedHttp({
  baseUrl: FEED_API_URL,
  getToken: async forceRefresh => {
    const user = getAuth().currentUser;
    return user ? getIdToken(user, forceRefresh) : null;
  },
});
