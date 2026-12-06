import { Easing, withDelay, withTiming } from 'react-native-reanimated';
import { staggerTiming } from '../../utils/stagger';

/**
 * Wrapped hareketi: hepsi Reanimated giriş/çıkış animasyonu, UI thread'de.
 * "Hareketi azalt" açıkken çağıran bunları hiç vermez (öğeler doğrudan görünür).
 */

const RISE = 20;
const easeOut = Easing.out(Easing.cubic);

/** Kart öğesi: opaklık + 20 pt yukarı kayma, sırası kadar gecikmeli. */
export function blockEnter(index: number, count: number) {
  const { step, duration } = staggerTiming(count);
  const delay = index * step;
  return () => {
    'worklet';
    return {
      initialValues: { opacity: 0, transform: [{ translateY: RISE }] },
      animations: {
        opacity: withDelay(delay, withTiming(1, { duration, easing: easeOut })),
        transform: [{ translateY: withDelay(delay, withTiming(0, { duration, easing: easeOut })) }],
      },
    };
  };
}

const CARD_FADE_MS = 280;

/** Kartlar arası: yeni kart 0,98'den 1'e büyüyerek belirir... */
export const cardEnter = () => {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ scale: 0.98 }] },
    animations: {
      opacity: withTiming(1, { duration: CARD_FADE_MS, easing: easeOut }),
      transform: [{ scale: withTiming(1, { duration: CARD_FADE_MS, easing: easeOut }) }],
    },
  };
};

/** ...eski kart aynı sürede söner (çapraz geçiş). */
export const cardExit = () => {
  'worklet';
  return {
    initialValues: { opacity: 1 },
    animations: { opacity: withTiming(0, { duration: CARD_FADE_MS }) },
  };
};
