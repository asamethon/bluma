import { FEED_API_URL } from '@/constants/config';
import { createFeedHttp, FeedApiError } from '@/features/feed/services/feedHttp';
import { getAuth, getIdToken } from '@react-native-firebase/auth';

const request = createFeedHttp({
  baseUrl: FEED_API_URL,
  getToken: async forceRefresh => {
    const user = getAuth().currentUser;
    return user ? getIdToken(user, forceRefresh) : null;
  },
});

export type YouTubeMatch = { status: 'matched'; videoId: string } | { status: 'queued' | 'no_match' | 'error' };

/**
 * `GET /v1/songs/:trackId/youtube` (docs/AKIS-API.md): 200 video kimliği, 202
 * sırada (kota doldu), 404 bulunamadı. Sunucu adı ve sanatçıyı iTunes'tan
 * kendisi alır; istemci yalnız parça kimliğini gönderir.
 */
export async function findYouTubeVideo(trackId: number): Promise<YouTubeMatch> {
  try {
    const body = await request<{ videoId?: string; status?: string }>(
      'GET', `/v1/songs/${trackId}/youtube`, { auth: 'required' });
    if (body?.videoId) return { status: 'matched', videoId: body.videoId };
    return { status: body?.status === 'queued' ? 'queued' : 'error' };
  } catch (error) {
    if (error instanceof FeedApiError && error.status === 404) return { status: 'no_match' };
    return { status: 'error' };
  }
}
