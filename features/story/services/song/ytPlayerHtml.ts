// public/yt-player.html'in birebir kopyası (eşitliği __tests__/youtubePlayback.test.ts denetler).
// Uygulama bu kopyayı Bluma alanını `baseUrl` vererek yükler: YouTube referer'ı
// Bluma görür, sayfa da OTA ile güncellenir. Hosting'deki kopya yedektir.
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
// Bluma okuyucusunun YouTube müzik alanı (v4 Faz 3). Uygulama bu sayfanın kendi
// paketindeki kopyasını Bluma alanını baseUrl vererek yükler (YouTube referer'sız
// gömmeyi reddeder; sayfa uygulamayla birlikte OTA ile güncellenir). Hosting'deki
// kopya yedek ve tanı karşılaştırması içindir. Otomatik oynatma yok: okur ▶'ye
// basınca uygulama window.bluma.play() çağırır; oynatıcı hazır değilse istek
// kuyrukta bekler. İletiler: ready, state:<n>, time:<sn>:<süre>, error:<kod>, diag:<json>.
(function () {
  var id = new URLSearchParams(location.search).get('v') || '';
  var player = null;
  var ready = false;
  var wantPlay = false;
  var pendingSeek = null;
  var stopped = false;
  var ticker = null;
  // Köprü belgenin başında henüz kurulmamış olabilir: her iletide yeniden bakılır.
  function send(message) { var native = window.ReactNativeWebView; if (native) native.postMessage(message); }
  function tick() {
    if (!ready) return;
    send('time:' + Math.floor(player.getCurrentTime()) + ':' + Math.round(player.getDuration() || 0));
  }
  function box(element) {
    if (!element) return null;
    var r = element.getBoundingClientRect();
    var s = getComputedStyle(element);
    return { tag: element.tagName, w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.left),
      y: Math.round(r.top), display: s.display, visibility: s.visibility, opacity: s.opacity };
  }
  // Tanı: iframe'in boyu ve görünürlüğü, ortadaki öğe (üstte katman var mı), oynatıcı
  // durumu. iframe başka kökenden olduğu için içindeki <video> buradan okunamaz.
  function diag(reason) {
    var center = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    var data = ready && player.getVideoData ? player.getVideoData() : null;
    send('diag:' + JSON.stringify({
      reason: reason, href: location.href, view: innerWidth + 'x' + innerHeight, dpr: devicePixelRatio,
      hidden: document.hidden, frame: box(document.getElementById('p')),
      center: center ? center.tagName + (center.id ? '#' + center.id : '') : null,
      ready: ready, wantPlay: wantPlay, stopped: stopped, state: ready ? player.getPlayerState() : null,
      quality: ready ? player.getPlaybackQuality() : null,
      levels: ready ? player.getAvailableQualityLevels() : null,
      loaded: ready ? player.getVideoLoadedFraction() : null,
      video: data ? { id: data.video_id, title: data.title } : null, ua: navigator.userAgent
    }));
  }
  function start() {
    var at = pendingSeek;
    pendingSeek = null;
    // stopVideo'dan sonra seekTo tutmuyor: video kalınan saniyeden yeniden yüklenir.
    if (stopped) { stopped = false; player.loadVideoById({ videoId: id, startSeconds: at || 0 }); return; }
    if (at !== null) player.seekTo(at, true);
    player.playVideo();
  }
  window.bluma = {
    play: function () { wantPlay = true; if (ready) start(); },
    pause: function () { wantPlay = false; if (ready) player.pauseVideo(); },
    // Arka plana geçişte: video tamamen bırakılır, kilit ekranında oynatıcı kalmaz.
    stop: function () { wantPlay = false; if (ready) { player.stopVideo(); stopped = true; } },
    seek: function (s) { if (ready && !stopped) player.seekTo(s, true); else pendingSeek = s; },
    diag: function () { diag('istek'); }
  };
  if (!/^[A-Za-z0-9_-]{11}$/.test(id)) { send('error:2'); return; }
  window.onYouTubeIframeAPIReady = function () {
    player = new YT.Player('p', {
      width: '100%', height: '100%', videoId: id,
      playerVars: { playsinline: 1, rel: 0 },
      events: {
        onReady: function () {
          ready = true;
          send('ready');
          diag('ready');
          if (wantPlay) start();
        },
        onError: function (event) { send('error:' + event.data); diag('error'); },
        onStateChange: function (event) {
          send('state:' + event.data);
          clearInterval(ticker);
          if (event.data === 1) { tick(); ticker = setInterval(tick, 1000); diag('playing'); } else tick();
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
