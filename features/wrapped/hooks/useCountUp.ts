import { createContext, useContext, useEffect, useState } from 'react';

/** Kart sayfası açıkken sayılar 0→n sayar; paylaşım görselinde ve "Hareketi azalt"ta sabit. */
export const CountUpContext = createContext(false);

const DURATION = 600;
const easeOut = (x: number) => 1 - (1 - x) ** 3;

/** "1.204" ya da "347" gibi biçimli sayıyı çözer; sayı değilse null. */
function parse(value: string): number | null {
  return /^\d{1,3}(\.\d{3})*$|^\d+$/.test(value) ? Number(value.replace(/\./g, '')) : null;
}

/**
 * Biçimli sayıyı 600 ms'de 0'dan yükselterek döndürür. Binlik ayracı orijinal
 * metinde varsa korunur (Kurucu "#1000" ayraçsız kalır).
 */
export function useCountUp(value: string): string {
  const enabled = useContext(CountUpContext);
  const target = enabled ? parse(value) : null;
  const [shown, setShown] = useState<number | null>(target === null ? null : 0);

  // Zamanlayıcı dış sistemdir: kare başına ilerletilir, sayfa kapanınca durur.
  useEffect(() => {
    if (target === null) return;
    const start = Date.now();
    let frame = requestAnimationFrame(function tick() {
      const progress = Math.min(1, (Date.now() - start) / DURATION);
      setShown(Math.round(easeOut(progress) * target));
      if (progress < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [target]);

  if (target === null || shown === null) return value;
  return value.includes('.') ? shown.toLocaleString('tr-TR') : String(shown);
}
