import { READER_THRESHOLDS, readerType } from '@/features/wrapped/services/readerType';
import type { WrappedUserDoc } from '@/features/wrapped/types';
import { cardModel } from '@/features/wrapped/utils/cardModel';
import { selectCards } from '@/features/wrapped/utils/selectCards';
import { resolveCopy } from '@/features/wrapped/utils/resolveCopy';
import tr from '@/i18n/locales/tr.json';
import { ACTIVE_READER_SET, addMoment, READER_ORDER, READER_SETS, readerTypeOf } from '@/server/push-worker/wrapped/readerType.js';
import { buildReport } from '@/server/push-worker/wrapped/report.js';
import { base, community, NOW, STATES } from './support/wrappedFixtures';

const t = (key: string, params?: Record<string, unknown>) => {
  const text = key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], tr);
  if (typeof text !== 'string') throw new Error(`eksik anahtar: ${key}`);
  return text.replace(/{{(\w+)}}/g, (_, name: string) => String(params?.[name]));
};

const reader = { id: 'isik', displayName: 'Işık', username: 'isikyazar', profileImage: null, visits: 3 };
const rhythm = (moments: number, night: number, weekend: number) => ({ moments, night, weekend });
const writer = { publishedStories: 2, publishedChapters: 5, readers: 0, newFollowers: 0, firstStory: null };

/** Her tip için en dar örnek (etkin set A): yalnız o tipin kuralı tutar. */
const CASES = {
  night_owl: base({ visitedStories: 6, rhythm: rhythm(10, 4, 0) }),
  weekend: base({ visitedStories: 6, rhythm: rhythm(10, 1, 5) }),
  loyal: base({ visitedStories: 6, topAuthor: { ...reader, stories: 3 } }),
  explorer: base({ visitedStories: 6, visitedByGenre: { romance: 1, fantasy: 1, mystery: 1, drama: 1, horror: 2 } }),
  pen: base({ visitedStories: 3, writer }),
  heart: base({ visitedStories: 4, likesGiven: 7, commentsWritten: 3 }),
  devotee: base({ visitedStories: 4, visitedByGenre: { romance: 3, mystery: 1 }, topGenre: 'romance' }),
  hunter: base({ visitedStories: 4, visitedByGenre: { romance: 2, other: 2 }, topGenre: 'romance' }),
};

describe('Okur tipi (kural tabanlı)', () => {
  it('her tipin örneği var ve sıra READER_ORDER', () => {
    expect(Object.keys(CASES)).toEqual([...READER_ORDER]);
  });

  it.each(Object.entries(CASES))('%s', (key, doc) => {
    expect(readerType(doc).key).toBe(key);
  });

  it('Gece Kuşu: payı yüzde olarak taşır; eşiğin altı gece kuşu değil', () => {
    expect(readerType(CASES.night_owl)).toEqual({ key: 'night_owl', value: 40 });
    expect(readerType(base({ visitedStories: 6, rhythm: rhythm(10, 3, 0) })).key).toBe('hunter');
  });

  it('az saatli anda oran yanıltır: gece ve hafta sonu bakılmaz', () => {
    expect(readerType(base({ visitedStories: 6, rhythm: rhythm(READER_THRESHOLDS.minMoments - 1, 7, 7) })).key).toBe('hunter');
  });

  it('rhythm alanı olmayan eski doküman da bir tipe düşer', () => {
    expect(readerType(base({ visitedStories: 3 })).key).toBe('hunter');
  });

  it('"diğer" tür sayılmaz: 4 tür + diğer kâşif değil', () => {
    expect(readerType(base({ visitedStories: 6, visitedByGenre: { romance: 1, fantasy: 1, mystery: 1, drama: 1, other: 2 } })).key).toBe('hunter');
  });

  it('Sadık Okur: tek yazar uğranan hikâyelerin yarısından azıysa değil', () => {
    expect(readerType(base({ visitedStories: 7, topAuthor: { ...reader, stories: 3 } })).key).toBe('hunter');
    expect(readerType(CASES.loyal)).toEqual({ key: 'loyal', value: 3, total: 6 });
  });

  it('Kalp Dağıtan: beğeni + yorum toplamı eşikte', () => {
    expect(readerType(CASES.heart)).toEqual({ key: 'heart', value: 10 });
    expect(readerType(base({ visitedStories: 4, likesGiven: 9 })).key).toBe('hunter');
  });

  it('Tür Tutkunu: tek türün payı ve türü; "diğer" tetiklemez', () => {
    expect(readerType(CASES.devotee)).toEqual({ key: 'devotee', value: 3, total: 4, genre: 'romance' });
    expect(readerType(base({ visitedStories: 4, visitedByGenre: { other: 4 }, topGenre: 'other' })).key).toBe('hunter');
    // topGenre "diğer" olsa da gerçek türler arasında en çok olan sayılır.
    expect(readerType(base({ visitedStories: 4, visitedByGenre: { other: 1, horror: 3 }, topGenre: 'other' }))).toMatchObject({ key: 'devotee', genre: 'horror' });
  });

  it('öncelik: gece > hafta sonu > sadık > kâşif > kalem > kalp > tutkun > avcı', () => {
    const all = { ...CASES.explorer, ...CASES.devotee, visitedStories: 6, visitedByGenre: { ...CASES.explorer.visitedByGenre, romance: 5 },
      rhythm: rhythm(10, 5, 6), topAuthor: { ...reader, stories: 4 }, writer, likesGiven: 20 };
    const steps: [Partial<WrappedUserDoc>, string][] = [
      [{}, 'night_owl'], [{ rhythm: rhythm(10, 0, 6) }, 'weekend'], [{ rhythm: null }, 'loyal'],
      [{ topAuthor: null }, 'explorer'], [{ visitedByGenre: { romance: 5, drama: 1 } }, 'pen'],
      [{ writer: null }, 'heart'], [{ likesGiven: 0 }, 'devotee'],
    ];
    let doc: WrappedUserDoc = all;
    for (const [change, key] of steps) {
      doc = { ...doc, ...change };
      expect(readerType(doc).key).toBe(key);
    }
  });
});

describe('Okur tipi eşik setleri', () => {
  it('istemci etkin seti sunucuyla aynı kaynaktan okur; varsayılan A', () => {
    expect(ACTIVE_READER_SET).toBe('A');
    expect(READER_THRESHOLDS).toBe(READER_SETS.A);
    for (const doc of [...Object.values(CASES), ...Object.values(STATES)]) expect(readerTypeOf(doc)).toEqual(readerType(doc));
  });

  it('her set aynı alanları taşır', () => {
    const fields = Object.keys(READER_SETS.A).sort();
    for (const set of Object.values(READER_SETS)) expect(Object.keys(set).sort()).toEqual(fields);
  });

  it('B ve C az veriyle de tip verir; D 2 hikâyede tutkun saymaz', () => {
    const fewMoments = base({ visitedStories: 3, rhythm: rhythm(4, 2, 0) });
    expect(readerTypeOf(fewMoments, READER_SETS.A).key).toBe('hunter');
    expect(readerTypeOf(fewMoments, READER_SETS.B).key).toBe('night_owl');
    const hearts = base({ visitedStories: 3, likesGiven: 2, commentsWritten: 1 });
    expect(readerTypeOf(hearts, READER_SETS.B).key).toBe('hunter');
    expect(readerTypeOf(hearts, READER_SETS.C).key).toBe('heart');
    const twoRomance = base({ visitedStories: 2, visitedByGenre: { romance: 2 }, topGenre: 'romance' });
    expect(readerTypeOf(twoRomance, READER_SETS.B).key).toBe('devotee');
    expect(readerTypeOf(twoRomance, READER_SETS.D).key).toBe('hunter');
  });

  it('rapor her set için dağılım ve "hedefe uyuyor mu" satırı yazar', () => {
    const docs = new Map(Object.entries({ ...STATES, ...CASES }));
    const report = buildReport({ docs, community, undated: {}, joinedFromAuth: 0, oldest: { at: null }, dateFilter: false, reads: 0 }, { now: NOW.getTime() });
    for (const name of Object.keys(READER_SETS)) expect(report).toMatch(new RegExp(`^  ${name}( \\(etkin\\))?: minMoments=`, 'm'));
    expect(report.match(/hedefe uyuyor mu: (EVET|HAYIR)/g)).toHaveLength(Object.keys(READER_SETS).length);
    expect(report).toMatch(/hunter \d+ \(%\d+\)/);
  });
});

describe('Saatli an (sunucu): İstanbul saati', () => {
  it('00:00-04:59 gece, cumartesi-pazar hafta sonu; tarihsiz sayılmaz', () => {
    const map = new Map();
    addMoment(map, 'u', Date.parse('2026-05-01T21:30:00Z')); // Cumartesi 00:30
    addMoment(map, 'u', Date.parse('2026-05-04T02:00:00Z')); // Pazartesi 05:00
    addMoment(map, 'u', Date.parse('2026-05-05T12:00:00Z')); // Salı 15:00
    addMoment(map, 'u', null);
    expect(map.get('u')).toEqual({ moments: 3, night: 1, weekend: 1 });
  });
});

describe('Okur tipi kartı metni', () => {
  const texts = (doc: Parameters<typeof readerType>[0], voice: 'you' | 'me' = 'you') => {
    const plan = selectCards(doc, community);
    return cardModel('reader', { doc, community, plan, name: 'Defne', now: NOW, voice }, () => '#000').blocks.flatMap(block => {
      if (block.kind === 'title') return [resolveCopy(t, block.text)];
      if (block.kind === 'body') return block.lines.map(line => resolveCopy(t, line));
      return [];
    });
  };

  it('ad, açıklama ve tipi hak ettiren veri (Türkçe ekleriyle)', () => {
    expect(texts(CASES.night_owl)).toEqual([
      'Gece Kuşu',
      'Herkes uyurken sayfalar seninle uyanıktı.',
      "Hikâye açtığın, beğeni ve yorum bıraktığın anların %40'ı gece yarısıyla sabah beş arasındaydı.",
    ]);
    expect(texts(CASES.loyal).at(-1)).toBe("Uğradığın 6 hikâyenin 3'ü aynı yazardan.");
    expect(texts(CASES.weekend, 'me').at(-1)).toBe("Hikâye açtığım, beğeni ve yorum bıraktığım anların %50'si cumartesi ya da pazardı.");
    expect(texts(CASES.hunter).at(-1)).toBe('Bu yıl 4 hikâyenin kapağını araladın.');
  });

  it('Kalp Dağıtan ve Tür Tutkunu (tür adı başlıkta, ad hâliyle)', () => {
    expect(texts(CASES.heart)).toEqual([
      'Kalp Dağıtan',
      'Beğendiğin hikâyeyi yazarına söylemekten hiç çekinmedin.',
      'Yazarlara 10 kez kalp ve yorum bıraktın.',
    ]);
    expect(texts(CASES.devotee)).toEqual([
      'Romantizm Tutkunu',
      'Bir türe gönlünü verdin; rafın onun renginde.',
      "Uğradığın 4 hikâyenin 3'ü Romantik türünden.",
    ]);
    const devotee = (genre: string) => base({ visitedStories: 4, visitedByGenre: { [genre]: 4 }, topGenre: genre });
    expect(texts(devotee('fantasy'))[0]).toBe('Fantastik Kurgu Tutkunu');
    expect(texts(devotee('sci_fi'))[0]).toBe('Bilim Kurgu Tutkunu');
    expect(texts(devotee('mystery'), 'me')).toEqual([
      'Gizem Tutkunu',
      'Bir türe gönlümü verdim; rafım onun renginde.',
      "Uğradığım 4 hikâyenin 4'ü Gizem türünden.",
    ]);
  });

  it('her tipin her iki sesteki metni çevride var', () => {
    for (const doc of Object.values(CASES)) {
      for (const line of [...texts(doc), ...texts(doc, 'me')]) expect(line).not.toMatch(/wrapped\.|{{/);
    }
  });
});
