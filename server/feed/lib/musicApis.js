// Dış müzik API'leri: iTunes lookup (anahtarsız) ve YouTube Data API v3.
// Sunucu istemcinin gönderdiği şarkı adına güvenmez: adı ve sanatçıyı iTunes'tan
// kendisi alır. YouTube'a yalnız şarkı adı ve sanatçı gider, kullanıcı bilgisi gitmez.
// Testler bu nesnelerin yerine sahtelerini verir (test/reader.test.js).

const TIMEOUT_MS = 8000;

async function getJson(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) {
    const error = new Error(`upstream ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

/** iTunes `lookup?id=` → { title, artist } ya da null (katalogda yok). Önce TR, sonra US mağazası. */
export const itunes = {
  async lookup(trackId) {
    for (const country of ['tr', 'us']) {
      const body = await getJson(`https://itunes.apple.com/lookup?id=${trackId}&entity=song&country=${country}`);
      const track = body?.results?.find(item => item.kind === 'song' && item.trackId === trackId);
      if (track?.trackName && track?.artistName) return { title: track.trackName, artist: track.artistName };
    }
    return null;
  },
};

/** Oynatıcının bulunduğu bölge: kullanıcılar Türkiye'de. */
const REGION = 'TR';

/**
 * videos.list öğesi bu bölgede gömülü çalınabilir mi: gizli/işlenmemiş değil, gömmeye
 * açık, bölge kısıtı TR'yi dışlamıyor. Saf fonksiyon (test/songReports.test.js).
 */
export function playableHere(item, region = REGION) {
  if (!item) return false;
  if (item.status?.embeddable === false) return false;
  if (item.status?.privacyStatus === 'private') return false;
  if (item.status?.uploadStatus && item.status.uploadStatus !== 'processed') return false;
  const restriction = item.contentDetails?.regionRestriction;
  if (restriction?.allowed && !restriction.allowed.includes(region)) return false;
  if (restriction?.blocked?.includes(region)) return false;
  return true;
}

/**
 * YouTube Data API v3. Anahtar yoksa `enabled` false: uç 503, işler çalışmaz.
 * `YOUTUBE_API_BASE` yalnız yerel deneme içindir (scripts/fake-youtube.js); VPS'te tanımlanmaz.
 */
export function createYouTube(apiKey = process.env.YOUTUBE_API_KEY, base = process.env.YOUTUBE_API_BASE
  || 'https://www.googleapis.com/youtube/v3') {
  return {
    enabled: Boolean(apiKey),
    /** search.list (100 birim): gömülebilir video adayları. */
    async search(query) {
      const params = new URLSearchParams({
        part: 'snippet', type: 'video', videoEmbeddable: 'true', videoCategoryId: '10',
        maxResults: '8', q: query, key: apiKey,
      });
      const body = await getJson(`${base}/search?${params}`);
      return (body.items ?? []).map(item => ({
        videoId: item.id?.videoId,
        title: item.snippet?.title ?? '',
        channelTitle: item.snippet?.channelTitle ?? '',
      })).filter(item => item.videoId);
    },
    /** videos.list (1 birim): hâlâ var ve gömülebilir olan kimlikler. */
    async embeddable(videoIds) {
      const params = new URLSearchParams({ part: 'status', id: videoIds.join(','), key: apiKey, maxResults: '50' });
      const body = await getJson(`${base}/videos?${params}`);
      return new Set((body.items ?? []).filter(item => item.status?.embeddable !== false).map(item => item.id));
    },
    /**
     * videos.list (1 birim, en çok 50 kimlik): kimlik → { title, channelTitle, playable }.
     * Listede olmayan kimlik silinmiş ya da gizlidir. `playable`: TR'de gömülü çalınabilir.
     */
    async inspect(videoIds) {
      const params = new URLSearchParams({
        part: 'snippet,status,contentDetails', id: videoIds.join(','), key: apiKey, maxResults: '50',
      });
      const body = await getJson(`${base}/videos?${params}`);
      return new Map((body.items ?? []).map(item => [item.id, {
        title: item.snippet?.title ?? '',
        channelTitle: item.snippet?.channelTitle ?? '',
        playable: playableHere(item),
      }]));
    },
  };
}
