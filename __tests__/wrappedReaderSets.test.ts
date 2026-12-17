import { READER_THRESHOLDS, readerType } from '@/features/wrapped/services/readerType';
import type { WrappedUserDoc } from '@/features/wrapped/types';
import { ACTIVE_READER_SET, READER_SETS, readerTypeOf } from '@/server/push-worker/wrapped/readerType.js';
import { buildReport } from '@/server/push-worker/wrapped/report.js';
import { CASES, reader, rhythm, writer } from './support/readerCases';
import { base, community, NOW, STATES } from './support/wrappedFixtures';

describe('Okur tipi eşik setleri', () => {
  it('istemci etkin seti sunucuyla aynı kaynaktan okur; etkin set F', () => {
    expect(ACTIVE_READER_SET).toBe('F');
    expect(READER_THRESHOLDS).toBe(READER_SETS.F);
    for (const doc of [...Object.values(CASES), ...Object.values(STATES)]) expect(readerTypeOf(doc)).toEqual(readerType(doc));
  });

  it('her set aynı eşik alanlarını taşır; A-D varsayılan sırada', () => {
    const fields = Object.keys(READER_SETS.A).sort();
    for (const set of Object.values(READER_SETS)) expect(Object.keys(set).filter(k => k !== 'order').sort()).toEqual(fields);
    for (const name of ['A', 'B', 'C', 'D'] as const) expect('order' in READER_SETS[name]).toBe(false);
  });

  it('E ve F kendi sırasıyla: kalem > gece > hafta sonu > kalp > sadık > kâşif > tutkun', () => {
    const { E, F } = READER_SETS;
    expect(E.order).toEqual(['pen', 'night_owl', 'weekend', 'heart', 'loyal', 'explorer', 'devotee', 'hunter']);
    const doc = base({ visitedStories: 4, rhythm: rhythm(4, 2, 0), writer, likesGiven: 3, topAuthor: { ...reader, stories: 3 },
      visitedByGenre: { romance: 1, fantasy: 1, mystery: 2 }, topGenre: 'mystery' });
    const steps: [Partial<WrappedUserDoc>, string][] = [
      [{}, 'pen'], [{ writer: null }, 'night_owl'], [{ rhythm: rhythm(4, 0, 3) }, 'weekend'],
      [{ rhythm: null }, 'heart'], [{ likesGiven: 0 }, 'loyal'],
    ];
    let current: WrappedUserDoc = doc;
    for (const [change, key] of steps) {
      current = { ...current, ...change };
      expect(readerTypeOf(current, E).key).toBe(key);
    }
    // Sadık yoksa: 3 tür F'de kâşif, E'de (4 tür ister) tutkun değil (%50) → avcı.
    current = { ...current, topAuthor: null };
    expect(readerTypeOf(current, F).key).toBe('explorer');
    expect(readerTypeOf(current, E).key).toBe('hunter');
    // Az saatli an: F 3 anı yeterli sayar, E saymaz.
    const few = base({ visitedStories: 3, rhythm: rhythm(3, 2, 0) });
    expect(readerTypeOf(few, F).key).toBe('night_owl');
    expect(readerTypeOf(few, E).key).toBe('hunter');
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
    expect(report.match(/devotee \+ tür kartı \(≥3 ziyaret\): \d+\/\d+/g)).toHaveLength(Object.keys(READER_SETS).length);
    expect(report).toMatch(/^  F \(etkin\): minMoments=3 /m);
    // A'da tek tutkun CASES.devotee (romantikte 3 ziyaret): tür kartını da görür.
    expect(report).toMatch(/^  A:[^]*?devotee \+ tür kartı \(≥3 ziyaret\): 1\/1 \(%100\)/m);
  });
});
