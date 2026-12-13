import { DEMO_CLOSING_NOTE } from '@/features/wrapped/demo/demoDocs';
import type { WrappedCardId } from '@/features/wrapped/types';
import {
  isShareableCard, NOTE_MIN_DURATION, noteDuration, parseClosingNote, shareableCards,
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
    });
    expect(parseWrappedConfig({ enabled: true, closingNote: valid }).closingNote).toEqual(note);
  });

  it('demo notu (config biçimi) gerçek ayrıştırıcıdan geçerli çıkar', () => {
    expect(parseClosingNote(DEMO_CLOSING_NOTE)?.cta?.url).toBe('https://www.kizilay.org.tr');
  });

  it('otomatik ilerleme en az 8 sn, uzun metinde uzar', () => {
    expect(noteDuration(note)).toBe(NOTE_MIN_DURATION);
    const long = parseClosingNote({ ...valid, body: 'kelime '.repeat(57).trim() })!;
    expect(noteDuration(long)).toBeGreaterThan(NOTE_MIN_DURATION);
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
