import { useState } from 'react';

const WINDOW_MS = 2500;

/** Kısa sürede `needed` kez dokunulunca `onUnlock` çalışır (sürüm satırı gizli kapısı). */
export function useSecretTaps(onUnlock: () => void, needed = 5) {
  const [taps, setTaps] = useState<number[]>([]);
  return () => {
    const now = Date.now();
    const recent = [...taps.filter(at => now - at < WINDOW_MS), now];
    if (recent.length >= needed) {
      setTaps([]);
      onUnlock();
    } else {
      setTaps(recent);
    }
  };
}
