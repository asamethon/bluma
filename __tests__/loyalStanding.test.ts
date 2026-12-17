import { isFresh, LOYAL_TTL_MS, readTimes, viewerStanding } from '@/features/loyal/utils/standing';

const signedIn = { signedIn: true, isAuthor: false };

describe('Sadık Okur: izleyicinin durumu', () => {
  it('yazar ve misafir için durum yok', () => {
    expect(viewerStanding({ rank: 2, toGo: 0, listed: true }, { signedIn: true, isAuthor: true })).toEqual({ kind: 'none' });
    expect(viewerStanding(undefined, { signedIn: false, isAuthor: false })).toEqual({ kind: 'none' });
  });

  it('listedeyse sıra; değilse kalan bölüm', () => {
    expect(viewerStanding({ rank: 3, toGo: 0, listed: true }, signedIn)).toEqual({ kind: 'listed', rank: 3 });
    expect(viewerStanding({ rank: 9, toGo: 3, listed: false }, signedIn)).toEqual({ kind: 'toGo', rank: 9, toGo: 3 });
  });

  it('bu gece giriyorsa ayrı metin; kalan bölüm yetmiyorsa yalnız sıra', () => {
    expect(viewerStanding({ rank: 4, toGo: 0, listed: false }, signedIn)).toEqual({ kind: 'tonight', rank: 4 });
    expect(viewerStanding({ rank: 12, toGo: null, listed: false }, signedIn)).toEqual({ kind: 'closer', rank: 12 });
  });

  it('20. sıranın altında (me yok) sıra numarası yok', () => {
    expect(viewerStanding(undefined, signedIn)).toEqual({ kind: 'closer', rank: null });
  });

  it('listelerde görünmeyi kapatan okura "yaklaşırsın" yerine gizli durumu', () => {
    const hidden = { ...signedIn, hidden: true };
    expect(viewerStanding(undefined, hidden)).toEqual({ kind: 'hidden' });
    expect(viewerStanding({ rank: 3, toGo: 0, listed: true }, hidden)).toEqual({ kind: 'hidden' });
    expect(viewerStanding(undefined, { signedIn: true, isAuthor: true, hidden: true })).toEqual({ kind: 'none' });
  });
});

describe('Sadık Okur: sayılar ve önbellek', () => {
  it('"2 kez": toplam bitiş / farklı bölüm, yuvarlanmış', () => {
    expect(readTimes(12, 12)).toBe(2);
    expect(readTimes(12, 0)).toBe(1);
    expect(readTimes(12, 3)).toBe(1);
    expect(readTimes(10, 20)).toBe(3);
    expect(readTimes(0, 4)).toBe(0);
  });

  it('liste bir saat geçerli; hiç alınmamışsa taze değil', () => {
    const now = 10 * LOYAL_TTL_MS;
    expect(isFresh(now - LOYAL_TTL_MS + 1, now)).toBe(true);
    expect(isFresh(now - LOYAL_TTL_MS, now)).toBe(false);
    expect(isFresh(0, now)).toBe(false);
  });
});
