import { Gesture } from "react-native-gesture-handler";
import {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";

const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;
/** Bu kadar aşağı çekilirse (ya da hızla fırlatılırsa) görüntüleyici kapanır. */
const DISMISS_DISTANCE = 120;
const DISMISS_VELOCITY = 900;

const clamp = (value: number, min: number, max: number) => {
  "worklet";
  return Math.min(max, Math.max(min, value));
};

/** Yakınlaştırılmış görselin ekran dışına taşamayacağı kaydırma sınırı. */
const bound = (offset: number, size: SharedValue<number>, scale: number) => {
  "worklet";
  const limit = (size.value * (scale - 1)) / 2;
  return clamp(offset, -limit, limit);
};

/**
 * Tam ekran görüntüleyicinin jestleri; hepsi UI iş parçacığında:
 * iki parmakla yakınlaştırma, çift dokunuşla yakınlaştır/geri al,
 * yakınken kaydırma, normal boydayken aşağı çekip kapatma.
 */
export function useZoomGestures(onClose: () => void) {
  const width = useSharedValue(1);
  const height = useSharedValue(1);
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);
  const dismiss = useSharedValue(0);

  const reset = () => {
    "worklet";
    scale.value = withTiming(1);
    x.value = withTiming(0);
    y.value = withTiming(0);
    savedScale.value = 1;
    savedX.value = 0;
    savedY.value = 0;
  };

  const pinch = Gesture.Pinch()
    .onUpdate(event => {
      scale.value = clamp(savedScale.value * event.scale, 0.9, MAX_SCALE);
      x.value = bound(savedX.value, width, Math.max(1, scale.value));
      y.value = bound(savedY.value, height, Math.max(1, scale.value));
    })
    .onEnd(() => {
      if (scale.value <= 1) return reset();
      savedScale.value = scale.value;
      savedX.value = x.value;
      savedY.value = y.value;
    });

  const pan = Gesture.Pan()
    .averageTouches(true)
    .onUpdate(event => {
      if (savedScale.value > 1) {
        x.value = bound(savedX.value + event.translationX, width, scale.value);
        y.value = bound(savedY.value + event.translationY, height, scale.value);
        return;
      }
      if (scale.value <= 1) dismiss.value = Math.max(0, event.translationY);
    })
    .onEnd(event => {
      if (savedScale.value > 1) {
        savedX.value = x.value;
        savedY.value = y.value;
        return;
      }
      if (dismiss.value > DISMISS_DISTANCE || event.velocityY > DISMISS_VELOCITY) {
        runOnJS(onClose)();
        return;
      }
      dismiss.value = withSpring(0, { damping: 20, stiffness: 220 });
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(event => {
      if (savedScale.value > 1) return reset();
      const next = DOUBLE_TAP_SCALE;
      const targetX = bound((width.value / 2 - event.x) * (next - 1), width, next);
      const targetY = bound((height.value / 2 - event.y) * (next - 1), height, next);
      scale.value = withTiming(next);
      x.value = withTiming(targetX);
      y.value = withTiming(targetY);
      savedScale.value = next;
      savedX.value = targetX;
      savedY.value = targetY;
    });

  const imageStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value + dismiss.value },
      { scale: scale.value * (1 - Math.min(dismiss.value, 400) / 2000) },
    ],
  }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: 1 - Math.min(dismiss.value / 400, 0.7) }));

  return {
    gesture: Gesture.Race(doubleTap, Gesture.Simultaneous(pinch, pan)),
    imageStyle,
    backdropStyle,
    onLayout: (w: number, h: number) => {
      width.value = w || 1;
      height.value = h || 1;
    },
  };
}
