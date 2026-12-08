/**
 * Alandaki WebView oynatıcısına komut kanalı. Oynatıcı tek: alan onu takınca
 * kaydeder, sökülünce bırakır. Komutlar `public/yt-player.html`'deki
 * `window.bluma` işlevlerini çağırır; oynatıcı hazır değilse sayfa `play` ve
 * `seek`'i kuyrukta tutar.
 */
import { isInternalBuild } from '@/features/devtools/utils/internalBuild';

/**
 * Oynatıcının WebView ayarları; hata ayıklama paneli de aynı değerleri gösterir.
 * `webviewDebuggingEnabled`: iç build'de Safari → Geliştir menüsünden incelenebilir.
 */
export const YOUTUBE_WEBVIEW_SETTINGS = {
  allowsInlineMediaPlayback: true,
  mediaPlaybackRequiresUserAction: false,
  allowsFullscreenVideo: false,
  webviewDebuggingEnabled: isInternalBuild,
} as const;

type Injectable = { injectJavaScript: (script: string) => void };

let player: Injectable | null = null;

export function attachYouTubePlayer(next: Injectable | null) {
  player = next;
}

export function youTubeCommand(command: 'play' | 'pause' | 'stop' | 'diag') {
  player?.injectJavaScript(`window.bluma && window.bluma.${command}(); true;`);
}

/** Kapatıp yeniden açınca ya da arka plandan dönünce kalınan saniyeden sürdürmek için. */
export function youTubeSeek(seconds: number) {
  player?.injectJavaScript(`window.bluma && window.bluma.seek(${Math.max(0, Math.floor(seconds))}); true;`);
}

export const hasYouTubePlayer = () => player !== null;
