import { OTA_RELOAD_MARKER_TTL_MS } from '../constants';
import type { OtaSource, ReloadMarker } from './otaApplier';

export interface RunningUpdate {
  updateId: string | null;
  isEmbeddedLaunch: boolean;
}

export interface LaunchRecord {
  /** Bu açılış bizim reloadAsync'imizin sonucu: açılışta yeniden kontrol yapılmaz. */
  reloaded: boolean;
  /** Yeni paket gerçekten çalışıyorsa analitiğe yazılacak olay. */
  applied: { source: OtaSource; waitMs: number } | null;
  /** Arka plandan dönüşte kaydedilen rota; açılış bitince oraya dönülür. */
  restoreRoute: string | null;
  /** Diske geri yazılacak iz (görüldü olarak işaretli) ya da dokunma. */
  nextMarker: ReloadMarker | null;
}

/**
 * Soğuk açılışta okunur. Taze ve görülmemiş iz = reload'dan yeni çıktık.
 * Görülen iz silinmez: aynı updateId tekrar gelirse applier yeniden yüklemez.
 */
export function readLaunchRecord(marker: ReloadMarker | null, running: RunningUpdate, now: number): LaunchRecord {
  const none: LaunchRecord = { reloaded: false, applied: null, restoreRoute: null, nextMarker: null };
  if (!marker || marker.consumed) return none;
  const nextMarker = { ...marker, consumed: true };
  if (now - marker.at > OTA_RELOAD_MARKER_TTL_MS) return { ...none, nextMarker };

  const runningMatches = marker.updateId === 'rollback'
    ? running.isEmbeddedLaunch
    : !running.isEmbeddedLaunch && running.updateId === marker.updateId;
  return {
    reloaded: true,
    applied: runningMatches ? { source: marker.source, waitMs: marker.waitMs } : null,
    restoreRoute: marker.source === 'resume' ? marker.route : null,
    nextMarker,
  };
}
