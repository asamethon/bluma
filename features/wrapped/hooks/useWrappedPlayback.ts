import { useCallback, useEffect, useState } from 'react';
import { cancelAnimation, Easing, runOnJS, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

/** Kart süresi (Instagram kası): 6 sn. */
export const CARD_DURATION = 6000;

/**
 * Görüntüleyicinin oynatma durumu. `index === count` kapanış ekranıdır.
 * Kendiliğinden ilerleme: plan izin veriyorsa ve "hareketi azalt" kapalıysa.
 * Süre sayacı reanimated saatine bağlı tek dış kaynaktır; kart değişimi,
 * duraklatma ve geri/ileri olay işleyicilerinde olur.
 */
export function useWrappedPlayback(count: number, planAutoAdvance: boolean, start = 0) {
  const reduceMotion = useReducedMotion();
  const autoAdvance = planAutoAdvance && !reduceMotion;
  const [index, setIndex] = useState(start);
  /** Basılı tutma, paylaş sayfası gibi tutma sebepleri. */
  const [holds, setHolds] = useState<Record<string, boolean>>({});
  const progress = useSharedValue(0);
  const held = Object.values(holds).some(Boolean);

  const go = useCallback((next: number) => {
    cancelAnimation(progress);
    progress.value = 0;
    setIndex(Math.max(0, Math.min(count, next)));
  }, [count, progress]);

  const advance = useCallback(() => {
    progress.value = 0;
    setIndex(current => Math.min(count, current + 1));
  }, [count, progress]);

  useEffect(() => {
    if (!autoAdvance || held || index >= count) return;
    const remaining = Math.max(0, 1 - progress.value) * CARD_DURATION;
    progress.value = withTiming(1, { duration: remaining, easing: Easing.linear }, finished => {
      if (finished) runOnJS(advance)();
    });
    return () => cancelAnimation(progress);
  }, [advance, autoAdvance, count, held, index, progress]);

  const hold = useCallback((reason: string, on: boolean) => {
    setHolds(current => (current[reason] === on ? current : { ...current, [reason]: on }));
  }, []);

  return {
    index,
    closing: index >= count,
    progress,
    autoAdvance,
    reduceMotion,
    /** "Duraklatıldı" hapı: yalnız basılı tutunca (kısa dokunuşta yanıp sönmesin). */
    paused: !!holds.pill,
    next: () => go(index + 1),
    // İlk kartta "geri" kartı baştan oynatır.
    prev: () => go(index - 1),
    replay: () => go(0),
    hold,
  };
}

