import {
  OTA_CHECK_TIMEOUT_MS,
  OTA_DOWNLOAD_TIMEOUT_MS,
  OTA_RELOAD_GRACE_MS,
  OTA_SLOW_NOTICE_MS,
} from '../constants';

export type OtaSource = 'cold_start' | 'resume';
export type DeferReason = 'check_timeout' | 'download_timeout' | 'offline' | 'error';
export type ApplyResult = 'disabled' | 'remote_off' | 'busy' | 'current' | 'already_tried' | 'reload_stalled'
  | `deferred:${DeferReason}`;

/** Yeniden yüklemeden önce diske yazılan iz; yeni JS onu okuyup olayı kaydeder ve döngüyü keser. */
export interface ReloadMarker {
  updateId: string;
  source: OtaSource;
  waitMs: number;
  at: number;
  /** Arka plandan dönüşte kullanıcının bulunduğu rota (bkz. otaRoute). */
  route: string | null;
  /** Yeni JS bu izi gördü mü? Görülmüş iz yalnız "aynı paketi tekrar deneme" korumasıdır. */
  consumed: boolean;
}

type CheckResult = { isAvailable: boolean; isRollBackToEmbedded: boolean };
type FetchResult = { isNew: boolean; isRollBackToEmbedded: boolean; manifest?: { id?: string } };

export interface ApplierDeps {
  enabled: () => boolean;
  /** Uzaktan kapatma (`otaReload` bayrağı, önbellekten). false → hiç beklemeden eski davranış. */
  reloadAllowed: () => Promise<boolean>;
  online: () => Promise<boolean>;
  check: () => Promise<CheckResult>;
  fetch: () => Promise<FetchResult>;
  reload: () => Promise<void>;
  loadMarker: () => Promise<ReloadMarker | null>;
  saveMarker: (marker: ReloadMarker) => Promise<void>;
  /** Örtüde yazı gösterme anı (indirme OTA_SLOW_NOTICE_MS'i geçti). */
  onSlow: () => void;
  onDeferred: (reason: DeferReason, error?: unknown) => void;
  wait: (ms: number) => Promise<void>;
  now: () => number;
}

const TIMEOUT: unique symbol = Symbol('timeout');

/**
 * Splash/örtü arkasında: kontrol (≤3 sn) → varsa indirme (≤15 sn) → reloadAsync.
 * Süre dolarsa ya da hata olursa sonuç "deferred" döner ve çağıran uygulamayı açar;
 * yarım kalan indirme arka planda sürer, sonraki soğuk açılışta native taraf uygular.
 */
export function createOtaApplier(deps: ApplierDeps) {
  const state = { flight: null as Promise<ApplyResult> | null, downloading: null as Promise<unknown> | null };

  const within = <T>(work: Promise<T>, ms: number): Promise<T | typeof TIMEOUT> =>
    Promise.race([work, deps.wait(ms).then((): typeof TIMEOUT => TIMEOUT)]);

  const defer = (reason: DeferReason, error?: unknown): ApplyResult => {
    deps.onDeferred(reason, error);
    return `deferred:${reason}`;
  };

  async function run(source: OtaSource, route: string | null): Promise<ApplyResult> {
    // Kapalıysa kontrol/indirme/bekleme yok: periyodik arka plan kontrolü indirir,
    // native taraf sonraki soğuk açılışta uygular (anahtardan önceki davranış).
    if (!await deps.reloadAllowed().catch(() => true)) return 'remote_off';
    const startedAt = deps.now();
    let checked: CheckResult | null | typeof TIMEOUT;
    try {
      checked = await within((async () => (await deps.online() ? deps.check() : null))(),
        OTA_CHECK_TIMEOUT_MS);
    } catch (error) {
      return defer('error', error);
    }
    if (checked === TIMEOUT) return defer('check_timeout');
    if (checked === null) return defer('offline');
    if (!checked.isAvailable && !checked.isRollBackToEmbedded) return 'current';

    // İndirme süre sınırından sonra da sürer; periyodik kontrol onu ikinci kez başlatmaz.
    const download = deps.fetch();
    state.downloading = download.catch(() => null).finally(() => { state.downloading = null; });
    const slow = { done: false };
    void deps.wait(OTA_SLOW_NOTICE_MS).then(() => { if (!slow.done) deps.onSlow(); });
    let fetched: FetchResult | typeof TIMEOUT;
    try {
      fetched = await within(download, OTA_DOWNLOAD_TIMEOUT_MS);
    } catch (error) {
      return defer('error', error);
    } finally {
      slow.done = true;
    }
    if (fetched === TIMEOUT) return defer('download_timeout');
    if (!fetched.isNew && !fetched.isRollBackToEmbedded) return 'current';

    const updateId = fetched.manifest?.id ?? 'rollback';
    try {
      // Döngü koruması: bir kez yeniden yüklenmiş paket için ikinci reload yok.
      if ((await deps.loadMarker())?.updateId === updateId) return 'already_tried';
      await deps.saveMarker({
        updateId, source, route, waitMs: deps.now() - startedAt, at: deps.now(), consumed: false,
      });
      await deps.reload();
    } catch (error) {
      return defer('error', error);
    }
    // Normalde buraya gelinmez: JS yeniden başlar. Gelinirse örtü kalkar.
    await deps.wait(OTA_RELOAD_GRACE_MS);
    return 'reload_stalled';
  }

  return {
    /** Aynı anda tek akış; arka planda indirme sürerken yeni akış başlamaz. */
    apply(source: OtaSource, route: string | null = null): Promise<ApplyResult> {
      if (!deps.enabled()) return Promise.resolve('disabled');
      if (state.flight) return state.flight;
      if (state.downloading) return Promise.resolve('busy');
      state.flight = run(source, route).finally(() => { state.flight = null; });
      return state.flight;
    },
    /** Akış ya da süre aşımı sonrası arka plan indirmesi sürüyor mu? */
    busy: () => !!state.flight || !!state.downloading,
  };
}
