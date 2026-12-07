// public/yt-player.html'in birebir kopyası (eşitliği __tests__/youtubePlayer.test.ts denetler).
// Sayfa Hosting'den açılır; Hosting'de yoksa (deploy öncesi, yerel deneme) aynı HTML
// Bluma alanı `baseUrl` verilerek yüklenir: YouTube referer'ı yine Bluma görür.
export const YT_PLAYER_ORIGIN = 'https://bluma-dc10e.web.app';

export const ytPlayerUrl = (videoId: string) => `${YT_PLAYER_ORIGIN}/yt-player.html?v=${encodeURIComponent(videoId)}`;

export const YT_PLAYER_HTML = String.raw`<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<meta name="robots" content="noindex">
<title>Bluma oynatıcı</title>
<style>html,body,#p{margin:0;width:100%;height:100%;background:#000;overflow:hidden}</style>
</head>
<body>
<div id="p"></div>
<script>
// Bluma okuyucusunun YouTube müzik alanı (v4 Faz 3, PR 3.8). Uygulama bu sayfayı
// WebView'da ?v=<videoId> ile açar; YouTube referer'sız gömmeyi reddettiği için
// sayfa Bluma alanından sunulur. Otomatik oynatma yok: uygulama okurun dokunuşundan
// sonra window.bluma.play() çağırır. İletiler: ready, state:<n>, time:<sn>:<süre>, error:<kod>.
(function () {
  var id = new URLSearchParams(location.search).get('v') || '';
  var native = window.ReactNativeWebView;
  var player = null;
  var ticker = null;
  function send(message) { if (native) native.postMessage(message); }
  function tick() {
    if (!player || !player.getCurrentTime) return;
    send('time:' + Math.floor(player.getCurrentTime()) + ':' + Math.round(player.getDuration() || 0));
  }
  window.bluma = {
    play: function () { if (player && player.playVideo) player.playVideo(); },
    pause: function () { if (player && player.pauseVideo) player.pauseVideo(); },
    seek: function (s) { if (player && player.seekTo) player.seekTo(s, true); }
  };
  if (!/^[A-Za-z0-9_-]{11}$/.test(id)) { send('error:2'); return; }
  window.onYouTubeIframeAPIReady = function () {
    player = new YT.Player('p', {
      width: '100%', height: '100%', videoId: id,
      playerVars: { playsinline: 1, rel: 0 },
      events: {
        onReady: function () { send('ready'); },
        onError: function (event) { send('error:' + event.data); },
        onStateChange: function (event) {
          send('state:' + event.data);
          clearInterval(ticker);
          if (event.data === 1) { tick(); ticker = setInterval(tick, 1000); } else tick();
        }
      }
    });
  };
  var script = document.createElement('script');
  script.src = 'https://www.youtube.com/iframe_api';
  document.head.appendChild(script);
})();
</script>
</body>
</html>
`;
