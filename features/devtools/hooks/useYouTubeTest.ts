import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type WebView from 'react-native-webview';

/** Deneme videosu (gömülebilir, reklamlı olabilir). Gerçek eşleşme sunucudan gelir (PR 3.8). */
export const TEST_VIDEO_ID = 'dQw4w9WgXcQ';

/**
 * PR 3.8'deki `public/yt-player.html`'in özü. Referer'sız gömme 152/153 hatası
 * verdiği için sayfa Bluma alanını `baseUrl` alarak yüklenir.
 */
export const YOUTUBE_TEST_HTML = `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body,#p{margin:0;height:100%;width:100%;background:#000;overflow:hidden}</style></head>
<body><div id="p"></div><script src="https://www.youtube.com/iframe_api"></script><script>
var player;
function send(m){window.ReactNativeWebView.postMessage(m)}
function onYouTubeIframeAPIReady(){player=new YT.Player('p',{width:'100%',height:'100%',videoId:'${TEST_VIDEO_ID}',
playerVars:{playsinline:1,rel:0},events:{onReady:function(){send('ready')},
onStateChange:function(e){send('state:'+e.data)},onError:function(e){send('error:'+e.data)}}})}
</script></body></html>`;

const STATES: Record<string, string> = {
  '-1': 'başlamadı', '0': 'bitti', '1': 'çalıyor', '2': 'duraklatıldı', '3': 'yükleniyor', '5': 'hazır',
};

/**
 * YouTube gömülü oynatıcı denemesi: ambiyans ve Apple Music ile birlikte çalıyor
 * mu, arka plana geçince duruyor mu (YouTube kuralı; iOS'ta arka plan ses kipi
 * açık olduğu için WebView kendiliğinden durmaz).
 */
export function useYouTubeTest() {
  const webViewRef = useRef<WebView>(null);
  const [status, setStatus] = useState('yükleniyor');
  const [pausedByBackground, setPausedByBackground] = useState(false);

  // Dış sistem: uygulama ön plan/arka plan geçişi.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'background') return;
      webViewRef.current?.injectJavaScript('player && player.pauseVideo && player.pauseVideo(); true;');
      setPausedByBackground(true);
    });
    return () => subscription.remove();
  }, []);

  const onMessage = (message: string) => {
    if (message === 'ready') setStatus('hazır');
    else if (message.startsWith('state:')) setStatus(STATES[message.slice(6)] ?? message);
    else setStatus(`hata ${message.slice(6)}`);
  };

  const resume = () => {
    webViewRef.current?.injectJavaScript('player && player.playVideo && player.playVideo(); true;');
    setPausedByBackground(false);
  };

  return { webViewRef, status, pausedByBackground, onMessage, resume };
}
