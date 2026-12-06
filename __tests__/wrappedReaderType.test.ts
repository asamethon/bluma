import { READER_THRESHOLDS, readerType } from '@/features/wrapped/services/readerType';
import { cardModel } from '@/features/wrapped/utils/cardModel';
import { selectCards } from '@/features/wrapped/utils/selectCards';
import { staggerTiming } from '@/features/wrapped/utils/stagger';
import { resolveCopy } from '@/features/wrapped/utils/resolveCopy';
import tr from '@/i18n/locales/tr.json';
import { addMoment, readerTypeKey } from '@/server/push-worker/wrapped/readerType.js';
import { base, community, NOW, STATES } from './support/wrappedFixtures';

const t = (key: string, params?: Record<string, unknown>) => {
  const text = key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], tr);
  if (typeof text !== 'string') throw new Error(`eksik anahtar: ${key}`);
  return text.replace(/{{(\w+)}}/g, (_, name: string) => String(params?.[name]));
};

const reader = { id: 'isik', displayName: 'Işık', username: 'isikyazar', profileImage: null, visits: 3 };
const rhythm = (moments: number, night: number, weekend: number) => ({ moments, night, weekend });

/** Her tip için en dar örnek: yalnız o tipin kuralı tutar. */
const CASES = {
  night_owl: base({ visitedStories: 6, rhythm: rhythm(10, 4, 0) }),
  explorer: base({ visitedStories: 6, visitedByGenre: { romance: 1, fantasy: 1, mystery: 1, drama: 1, horror: 2 } }),
  loyal: base({ visitedStories: 6, topAuthor: { ...reader, stories: 3 } }),
  weekend: base({ visitedStories: 6, rhythm: rhythm(10, 1, 5) }),
  pen: base({ visitedStories: 3, writer: { publishedStories: 2, publishedChapters: 5, readers: 0, newFollowers: 0, firstStory: null } }),
  hunter: base({ visitedStories: 4, visitedByGenre: { romance: 2, other: 2 } }),
};

describe('Okur tipi (kural tabanlı)', () => {
  it.each(Object.entries(CASES))('%s', (key, doc) => {
    expect(readerType(doc).key).toBe(key);
  });

  it('Gece Kuşu: payı yüzde olarak taşır; eşiğin altı gece kuşu değil', () => {
    expect(readerType(CASES.night_owl)).toEqual({ key: 'night_owl', value: 40 });
    expect(readerType(base({ visitedStories: 6, rhythm: rhythm(10, 3, 0) })).key).toBe('hunter');
  });

  it('az saatli anda (< 8) oran yanıltır: gece ve hafta sonu bakılmaz', () => {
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

  it('öncelik: gece kuşu > kâşif > sadık > hafta sonu > kalem ruhlu', () => {
    const all = { ...CASES.explorer, rhythm: rhythm(10, 5, 6), topAuthor: { ...reader, stories: 4 }, writer: CASES.pen.writer };
    expect(readerType(all).key).toBe('night_owl');
    expect(readerType({ ...all, rhythm: rhythm(10, 0, 6) }).key).toBe('explorer');
    expect(readerType({ ...CASES.loyal, rhythm: rhythm(10, 0, 6) }).key).toBe('loyal');
    expect(readerType({ ...CASES.weekend, writer: CASES.pen.writer }).key).toBe('weekend');
  });

  it('sunucu raporundaki ayna aynı tipi seçer', () => {
    for (const doc of [...Object.values(CASES), ...Object.values(STATES)]) expect(readerTypeKey(doc)).toBe(readerType(doc).key);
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

  it('her tipin her iki sesteki metni çevride var', () => {
    for (const doc of Object.values(CASES)) {
      for (const line of [...texts(doc), ...texts(doc, 'me')]) expect(line).not.toMatch(/wrapped\.|{{/);
    }
  });
});

describe('Kart girişi', () => {
  it('7 bloğa kadar toplam giriş 600 ms, adım 60-90 ms', () => {
    for (let n = 1; n <= 7; n += 1) {
      const { step, duration } = staggerTiming(n);
      expect(step * (n - 1) + duration).toBeLessThanOrEqual(600);
      expect(step).toBeGreaterThanOrEqual(60);
      expect(step).toBeLessThanOrEqual(90);
    }
  });

  it('en kalabalık kart 7 bloğu geçmez', () => {
    for (const doc of Object.values(STATES)) {
      const plan = selectCards(doc, community);
      for (const card of plan.cards) {
        for (const voice of ['you', 'me'] as const) {
          const model = cardModel(card.id, { doc, community, plan, name: 'Defne', now: NOW, voice }, () => '#000');
          expect(model.blocks.length).toBeLessThanOrEqual(7);
        }
      }
    }
  });
});
