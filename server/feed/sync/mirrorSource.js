// Bir Firestore kaynağını bir Postgres tablosuna yansıtan dinleyici.
//
// push-worker/watchAdded.js deseninden türetildi, farkı: ilk anlık görüntü
// atlanmaz, TAM EŞİTLEME olarak yazılır (silinmişleri de temizler); sonraki
// added/modified/removed olayları satır satır uygulanır. Dinleyici koparsa
// 10 sn sonra yeniden bağlanır ve yeniden tam eşitleme yapar, böylece kopuk
// kaldığı sürede kaçan silmeler de yakalanır.
//
// Olaylar kaynak başına SIRAYLA işlenir (kuyruk); aynı satıra ait iki olay
// yer değiştirmez.
//
// Yazılamayan değişiklik KAYBOLMAZ: Firestore aynı olayı bir daha göndermez,
// bu yüzden eskiden tek bir Postgres hatası (bağlantı zaman aşımı, kopma)
// satırı bir sonraki yeniden başlatmaya kadar eski bırakıyordu (Sadık Okur
// gizlilik anahtarı: Firestore true, ayna false). Artık her değişiklik ayrı
// denenir, yazılamayan satırın SON hâli kuyruktan, artan aralıkla yeniden
// yazılır; aynı satırın daha yeni bir değişikliği yazılınca bekleyen düşer.
// Tam eşitleme yazılamazsa dinleyici baştan kurulup yeniden tam eşitlenir.
import { keyOf } from './mappers.js';
import { recordSync, removeRow, replaceAll, upsertRow } from './tables.js';

// `hooks` (isteğe bağlı): yazmadan ÖNCE çağrılır, böylece eski satır hâlâ
// okunabilir. stories bunu olay kartı üretmek için kullanır (sync/events.js).
//   full(rows)  → tam eşitlemede, replaceAll'dan önce
//   upsert(row) → canlı değişiklikte, satır yazılmadan önce
//   remove(key) → canlı silmede, satır silinmeden önce (users: hesap silme)
//   afterFull(rows) / afterUpsert(row) → yazıldıktan SONRA (follows: takipçi eşikleri, PR 4.12)
const RETRY_MIN_MS = 10_000;
const RETRY_MAX_MS = 5 * 60_000;

export function mirrorSource(pool, { source, query, table, toRow, hooks = {}, retryMinMs = RETRY_MIN_MS }) {
  const state = { attached: false, generation: 0, queue: Promise.resolve(), unsubscribe: null,
    failed: new Map(), retryMs: retryMinMs, retryTimer: null };

  const enqueue = work => {
    state.queue = state.queue.then(work).catch(error => {
      console.error(`[${source}] yazma hatası:`, error.message);
    });
    return state.queue;
  };

  const writeChange = async change => {
    if (change.type === 'removed') {
      const key = keyOf[table](change.doc);
      if (hooks.remove) await hooks.remove(key);
      await removeRow(pool, table, key);
      return;
    }
    const row = toRow(change.doc);
    // Geçersiz hâle gelen doküman (ör. authorId silindi) tablodan çıkar.
    if (row && hooks.upsert) await hooks.upsert(row);
    if (row) await upsertRow(pool, table, row);
    else await removeRow(pool, table, keyOf[table](change.doc));
    if (row && hooks.afterUpsert) await hooks.afterUpsert(row);
  };

  const scheduleRetry = () => {
    if (state.retryTimer || !state.failed.size) return;
    state.retryTimer = setTimeout(() => {
      state.retryTimer = null;
      enqueue(retryFailed);
    }, state.retryMs);
    state.retryTimer.unref?.();
  };

  /** Tek değişiklik: başarısızsa satırın son hâli bekleyenlere yazılır, sonraki değişikliği engellemez. */
  const applyChange = async change => {
    const id = keyOf[table](change.doc).join('/');
    try {
      await writeChange(change);
      state.failed.delete(id);
    } catch (error) {
      state.failed.set(id, change);
      console.error(`[${source}] satır yazılamadı (${id}), yeniden denenecek:`, error.message);
    }
  };

  async function retryFailed() {
    const pending = [...state.failed.values()];
    for (const change of pending) await applyChange(change);
    state.retryMs = state.failed.size ? Math.min(state.retryMs * 2, RETRY_MAX_MS) : retryMinMs;
    if (pending.length) console.log(`[${source}] yeniden deneme: ${pending.length - state.failed.size}/${pending.length} satır yazıldı`);
    scheduleRetry();
  }

  const applySnapshot = async (snapshot, isFirst) => {
    if (isFirst) {
      const rows = snapshot.docs.map(toRow).filter(Boolean);
      if (hooks.full) await hooks.full(rows);
      const removed = await replaceAll(pool, table, rows);
      // Görüntü her satırın son hâlini yazdı: bekleyen yeniden denemeler eskidir.
      state.failed.clear();
      state.retryMs = retryMinMs;
      if (hooks.afterFull) await hooks.afterFull(rows);
      await recordSync(pool, source, { full: true, rows: rows.length });
      console.log(`[${source}] tam eşitleme: ${rows.length} satır, ${removed} eski satır silindi`);
      return;
    }
    for (const change of snapshot.docChanges()) await applyChange(change);
    scheduleRetry();
    await recordSync(pool, source, { event: true });
  };

  const reattach = reason => {
    console.error(`[${source}] ${reason}, 10 sn sonra yeniden bağlanılacak`);
    state.attached = false;
    state.generation += 1; // eski dinleyicinin geç gelen görüntüleri yok sayılır
    state.unsubscribe?.();
    setTimeout(attach, 10_000).unref?.();
  };

  function attach() {
    state.generation += 1;
    const generation = state.generation;
    let first = true;
    state.unsubscribe = query.onSnapshot(snapshot => {
      if (generation !== state.generation) return;
      const isFirst = first;
      first = false;
      state.attached = true;
      enqueue(() => applySnapshot(snapshot, isFirst).catch(error => {
        if (!isFirst) throw error;
        // Yarım kalan tam eşitleme: silinmiş/değişmiş satırlar kaçmasın.
        if (generation === state.generation) reattach(`tam eşitleme yazılamadı (${error.message})`);
      }));
    }, error => {
      if (generation !== state.generation) return;
      reattach(`dinleyici hatası (${error?.message || error})`);
    });
  }

  attach();
  return {
    source,
    /** Nabız: yalnızca dinleyici bağlıyken; kopuksa /health bayatlığı görür. */
    heartbeat: () => (state.attached ? recordSync(pool, source) : Promise.resolve()),
    /** Testler için: kuyruk boşalınca çözülür. */
    idle: () => state.queue,
    pendingRetries: () => state.failed.size,
  };
}
