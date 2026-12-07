import { YT_PLAYER_HTML } from '@/features/story/services/song/ytPlayerHtml';

/**
 * yt-player.html'in betiği gerçek tarayıcı yerine sahte bir pencerede çalışır:
 * YT.Player ve WebView köprüsü taklit edilir. Cihazda ilk ▶'nin sessiz kalması
 * (play, oynatıcı hazır olmadan gidiyordu) ve geç kurulan köprü burada sınanır.
 */
type Events = { onReady: () => void; onStateChange: (event: { data: number }) => void };

function loadPage() {
  const vm = jest.requireActual('node:vm');
  const script = YT_PLAYER_HTML.slice(YT_PLAYER_HTML.indexOf('<script>') + 8, YT_PLAYER_HTML.indexOf('</script>'));
  const calls: unknown[][] = [];
  const messages: string[] = [];
  let events: Events | null = null;
  const element = {
    tagName: 'IFRAME', id: 'p',
    getBoundingClientRect: () => ({ width: 200, height: 200, left: 0, top: 0 }),
  };
  const player = new Proxy({}, {
    get: (_target, name: string) => (...args: unknown[]) => {
      calls.push([name, ...args]);
      return name === 'getAvailableQualityLevels' ? [] : 0;
    },
  });
  const window: Record<string, unknown> = {
    location: { search: '?v=dQw4w9WgXcQ', href: 'https://bluma-dc10e.web.app/yt-player.html?v=dQw4w9WgXcQ' },
    URLSearchParams, setInterval: () => 0, clearInterval: () => undefined, JSON, Math,
    innerWidth: 200, innerHeight: 200, devicePixelRatio: 3, navigator: { userAgent: 'test' },
    getComputedStyle: () => ({ display: 'inline', visibility: 'visible', opacity: '1' }),
    document: {
      hidden: false, head: { appendChild: () => undefined }, createElement: () => ({}),
      getElementById: () => element, elementFromPoint: () => element,
    },
    YT: {
      Player: function Player(_id: string, options: { events: Events }) {
        events = options.events;
        return player;
      },
    },
  };
  window.window = window;
  vm.runInNewContext(script, window);
  const bluma = window.bluma as Record<string, (...args: unknown[]) => void>;
  return {
    bluma,
    calls,
    messages,
    // Köprü sayfa açıldıktan SONRA kurulur (react-native-webview'ın sırası garanti değil).
    connect: () => { window.ReactNativeWebView = { postMessage: (message: string) => messages.push(message) }; },
    apiReady: () => (window.onYouTubeIframeAPIReady as () => void)(),
    ready: () => events?.onReady(),
    names: () => calls.map(call => call[0]),
  };
}

describe('yt-player.html betiği', () => {
  it('hazır olmadan gelen play kuyrukta bekler, onReady gelince bir kez çalar', () => {
    const page = loadPage();
    page.connect();
    page.apiReady();
    page.bluma.play();
    expect(page.names()).not.toContain('playVideo');
    page.ready();
    expect(page.names().filter(name => name === 'playVideo')).toHaveLength(1);
    expect(page.messages[0]).toBe('ready');
  });

  it('köprü betik başladıktan sonra kurulsa da iletiler ulaşır', () => {
    const page = loadPage();
    page.apiReady();
    page.connect();
    page.ready();
    expect(page.messages).toContain('ready');
    expect(page.messages.some(message => message.startsWith('diag:'))).toBe(true);
  });

  it('play istenmediyse hazır olunca çalmaz', () => {
    const page = loadPage();
    page.connect();
    page.apiReady();
    page.ready();
    expect(page.names()).not.toContain('playVideo');
  });

  it('stop sonrası seek + play videoyu kalınan saniyeden yeniden yükler', () => {
    const page = loadPage();
    page.connect();
    page.apiReady();
    page.ready();
    page.bluma.stop();
    page.bluma.seek(42);
    page.bluma.play();
    expect(page.calls).toContainEqual(['stopVideo']);
    expect(page.calls).toContainEqual(['loadVideoById', { videoId: 'dQw4w9WgXcQ', startSeconds: 42 }]);
    expect(page.names()).not.toContain('seekTo');
  });

  it('tanı iframe boyunu ve durumu bildirir', () => {
    const page = loadPage();
    page.connect();
    page.apiReady();
    page.ready();
    page.bluma.diag();
    const diag = JSON.parse(page.messages.at(-1)!.slice(5));
    expect(diag).toMatchObject({ reason: 'istek', frame: { tag: 'IFRAME', w: 200, h: 200, visibility: 'visible' }, ready: true });
  });
});
