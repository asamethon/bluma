// Gönderi oluşturma girdisinin doğrulanması. Saf: veritabanına bakmaz
// (hikâye/bölüm/gönderi varlığı services/createPost.js'te denetlenir).
import { BadRequest } from './cursor.js';

const BODY_MAX = 500;
const POLL_HOURS = new Set([24, 72, 168]); // tasarım: 1 gün · 3 gün · 1 hafta
const REPLY_POLICIES = new Set(['everyone', 'following', 'mentioned']);
const ID_RE = /^[A-Za-z0-9_-]{1,128}$/;
// Şarkı künyesi iTunes Search API'den; kapak yalnız Apple'ın görsel CDN'inden.
const ARTWORK_RE = /^https:\/\/[a-z0-9-]+\.mzstatic\.com\//;
const APPLE_MUSIC_RE = /^https:\/\/(music|itunes)\.apple\.com\//;

const fail = code => { throw new BadRequest(code); };
const isObject = value => value != null && typeof value === 'object' && !Array.isArray(value);
const str = (value, max) => (typeof value === 'string' && value.length <= max ? value : fail('bad_input'));
const id = value => (typeof value === 'string' && ID_RE.test(value) ? value : fail('bad_input'));
const optionalText = (value, max) => (value == null ? null : str(value, max).trim() || null);
const postRef = value => {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 ? n : fail('bad_input');
};

function media(input, mediaOrigin) {
  if (!['image', 'gif'].includes(input.kind) || !Array.isArray(input.items)) fail('bad_media');
  const max = input.kind === 'gif' ? 1 : 4;
  if (input.items.length < 1 || input.items.length > max) fail('bad_media');
  // Yalnız medya servisinin döndürdüğü adres: NSFW kapısından geçmiş demektir.
  const items = input.items.map(item => {
    if (!isObject(item) || typeof item.url !== 'string' || !item.url.startsWith(mediaOrigin)) fail('bad_media');
    const size = value => (Number.isInteger(value) && value > 0 && value <= 10_000 ? value : null);
    return { url: item.url, width: size(item.width), height: size(item.height), alt: optionalText(item.alt, 300) };
  });
  return { kind: input.kind, items };
}

function song(input) {
  if (!isObject(input) || !Number.isSafeInteger(input.trackId)) fail('bad_song');
  const artwork = str(input.artworkUrl ?? '', 500);
  const url = optionalText(input.appleMusicUrl, 500);
  if (!ARTWORK_RE.test(artwork) || (url && !APPLE_MUSIC_RE.test(url))) fail('bad_song');
  return {
    provider: 'itunes',
    trackId: input.trackId,
    title: str(input.title, 200).trim() || fail('bad_song'),
    artist: str(input.artist, 200).trim() || fail('bad_song'),
    artworkUrl: artwork,
    durationMs: Number.isInteger(input.durationMs) && input.durationMs > 0 ? input.durationMs : null,
    appleMusicUrl: url,
  };
}

function poll(input) {
  if (!isObject(input) || !Array.isArray(input.options)) fail('bad_poll');
  const options = input.options.map(option => str(option, 80).trim());
  if (options.length < 2 || options.length > 4 || options.some(option => !option)) fail('bad_poll');
  if (!POLL_HOURS.has(input.durationHours)) fail('bad_poll');
  return { options, durationHours: input.durationHours };
}

/**
 * Ek türleri tekildir (tasarım kuralı, onaylandı): görsel/GIF, şarkı, anket,
 * alıntı ve alıntılı paylaşımdan en fazla biri. Hikâye eki yalnız görsellerle
 * birleşebilir. Bölüm bağı her şeyle birleşir.
 */
export function parseNewPost(input, { mediaOrigin }) {
  if (!isObject(input)) fail('bad_input');
  const body = typeof input.body === 'string' ? input.body.trim() : '';
  if ([...body].length > BODY_MAX) fail('body_too_long');
  const post = {
    body,
    replyTo: input.replyTo == null ? null : postRef(input.replyTo),
    quotedPostId: input.quotedPostId == null ? null : postRef(input.quotedPostId),
    media: input.media == null ? null : media(isObject(input.media) ? input.media : fail('bad_media'), mediaOrigin),
    storyId: input.storyId == null ? null : id(input.storyId),
    quote: null,
    song: input.song == null ? null : song(input.song),
    poll: input.poll == null ? null : poll(input.poll),
    chapterLink: null,
    replyPolicy: input.replyPolicy == null ? 'everyone'
      : REPLY_POLICIES.has(input.replyPolicy) ? input.replyPolicy : fail('bad_input'),
  };
  if (input.quote != null) {
    if (!isObject(input.quote)) fail('bad_input');
    post.quote = { text: str(input.quote.text, BODY_MAX).trim() || fail('bad_input'), storyId: id(input.quote.storyId) };
  }
  if (input.chapterLink != null) {
    const link = isObject(input.chapterLink) ? input.chapterLink : fail('bad_input');
    post.chapterLink = { storyId: id(link.storyId), chapterId: id(link.chapterId),
      spoiler: link.spoiler === true, theory: link.theory === true };
  }

  const exclusive = [post.media, post.song, post.poll, post.quote, post.quotedPostId].filter(Boolean);
  if (exclusive.length > 1) fail('attachments_exclusive');
  if (post.storyId && exclusive.length && post.media?.kind !== 'image') fail('attachments_exclusive');
  if (post.poll && !body) fail('poll_needs_question');
  if (!body && !exclusive.length && !post.storyId) fail('empty_post');

  if (post.replyTo) {
    // Yanıt: metin ve görsel/GIF. Bölüm bağı ve yanıt izni ana gönderiden miras.
    if (post.song || post.poll || post.quote || post.quotedPostId || post.storyId || post.chapterLink) {
      fail('reply_attachment');
    }
  }
  return post;
}
