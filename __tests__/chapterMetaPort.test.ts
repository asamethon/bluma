import {
  announcementRecipients, MAX_READER_RECIPIENTS, MIN_READER_VIEWS,
} from '@/features/notifications/utils/announcementRecipients';
import { chapterMetadata, chapterPublication } from '@/features/story/services/chapterMetadata';
import type { StudioChapter } from '@/features/story/utils/chapterContent';
import { chapterIdentityFields } from '@/features/story/utils/chapterIdentity';
import { readingMinutes, wordCount } from '@/features/story/utils/textStats';

// Planlı yayını sunucu yapar (server/feed/services/scheduledPublish.js) ve hikâye
// üstverisini istemcinin hesaplarının JS kopyasıyla yazar (server/feed/lib/chapterMeta.js).
// İki taraf aynı girdide farklı sonuç verirse okuyucu yanlış başlık/süre/kimlik görürdü.
jest.mock('@/i18n', () => ({ __esModule: true, default: { t: (key: string) => key } }));

const TURKISH = 'Şehrin ışıkları söndüğünde İpek pencereyi araladı.\n\nRüzgâr, _yıllardır_ kimsenin açmadığı '
  + 'çekmeceden sararmış bir mektup getirdi! "Öğle" vakti; ILIK İÇECEK — ığdır, Çağrı.';
const MEDIA = 'Önce bir sessizlik.\n\n[[img:https://blumaimg.d4tecompany.com/i/a.webp]]\n\nSonra tren.'
  + '\n\n[[img:https://x/y.webp#v=mp4]]\n\n  son satır  ';
const BLANKS = '\n\n\n   \n\nBoş satırlar   arasında\tsekme ve\n\n\nçok   boşluk.\n\n';

const chapter = (id: string, title: string, content: string): StudioChapter => ({ id, title, content });
const long = (n: number) => Array.from({ length: n }, (_, i) =>
  chapter(`c${i + 1}`, `${i + 1}. Bölüm: Üçüncü Durak`, `${TURKISH}\n\n${'kelime '.repeat(i * 37)}`.trim()));

const CASES: Record<string, StudioChapter[]> = {
  'tek bölüm, §§ yok': [chapter('a', 'Başlangıç', TURKISH)],
  'boş satırlar': [chapter('a', 'Boşluk', BLANKS), chapter('b', '', '')],
  'medya token': [chapter('x1', 'Görsel', MEDIA), chapter('x2', 'İki', TURKISH)],
  'aynı metinli iki bölüm': [chapter('d1', 'Bir', 'aynı'), chapter('d2', 'İki', 'aynı')],
  '50 bölüm': long(50),
};

const STORIES = [
  { isPublished: true, chaptersCount: 3, lastNotifiedChapterCount: 3 },
  { isPublished: true, chaptersCount: 3, lastNotifiedChapterCount: 5 },
  { isPublished: true, chaptersCount: 0 },
  { isPublished: false, chaptersCount: 2 },
];

/**
 * Sunucu modülünü ayrı bir node sürecinde çalıştırır. Girdi stdin'den gider:
 * argv'den geçen tek argüman Linux'ta 128 KB ile sınırlı (MAX_ARG_STRLEN) ve
 * 50 bölümlük girdi bunu aşınca CI E2BIG ile düşüyordu (macOS'ta sınır yok).
 * Betik girdiyi `input` adıyla okur.
 */
function runNode(script: string, input: unknown) {
  const { execFileSync } = jest.requireActual('node:child_process');
  const prelude = "const input = JSON.parse(require('node:fs').readFileSync(0, 'utf8'));\n";
  return JSON.parse(execFileSync(process.execPath, ['-e', prelude + script],
    { encoding: 'utf8', input: JSON.stringify(input), maxBuffer: 16 * 1024 * 1024 }));
}

function runPort(input: unknown) {
  const port = `${process.cwd()}/server/feed/lib/chapterMeta.js`;
  const script = `import(${JSON.stringify(port)}).then(m => {
    const { cases, stories, texts } = input;
    const out = {};
    for (const [name, chapters] of Object.entries(cases)) {
      out[name] = { meta: m.chapterMetadata(chapters), identity: m.chapterIdentityFields(chapters),
        publication: stories.map(story => m.chapterPublication(story, chapters.length)) };
    }
    out.texts = texts.map(text => [m.wordCount(text), m.readingMinutes(text)]);
    console.log(JSON.stringify(out));
  });`;
  return runNode(script, input);
}

it('server/feed/lib/chapterMeta.js istemciyle aynı üstveriyi, kimliği ve duyuru sayısını verir', () => {
  const texts = [TURKISH, MEDIA, BLANKS, '', '   ', 'kelime '.repeat(401)];
  const output = runPort({ cases: CASES, stories: STORIES, texts });
  for (const [name, chapters] of Object.entries(CASES)) {
    // undefined JSON'da düşer: istemci tarafı da aynı yoldan geçirilir.
    const expected = JSON.parse(JSON.stringify({
      meta: chapterMetadata(chapters),
      identity: chapterIdentityFields(chapters),
      publication: STORIES.map(story => chapterPublication(story, chapters.length)),
    }));
    expect({ name, ...output[name] }).toEqual({ name, ...expected });
  }
  expect(output.texts).toEqual(texts.map(text => [wordCount(text), readingMinutes(text)]));
  expect(output['50 bölüm'].meta.chaptersCount).toBe(50);
  expect(output['tek bölüm, §§ yok'].meta.isBook).toBe(false);
});

it('server/feed/services/chapterAnnounce.js istemcinin duyuru alıcılarıyla aynı', () => {
  const port = `${process.cwd()}/server/feed/services/chapterAnnounce.js`;
  const followers = ['a', 'yazar', '', 'b', 'a'];
  const readers = ['b', 'c', 'yazar', 'd', 'e', 'f'];
  const script = `import(${JSON.stringify(port)}).then(m => {
    const [followers, readers] = input;
    console.log(JSON.stringify({ max: m.MAX_READER_RECIPIENTS, min: m.MIN_READER_VIEWS,
      all: m.announcementRecipients('yazar', followers, readers), two: m.announcementRecipients('yazar', followers, readers, 2) }));
  });`;
  const output = runNode(script, [followers, readers]);
  expect(output).toEqual({ max: MAX_READER_RECIPIENTS, min: MIN_READER_VIEWS,
    all: announcementRecipients('yazar', followers, readers), two: announcementRecipients('yazar', followers, readers, 2) });
});
