/**
 * Beğeni / yeniden paylaşım isteklerini gönderi+tür başına sıraya koyar.
 * Arka arkaya dokunuşta (beğen → vazgeç → beğen) yalnız son niyet önemlidir:
 * uçuştaki istek bitince niyet değiştiyse bir istek daha atılır, değişmediyse
 * sunucunun cevabı yazılır. Hata olursa ekran son niyetin tersine döner.
 * Saf: ağ ve store arayan tarafından verilir.
 */
export interface ReactionResult {
  active: boolean;
  count: number;
}

export interface ReactionQueueDeps {
  send: (postId: string, kind: 'like' | 'repost', on: boolean) => Promise<ReactionResult>;
  settled: (postId: string, kind: 'like' | 'repost', result: ReactionResult) => void;
  failed: (postId: string, kind: 'like' | 'repost', wanted: boolean, error: unknown) => void;
}

export function createReactionQueue({ send, settled, failed }: ReactionQueueDeps) {
  const desired = new Map<string, boolean>();
  const inflight = new Set<string>();

  async function flush(postId: string, kind: 'like' | 'repost') {
    const key = `${kind}:${postId}`;
    if (inflight.has(key)) return;
    inflight.add(key);
    try {
      for (;;) {
        const wanted = desired.get(key);
        if (wanted === undefined) return;
        let result: ReactionResult;
        try {
          result = await send(postId, kind, wanted);
        } catch (error) {
          desired.delete(key);
          failed(postId, kind, wanted, error);
          return;
        }
        if (desired.get(key) === wanted) {
          desired.delete(key);
          settled(postId, kind, result);
          return;
        }
      }
    } finally {
      inflight.delete(key);
    }
  }

  return {
    /** Ekran optimistic olarak güncellendikten sonra çağrılır. */
    want(postId: string, kind: 'like' | 'repost', on: boolean) {
      desired.set(`${kind}:${postId}`, on);
      return flush(postId, kind);
    },
  };
}
