/**
 * Sistemden gelen bağlantıyı (bluma://story/a, https://alan/story/a,
 * exp://host/--/story/a ya da zaten /story/a) uygulama içi yola çevirir.
 * Tanınmayan biçimde null döner (karar verilmez, bağlantı olduğu gibi geçer).
 */
export function systemPathHref(url: string): string | null {
  if (url.startsWith('/')) return url;
  const match = /^([a-z][a-z0-9+.-]*):\/\/([^/?#]*)(.*)$/i.exec(url);
  if (!match) return null;
  const [, scheme, host, rest] = match;
  const expoPrefix = rest.indexOf('/--/');
  if (expoPrefix >= 0) return rest.slice(expoPrefix + 3);
  if (/^https?$/i.test(scheme) || /^exps?$/i.test(scheme)) return rest.startsWith('/') ? rest : `/${rest}`;
  // Özel şemada (bluma://story/a) "host" yolun ilk bölümüdür.
  const path = `/${host}${rest}`;
  return path.startsWith('//') ? path.slice(1) : path;
}
