import { store } from '@/store';
import {
  patchYouTubeArea, setMusicNotice, setNowPlaying, setSongProgress, setSongStatus, setYouTubeArea, type YouTubeArea,
} from '@/store/slices/readerSongSlice';
import type { ChapterSong } from '@/types';
import { trackYouTubeArea } from '../readerEvents';
import { findYouTubeVideo, reportUnplayableVideo } from './youtubeApi';
import { recordYouTube } from './youtubeDebug';
import { youTubeCommand, youTubeSeek } from './youtubePlayer';

const area = () => store.getState().readerSong.youtube;
const patch = (value: Partial<Omit<YouTubeArea, 'trackId'>>) => store.dispatch(patchYouTubeArea(value));

/**
 * YouTube yolu (karar §10, plan §5): alan kompakt açılır, sunucudan video
 * kimliği istenir. Çalma okurun ▶ dokunuşuyla başlar; oynatıcı hazır olunca
 * `loading` durumundaki şarkıyı çalar (otomatik oynatma yok).
 */
export async function startYouTube(song: ChapterSong) {
  const current = area();
  if (current?.trackId === song.trackId && current.phase === 'ready') return resumeYouTube();
  store.dispatch(setMusicNotice(null));
  store.dispatch(setNowPlaying({
    trackId: song.trackId, title: song.title, artist: song.artist, artworkUrl: song.artworkUrl,
    durationMs: song.durationMs, path: 'youtube', status: 'loading',
  }));
  store.dispatch(setYouTubeArea({
    trackId: song.trackId, phase: 'resolving', videoId: null, size: 'compact', backgroundStopped: false,
  }));
  const match = await findYouTubeVideo(song.trackId);
  if (area()?.trackId !== song.trackId) return; // bu arada kapatıldı ya da başka şarkı
  trackYouTubeArea({ action: 'open', result: match.status === 'matched' ? 'ok' : match.status });
  if (match.status === 'matched') return patch({ phase: 'ready', videoId: match.videoId });
  patch({ phase: match.status });
  store.dispatch(setNowPlaying(null));
}

export function pauseYouTube() {
  youTubeCommand('pause');
  store.dispatch(setSongStatus('paused'));
}

/**
 * ▶ / "Çal" / "Devam et": kapalıysa oynatıcı yeniden takılır ve hazır olunca
 * çalar. Arka planda durdurulmuşsa video bırakılmıştır: kalınan saniyeye gidilir.
 */
export function resumeYouTube() {
  const current = area();
  if (!current || current.phase !== 'ready') return;
  if (current.backgroundStopped) trackYouTubeArea({ action: 'resume' });
  if (current.size === 'closed') {
    store.dispatch(setSongStatus('loading'));
    patch({ size: 'compact', backgroundStopped: false });
    return;
  }
  const { time } = store.getState().readerSong.progress;
  if (current.backgroundStopped && time > 1) youTubeSeek(time);
  patch({ backgroundStopped: false });
  store.dispatch(setSongStatus('loading'));
  youTubeCommand('play');
}

/** Oynatıcıdan gelen iletiler (public/yt-player.html). */
export function onYouTubeMessage(message: string) {
  const now = store.getState().readerSong.nowPlaying;
  if (message.startsWith('diag:')) return recordYouTube('diag', message.slice(5));
  if (!message.startsWith('time:')) recordYouTube('ileti', message);
  if (message === 'ready') {
    if (now?.path !== 'youtube' || now.status !== 'loading') return;
    // Kapat → Çal: oynatıcı yeniden takıldı; kalınan yerden sürer.
    const { time } = store.getState().readerSong.progress;
    if (time > 1) youTubeSeek(time);
    youTubeCommand('play');
    return;
  }
  const [kind, a, b] = message.split(':');
  if (kind === 'state' && now?.path === 'youtube') {
    // 1 çalıyor, 2 duraklatıldı, 0 bitti, 3 yükleniyor (YT.PlayerState).
    if (a === '1') store.dispatch(setSongStatus('playing'));
    else if (a === '2' || a === '0') store.dispatch(setSongStatus('paused'));
  } else if (kind === 'time' && now?.path === 'youtube' && !area()?.backgroundStopped) {
    // Arka planda durdurulunca oynatıcı 0 bildirir; kalınan yer korunur.
    store.dispatch(setSongProgress({ time: Number(a) || 0, duration: Number(b) || (now.durationMs ?? 0) / 1000 }));
  } else if (kind === 'error') {
    // 101 / 150: sahibi gömmeye izin vermiyor; 2 / 5 / 100: video yok ya da oynatılamıyor.
    void skipUnplayable();
  }
}

/**
 * Oynatıcı videoyu çalamadı: sunucuya bildirilir, sunucu sıradaki adayı seçer
 * (herkes için). Yeni video gelirse oynatıcı onu yükler ve okur ▶'ye bastığı için
 * hazır olunca çalar; aday kalmadıysa alan "burada çalınamıyor" yedeğine döner.
 */
async function skipUnplayable() {
  const current = area();
  if (!current?.videoId || current.phase !== 'ready') return;
  const result = await reportUnplayableVideo(current.trackId, current.videoId);
  if (area()?.trackId !== current.trackId || area()?.videoId !== current.videoId) return; // bu arada değişti
  recordYouTube('atla', `${current.videoId} → ${result.status === 'matched' ? result.videoId : result.status}`);
  if (result.status === 'matched' && result.videoId !== current.videoId) {
    trackYouTubeArea({ action: 'skip', result: 'ok' });
    const playing = store.getState().readerSong.nowPlaying?.trackId === current.trackId;
    if (playing) store.dispatch(setSongStatus('loading'));
    // Yeni video baştan çalar (hazır olunca kalınan yere atlanmaz).
    store.dispatch(setSongProgress({ time: 0, duration: store.getState().readerSong.progress.duration }));
    patch({ videoId: result.videoId });
    return;
  }
  trackYouTubeArea({ action: 'skip', result: 'unplayable' });
  patch({ phase: 'unplayable' });
  store.dispatch(setNowPlaying(null));
}

export function setYouTubeSize(size: 'compact' | 'wide') {
  trackYouTubeArea({ action: size === 'wide' ? 'expand' : 'shrink' });
  patch({ size });
}

/** "Kapat": alan 60 pt satıra iner, oynatıcı sökülür, şarkı durur. */
export function closeYouTube() {
  trackYouTubeArea({ action: 'close' });
  patch({ size: 'closed', backgroundStopped: false });
  if (store.getState().readerSong.nowPlaying?.path === 'youtube') store.dispatch(setSongStatus('paused'));
}

/** Sırada / bulunamadı / hata satırındaki ×: alan tamamen kalkar. */
export function dismissYouTube() {
  store.dispatch(setYouTubeArea(null));
  if (store.getState().readerSong.nowPlaying?.path === 'youtube') store.dispatch(setNowPlaying(null));
}

/**
 * Uygulama arka plana geçti: YouTube kuralı gereği durur (iOS'ta arka plan ses
 * kipi açık olduğu için WebView kendiliğinden durmaz). Duraklatmak yerine video
 * bırakılır: kilit ekranında oynatıcı kalmaz. Kalınan saniye store'da durur,
 * dönüşte "Devam et" oradan sürer.
 */
export function pauseYouTubeForBackground() {
  const now = store.getState().readerSong.nowPlaying;
  if (now?.path !== 'youtube' || now.status !== 'playing') return;
  patch({ backgroundStopped: true });
  youTubeCommand('stop');
  store.dispatch(setSongStatus('paused'));
}
