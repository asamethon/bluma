/**
 * "Şu an okuyor" saf yardımcıları (docs/V4-FAZ3-PLANI.md §3). Eşik sunucuda da
 * uygulanır (`server/feed/services/presence.js`, "N kişi bekliyor" ile aynı);
 * istemci yine de altını çizmez ki eski ya da hatalı yanıt kişiyi ele vermesin.
 */
export const LIVE_READERS_THRESHOLD = 3;
/** Sunucunun tek istekte kabul ettiği en çok hikâye. */
export const LIVE_READERS_MAX_IDS = 50;

/** Görünen hikâye kimlikleri → istek anahtarı (sıralı ilk görünüş, tekil, ≤50). Boşsa ''. */
export function liveReaderIdsKey(ids: readonly (string | null | undefined)[]): string {
  const unique: string[] = [];
  for (const id of ids) {
    if (!id || id.includes(',') || unique.includes(id)) continue;
    unique.push(id);
    if (unique.length === LIVE_READERS_MAX_IDS) break;
  }
  return unique.join(',');
}

/** `GET /v1/presence` gövdesi → yalnız istenen ve eşiği geçen hikâyeler. */
export function parseLiveReaderCounts(body: unknown, ids: readonly string[]): Record<string, number> {
  const raw = (body as { counts?: unknown } | null)?.counts;
  if (!raw || typeof raw !== 'object') return {};
  const counts: Record<string, number> = {};
  for (const id of ids) {
    const value = (raw as Record<string, unknown>)[id];
    if (typeof value === 'number' && Number.isInteger(value) && value >= LIVE_READERS_THRESHOLD) counts[id] = value;
  }
  return counts;
}

export type HeartbeatDeps = {
  beat: () => Promise<unknown>;
  leave: () => Promise<unknown>;
  isOffline: () => boolean;
  setTimer: (run: () => void, ms: number) => unknown;
  clearTimer: (timer: unknown) => void;
  /** İlk sinyal gecikmesi: hızlı geçenler sayılmaz. */
  firstDelayMs?: number;
  intervalMs?: number;
};

/**
 * Okuyucu kalp atışı zamanlayıcısı. `resume` ilk sinyali gecikmeyle kurar,
 * sonra aralıkla sürer; `pause` zamanlayıcıyı keser ve sinyal gitmişse çıkışı
 * bildirir (en iyi çaba). Ağ yoksa ya da istek düşerse o tur sessizce atlanır.
 */
export function createHeartbeat({
  beat, leave, isOffline, setTimer, clearTimer, firstDelayMs = 15_000, intervalMs = 60_000,
}: HeartbeatDeps) {
  let timer: unknown = null;
  let sent = false;
  let running = false;

  const clear = () => {
    if (timer !== null) clearTimer(timer);
    timer = null;
  };
  const schedule = (ms: number) => {
    clear();
    timer = setTimer(tick, ms);
  };
  async function tick() {
    timer = null;
    if (!running) return;
    if (!isOffline()) {
      try {
        await beat();
        sent = true;
      } catch {
        // Hız sınırı, ağ, sunucu: sessizce bir sonraki tura.
      }
    }
    if (running) schedule(intervalMs);
  }

  return {
    resume() {
      if (running) return;
      running = true;
      schedule(firstDelayMs);
    },
    pause() {
      running = false;
      clear();
      if (sent) {
        sent = false;
        leave().catch(() => {});
      }
    },
  };
}
