import { parseWrappedCommunity, parseWrappedUser } from '@/features/wrapped/utils/parseWrapped';
import { isWrappedVisible, parseWrappedConfig } from '@/features/wrapped/utils/visibility';

const at = (iso: string) => Date.parse(iso);

describe('Wrapped görünürlüğü', () => {
  const defaults = parseWrappedConfig(null);

  it('20 Aralık 00:00 (İstanbul) öncesi görünmez, sonrası görünür', () => {
    expect(isWrappedVisible(defaults, at('2026-12-19T20:59:59Z'), 'tr')).toBe(false);
    expect(isWrappedVisible(defaults, at('2026-12-19T21:00:00Z'), 'tr')).toBe(true);
  });

  it('15 Ocak bitince kapanır', () => {
    expect(isWrappedVisible(defaults, at('2027-01-15T20:59:59Z'), 'tr')).toBe(true);
    expect(isWrappedVisible(defaults, at('2027-01-15T21:00:00Z'), 'tr')).toBe(false);
  });

  it('bu yıl yalnız Türkçe arayüzde görünür', () => {
    expect(isWrappedVisible(defaults, at('2026-12-25T12:00:00Z'), 'en')).toBe(false);
    expect(isWrappedVisible(defaults, at('2026-12-25T12:00:00Z'), 'pt-BR')).toBe(false);
  });

  it('config/wrapped.enabled false iken pencere içinde de kapalı (OTA gerekmez)', () => {
    expect(isWrappedVisible(parseWrappedConfig({ enabled: false }), at('2026-12-25T12:00:00Z'), 'tr')).toBe(false);
  });

  it('tarihler ISO ya da Timestamp olabilir; okunamayan tarih varsayılana düşer', () => {
    const stamp = { toMillis: () => at('2026-12-18T00:00:00Z') };
    const early = parseWrappedConfig({ enabled: true, startsAt: stamp, endsAt: 'bozuk' });
    expect(isWrappedVisible(early, at('2026-12-18T12:00:00Z'), 'tr')).toBe(true);
    expect(early.endsAt).toBe(defaults.endsAt);
  });

  describe('testers', () => {
    const before = at('2026-12-06T12:00:00Z');
    const config = parseWrappedConfig({ enabled: true, testers: ['uid-samet', '', 42, null] });

    it('listedeki hesap pencere açılmadan görür', () => {
      expect(isWrappedVisible(config, before, 'tr', 'uid-samet')).toBe(true);
      expect(isWrappedVisible(config, at('2027-02-01T12:00:00Z'), 'tr', 'uid-samet')).toBe(true);
    });

    it('listede olmayan hesap ve misafir (uid yok) pencereye bağlı kalır', () => {
      expect(isWrappedVisible(config, before, 'tr', 'uid-baska')).toBe(false);
      expect(isWrappedVisible(config, before, 'tr', null)).toBe(false);
      expect(isWrappedVisible(config, before, 'tr')).toBe(false);
    });

    it('enabled=false test hesabını da kapatır', () => {
      const off = parseWrappedConfig({ enabled: false, testers: ['uid-samet'] });
      expect(isWrappedVisible(off, before, 'tr', 'uid-samet')).toBe(false);
    });

    it('dil koşulu test hesabında da geçerli', () => {
      expect(isWrappedVisible(config, before, 'en', 'uid-samet')).toBe(false);
    });

    it('geçersiz girdiler atılır; alan yoksa boş liste', () => {
      expect(config.testers).toEqual(['uid-samet']);
      expect(parseWrappedConfig({ enabled: true, testers: 'uid-samet' }).testers).toEqual([]);
      expect(defaults.testers).toEqual([]);
    });
  });
});

describe('Wrapped belgelerini ayrıştırma', () => {
  it('sürüm/yıl tutmayan belge reddedilir', () => {
    expect(parseWrappedUser({ version: 2, year: 2026 })).toBeNull();
    expect(parseWrappedUser({ version: 1, year: 2025 })).toBeNull();
    expect(parseWrappedCommunity({ year: 2025, members: 10 })).toBeNull();
  });

  it('topluluk sayıları güvenli sayıya çevrilir', () => {
    expect(parseWrappedCommunity({ year: 2026, members: 1500.4, publishedStories: -3 }))
      .toMatchObject({ members: 1500, publishedStories: 0 });
  });
});
