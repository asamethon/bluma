import type { Comment } from '@/types';

/** Yanıtlanan yorumun yazarının adı (yanıtlar dahil arar). */
export const findAuthorName = (comments: readonly Comment[], id: string | null): string | undefined => {
  if (!id) return undefined;
  return comments.reduce<string | undefined>((found, comment) => (
    found || (comment.id === id ? comment.user.displayName : findAuthorName(comment.replies || [], id))
  ), undefined);
};

type ScrollableList = {
  getLayout: (index: number) => { y: number; height: number } | undefined;
  getWindowSize: () => { height: number };
  getChildContainerDimensions: () => { height: number };
  scrollToOffset: (params: { offset: number; animated?: boolean }) => void;
  scrollToEnd: (params?: { animated?: boolean }) => void;
} | null;

/**
 * Hedef yorumu ekranın %40'ına getirir. FlashList 2.0.2'nin `scrollToIndex`'i
 * listenin sonundaki öğelerde ulaşılamaz bir konum isteyip hiç kaymıyor; konum
 * burada liste sonuna sıkıştırılır.
 */
export function scrollListTo(list: ScrollableList, index: number) {
  const layout = list?.getLayout(index);
  if (!list || !layout) return;
  const viewport = list.getWindowSize().height;
  const max = Math.max(0, list.getChildContainerDimensions().height - viewport);
  const offset = layout.y - (viewport - layout.height) * 0.4;
  // Listenin alt boşluğu (giriş çubuğu payı) kapsayıcı ölçüsüne girmiyor: sona yakınsa sona kaydır.
  if (offset >= max) list.scrollToEnd({ animated: true });
  else list.scrollToOffset({ offset: Math.max(0, offset), animated: true });
}
