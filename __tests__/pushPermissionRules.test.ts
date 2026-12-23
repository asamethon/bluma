import {
  BANNER_SNOOZE_MS,
  EMPTY_PROMPT_RECORD,
  PROMPT_COOLDOWN_MS,
  PROMPT_MAX_SHOWS,
  SILENT_PROMPT_RECORD,
  canOfferPrompt,
  canShowBanner,
  canShowSettingsRow,
  deliversPush,
  shouldRequestProvisional,
  toPushPermission,
} from '@/features/notifications/utils/pushPermissionRules';

const NOW = 1_800_000_000_000;

describe('toPushPermission', () => {
  it('verilmiş izin', () => {
    expect(toPushPermission({ status: 'granted', canAskAgain: true })).toBe('granted');
  });
  it('iOS geçici izni ayrı bir durum (expo genel durumu undetermined döndürür)', () => {
    expect(toPushPermission({ status: 'undetermined', canAskAgain: true, ios: { status: 3 } })).toBe('provisional');
  });
  it('iOS tam izni (authorized = 2) granted', () => {
    expect(toPushPermission({ status: 'granted', canAskAgain: true, ios: { status: 2 } })).toBe('granted');
  });
  it('hiç sorulmamış: sistem penceresi açılabilir', () => {
    expect(toPushPermission({ status: 'undetermined', canAskAgain: true, ios: { status: 0 } })).toBe('askable');
  });
  it('iOS\'ta bir kez reddedilmiş: yalnızca Ayarlar\'dan', () => {
    expect(toPushPermission({ status: 'denied', canAskAgain: false })).toBe('blocked');
  });
  it('Android 13\'te bir kez reddedilmiş: bir kez daha sorulabilir', () => {
    expect(toPushPermission({ status: 'denied', canAskAgain: true })).toBe('askable');
  });
});

describe('deliversPush', () => {
  it('tam ve geçici izin bildirimi teslim eder', () => {
    expect(deliversPush('granted')).toBe(true);
    expect(deliversPush('provisional')).toBe(true);
  });
  it('kapalı, bilinmeyen ve desteklenmeyen teslim etmez', () => {
    for (const permission of ['askable', 'blocked', 'unsupported', null] as const) {
      expect(deliversPush(permission)).toBe(false);
    }
  });
});

describe('canOfferPrompt (değer anı: takip, yorum)', () => {
  it('izin kapalıysa ilk değer anında kart açılır', () => {
    expect(canOfferPrompt(EMPTY_PROMPT_RECORD, 'askable', NOW, 'follow')).toBe(true);
    expect(canOfferPrompt(EMPTY_PROMPT_RECORD, 'blocked', NOW, 'comment')).toBe(true);
  });
  it('izin varsa, geçiciyse ya da durum bilinmiyorsa açılmaz', () => {
    for (const permission of ['granted', 'provisional', 'unsupported', null] as const) {
      expect(canOfferPrompt(EMPTY_PROMPT_RECORD, permission, NOW, 'follow')).toBe(false);
    }
  });
  it('bekleme süresi dolmadan tekrar açılmaz', () => {
    const record = { ...EMPTY_PROMPT_RECORD, shows: 1, lastShownAt: NOW - PROMPT_COOLDOWN_MS + 1 };
    expect(canOfferPrompt(record, 'askable', NOW, 'follow')).toBe(false);
    expect(canOfferPrompt({ ...record, lastShownAt: NOW - PROMPT_COOLDOWN_MS }, 'askable', NOW, 'follow')).toBe(true);
  });
  it('sınır dolunca bir daha açılmaz', () => {
    expect(canOfferPrompt({ ...EMPTY_PROMPT_RECORD, shows: PROMPT_MAX_SHOWS }, 'askable', NOW, 'follow')).toBe(false);
  });
  it('kayıt okunamazsa susar', () => {
    expect(canOfferPrompt(SILENT_PROMPT_RECORD, 'askable', NOW, 'follow')).toBe(false);
  });
});

describe('canOfferPrompt (bölüm sonu: açık istek)', () => {
  it('okur "Haber ver" dedi: sıklık sınırı ve bekleme uygulanmaz', () => {
    const tired = { ...EMPTY_PROMPT_RECORD, shows: PROMPT_MAX_SHOWS, lastShownAt: NOW - 1 };
    expect(canOfferPrompt(tired, 'askable', NOW, 'chapter_end')).toBe(true);
    expect(canOfferPrompt(SILENT_PROMPT_RECORD, 'askable', NOW, 'chapter_end')).toBe(true);
  });
  it('geçici izin tam izne yükseltilmek üzere teklif edilir', () => {
    expect(canOfferPrompt(EMPTY_PROMPT_RECORD, 'provisional', NOW, 'chapter_end')).toBe(true);
  });
  it('Ayarlar\'da kapalıysa kart Ayarlar yolunu gösterir', () => {
    expect(canOfferPrompt(EMPTY_PROMPT_RECORD, 'blocked', NOW, 'chapter_end')).toBe(true);
  });
  it('tam izin, desteklenmeyen ve bilinmeyen durumda açılmaz', () => {
    for (const permission of ['granted', 'unsupported', null] as const) {
      expect(canOfferPrompt(EMPTY_PROMPT_RECORD, permission, NOW, 'chapter_end')).toBe(false);
    }
  });
});

describe('canShowBanner', () => {
  it('sorulabilir izinde ana sayfada ve bildirimler ekranında görünür', () => {
    expect(canShowBanner(EMPTY_PROMPT_RECORD, 'askable', NOW, 'home')).toBe(true);
    expect(canShowBanner(EMPTY_PROMPT_RECORD, 'askable', NOW, 'notifications')).toBe(true);
  });
  it('Ayarlar\'da kapalı kullanıcıya şerit hiçbir yerde çıkmaz', () => {
    expect(canShowBanner(EMPTY_PROMPT_RECORD, 'blocked', NOW, 'home')).toBe(false);
    expect(canShowBanner(EMPTY_PROMPT_RECORD, 'blocked', NOW, 'notifications')).toBe(false);
  });
  it('ana sayfada "Şimdi değil" sonrası bir hafta gizli kalır', () => {
    const record = { ...EMPTY_PROMPT_RECORD, bannerUntil: NOW + BANNER_SNOOZE_MS };
    expect(canShowBanner(record, 'askable', NOW, 'home')).toBe(false);
    expect(canShowBanner(record, 'askable', NOW + BANNER_SNOOZE_MS, 'home')).toBe(true);
  });
  it('bildirimler ekranında erteleme sayılmaz', () => {
    const record = { ...EMPTY_PROMPT_RECORD, bannerUntil: NOW + BANNER_SNOOZE_MS };
    expect(canShowBanner(record, 'askable', NOW, 'notifications')).toBe(true);
  });
  it('izin açıksa ya da geçiciyse görünmez', () => {
    for (const permission of ['granted', 'provisional', 'unsupported', null] as const) {
      expect(canShowBanner(EMPTY_PROMPT_RECORD, permission, NOW, 'home')).toBe(false);
    }
  });
});

describe('canShowSettingsRow', () => {
  it('yalnız Ayarlar\'da kapalı kullanıcıya, kapatılana kadar', () => {
    expect(canShowSettingsRow(EMPTY_PROMPT_RECORD, 'blocked')).toBe(true);
    expect(canShowSettingsRow({ ...EMPTY_PROMPT_RECORD, settingsRowHidden: true }, 'blocked')).toBe(false);
  });
  it('sorulabilir ya da açık izinde çıkmaz (oraya şerit/hiçbir şey)', () => {
    for (const permission of ['askable', 'granted', 'provisional', 'unsupported', null] as const) {
      expect(canShowSettingsRow(EMPTY_PROMPT_RECORD, permission)).toBe(false);
    }
  });
  it('kayıt okunamazsa susar', () => {
    expect(canShowSettingsRow(SILENT_PROMPT_RECORD, 'blocked')).toBe(false);
  });
});

describe('shouldRequestProvisional', () => {
  const ready = { platform: 'ios', permission: 'askable' as const, signedIn: true, onboarded: true };
  it('iOS, oturum açık, onboarding bitmiş, izin hiç sorulmamış: sessizce istenir', () => {
    expect(shouldRequestProvisional(ready)).toBe(true);
  });
  it('Android\'de istenmez', () => {
    expect(shouldRequestProvisional({ ...ready, platform: 'android' })).toBe(false);
  });
  it('onboarding bitmeden ya da oturum yokken istenmez', () => {
    expect(shouldRequestProvisional({ ...ready, onboarded: false })).toBe(false);
    expect(shouldRequestProvisional({ ...ready, signedIn: false })).toBe(false);
  });
  it('izin zaten sorulduysa (verildi, geçici, reddedildi) ya da bilinmiyorsa istenmez', () => {
    for (const permission of ['granted', 'provisional', 'blocked', 'unsupported', null] as const) {
      expect(shouldRequestProvisional({ ...ready, permission })).toBe(false);
    }
  });
});
