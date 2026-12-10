import { useAppSelector } from '@/store/hooks';
import { useEffect, useState } from 'react';
import { countdownTickMs } from '../utils/countdown';

/**
 * Sunucu saatine göre "şimdi" (cihaz saati + son ölçülen fark). `until` verilirse
 * o ana kadar gereken sıklıkta yenilenir (saniye görünürken 1 sn, yoksa dakika
 * sınırında), o an geçince durur. `until` null ise bir kez okunur.
 */
export function useServerNow(until: number | null): number {
  const offset = useAppSelector(state => state.readerExtras.serverOffsetMs);
  const [now, setNow] = useState(() => Date.now() + offset);

  useEffect(() => {
    // Dış sisteme (saat) abonelik: zamanlayıcı kendi kendini yeniden kurar.
    if (until === null) return undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      const at = Date.now() + offset;
      setNow(at);
      const wait = countdownTickMs(until - at);
      if (wait > 0) timer = setTimeout(tick, wait);
    };
    timer = setTimeout(tick, 0);
    return () => clearTimeout(timer);
  }, [offset, until]);

  return now;
}
