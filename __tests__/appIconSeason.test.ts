import {
  isSeasonOpen, needsRemoteRead, parseIconCollections, parseIconSeason, seasonalIconOf, shouldPrompt, shouldRevert, type IconSeason,
} from '../features/appIcon/utils/season';
// eslint-disable-next-line @typescript-eslint/no-require-imports -- düz dosya okuma; jest depo kökünde çalışır
const fs = require('fs');

const KNOWN = ['kis-gecesi', 'karli-cicek', 'kislik-bluma'];
const FALLBACK: IconSeason = {
  enabled: true, startsAt: Date.UTC(2026, 11, 14, 21), endsAt: Date.UTC(2027, 0, 6, 21),
  season: '2026-yilbasi', icons: KNOWN, testers: [],
};
const DEC_10 = Date.UTC(2026, 11, 10);
const DEC_20 = Date.UTC(2026, 11, 20);
const JAN_8 = Date.UTC(2027, 0, 8);

describe('config/seasonalIcon ayrıştırma', () => {
  it('belge yoksa gömülü sezon geçerli', () => {
    expect(parseIconSeason(null, KNOWN, FALLBACK)).toBe(FALLBACK);
  });
  it('binary\'de olmayan ikon yok sayılır; liste yoksa varsayılan liste', () => {
    expect(parseIconSeason({ enabled: true, icons: ['kis-gecesi', 'yok-boyle'] }, KNOWN, FALLBACK).icons).toEqual(['kis-gecesi']);
    expect(parseIconSeason({ enabled: true }, KNOWN, FALLBACK).icons).toEqual(KNOWN);
  });
  it('ISO metin ve Timestamp okunur, bozuk tarih varsayılana düşer', () => {
    const stamp = { toMillis: () => DEC_10 };
    const parsed = parseIconSeason({ enabled: true, startsAt: stamp, endsAt: 'bozuk' }, KNOWN, FALLBACK);
    expect(parsed.startsAt).toBe(DEC_10);
    expect(parsed.endsAt).toBe(FALLBACK.endsAt);
    expect(parseIconSeason({ enabled: true, endsAt: '2027-01-10T00:00:00.000Z' }, KNOWN, FALLBACK).endsAt)
      .toBe(Date.UTC(2027, 0, 10));
  });
  it('enabled açıkça true değilse kapalı', () => {
    expect(parseIconSeason({ icons: KNOWN }, KNOWN, FALLBACK).enabled).toBe(false);
  });
});

describe('sezon kararları', () => {
  it('pencere içinde açık; dışında, kapalıyken ya da ikonsuzken kapalı', () => {
    expect(isSeasonOpen(FALLBACK, DEC_20)).toBe(true);
    expect(isSeasonOpen(FALLBACK, DEC_10)).toBe(false);
    expect(isSeasonOpen(FALLBACK, JAN_8)).toBe(false);
    expect(isSeasonOpen({ ...FALLBACK, enabled: false }, DEC_20)).toBe(false);
    expect(isSeasonOpen({ ...FALLBACK, icons: [] }, DEC_20)).toBe(false);
  });
  it('testers pencere dışında da görür, kapalı bayrakta görmez', () => {
    const season = { ...FALLBACK, testers: ['u1'] };
    expect(isSeasonOpen(season, DEC_10, 'u1')).toBe(true);
    expect(isSeasonOpen({ ...season, enabled: false }, DEC_10, 'u1')).toBe(false);
  });
  it('sezon bitince alternatif ikondaki cihaz normale döner; normaldeki dokunulmaz', () => {
    expect(shouldRevert(FALLBACK, JAN_8, 'kis-gecesi')).toBe(true);
    expect(shouldRevert(FALLBACK, DEC_20, 'kis-gecesi')).toBe(false);
    expect(shouldRevert(FALLBACK, JAN_8, 'default')).toBe(false);
    expect(shouldRevert({ ...FALLBACK, testers: ['u1'] }, JAN_8, 'kis-gecesi', 'u1')).toBe(false);
  });
  it('kapatma anahtarı kimseyi zorla döndürmez (yalnız endsAt döndürür)', () => {
    expect(shouldRevert({ ...FALLBACK, enabled: false }, DEC_20, 'kis-gecesi')).toBe(false);
  });
  it('sezon dışında ve normal ikonda uzak okuma yok', () => {
    const grace = 30 * 24 * 3600 * 1000;
    expect(needsRemoteRead(DEC_20, 'default', FALLBACK.endsAt, grace)).toBe(true);
    expect(needsRemoteRead(Date.UTC(2027, 2, 1), 'default', FALLBACK.endsAt, grace)).toBe(false);
    expect(needsRemoteRead(Date.UTC(2027, 2, 1), 'karli-cicek', FALLBACK.endsAt, grace)).toBe(true);
  });
  it('kart: destek + açık sezon + normal ikon + görülmemiş', () => {
    const base = { supported: true, open: true, current: 'default', seen: false };
    expect(shouldPrompt(base)).toBe(true);
    expect(shouldPrompt({ ...base, supported: false })).toBe(false);
    expect(shouldPrompt({ ...base, open: false })).toBe(false);
    expect(shouldPrompt({ ...base, current: 'kis-gecesi' })).toBe(false);
    expect(shouldPrompt({ ...base, seen: true })).toBe(false);
  });
});

describe('Yıldızlar koleksiyonu (config/appIcons)', () => {
  it('varsayılan kapalı: belge yok, alan yok ya da true değilse gizli', () => {
    expect(parseIconCollections(null).stars).toBe(false);
    expect(parseIconCollections({}).stars).toBe(false);
    expect(parseIconCollections({ collections: { stars: {} } }).stars).toBe(false);
    expect(parseIconCollections({ collections: { stars: { enabled: 'true' } } }).stars).toBe(false);
    expect(parseIconCollections({ collections: { stars: { enabled: true } } }).stars).toBe(true);
  });
  it('sezon sonu yıldız ikonuna dokunmaz; sezon ikonu yine döner', () => {
    expect(shouldRevert(FALLBACK, JAN_8, seasonalIconOf('sade', KNOWN))).toBe(false);
    expect(shouldRevert(FALLBACK, JAN_8, seasonalIconOf('kis-gecesi', KNOWN))).toBe(true);
  });
  it('yıldız ikonundayken sezon dışında config okunmaz', () => {
    const grace = 30 * 24 * 3600 * 1000;
    expect(needsRemoteRead(Date.UTC(2027, 2, 1), seasonalIconOf('gece-neonu', KNOWN), FALLBACK.endsAt, grace)).toBe(false);
  });
  it('uzak sezon config\'i yıldız ikonu sunamaz', () => {
    expect(parseIconSeason({ enabled: true, icons: ['sade', 'kis-gecesi'] }, KNOWN, FALLBACK).icons).toEqual(['kis-gecesi']);
  });
});

describe('ikon listesi tek kaynakta', () => {
  const { icons } = JSON.parse(fs.readFileSync('assets/app-icons/icons.json', 'utf8')) as { icons: { id: string; collection: string }[] };
  const previews = fs.readFileSync('features/appIcon/previews.ts', 'utf8') as string;
  const tr = JSON.parse(fs.readFileSync('i18n/locales/tr.json', 'utf8'));
  // Sezon ikonları tam set; kalıcı koleksiyonda koyu/tonlu ve monokrom isteğe bağlı (sistem varsayılanı).
  const REQUIRED: Record<string, string[]> = {
    season: ['ios-light.png', 'ios-dark.png', 'ios-tinted.png', 'android-foreground.png', 'android-background.png', 'android-monochrome.png', 'picker.png'],
    stars: ['ios-light.png', 'android-foreground.png', 'android-background.png', 'picker.png'],
  };

  it('sezon ikonları değişmedi; beş yıldız ikonu ayrı koleksiyonda', () => {
    expect(icons.filter(icon => icon.collection === 'season').map(icon => icon.id)).toEqual(KNOWN);
    expect(icons.filter(icon => icon.collection === 'stars').map(icon => icon.id).sort())
      .toEqual(['cam-yildiz', 'gece-neonu', 'katmanli', 'sade', 'yildiz-tozu']);
  });

  it.each(icons.map(icon => [icon.id, icon.collection]))('%s (%s): görselleri, önizlemesi ve adı var', (id, collection) => {
    expect(REQUIRED[collection]).toBeDefined();
    for (const file of REQUIRED[collection]) {
      expect(fs.existsSync(`assets/app-icons/${id}/${file}`)).toBe(true);
    }
    expect(previews).toMatch(new RegExp(`'?${id}'?: require\\('@/assets/app-icons/${id}/picker\\.png'\\)`));
    expect(typeof tr.appIcon.option[id]).toBe('string');
  });
});
