import { useEffect, useState } from 'react';

/** `active` iken `ms` geçince true olur (yükleniyor → "Bağlantı yavaş"). Dış kaynak: saat. */
export function useElapsed(active: boolean, ms: number): boolean {
  const [elapsed, setElapsed] = useState(false);
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setElapsed(true), ms);
    return () => clearTimeout(timer);
  }, [active, ms]);
  return active && elapsed;
}
