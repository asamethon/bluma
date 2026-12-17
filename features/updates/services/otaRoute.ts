type Params = Record<string, string | string[] | undefined>;

/**
 * Yazı/giriş alanı olan ekranlar: arka plandan dönüşte burada reload yapılmaz,
 * yarım metin (yorum, mesaj, gönderi, bölüm) kaybolmasın. Güncelleme yine iner,
 * sonraki soğuk açılışta ya da bu ekranlardan çıkıldıktan sonraki dönüşte uygulanır.
 */
const TEXT_ENTRY_ROUTES: RegExp[] = [
  /^\/write$/,
  /^\/story\/(compose|edit)\//,
  /^\/story\/(new|import)$/,
  /^\/story\/[^/]+\/comments$/,
  /^\/post\//,
  /^\/questions\/[^/]+\/answer$/,
  /^\/(conversation|messages|premiere)\//,
  /^\/profile\/(edit|change-password)$/,
  /^\/(signin|signup|onboarding)$/,
];

export function isTextEntryRoute(pathname: string): boolean {
  return TEXT_ENTRY_ROUTES.some(pattern => pattern.test(pathname));
}

/** Okuyucu rotası: /story/<id> (bilgi, yorum vb. alt sayfalar değil). */
const READER = /^\/story\/[^/]+$/;
/** Okuyucuda konumu sabitleyen parametreler; girişli okurda kayıtlı ilerleme bunların yerine geçer. */
const READER_POSITION_PARAMS = new Set(['chapter', 'paragraph', 'commentId']);

/**
 * Reload sonrası dönülecek adres. Yoldaki dinamik parçalar (ör. `id`) sorguya
 * tekrar yazılmaz. Okuyucuda girişli kullanıcı için bölüm/paragraf parametreleri
 * atılır: okuyucu parametresiz açılınca kayıtlı ilerlemeyi (bölüm + kaydırma oranı,
 * readingProgress) kendisi yükler, böylece son okunan yere döner. Misafirde
 * ilerleme kaydı olmadığı için parametreler korunur.
 */
export function buildRestoreHref(pathname: string, params: Params, signedIn: boolean): string | null {
  if (!pathname || pathname === '/') return null;
  const segments = new Set(pathname.split('/').filter(Boolean).map(decodeURIComponent));
  const dropPosition = signedIn && READER.test(pathname);
  const query = Object.entries(params)
    .filter(([key, value]) => typeof value === 'string' && !segments.has(value)
      && !(dropPosition && READER_POSITION_PARAMS.has(key)))
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value as string)}`);
  return query.length ? `${pathname}?${query.join('&')}` : pathname;
}

/** Ekranda olan rota; navigasyon kancası günceller, reload öncesi okunur. */
const current = { pathname: '', params: {} as Params };

export function rememberRoute(pathname: string, params: Params) {
  current.pathname = pathname;
  current.params = params;
}

export function currentRoute() {
  return current;
}
