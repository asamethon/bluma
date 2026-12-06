import type { FeedSource } from '@/features/discovery/constants';
import type { FlashListRef } from '@shopify/flash-list';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { peekShelfJump, subscribeShelfJump, takeShelfJump } from '../services/shelfJump';

/** Modal kapanışı + sekme geçişi (~300 ms) sonrası. */
const JUMP_DELAY_MS = 350;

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
  // Başka sekmeden gelinince istek ana sayfa görünmeden önce düşer; gizli
  // sekmedeki liste kaydırmayı yok sayar. Sekme odaklanınca uygulanır.
  const focused = useIsFocused();

  // İstek dış kaynaktır (başka ekrandan gelir); liste verisi hazır olunca bir kez uygulanır.
  useEffect(() => {
    if (!requested || !focused || items.length === 0) return;
    takeShelfJump();
    const index = requested.map(key => items.findIndex(item => shelfOf(item) === key)).find(i => i >= 0);
    if (index === undefined) return;
    // Sekme değişimi ve modal kapanışı bitmeden verilen kaydırma yutuluyor;
    // geçiş süresi kadar beklenir. Zamanlayıcı bilerek iptal edilmez: istek
    // alındı, ekran yeniden çizilse de bir kez uygulanmalı.
    setTimeout(() => listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0, viewOffset: offset }), JUMP_DELAY_MS);
  }, [focused, items, offset, requested, shelfOf]);

  return listRef;
}
