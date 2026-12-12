// YALNIZ YEREL: YouTube Data API v3'ün sahtesi (search.list, videos.list).
// Gerçek anahtar ve kota harcamadan uçtan uca deneme içindir; VPS'te çalıştırılmaz.
//
//   node scripts/fake-youtube.js            # 127.0.0.1:8791
//   YOUTUBE_API_KEY=yerel YOUTUBE_API_BASE=http://127.0.0.1:8791 node index.js
//
// Kip her istekte `FAKE_YT_MODE_FILE` dosyasından okunur (yoksa `match`):
//   match → gömülebilir bir aday ("<sanatçı> - Topic"), empty → aday yok (404 no_match),
//   quota → 403 (kota doldu, 202 queued). Dosyayı değiştirmek sunucuyu yeniden başlatmayı gerektirmez.
// `FAKE_YT_RESULTS_FILE` (isteğe bağlı): `[{ videoId, title, channelTitle }]` JSON'u; varsa
// `match` kipinde arama bu GERÇEK adayları döndürür (gömülemeyen şarkının oynatıcıda denenmesi).
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PORT = Number(process.env.PORT || 8791);
const MODE_FILE = process.env.FAKE_YT_MODE_FILE || join(tmpdir(), 'bluma-fake-yt-mode');
// Herkese açık, gömülebilir bir video: oynatıcı gerçek YouTube'dan çalar.
const VIDEO_ID = process.env.FAKE_YT_VIDEO_ID || 'dQw4w9WgXcQ';
const RESULTS_FILE = process.env.FAKE_YT_RESULTS_FILE;

function fixedResults() {
  if (!RESULTS_FILE) return null;
  const list = JSON.parse(readFileSync(RESULTS_FILE, 'utf8'));
  return list.map(item => ({ id: { videoId: item.videoId }, snippet: { title: item.title, channelTitle: item.channelTitle } }));
}

function mode() {
  try {
    return readFileSync(MODE_FILE, 'utf8').trim() || 'match';
  } catch {
    return 'match';
  }
}

const json = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
};

createServer((req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const current = mode();
  console.log(`[fake-youtube] ${url.pathname} q=${url.searchParams.get('q') ?? '-'} kip=${current}`);
  if (current === 'quota') return json(res, 403, { error: { message: 'quotaExceeded' } });
  if (url.pathname.endsWith('/search')) {
    if (current === 'empty') return json(res, 200, { items: [] });
    const fixed = fixedResults();
    if (fixed) return json(res, 200, { items: fixed });
    const [artist] = (url.searchParams.get('q') ?? '').split(' ');
    return json(res, 200, { items: [{
      id: { videoId: VIDEO_ID },
      snippet: { title: url.searchParams.get('q'), channelTitle: `${artist} - Topic` },
    }] });
  }
  if (url.pathname.endsWith('/videos')) {
    const ids = (url.searchParams.get('id') ?? '').split(',').filter(Boolean);
    // inspect() snippet ve bölge kısıtını da okur; sahte videolar her yerde çalınır.
    const known = new Map((fixedResults() ?? []).map(item => [item.id.videoId, item.snippet]));
    return json(res, 200, { items: ids.map(id => ({
      id, status: { embeddable: true, privacyStatus: 'public', uploadStatus: 'processed' },
      snippet: known.get(id) ?? { title: '', channelTitle: '' }, contentDetails: {},
    })) });
  }
  return json(res, 404, { error: 'not_found' });
}).listen(PORT, '127.0.0.1', () => console.log(`[fake-youtube] http://127.0.0.1:${PORT}`));
