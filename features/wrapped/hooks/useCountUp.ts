import { createContext, useContext, useEffect, useState } from 'react';
import { cancelAnimation, Easing, runOnJS, useAnimatedReaction, useSharedValue, withTiming } from 'react-native-reanimated';

/** Kart sayfası açıkken sayılar 0→n sayar; paylaşım görselinde ve "Hareketi azalt"ta sabit. */
export const CountUpContext = createContext(false);

const DURATION = 900;

/** "1.204" ya da "347" gibi biçimli sayıyı çözer; sayı değilse null. */
function parse(value: string): number | null {
  return /^\d{1,3}(\.\d{3})*$|^\d+$/.test(value) ? Number(value.replace(/\./g, '')) : null;
}

/**
 * Biçimli sayıyı 900 ms'de 0'dan ease-out ile yükseltir. Zamanlama UI
 * thread'de (Reanimated); metin yalnız gösterilen tam sayı değiştiğinde
 * yeniden çizilir (RN Text içeriği UI thread'den değiştirilemiyor).
 * Binlik ayracı orijinal metinde varsa korunur (Kurucu "#1000" ayraçsız kalır).
 */
export function useCountUp(value: string): string {
  const enabled = useContext(CountUpContext);
  const target = enabled ? parse(value) : null;
  const [shown, setShown] = useState<number | null>(target === null ? null : 0);
  const progress = useSharedValue(0);

  useAnimatedReaction(
    () => (target === null ? -1 : Math.round(progress.value * target)),
    (current, previous) => {
      if (current >= 0 && current !== previous) runOnJS(setShown)(current);
    },
    [target],
  );

  // Reanimated saati dış kaynaktır: sayfa kapanınca durur.
  useEffect(() => {
    if (target === null) return;
    progress.value = 0;
    progress.value = withTiming(1, { duration: DURATION, easing: Easing.out(Easing.cubic) });
    return () => cancelAnimation(progress);
  }, [progress, target]);

  if (target === null || shown === null) return value;
  return value.includes('.') ? shown.toLocaleString('tr-TR') : String(shown);
}
