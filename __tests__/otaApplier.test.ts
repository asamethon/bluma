import {
  OTA_CHECK_TIMEOUT_MS,
  OTA_DOWNLOAD_TIMEOUT_MS,
  OTA_RELOAD_GRACE_MS,
  OTA_SLOW_NOTICE_MS,
} from '@/features/updates/constants';
import { createOtaApplier, type ApplierDeps, type ReloadMarker } from '@/features/updates/services/otaApplier';

import { readLaunchRecord } from '@/features/updates/services/otaLaunchRecord';

type Fetched = Awaited<ReturnType<ApplierDeps['fetch']>>;
type Checked = Awaited<ReturnType<ApplierDeps['check']>>;

// expo-updates'in yerine geçen sahte bağımlılıklar: süreler jest sahte saatiyle ilerler.
function setup() {
  const disk = { marker: null as ReloadMarker | null };
  const deps = {
    enabled: jest.fn<boolean, []>(() => true),
    reloadAllowed: jest.fn<Promise<boolean>, []>(async () => true),
    online: jest.fn<Promise<boolean>, []>(async () => true),
    check: jest.fn<Promise<Checked>, []>(async () => ({ isAvailable: true, isRollBackToEmbedded: false })),
    fetch: jest.fn<Promise<Fetched>, []>(async () => ({ isNew: true, isRollBackToEmbedded: false, manifest: { id: 'u2' } })),
    reload: jest.fn<Promise<void>, []>(async () => {}),
    loadMarker: jest.fn(async () => disk.marker),
    saveMarker: jest.fn(async (marker: ReloadMarker) => { disk.marker = marker; }),
    onSlow: jest.fn(),
    onDeferred: jest.fn(),
    wait: (ms: number) => new Promise<void>(resolve => { setTimeout(resolve, ms); }),
    now: () => Date.now(),
  } satisfies ApplierDeps;
  return { deps, disk, applier: createOtaApplier(deps) };
}

/** `ms` sonra çözülen iş (indirme/kontrol süresini taklit eder). */
const after = <T>(ms: number, value: T) => new Promise<T>(resolve => { setTimeout(() => resolve(value), ms); });
const never = <T>() => new Promise<T>(() => {});

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(1_000_000);
});
afterEach(() => jest.useRealTimers());

async function settle<T>(promise: Promise<T>, ms = OTA_DOWNLOAD_TIMEOUT_MS + OTA_RELOAD_GRACE_MS + 1_000) {
  await jest.advanceTimersByTimeAsync(ms);
  return promise;
}

describe('OTA açılış/dönüş uygulaması', () => {
  it('devre dışıyken (__DEV__, Expo Go, isEnabled=false) hiçbir şey yapmaz', async () => {
    const { deps, applier } = setup();
    deps.enabled.mockReturnValue(false);
    expect(await applier.apply('cold_start')).toBe('disabled');
    expect(deps.online).not.toHaveBeenCalled();
    expect(deps.check).not.toHaveBeenCalled();
  });

  it('uzaktan kapatma (otaReload=false): soğuk açılışta da dönüşte de hiç beklemeden eski davranış', async () => {
    for (const source of ['cold_start', 'resume'] as const) {
      const { deps, applier } = setup();
      deps.reloadAllowed.mockResolvedValue(false);
      expect(await applier.apply(source, '/story/s1')).toBe('remote_off');
      expect(deps.online).not.toHaveBeenCalled();
      expect(deps.check).not.toHaveBeenCalled();
      expect(deps.fetch).not.toHaveBeenCalled();
      expect(deps.reload).not.toHaveBeenCalled();
      expect(deps.onDeferred).not.toHaveBeenCalled();
    }
  });

  it('anahtar okunamazsa açık sayılır', async () => {
    const { deps, applier } = setup();
    deps.reloadAllowed.mockRejectedValue(new Error('disk'));
    await settle(applier.apply('cold_start'));
    expect(deps.reload).toHaveBeenCalledTimes(1);
  });

  it('çevrimdışıysa hemen açılır, kontrol yapılmaz', async () => {
    const { deps, applier } = setup();
    deps.online.mockResolvedValue(false);
    expect(await applier.apply('cold_start')).toBe('deferred:offline');
    expect(deps.check).not.toHaveBeenCalled();
    expect(deps.onDeferred).toHaveBeenCalledWith('offline', undefined);
  });

  it('kontrol 3 sn içinde yanıt vermezse açılır ve indirmeye geçmez', async () => {
    const { deps, applier } = setup();
    deps.check.mockReturnValue(never());
    const result = applier.apply('cold_start');
    await jest.advanceTimersByTimeAsync(OTA_CHECK_TIMEOUT_MS - 1);
    expect(deps.onDeferred).not.toHaveBeenCalled();
    expect(await settle(result, 1)).toBe('deferred:check_timeout');
    expect(deps.fetch).not.toHaveBeenCalled();
    expect(deps.reload).not.toHaveBeenCalled();
  });

  it('kontrol hatası açılışı bekletmez', async () => {
    const { deps, applier } = setup();
    deps.check.mockRejectedValue(new Error('ağ'));
    expect(await applier.apply('cold_start')).toBe('deferred:error');
    expect(deps.onDeferred).toHaveBeenCalledWith('error', expect.any(Error));
  });

  it('güncelleme yoksa indirme ve reload yok', async () => {
    const { deps, applier } = setup();
    deps.check.mockResolvedValue({ isAvailable: false, isRollBackToEmbedded: false });
    expect(await applier.apply('cold_start')).toBe('current');
    expect(deps.fetch).not.toHaveBeenCalled();
    expect(deps.reload).not.toHaveBeenCalled();
  });

  it('hızlı indirmede yazı çıkmadan tek reload yapar ve izi önce yazar', async () => {
    const { deps, disk, applier } = setup();
    deps.fetch.mockReturnValue(after(800, { isNew: true, isRollBackToEmbedded: false, manifest: { id: 'u2' } }));
    const result = applier.apply('cold_start');
    await jest.advanceTimersByTimeAsync(900);
    expect(deps.reload).toHaveBeenCalledTimes(1);
    expect(disk.marker).toMatchObject({ updateId: 'u2', source: 'cold_start', waitMs: 800, consumed: false });
    expect(deps.saveMarker.mock.invocationCallOrder[0]).toBeLessThan(deps.reload.mock.invocationCallOrder[0]);
    expect(await settle(result)).toBe('reload_stalled');
    expect(deps.onSlow).not.toHaveBeenCalled();
  });

  it('indirme 1,5 sn\'yi geçince "Yeni sürüm yükleniyor" yazısını açar', async () => {
    const { deps, applier } = setup();
    deps.fetch.mockReturnValue(after(4_000, { isNew: true, isRollBackToEmbedded: false, manifest: { id: 'u2' } }));
    const result = applier.apply('cold_start');
    await jest.advanceTimersByTimeAsync(OTA_SLOW_NOTICE_MS - 1);
    expect(deps.onSlow).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    expect(deps.onSlow).toHaveBeenCalledTimes(1);
    await settle(result);
    expect(deps.reload).toHaveBeenCalledTimes(1);
  });

  it('15 sn sınırının hemen içinde biten indirme yine uygulanır', async () => {
    const { deps, applier } = setup();
    deps.fetch.mockReturnValue(after(OTA_DOWNLOAD_TIMEOUT_MS - 1, {
      isNew: true, isRollBackToEmbedded: false, manifest: { id: 'u2' },
    }));
    await settle(applier.apply('cold_start'));
    expect(deps.reload).toHaveBeenCalledTimes(1);
  });

  it('indirme 15 sn\'yi geçerse açılır; indirme arka planda sürer, ikinci akış başlamaz', async () => {
    const { deps, applier } = setup();
    deps.fetch.mockReturnValue(after(40_000, { isNew: true, isRollBackToEmbedded: false, manifest: { id: 'u2' } }));
    const result = applier.apply('cold_start');
    await jest.advanceTimersByTimeAsync(OTA_DOWNLOAD_TIMEOUT_MS);
    expect(await result).toBe('deferred:download_timeout');
    expect(deps.reload).not.toHaveBeenCalled();
    expect(applier.busy()).toBe(true);
    expect(await applier.apply('resume')).toBe('busy');
    await jest.advanceTimersByTimeAsync(40_000);
    expect(applier.busy()).toBe(false);
    expect(deps.reload).not.toHaveBeenCalled();
  });

  it('indirme hatasında açılır', async () => {
    const { deps, applier } = setup();
    deps.fetch.mockRejectedValue(new Error('disk'));
    expect(await settle(applier.apply('cold_start'))).toBe('deferred:error');
    expect(deps.reload).not.toHaveBeenCalled();
  });

  it('reloadAsync reddedilirse açılır (sonsuz splash yok)', async () => {
    const { deps, applier } = setup();
    deps.reload.mockRejectedValue(new Error('ERR_UPDATES_RELOAD'));
    expect(await settle(applier.apply('cold_start'))).toBe('deferred:error');
  });

  it('eşzamanlı çağrılar tek akışı paylaşır', async () => {
    const { deps, applier } = setup();
    const first = applier.apply('cold_start');
    expect(applier.apply('resume')).toBe(first);
    await settle(first);
    expect(deps.check).toHaveBeenCalledTimes(1);
  });

  it('arka plandan dönüşte rotayı ve kaynağı ize yazar', async () => {
    const { disk, applier } = setup();
    await settle(applier.apply('resume', '/story/s1'));
    expect(disk.marker).toMatchObject({ source: 'resume', route: '/story/s1', updateId: 'u2' });
  });
});

describe('Tek reload ve döngü koruması', () => {
  const running = (updateId: string | null, isEmbeddedLaunch = false) => ({ updateId, isEmbeddedLaunch });

  it('reload sonrası açılış: olay kaydedilir, tekrar kontrol yok, aynı paket bir daha denenmez', async () => {
    const { deps, disk, applier } = setup();
    await settle(applier.apply('cold_start'));
    const record = readLaunchRecord(disk.marker, running('u2'), Date.now());
    expect(record).toMatchObject({ reloaded: true, applied: { source: 'cold_start' }, restoreRoute: null });
    disk.marker = record.nextMarker;
    // Sunucu aynı paketi yine "var" derse (ör. reload eski pakete düştüyse) ikinci reload yok.
    deps.reload.mockClear();
    expect(await settle(applier.apply('resume'))).toBe('already_tried');
    expect(deps.reload).not.toHaveBeenCalled();
  });

  it('görülmüş iz bir sonraki açılışı "yeniden yüklenmiş" saymaz', () => {
    const marker: ReloadMarker = {
      updateId: 'u2', source: 'resume', route: '/story/s1', waitMs: 900, at: Date.now(), consumed: true,
    };
    expect(readLaunchRecord(marker, running('u2'), Date.now()).reloaded).toBe(false);
  });

  it('dönüşte kaydedilen rota yalnız resume için geri verilir', () => {
    const marker: ReloadMarker = {
      updateId: 'u2', source: 'resume', route: '/story/s1', waitMs: 900, at: Date.now(), consumed: false,
    };
    expect(readLaunchRecord(marker, running('u2'), Date.now())).toMatchObject({
      reloaded: true, applied: { source: 'resume', waitMs: 900 }, restoreRoute: '/story/s1',
    });
  });

  it('reload yeni paketi açamadıysa olay yazılmaz ama döngü yine kesilir', () => {
    const marker: ReloadMarker = {
      updateId: 'u2', source: 'cold_start', route: null, waitMs: 500, at: Date.now(), consumed: false,
    };
    const record = readLaunchRecord(marker, running('u1'), Date.now());
    expect(record).toMatchObject({ reloaded: true, applied: null });
    expect(record.nextMarker?.consumed).toBe(true);
  });

  it('bayat iz (reload hiç gerçekleşmedi) açılışı engellemez', () => {
    const marker: ReloadMarker = {
      updateId: 'u2', source: 'cold_start', route: null, waitMs: 500, at: Date.now() - 10 * 60_000, consumed: false,
    };
    expect(readLaunchRecord(marker, running('u2'), Date.now())).toMatchObject({ reloaded: false, applied: null });
  });

  it('gömülü pakete geri dönüş (rollback) de uygulanmış sayılır', () => {
    const marker: ReloadMarker = {
      updateId: 'rollback', source: 'cold_start', route: null, waitMs: 700, at: Date.now(), consumed: false,
    };
    expect(readLaunchRecord(marker, running('embedded', true), Date.now()).applied).toEqual({
      source: 'cold_start', waitMs: 700,
    });
  });
});
