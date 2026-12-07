/**
 * Alandaki WebView oynatıcısına komut kanalı. Oynatıcı tek: alan onu takınca
 * kaydeder, sökülünce bırakır. Komutlar `public/yt-player.html`'deki
 * `window.bluma` işlevlerini çağırır.
 */
type Injectable = { injectJavaScript: (script: string) => void };

let player: Injectable | null = null;

export function attachYouTubePlayer(next: Injectable | null) {
  player = next;
}

export function youTubeCommand(command: 'play' | 'pause') {
  player?.injectJavaScript(`window.bluma && window.bluma.${command}(); true;`);
}

/** Kapatıp yeniden açınca kalınan saniyeden sürdürmek için. */
export function youTubeSeek(seconds: number) {
  player?.injectJavaScript(`window.bluma && window.bluma.seek(${Math.max(0, Math.floor(seconds))}); true;`);
}
