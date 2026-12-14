import { DEMO_CLOSING_NOTE, demoClosingNote } from '@/features/wrapped/demo/demoNote';
import type { WrappedCardId } from '@/features/wrapped/types';
import { CARD_DURATION, cardDuration } from '@/features/wrapped/utils/cardDuration';
import {
  COMPACT_NOTE_HEIGHT, fullNoteHeight, isCompactNote, isHeadlineNote, isShareableCard, MIN_NOTE_FIT, nextNoteFit, parseClosingNote, parseNoteStyle, shareableCards,
} from '@/features/wrapped/utils/closingNote';
import { selectCards } from '@/features/wrapped/utils/selectCards';
import { parseWrappedConfig } from '@/features/wrapped/utils/visibility';
import { base, community, STATES } from './support/wrappedFixtures';

const valid = { enabled: true, title: 'Bir de şu var', body: 'Kısa bir not.', ctaLabel: 'Yardım et', ctaUrl: 'https://www.kizilay.org.tr' };
const note = parseClosingNote(valid)!;
const ids = (doc: Parameters<typeof selectCards>[0], withNote = note) => selectCards(doc, community, withNote).cards.map(card => card.id);

describe('Kapanış notu ayrıştırma (config/wrapped.closingNote)', () => {
  it('alan yoksa ya da nesne değilse not yok', () => {
    expect(parseClosingNote(undefined)).toBeNull();
    expect(parseClosingNote(null)).toBeNull();
    expect(parseClosingNote('metin')).toBeNull();
    expect(parseClosingNote([valid])).toBeNull();
    expect(parseWrappedConfig({ enabled: true }).closingNote).toBeNull();
    expect(parseWrappedConfig(null).closingNote).toBeNull();
  });

  it('enabled true değilse (false, "true", yok) not yok', () => {
    expect(parseClosingNote({ ...valid, enabled: false })).toBeNull();
    expect(parseClosingNote({ ...valid, enabled: 'true' })).toBeNull();
    const { enabled: _omit, ...noFlag } = valid;
    expect(parseClosingNote(noFlag)).toBeNull();
  });

  it('body boş, yalnız boşluk, metin değil ya da 400 karakteri aşıyorsa not yok', () => {
    expect(parseClosingNote({ ...valid, body: '' })).toBeNull();
    expect(parseClosingNote({ ...valid, body: '   \n ' })).toBeNull();
    expect(parseClosingNote({ ...valid, body: 42 })).toBeNull();
    expect(parseClosingNote({ ...valid, body: 'a'.repeat(401) })).toBeNull();
    expect(parseClosingNote({ ...valid, body: 'ş'.repeat(400) })?.body).toHaveLength(400);
  });

  it('tipi yanlış ya da sınırı aşan title/ctaLabel yalnız kendisi düşer, kart kalır', () => {
    expect(parseClosingNote({ ...valid, title: 7 })).toEqual({ ...note, title: null });
    expect(parseClosingNote({ ...valid, title: 'a'.repeat(61) })?.title).toBeNull();
    expect(parseClosingNote({ ...valid, title: 'a'.repeat(60) })?.title).toHaveLength(60);
    expect(parseClosingNote({ ...valid, ctaLabel: ['x'] })?.cta).toEqual({ label: null, url: valid.ctaUrl });
    expect(parseClosingNote({ ...valid, ctaLabel: 'a'.repeat(31) })?.cta?.label).toBeNull();
  });

  it('ctaUrl yalnız https:// ise düğme var; http, javascript, boş ya da tipi yanlışsa düğme yok, kart var', () => {
    for (const ctaUrl of ['http://www.kizilay.org.tr', 'javascript:alert(1)', 'www.kizilay.org.tr', 'https://', 'https://a b', '', 12, undefined]) {
      const parsed = parseClosingNote({ ...valid, ctaUrl });
      expect(parsed).not.toBeNull();
      expect(parsed?.cta).toBeNull();
    }
  });

  it('geçerli not: metinler kırpılır, düğme https bağlantısıyla gelir', () => {
    expect(parseClosingNote({ ...valid, title: '  Bir de şu var ', body: ' Kısa bir not.\n', ctaUrl: ' https://www.kizilay.org.tr ' })).toEqual({
      title: 'Bir de şu var',
      body: 'Kısa bir not.',
      cta: { label: 'Yardım et', url: 'https://www.kizilay.org.tr' },
      style: 'tatreez',
    });
    expect(parseWrappedConfig({ enabled: true, closingNote: valid }).closingNote).toEqual(note);
  });

  it('demo notu (config biçimi) gerçek ayrıştırıcıdan geçerli çıkar', () => {
    expect(parseClosingNote(DEMO_CLOSING_NOTE)?.cta?.url).toBe('https://www.kizilay.org.tr');
  });

  it('style: yok, geçersiz ya da tipi yanlışsa tatreez; üç geçerli değer aynen', () => {
    expect(note.style).toBe('tatreez');
    for (const style of [undefined, null, '', 'Karpuz', 'kite', 3, {}]) {
      expect(parseClosingNote({ ...valid, style })?.style).toBe('tatreez');
      expect(parseNoteStyle(style)).toBe('tatreez');
    }
    for (const style of ['tatreez', 'karpuz', 'ucurtma'] as const) {
      expect(parseClosingNote({ ...valid, style })?.style).toBe(style);
    }
  });
});

describe('Kart seçimi: not kartı', () => {
  it('not geçerliyse en sonda; mevcut sıra ve otomatik ilerleme değişmez', () => {
    for (const doc of Object.values(STATES)) {
      const without = selectCards(doc, community);
      const withNote = selectCards(doc, community, note);
      expect(withNote.cards.map(card => card.id)).toEqual([...without.cards.map(card => card.id), 'note']);
      expect(withNote.cards.at(-1)).toEqual({ id: 'note', opener: false });
      expect(withNote.autoAdvance).toBe(without.autoAdvance);
      expect(withNote.newcomer).toBe(without.newcomer);
    }
    expect(ids(STATES.defne)).toEqual(['joined', 'founder', 'stories', 'genre', 'reader', 'author', 'traces', 'writer', 'community', 'note']);
  });

  it('not yoksa ya da geçersizse kart yok (bugünkü davranış)', () => {
    expect(selectCards(STATES.defne, community, null)).toEqual(selectCards(STATES.defne, community));
    expect(ids(STATES.defne, parseClosingNote({ ...valid, enabled: false })!)).not.toContain('note');
  });

  it('yeni gelen (newcomer) akışında da not var', () => {
    const plan = selectCards(base(), community, note);
    expect(plan.newcomer).toBe(true);
    expect(plan.cards.map(card => card.id)).toEqual(['joined', 'community', 'note']);
  });

  it('içerik kartı yoksa yalnız nottan oluşan akış açılmaz', () => {
    expect(selectCards(base({ joinedAt: null }), null, note).cards).toEqual([]);
  });
});

describe('Deck: kart süreleri', () => {
  it('not kartı kendiliğinden ilerlemez; diğer kartlar 6 sn (notsuz akış aynı)', () => {
    expect(cardDuration('note')).toBeNull();
    for (const id of selectCards(STATES.defne, community).cards.map(card => card.id)) {
      expect(cardDuration(id)).toBe(CARD_DURATION);
    }
    expect(CARD_DURATION).toBe(6000);
  });
});

describe('En uzun düzen eşiği (saf)', () => {
  const tam = parseClosingNote(demoClosingNote('tatreez-tam'))!;
  const uzun = parseClosingNote(demoClosingNote('karpuz-uzun'))!;
  const kisa = parseClosingNote(demoClosingNote('ucurtma-kisa'))!;

  it('tasarımın üç metin durumu: Kısa ve Tam Metin büyük, En Uzun küçük düzende', () => {
    expect(isCompactNote(kisa)).toBe(false);
    expect(isCompactNote(tam)).toBe(false);
    expect(isCompactNote(uzun)).toBe(true);
    expect(fullNoteHeight(tam)).toBeLessThanOrEqual(COMPACT_NOTE_HEIGHT);
  });

  it('sınır: 300 pt tahmini yüksekliği aşan not küçük düzene geçer', () => {
    const at = (body: string, extra: object = {}) => ({ title: null, body, cta: null, ...extra });
    // 42 karakterlik satır, 27 pt: 11 satır = 297 (büyük), 12 satır = 324 (küçük).
    expect(isCompactNote(at('a'.repeat(42 * 11)))).toBe(false);
    expect(isCompactNote(at('a'.repeat(42 * 11 + 1)))).toBe(true);
    // Düğme (94 pt) da hesaba girer: 7 satır + düğme = 283 (büyük), 8 satır + düğme = 310 (küçük).
    const cta = { cta: { label: null, url: 'https://x.org' } };
    expect(isCompactNote(at('a'.repeat(42 * 7), cta))).toBe(false);
    expect(isCompactNote(at('a'.repeat(42 * 7 + 1), cta))).toBe(true);
  });

  it('en kötü durum (60 + 400 + düğme) her zaman küçük düzende', () => {
    expect(isCompactNote({ title: 'ş'.repeat(60), body: 'ş'.repeat(400), cta: { label: 'a'.repeat(30), url: 'https://x.org' } })).toBe(true);
  });

  it('taşma güvencesi: sığan metinde çarpan aynı, taşanda küçülür, alt sınırın altına inmez', () => {
    expect(nextNoteFit(1, 400, 400)).toBe(1);
    expect(nextNoteFit(1, 401, 400)).toBe(1);
    const once = nextNoteFit(1, 460, 400);
    expect(once).toBeLessThan(1);
    expect(once).toBeGreaterThanOrEqual(0.85);
    expect(nextNoteFit(1, 2000, 400)).toBe(0.85);
    expect(nextNoteFit(0.62, 2000, 400)).toBe(MIN_NOTE_FIT);
  });

  it('başlıksız, düğmesiz, ≤60 karakter gövde tek başına başlık boyunda', () => {
    expect(isHeadlineNote(kisa)).toBe(true);
    expect(isHeadlineNote(tam)).toBe(false);
    expect(isHeadlineNote({ title: null, body: 'a'.repeat(61), cta: null })).toBe(false);
  });

  it('demo varyantları: yön ayrıştırılır, "yok" not üretmez', () => {
    expect(parseClosingNote(demoClosingNote('ucurtma-uzun'))?.style).toBe('ucurtma');
    expect(demoClosingNote('yok')).toBeNull();
  });
});

describe('Paylaşım: not kartı', () => {
  it('"Tümünü paylaş" listesinde not yok, sıra korunur', () => {
    const deck = ids(STATES.defne).map(id => ({ id }));
    const shared = shareableCards(deck).map(card => card.id);
    expect(shared).not.toContain('note');
    expect(shared).toEqual(selectCards(STATES.defne, community).cards.map(card => card.id));
  });

  it('yalnız not kartı paylaşılamaz', () => {
    expect(isShareableCard('note')).toBe(false);
    for (const id of ['joined', 'founder', 'stories', 'genre', 'reader', 'author', 'traces', 'writer', 'community'] as WrappedCardId[]) {
      expect(isShareableCard(id)).toBe(true);
    }
  });
});
