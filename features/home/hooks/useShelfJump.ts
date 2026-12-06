import type { FeedSource } from '@/features/discovery/constants';
import type { FlashListRef } from '@shopify/flash-list';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { peekShelfJump, subscribeShelfJump, takeShelfJump } from '../services/shelfJump';

/**
 * Bekleyen raf isteğini (bkz. shelfJump) liste hazır olunca uygular: istenen
 * raflardan ilk bulunana kaydırır. Raf yoksa (tür seçili, liste boş) istek
 * yine silinir; sonradan beklenmedik bir anda kaydırma olmasın.
 */
export function useShelfJump<T>(items: T[], shelfOf: (item: T) => FeedSource | null) {
  const listRef = useRef<FlashListRef<T>>(null);
  // Raf başlığı durum çubuğunun altında kalmasın. FlashList v2 viewOffset'i
  // hedefe EKLER (FlatList'in tersi): yukarıda boşluk için eksi verilir.
  const offset = -(useSafeAreaInsets().top + 12);
  const requested = useSyncExternalStore(subscribeShelfJump, peekShelfJump);

  // İstek dış kaynaktır (başka ekrandan gelir); liste verisi hazır olunca bir kez uygulanır.
  useEffect(() => {
    if (!requested || items.length === 0) return;
    takeShelfJump();
    const index = requested.map(key => items.findIndex(item => shelfOf(item) === key)).find(i => i >= 0);
    if (index === undefined) return;
    // Bir kare sonra: modal kapanırken liste düzeni oturmuş olsun.
    requestAnimationFrame(() => listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0, viewOffset: offset }));
  }, [items, offset, requested, shelfOf]);

  return listRef;
}
