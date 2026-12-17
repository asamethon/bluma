/** Bu açılışta çalışan paket: OTA kimliği ya da binary'deki gömülü paket. */
export interface RunningUpdate {
  updateId: string | null;
  isEmbeddedLaunch: boolean;
  isEmergencyLaunch: boolean;
}

export const EMBEDDED = 'embedded';

export interface LaunchChange {
  /** Diske yazılacak "son açılan paket" (değişmediyse ya da acil açılışsa null). */
  store: string | null;
  /** Yeni paket bu açılışta native tarafça uygulanmış: `ota_applied` olayı. */
  applied: { kind: 'update' | 'rollback'; updateId: string } | null;
}

/**
 * Önceki açılıştaki paket ile şimdikini karşılaştırır. Native taraf güncellemeyi
 * soğuk açılışta yüklediği için "uygulandı" = paket kimliği açılıştan açılışa değişti.
 * - İlk kayıt (yeni kurulum ya da bu sürüme ilk geçiş): olay yok, yalnız kayıt.
 * - Acil açılış (paket çöktü, gömülüye düşüldü): olay da kayıt da yok; ayrıca
 *   raporlanır (updateTelemetry) ve sonraki normal açılış aynı paketi yeniden dener.
 */
export function detectLaunchChange(previous: string | null, running: RunningUpdate): LaunchChange {
  if (running.isEmergencyLaunch) return { store: null, applied: null };
  const current = running.isEmbeddedLaunch || !running.updateId ? EMBEDDED : running.updateId;
  if (previous === current) return { store: null, applied: null };
  if (previous === null) return { store: current, applied: null };
  return {
    store: current,
    applied: current === EMBEDDED
      ? { kind: 'rollback', updateId: EMBEDDED }
      : { kind: 'update', updateId: current },
  };
}
