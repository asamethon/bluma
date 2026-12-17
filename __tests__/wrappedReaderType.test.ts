import { READER_THRESHOLDS, readerType } from '@/features/wrapped/services/readerType';
import type { WrappedUserDoc } from '@/features/wrapped/types';
import { cardModel } from '@/features/wrapped/utils/cardModel';
import { selectCards } from '@/features/wrapped/utils/selectCards';
import { resolveCopy } from '@/features/wrapped/utils/resolveCopy';
import tr from '@/i18n/locales/tr.json';
import { addMoment, READER_SETS, readerTypeOf } from '@/server/push-worker/wrapped/readerType.js';
import { CASES, reader, rhythm, writer } from './support/readerCases';
import { base, community, NOW } from './support/wrappedFixtures';

const t = (key: string, params?: Record<string, unknown>) => {
  const text = key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], tr);
  if (typeof text !== 'string') throw new Error(`eksik anahtar: ${key}`);
  return text.replace(/{{(\w+)}}/g, (_, name: string) => String(params?.[name]));
};

describe('Okur tipi (kural tabanlı, etkin set F)', () => {
  it('her tipin örneği var ve sıra F\'nin sırası', () => {
    expect(Object.keys(CASES)).toEqual(READER_SETS.F.order);
  });

  it.each(Object.entries(CASES))('%s', (key, doc) => {
    expect(readerType(doc).key).toBe(key);
  });

  it('Gece Kuşu: yüzdeyi ve an sayılarını taşır; eşiğin altı gece kuşu değil', () => {
    expect(readerType(CASES.night_owl)).toEqual({ key: 'night_owl', value: 40, part: 4, total: 10 });
    expect(readerType(base({ visitedStories: 6, rhythm: rhythm(10, 3, 0) })).key).toBe('hunter');
  });

  it('az saatli anda oran yanıltır: gece ve hafta sonu bakılmaz', () => {
    expect(readerType(base({ visitedStories: 6, rhythm: rhythm(READER_THRESHOLDS.minMoments - 1, 2, 2) })).key).toBe('hunter');
  });

  it('rhythm alanı olmayan eski doküman da bir tipe düşer', () => {
    expect(readerType(base({ visitedStories: 3 })).key).toBe('hunter');
  });

  it('"diğer" tür sayılmaz: 2 tür + diğer kâşif değil', () => {
    expect(readerType(base({ visitedStories: 6, visitedByGenre: { romance: 1, fantasy: 1, other: 4 } })).key).toBe('hunter');
  });

  it('Sadık Okur: tek yazar uğranan hikâyelerin %60\'ından azıysa değil', () => {
    expect(readerType(base({ visitedStories: 6, topAuthor: { ...reader, stories: 3 } })).key).toBe('hunter');
    expect(readerType(CASES.loyal)).toEqual({ key: 'loyal', value: 4, total: 6 });
  });

  it('Kalp Dağıtan: beğeni + yorum toplamı eşikte', () => {
    expect(readerType(CASES.heart)).toEqual({ key: 'heart', value: 3 });
    expect(readerType(base({ visitedStories: 4, likesGiven: 2 })).key).toBe('hunter');
  });

  it('Tür Tutkunu: tek türün payı ve türü; "diğer" tetiklemez', () => {
    expect(readerType(CASES.devotee)).toEqual({ key: 'devotee', value: 3, total: 4, genre: 'romance' });
    expect(readerType(base({ visitedStories: 4, visitedByGenre: { other: 4 }, topGenre: 'other' })).key).toBe('hunter');
    // topGenre "diğer" olsa da gerçek türler arasında en çok olan sayılır.
    expect(readerType(base({ visitedStories: 4, visitedByGenre: { other: 1, horror: 3 }, topGenre: 'other' }))).toMatchObject({ key: 'devotee', genre: 'horror' });
  });

  it('A eski sırada kalır: gece > hafta sonu > sadık > kâşif > kalem > kalp > tutkun > avcı', () => {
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
      expect(readerTypeOf(doc, READER_SETS.A).key).toBe(key);
    }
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
    expect(texts(CASES.loyal).at(-1)).toBe("Uğradığın 6 hikâyenin 4'ü aynı yazardan.");
    expect(texts(CASES.weekend, 'me').at(-1)).toBe("Hikâye açtığım, beğeni ve yorum bıraktığım anların %60'ı cumartesi ya da pazardı.");
    expect(texts(CASES.hunter).at(-1)).toBe('Bu yıl 4 hikâyenin kapağını araladın.');
  });

  it('8 andan az: yüzde yerine sayı; 8 ve üstü yüzde (iki seste)', () => {
    const night = base({ visitedStories: 3, rhythm: rhythm(5, 3, 0) });
    const weekend = base({ visitedStories: 3, rhythm: rhythm(4, 0, 3) });
    expect(texts(night).at(-1)).toBe("5 anının 3'ü gece yarısıyla sabah beş arasındaydı.");
    expect(texts(night, 'me').at(-1)).toBe("5 anımın 3'ü gece yarısıyla sabah beş arasındaydı.");
    expect(texts(weekend).at(-1)).toBe("4 anının 3'ü cumartesi ya da pazardı.");
    expect(texts(weekend, 'me').at(-1)).toBe("4 anımın 3'ü cumartesi ya da pazardı.");
    expect(texts(base({ visitedStories: 3, rhythm: rhythm(7, 6, 0) })).at(-1)).toBe("7 anının 6'sı gece yarısıyla sabah beş arasındaydı.");
    expect(texts(base({ visitedStories: 3, rhythm: rhythm(8, 4, 0) })).at(-1)).toBe(
      "Hikâye açtığın, beğeni ve yorum bıraktığın anların %50'si gece yarısıyla sabah beş arasındaydı.");
  });

  it('Sadık Okur: hepsi aynı yazardansa "ikisi de" (2) ya da "hepsi" (3+), iki seste', () => {
    const loyal = (stories: number, visited = stories) => base({ visitedStories: visited, topAuthor: { ...reader, stories } });
    expect(texts(loyal(2)).at(-1)).toBe('Uğradığın 2 hikâyenin ikisi de aynı yazardan.');
    expect(texts(loyal(2), 'me').at(-1)).toBe('Uğradığım 2 hikâyenin ikisi de aynı yazardan.');
    expect(texts(loyal(5)).at(-1)).toBe('Uğradığın 5 hikâyenin hepsi aynı yazardan.');
    expect(texts(loyal(3), 'me').at(-1)).toBe('Uğradığım 3 hikâyenin hepsi aynı yazardan.');
    expect(texts(loyal(4, 5)).at(-1)).toBe("Uğradığın 5 hikâyenin 4'ü aynı yazardan.");
  });

  it('Kalp Dağıtan ve Tür Tutkunu (tür adı başlıkta, ad hâliyle)', () => {
    expect(texts(CASES.heart)).toEqual([
      'Kalp Dağıtan',
      'Beğendiğin hikâyeyi yazarına söylemekten hiç çekinmedin.',
      'Yazarlara 3 kez kalp ve yorum bıraktın.',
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
