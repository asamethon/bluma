import { FeedApiError } from '@/features/feed/services/feedHttp';
import { readerRequest as request } from '../readerApi';

export type YouTubeMatch = { status: 'matched'; videoId: string } | { status: 'queued' | 'no_match' | 'unplayable' | 'error' };

/**
 * `GET /v1/songs/:trackId/youtube` (docs/AKIS-API.md): 200 video kimliği, 202
 * sırada (kota doldu), 404 bulunamadı (`no_match`) ya da hiçbir aday burada
 * çalınamıyor (`unplayable`). Sunucu adı ve sanatçıyı iTunes'tan kendisi alır;
 * istemci yalnız parça kimliğini gönderir.
 */
export async function findYouTubeVideo(trackId: number): Promise<YouTubeMatch> {
  try {
    const body = await request<{ videoId?: string; status?: string }>(
      'GET', `/v1/songs/${trackId}/youtube`, { auth: 'required' });
    if (body?.videoId) return { status: 'matched', videoId: body.videoId };
    return { status: body?.status === 'queued' ? 'queued' : 'error' };
  } catch (error) {
    if (error instanceof FeedApiError && error.status === 404) {
      return { status: error.code === 'unplayable' ? 'unplayable' : 'no_match' };
    }
    return { status: 'error' };
  }
}

/**
 * `POST /v1/songs/:trackId/youtube/unplayable`: oynatıcı videoyu çalamadı (101/150
 * gömme yasak, 100 kaldırılmış, bölge). Sunucu sıradaki adayı seçer ve herkes için
 * saklar. Sunucuya ulaşılamazsa `unplayable`: okur sessiz bir düğme yerine yedeği görür.
 */
export async function reportUnplayableVideo(trackId: number, videoId: string): Promise<YouTubeMatch> {
  try {
    const body = await request<{ status?: string; videoId?: string }>(
      'POST', `/v1/songs/${trackId}/youtube/unplayable`, { auth: 'required', body: { videoId } });
    if (body?.status === 'matched' && body.videoId) return { status: 'matched', videoId: body.videoId };
    return { status: body?.status === 'no_match' ? 'no_match' : 'unplayable' };
  } catch {
    return { status: 'unplayable' };
  }
}
