import type { Comment } from '@/types';

/**
 * Yorumlar ekranda en çok İKİ seviye: kök yorum ve altında düz, kronolojik yanıt listesi.
 * Eski sürümler yanıta yanıtı o yanıtın altına yazıyordu (`parentId` = yanıt); veritabanında
 * göç yapılmaz, her yanıt burada kök atasına bağlanır. Yeni yanıtın `parentId`'si kök olur.
 */

type Node = Pick<Comment, 'id' | 'parentId'>;

/** Zincirin en çok bu kadar halkası yürünür (bozuk veride döngüye karşı). */
const MAX_DEPTH = 64;

const time = (value: unknown): number => {
  if (!value) return Number.MAX_SAFE_INTEGER; // Sunucu saati henüz yazılmadı: en yeni say.
  const date = (value as { toDate?: () => Date }).toDate?.() ?? new Date(value as string | number | Date);
  const ms = date.getTime();
  return Number.isNaN(ms) ? 0 : ms;
};

export const byOldest = (a: Comment, b: Comment) => time(a.createdAt) - time(b.createdAt);

/**
 * Kök atası: `parentId` zinciri yukarı yürünür. Kök yorumun kendisi için kendi kimliği.
 * Zincir kopuksa (ata listede yok: silinmiş ya da sonraki sayfada) ya da döngü varsa null.
 */
export function rootIdOf(id: string, byId: ReadonlyMap<string, Node>): string | null {
  let current = byId.get(id);
  for (let depth = 0; current && depth < MAX_DEPTH; depth += 1) {
    if (!current.parentId) return current.id;
    current = byId.get(current.parentId);
  }
  return null;
}

/**
 * Düz liste → iki seviyeli thread'ler. Kökler gelen sırayla kalır; her kökün altında bütün
 * soyu (dolaylı yanıtlar dahil) eskiden yeniye. Atası listede olmayan yanıt gösterilmez:
 * silme yarışının yetimi başkasının yorumu gibi üst düzeyde görünmesin.
 */
export function flattenThreads<T extends Comment>(list: readonly T[]): T[] {
  const byId = new Map<string, Node>(list.map(comment => [comment.id, comment]));
  const replies = new Map<string, T[]>();
  const roots: T[] = [];
  for (const comment of list) {
    if (!comment.parentId) {
      roots.push(comment);
      continue;
    }
    const root = rootIdOf(comment.id, byId);
    if (root) replies.set(root, [...(replies.get(root) ?? []), comment]);
  }
  return roots.map(root => ({ ...root, replies: (replies.get(root.id) ?? []).sort(byOldest) }));
}

/** Bir thread'de bundan fazla yanıt varsa katlanır; katlıyken bu kadarı görünür. */
export const FOLD_AFTER = 2;
const COLLAPSED_SHOWN = 1;

/**
 * Katlanmış thread'de görünen yanıtlar: ilk yanıt ve her zaman açık kalması gerekenler
 * (okurun kendi yeni yanıtı, bildirimden gelinen yanıt). `hidden`: "N yanıtı gör"deki N.
 */
export function visibleReplies<T extends Comment>(
  replies: readonly T[],
  expanded: boolean,
  pinned: ReadonlySet<string>,
): { shown: readonly T[]; hidden: number } {
  if (expanded || replies.length <= FOLD_AFTER) return { shown: replies, hidden: 0 };
  const shown = replies.filter((reply, index) => index < COLLAPSED_SHOWN || pinned.has(reply.id));
  return { shown, hidden: replies.length - shown.length };
}

/** Listede bir yorumun (kök ya da yanıt) bulunduğu thread'in kökü. */
export function threadOf<T extends Comment>(roots: readonly T[], id: string): T | null {
  return roots.find(root => root.id === id || root.replies?.some(reply => reply.id === id)) ?? null;
}

/** Thread sayısı + yanıtlar: başlıktaki toplam. */
export const countThreads = (roots: readonly Comment[]) =>
  roots.reduce((total, root) => total + 1 + (root.replies?.length ?? 0), 0);

/** Listenin düz satırları: her yanıt kendi satırı (bildirimden gelişte tam ona kaydırılır). */
export type ThreadRow =
  | { type: 'root'; key: string; comment: Comment }
  | { type: 'reply'; key: string; comment: Comment; rootId: string }
  | { type: 'toggle'; key: string; rootId: string; hidden: number; expanded: boolean };

export function threadRows(
  roots: readonly Comment[],
  isExpanded: (rootId: string) => boolean,
  pinned: ReadonlySet<string>,
): ThreadRow[] {
  const rows: ThreadRow[] = [];
  for (const root of roots) {
    rows.push({ type: 'root', key: root.id, comment: root });
    const replies = root.replies ?? [];
    const expanded = isExpanded(root.id);
    const { shown, hidden } = visibleReplies(replies, expanded, pinned);
    for (const reply of shown) rows.push({ type: 'reply', key: reply.id, comment: reply, rootId: root.id });
    if (replies.length > FOLD_AFTER && (hidden > 0 || expanded)) {
      rows.push({ type: 'toggle', key: `${root.id}:toggle`, rootId: root.id, hidden, expanded });
    }
  }
  return rows;
}
