import { selectCards } from '@/features/wrapped/utils/selectCards';
import { planCards } from '@/server/push-worker/wrapped/plan.js';
import { base, community, STATES } from './support/wrappedFixtures';

const ids = (doc: Parameters<typeof selectCards>[0]) => selectCards(doc, community).cards.map(card => card.id);

describe('Wrapped kart sırası: tasarımdaki 6 durum', () => {
  it('Dolu (Defne): bütün kartlar, otomatik ilerleme açık', () => {
    expect(ids(STATES.defne)).toEqual(['joined', 'founder', 'stories', 'genre', 'reader', 'author', 'traces', 'writer', 'community']);
    expect(selectCards(STATES.defne, community).autoAdvance).toBe(true);
  });

  it('Yazar olmayan (Elif): Kurucu ve yazar kartı atlanır, sıra korunur', () => {
    expect(ids(STATES.elif)).toEqual(['joined', 'stories', 'genre', 'reader', 'author', 'traces', 'community']);
  });

  it('Az etkileşimli (Mert): yazar kartı 2 farklı hikâye ister, beğeni+yorum 0 → atlanır', () => {
    // Tasarım Mert'te Tür kartını da gösteriyor; kural "en az 3 ziyaret" (Can) olduğu için çizilmez.
    expect(ids(STATES.mert)).toEqual(['joined', 'founder', 'stories', 'community']);
  });

  it('Bu ay katılan (Can): 4 hikâye → okur tipi kartı da var, 4 kartta otomatik ilerleme açık', () => {
    const plan = selectCards(STATES.can, community);
    expect(plan.cards.map(card => card.id)).toEqual(['joined', 'stories', 'reader', 'community']);
    expect(plan.autoAdvance).toBe(true);
  });

  it('Bu ay katılan, tek hikâye: 3 kart, okur tipi yok, otomatik ilerleme kapalı', () => {
    const plan = selectCards({ ...STATES.can, visitedStories: 1, visitedByGenre: { horror: 1 } }, community);
    expect(plan.cards.map(card => card.id)).toEqual(['joined', 'stories', 'community']);
    expect(plan.autoAdvance).toBe(false);
  });

  it('Okuru olmayan yazar (Arda): yazar kartı yine çizilir', () => {
    expect(ids(STATES.arda)).toEqual(['joined', 'founder', 'stories', 'genre', 'reader', 'author', 'traces', 'writer', 'community']);
  });

  it('Katılım tarihi yok: Kart 1 üretilmez, Kurucu açılış olur', () => {
    const plan = selectCards(STATES.eski, community);
    expect(plan.cards[0]).toEqual({ id: 'founder', opener: true });
    expect(plan.cards.map(card => card.id)).not.toContain('joined');
  });
});

describe('Wrapped kart kuralları', () => {
  it('0 ya da 1 hikâyeye uğrayan yeni gelen sayılır (kapanış okumaya çağırır)', () => {
    const joinedOnly = base({ visitedStories: 0, topGenre: null, topGenreStory: null, topAuthor: null, likesGiven: 0, commentsWritten: 0, writer: null });
    expect(selectCards(joinedOnly, community).newcomer).toBe(true);
    expect(selectCards(base({ visitedStories: 1 }), community).newcomer).toBe(true);
    expect(selectCards(base({ visitedStories: 2 }), community).newcomer).toBe(false);
    expect(selectCards(STATES.defne, community).newcomer).toBe(false);
  });

  it('yazar kartı yoksa takip sayısı Beğeni·Yorum kartına taşınır', () => {
    const doc = base({ visitedStories: 2, topAuthor: null, followedAuthors: 3, likesGiven: 4 });
    expect(selectCards(doc, community).followsOnTraces).toBe(true);
    expect(selectCards(STATES.defne, community).followsOnTraces).toBe(false);
  });

  it('bilinmeyen (null) metrik boş kaynak sayılır', () => {
    expect(ids(base({ visitedStories: 2, likesGiven: null, commentsWritten: null }))).not.toContain('traces');
  });

  it('topluluk belgesi yoksa son kart da yok; bozuk tarih Kart 1 üretmez', () => {
    expect(selectCards(STATES.defne, null).cards.map(card => card.id)).not.toContain('community');
    expect(ids(base({ joinedAt: 'dün' }))).not.toContain('joined');
  });

  it('okur tipi kartı yeni gelene (0-1 hikâye) gösterilmez', () => {
    expect(ids(base({ visitedStories: 0 }))).not.toContain('reader');
    expect(ids(base({ visitedStories: 1 }))).not.toContain('reader');
    expect(ids(STATES.mert)).not.toContain('reader');
    expect(ids(base({ visitedStories: 2 }))).toContain('reader');
  });

  it('Kurucu kartı yalnız 1-1000 numarada', () => {
    expect(ids(base({ founderNumber: 1001 }))).not.toContain('founder');
    expect(ids(base({ founderNumber: 1000 }))).toContain('founder');
  });

  it('sunucu raporundaki ayna (plan.js) istemciyle aynı kartları seçer', () => {
    for (const doc of Object.values(STATES)) {
      expect(planCards(doc, community)).toEqual(ids(doc));
      expect(planCards(doc, null)).toEqual(selectCards(doc, null).cards.map(card => card.id));
    }
  });
});
