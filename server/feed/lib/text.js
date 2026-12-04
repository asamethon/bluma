// Gönderi metninden etiket ve bahsetme çıkarımı. Saf fonksiyonlar.

const TAG_RE = /(^|[^\p{L}\p{N}_#])#([\p{L}\p{N}_]{1,50})/gu;
const MENTION_RE = /(^|[^\p{L}\p{N}_@.])@([A-Za-z0-9_.]{1,30})/gu;
const MAX_TAGS = 10;
const MAX_MENTIONS = 10;

/** Etiket normalleştirme: Türkçe küçük harf (I → ı, İ → i), # olmadan. */
export function normalizeTag(raw) {
  const tag = String(raw ?? '').trim().replace(/^#/, '').toLocaleLowerCase('tr');
  return /^[\p{L}\p{N}_]{1,50}$/u.test(tag) ? tag : null;
}

/** Metindeki #etiketler, sırası korunarak tekil, en fazla MAX_TAGS. Yalnız rakamdan oluşan etiket sayılmaz. */
export function extractTags(body) {
  const tags = [];
  for (const match of String(body ?? '').matchAll(TAG_RE)) {
    const tag = normalizeTag(match[2]);
    if (tag && !/^\d+$/.test(tag) && !tags.includes(tag)) tags.push(tag);
    if (tags.length === MAX_TAGS) break;
  }
  return tags;
}

/** Metindeki @kullanıcıadları, küçük harfle, tekil, en fazla MAX_MENTIONS. */
export function extractMentions(body) {
  const names = [];
  for (const match of String(body ?? '').matchAll(MENTION_RE)) {
    const name = match[2].replace(/\.+$/, '').toLowerCase();
    if (name && !names.includes(name)) names.push(name);
    if (names.length === MAX_MENTIONS) break;
  }
  return names;
}
