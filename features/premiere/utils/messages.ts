import type { PremiereMessage } from '../types';

/** İyimser gönderimin geçici kimliği; sunucu kimliği gelince yer değiştirir. */
export const PENDING_PREFIX = 'pending:';
export const isPending = (id: string) => id.startsWith(PENDING_PREFIX);

const numeric = (id: string) => (isPending(id) ? Number.NaN : Number(id));

/** `after` imleci: listedeki en büyük sunucu kimliği (geçiciler sayılmaz). */
export function lastServerId(messages: readonly PremiereMessage[]): string | null {
  let best = -1;
  for (const message of messages) {
    const id = numeric(message.id);
    if (Number.isFinite(id) && id > best) best = id;
  }
  return best < 0 ? null : String(best);
}

/**
 * Yoklama sonucunu listeye katar: eskiden yeniye, kimlikle tekil, silinenler
 * (`removedIds`) çıkar. Aynı metinli bekleyen iyimser mesaj sunucudaki
 * karşılığı gelince düşer (gönderim yanıtından önce yoklama yetişirse).
 */
export function mergeMessages(current: readonly PremiereMessage[], incoming: readonly PremiereMessage[],
  removedIds: readonly string[] = []): PremiereMessage[] {
  const removed = new Set(removedIds);
  const byId = new Map<string, PremiereMessage>();
  for (const message of current) if (!removed.has(message.id)) byId.set(message.id, message);
  for (const message of incoming) {
    if (removed.has(message.id)) continue;
    if (message.mine) {
      const twin = [...byId.values()].find(item => isPending(item.id) && item.body === message.body);
      if (twin) byId.delete(twin.id);
    }
    byId.set(message.id, message);
  }
  return [...byId.values()].sort(compareMessages);
}

function compareMessages(a: PremiereMessage, b: PremiereMessage) {
  const pendingA = isPending(a.id);
  const pendingB = isPending(b.id);
  if (pendingA !== pendingB) return pendingA ? 1 : -1;
  if (pendingA) return a.createdAt.localeCompare(b.createdAt);
  return numeric(a.id) - numeric(b.id);
}

/** Bekleyen mesajı sunucunun döndürdüğüyle değiştirir (yoklama önce getirdiyse yalnız siler). */
export function settlePending(current: readonly PremiereMessage[], pendingId: string,
  message: PremiereMessage): PremiereMessage[] {
  const rest = current.filter(item => item.id !== pendingId);
  return rest.some(item => item.id === message.id) ? rest : mergeMessages(rest, [message]);
}

/**
 * Görünen mesajlar: engellenen kişiler (sunucu da süzer; engel odadayken
 * eklendiyse istemci hemen gizler) ve kişinin şikâyet ettikleri çıkar.
 */
export function visibleMessages(messages: readonly PremiereMessage[], blocked: ReadonlySet<string>,
  hidden: ReadonlySet<string>): PremiereMessage[] {
  if (!blocked.size && !hidden.size) return messages as PremiereMessage[];
  return messages.filter(message => !blocked.has(message.user.id) && !hidden.has(message.id));
}

/** "N yeni mesaj": kullanıcının gördüğü son kimlikten sonra gelen, başkasının mesajları. */
export function unseenCount(messages: readonly PremiereMessage[], seenId: string | null): number {
  if (seenId === null) return 0;
  const seen = Number(seenId);
  let count = 0;
  for (const message of messages) {
    const id = numeric(message.id);
    if (!message.mine && Number.isFinite(id) && id > seen) count += 1;
  }
  return count;
}
