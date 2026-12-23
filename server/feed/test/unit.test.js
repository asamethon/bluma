// Saf mantık: doğrulama, etiket/bahsetme, sıralama formülü, imleç, olay farkı.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { decodeCursor, encodeCursor } from '../lib/cursor.js';
import { EVENT_WEIGHT, forYouScore } from '../lib/ranking.js';
import { chapterPosition } from '../lib/serialize.js';
import { extractMentions, extractTags, normalizeTag } from '../lib/text.js';
import { parseNewPost } from '../lib/validate.js';
import { diffStory } from '../sync/events.js';

const opts = { mediaOrigin: 'https://media.test/' };
const parse = input => parseNewPost(input, opts);
const code = fn => { try { fn(); return null; } catch (error) { return error.code; } };
const image = (n = 1) => ({ kind: 'image', items: Array.from({ length: n }, (_, i) => ({ url: `https://media.test/${i}.jpg` })) });
const song = { trackId: 1, title: 'Gece Treni', artist: 'Kuzey Sesi', artworkUrl: 'https://is1-ssl.mzstatic.com/a.jpg' };

describe('parseNewPost', () => {
  it('500 karakter sınırı kod noktası sayar', () => {
    assert.equal(parse({ body: 'ğ'.repeat(500) }).body.length, 500);
    assert.equal(code(() => parse({ body: 'a'.repeat(501) })), 'body_too_long');
  });
  it('boş gönderi reddedilir, yalnız ek yeter', () => {
    assert.equal(code(() => parse({ body: '   ' })), 'empty_post');
    assert.ok(parse({ media: image() }));
  });
  it('ek türleri tekil; hikâye eki yalnız görselle birleşir', () => {
    assert.equal(code(() => parse({ body: 'x', media: image(), song })), 'attachments_exclusive');
    assert.equal(code(() => parse({ body: 'x', poll: { options: ['a', 'b'], durationHours: 24 }, media: image() })),
      'attachments_exclusive');
    assert.ok(parse({ body: 'x', media: image(2), storyId: 's1' }));
    assert.equal(code(() => parse({ body: 'x', song, storyId: 's1' })), 'attachments_exclusive');
    assert.ok(parse({ body: 'x', poll: { options: ['a', 'b'], durationHours: 72 },
      chapterLink: { storyId: 's', chapterId: 'c' } }));
  });
  it('görsel 1-4, GIF tek; yalnız medya servisinin adresi', () => {
    assert.equal(code(() => parse({ media: image(5) })), 'bad_media');
    assert.equal(code(() => parse({ media: { kind: 'gif', items: image(2).items } })), 'bad_media');
    assert.equal(code(() => parse({ media: { kind: 'image', items: [{ url: 'https://evil.test/a.jpg' }] } })), 'bad_media');
  });
  it('anket: 2-4 seçenek, 1 gün / 3 gün / 1 hafta, soru şart', () => {
    assert.equal(code(() => parse({ body: 'q', poll: { options: ['a'], durationHours: 24 } })), 'bad_poll');
    assert.equal(code(() => parse({ body: 'q', poll: { options: ['a', 'b'], durationHours: 48 } })), 'bad_poll');
    assert.equal(code(() => parse({ poll: { options: ['a', 'b'], durationHours: 24 } })), 'poll_needs_question');
  });
  it('şarkı kapağı yalnız Apple CDN', () => {
    assert.equal(code(() => parse({ song: { ...song, artworkUrl: 'https://evil.test/a.jpg' } })), 'bad_song');
  });
  it('yanıtta yalnız metin ve görsel', () => {
    assert.ok(parse({ body: 'x', replyTo: 5, media: image() }));
    assert.equal(code(() => parse({ body: 'x', replyTo: 5, song })), 'reply_attachment');
    assert.equal(code(() => parse({ body: 'x', replyTo: 5, chapterLink: { storyId: 's', chapterId: 'c' } })),
      'reply_attachment');
  });
});

describe('etiket ve bahsetme', () => {
  it('Türkçe küçük harf, tekil, yalnız rakam sayılmaz', () => {
    assert.deepEqual(extractTags('#SonTren #sontren #IŞIK #2026 metin#yok #Adanın_Defteri'),
      ['sontren', 'ışık', 'adanın_defteri']);
    assert.equal(normalizeTag('#İstanbul'), 'istanbul');
  });
  it('bahsetmeler e-postayı yakalamaz', () => {
    assert.deepEqual(extractMentions('@Ece selam ali@mail.com @deniz_dalga. @ece'), ['ece', 'deniz_dalga']);
  });
});

describe('sıralama', () => {
  it('plan formülü: (b + 2y + p + 1) / (yaş + 2)^1.5', () => {
    assert.equal(forYouScore({ likes: 0, replies: 0, reposts: 0 }, 0), 1 / 2 ** 1.5);
    assert.ok(forYouScore({ likes: 10, replies: 2, reposts: 1 }, 10) > forYouScore({ likes: 0, replies: 0, reposts: 0 }, 0));
    assert.ok(forYouScore({ likes: 3, replies: 0, reposts: 0 }, 48) < forYouScore({ likes: 0, replies: 0, reposts: 0 }, 1));
  });
  it('olay kartı EVENT_WEIGHT ile çarpılır: aynı yaşta etkileşimsiz gönderi üstte', () => {
    const quiet = { likes: 0, replies: 0, reposts: 0 };
    assert.equal(EVENT_WEIGHT, 0.25);
    for (const age of [0, 1, 71, 700]) {
      assert.equal(forYouScore({ ...quiet, kind: 'event' }, age), forYouScore(quiet, age) * EVENT_WEIGHT);
    }
  });
  it('imleç gidiş-dönüş, bozuğu 400', () => {
    assert.deepEqual(decodeCursor(encodeCursor({ s: 0.1 + 0.2, id: 7 }), { s: 'number', id: 'number' }), { s: 0.1 + 0.2, id: 7 });
    assert.equal(code(() => decodeCursor('bozuk!', { id: 'number' })), 'bad_cursor');
    assert.equal(code(() => decodeCursor(encodeCursor({ id: '7' }), { id: 'number' })), 'bad_cursor');
  });
  it('bölüm sırası yalnız liste güvenilirse', () => {
    assert.equal(chapterPosition(['a', 'b', 'c'], 3, 'c'), 3);
    assert.equal(chapterPosition(['a', 'b'], 3, 'b'), null);
  });
});

describe('olay kartı farkı', () => {
  const row = extra => ({ id: 's1', author_id: 'u', chapters_count: 2, chapter_ids: ['a', 'b'], is_completed: false,
    is_hidden: false, ...extra });
  it('yayına giren hikâye: new_story', () => {
    assert.deepEqual(diffStory(null, row()).map(e => e.type), ['new_story']);
    assert.deepEqual(diffStory(row({ is_hidden: true }), row()).map(e => e.type), ['new_story']);
    assert.deepEqual(diffStory(null, row({ is_hidden: true })), []);
  });
  it('yeni bölüm en son bölümün kalıcı kimliğiyle; tamamlanma ayrı olay', () => {
    const events = diffStory(row(), row({ chapters_count: 3, chapter_ids: ['a', 'b', 'c'], is_completed: true }));
    assert.deepEqual(events.map(e => [e.type, e.key]),
      [['new_chapter', 'new_chapter:s1:c'], ['story_completed', 'story_completed:s1']]);
  });
  it('eski istemci (kimliksiz): sıra numarasıyla tekilleşir; sayaç değişimi olay değil', () => {
    assert.equal(diffStory(row({ chapter_ids: [] }), row({ chapters_count: 3, chapter_ids: [] }))[0].key, 'new_chapter:s1:#3');
    assert.deepEqual(diffStory(row(), row({ views_count: 99 })), []);
  });
});

describe('emülatör token doğrulayıcı (yalnız yerel)', async () => {
  const { createEmulatorClaimsVerifier } = await import('../auth.js');
  const jwt = payload => `${Buffer.from('{"alg":"none"}').toString('base64url')}.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.`;
  const req = token => ({ headers: { authorization: `Bearer ${token}` } });
  const now = 1_800_000_000_000;
  const verify = createEmulatorClaimsVerifier('demo-bluma-local', () => now);
  const good = { sub: 'u1', aud: 'demo-bluma-local', iss: 'https://securetoken.google.com/demo-bluma-local', exp: now / 1000 + 60 };

  it('canlı proje kimliğiyle hiç kurulmaz', () => {
    assert.throws(() => createEmulatorClaimsVerifier('bluma-dc10e'));
  });
  it('proje, yayıncı ve süre denetlenir', async () => {
    assert.equal((await verify(req(jwt(good))))?.sub, 'u1');
    assert.equal(await verify(req(jwt({ ...good, aud: 'bluma-dc10e' }))), null);
    assert.equal(await verify(req(jwt({ ...good, iss: 'https://securetoken.google.com/bluma-dc10e' }))), null);
    assert.equal(await verify(req(jwt({ ...good, exp: now / 1000 - 1 }))), null);
    assert.equal(await verify(req('bozuk')), null);
    assert.equal(await verify({ headers: {} }), null);
  });
});
