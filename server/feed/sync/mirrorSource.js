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
import { keyOf } from './mappers.js';
import { recordSync, removeRow, replaceAll, upsertRow } from './tables.js';

export function mirrorSource(pool, { source, query, table, toRow }) {
  const state = { attached: false, generation: 0, queue: Promise.resolve() };

  const enqueue = work => {
    state.queue = state.queue.then(work).catch(error => {
      console.error(`[${source}] yazma hatası:`, error.message);
    });
  };

  const applySnapshot = async (snapshot, isFirst) => {
    if (isFirst) {
      const rows = snapshot.docs.map(toRow).filter(Boolean);
      const removed = await replaceAll(pool, table, rows);
      await recordSync(pool, source, { full: true, rows: rows.length });
      console.log(`[${source}] tam eşitleme: ${rows.length} satır, ${removed} eski satır silindi`);
      return;
    }
    for (const change of snapshot.docChanges()) {
      if (change.type === 'removed') {
        await removeRow(pool, table, keyOf[table](change.doc));
        continue;
      }
      const row = toRow(change.doc);
      // Geçersiz hâle gelen doküman (ör. authorId silindi) tablodan çıkar.
      if (row) await upsertRow(pool, table, row);
      else await removeRow(pool, table, keyOf[table](change.doc));
    }
    await recordSync(pool, source, { event: true });
  };

  const attach = () => {
    state.generation += 1;
    const generation = state.generation;
    let first = true;
    const unsubscribe = query.onSnapshot(snapshot => {
      if (generation !== state.generation) return;
      const isFirst = first;
      first = false;
      state.attached = true;
      enqueue(() => applySnapshot(snapshot, isFirst));
    }, error => {
      console.error(`[${source}] dinleyici hatası, 10 sn sonra yeniden bağlanılacak:`, error?.message || error);
      state.attached = false;
      unsubscribe();
      setTimeout(attach, 10_000);
    });
  };

  attach();
  return {
    source,
    /** Nabız: yalnızca dinleyici bağlıyken; kopuksa /health bayatlığı görür. */
    heartbeat: () => (state.attached ? recordSync(pool, source) : Promise.resolve()),
  };
}
