import { demoClosingNote } from '@/features/wrapped/demo/demoNote';
import type { WrappedCardId, WrappedClosingNote } from '@/features/wrapped/types';
import { parseClosingNote } from '@/features/wrapped/utils/closingNote';
import { contentCards, noteShareable, shareableCards, shareLink } from '@/features/wrapped/utils/noteShare';
import { selectCards } from '@/features/wrapped/utils/selectCards';
import { community, STATES } from './support/wrappedFixtures';

const valid = { enabled: true, title: 'Bir de şu var', body: 'Kısa bir not.', ctaLabel: 'Yardım et', ctaUrl: 'https://www.kizilay.org.tr' };
const BLUMA = 'https://bluma.app/u/defne';

/** Gerçek seçimle deste: içerik kartları + (varsa) son kart not. */
function deck(note: WrappedClosingNote | null) {
  return selectCards(STATES.defne, community, note).cards.map(card => ({ id: card.id as WrappedCardId, note: card.id === 'note' ? note : null }));
}

describe('closingNote.shareable ayrıştırma', () => {
  it('alan yoksa true', () => {
    expect(parseClosingNote(valid)?.shareable).toBe(true);
  });

  it('yalnız false kapatır', () => {
    expect(parseClosingNote({ ...valid, shareable: false })?.shareable).toBe(false);
    expect(parseClosingNote({ ...valid, shareable: true })?.shareable).toBe(true);
  });

  it('yanlış tip (metin, sayı, null, nesne) true sayılır', () => {
    for (const shareable of ['false', 0, null, {}, 'hayır']) {
      expect(parseClosingNote({ ...valid, shareable })?.shareable).toBe(true);
    }
  });

  it('demo: üçüncü parça -paylasilmaz kapatır', () => {
    expect(parseClosingNote(demoClosingNote('karpuz-tam-paylasilmaz'))?.shareable).toBe(false);
    expect(parseClosingNote(demoClosingNote('karpuz-tam'))?.shareable).toBe(true);
  });
});

describe('Pano bağlantısı seçimi', () => {
  const note = parseClosingNote(valid)!;

  it('not kartında geçerli ctaUrl varsa o (bağış bağlantısı)', () => {
    expect(shareLink({ id: 'note', note }, BLUMA)).toEqual({ url: 'https://www.kizilay.org.tr', kind: 'note' });
  });

  it('ctaUrl yoksa Bluma bağlantısı', () => {
    const { ctaUrl: _omit, ...noUrl } = valid;
    expect(shareLink({ id: 'note', note: parseClosingNote(noUrl) }, BLUMA)).toEqual({ url: BLUMA, kind: 'bluma' });
    expect(shareLink({ id: 'note', note: null }, BLUMA).kind).toBe('bluma');
  });

  it('http bağlantısı geçerli sayılmaz (ayrıştırıcı da, seçim de düşürür)', () => {
    expect(parseClosingNote({ ...valid, ctaUrl: 'http://www.kizilay.org.tr' })?.cta).toBeNull();
    const forced = { ...note, cta: { label: null, url: 'http://www.kizilay.org.tr' } };
    expect(shareLink({ id: 'note', note: forced }, BLUMA)).toEqual({ url: BLUMA, kind: 'bluma' });
  });

  it('diğer kartlarda her zaman Bluma bağlantısı', () => {
    expect(shareLink({ id: 'community', note }, BLUMA).kind).toBe('bluma');
    expect(shareLink({ id: 'stories' }, BLUMA).url).toBe(BLUMA);
  });
});

describe('Tümünü paylaş listesi', () => {
  const content = selectCards(STATES.defne, community).cards.map(card => card.id);

  it('shareable true: not son görsel olarak dahil', () => {
    const cards = deck(parseClosingNote(valid));
    expect(noteShareable(cards)).toBe(true);
    expect(shareableCards(cards).map(card => card.id)).toEqual([...content, 'note']);
  });

  it('shareable false: not dışarıda, sıra korunur (#60 davranışı)', () => {
    const cards = deck(parseClosingNote({ ...valid, shareable: false }));
    expect(noteShareable(cards)).toBe(false);
    expect(shareableCards(cards).map(card => card.id)).toEqual(content);
  });

  it('not yoksa liste notsuz akışla aynı', () => {
    expect(shareableCards(deck(null)).map(card => card.id)).toEqual(content);
  });

  it('ölçüm kartları her durumda notsuz', () => {
    for (const note of [parseClosingNote(valid), parseClosingNote({ ...valid, shareable: false }), null]) {
      expect(contentCards(deck(note)).map(card => card.id)).toEqual(content);
    }
  });
});
