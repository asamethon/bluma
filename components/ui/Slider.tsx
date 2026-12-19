import { StyleSheet, View, type LayoutChangeEvent } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { runOnJS, useAnimatedStyle, useDerivedValue, useSharedValue } from "react-native-reanimated";
import { Radius, useTheme } from "@/constants/theme";

const THUMB = 22;
/** En az 44 pt dokunma alanı (HIG / Material). */
const HIT = 44;
/** Sürüklerken canlı değer en fazla bu aralıkla JS'e gider. */
const LIVE_MS = 50;

type Props = {
  value: number;
  /** Bırakınca (ya da dokununca) bir kez: kalıcı kayıt burada yapılır. */
  onChange: (value: number) => void;
  /** Sürüklerken seyreltilmiş canlı değer (ör. sesi akıcı değiştirmek için). */
  onPreview?: (value: number) => void;
  accessibilityLabel: string;
  fill?: string;
  track?: string;
  thumb?: string;
  thumbBorder?: string;
};

/**
 * Düz kaydırıcı (0–1). Başparmak UI iş parçacığında, gesture-handler +
 * reanimated ile çizilir: JS meşgulken de parmağı izler. Yatay hareketle
 * etkinleşir; önce dikey hareket gelirse kaydırmayı üstteki listeye bırakır.
 * Kalıcı değer (`onChange`) yalnız bırakınca gider.
 */
export function Slider({ value, onChange, onPreview, accessibilityLabel, fill, track, thumb, thumbBorder }: Props) {
  const { colors, borders } = useTheme();
  const clamped = Math.min(1, Math.max(0, value));
  const width = useSharedValue(1);
  const drag = useSharedValue(clamped);
  const active = useSharedValue(false);
  // Sürükleme başladığında prop'un değeri: bırakınca store güncellenene dek
  // başparmak eski değere geri zıplamasın diye sürüklenen değer gösterilir.
  const base = useSharedValue(clamped);
  const lastLive = useSharedValue(0);

  const position = useDerivedValue(() => (active.value || clamped === base.value ? drag.value : clamped));

  const live = (next: number) => onPreview?.(next);
  const commit = (next: number) => onChange(next);
  const step = (delta: number) => onChange(Math.min(1, Math.max(0, clamped + delta)));

  const at = (x: number) => {
    "worklet";
    return Math.min(1, Math.max(0, (x - THUMB / 2) / Math.max(1, width.value - THUMB)));
  };

  const pan = Gesture.Pan()
    .activeOffsetX([-6, 6])
    .failOffsetY([-14, 14])
    .onStart(event => {
      base.value = clamped;
      active.value = true;
      drag.value = at(event.x);
    })
    .onUpdate(event => {
      drag.value = at(event.x);
      const now = Date.now();
      if (now - lastLive.value < LIVE_MS) return;
      lastLive.value = now;
      runOnJS(live)(drag.value);
    })
    .onEnd(() => {
      runOnJS(commit)(drag.value);
    })
    .onFinalize(() => {
      active.value = false;
    });

  const tap = Gesture.Tap().onEnd(event => {
    base.value = clamped;
    drag.value = at(event.x);
    runOnJS(commit)(drag.value);
  });

  const fillStyle = useAnimatedStyle(() => ({ width: THUMB / 2 + position.value * (width.value - THUMB) }));
  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: position.value * (width.value - THUMB) }] }));

  return (
    <GestureDetector gesture={Gesture.Exclusive(pan, tap)}>
      <View
        onLayout={(event: LayoutChangeEvent) => { width.value = event.nativeEvent.layout.width || 1; }}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={accessibilityLabel}
        accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={event => step(event.nativeEvent.actionName === "increment" ? 0.1 : -0.1)}
        style={styles.hit}
      >
        <View pointerEvents="none" style={[styles.track, { backgroundColor: track ?? colors.surfaceVariant }]}>
          <Animated.View style={[styles.fill, { backgroundColor: fill ?? colors.primary }, fillStyle]} />
        </View>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              backgroundColor: thumb ?? colors.surface,
              borderColor: thumbBorder ?? colors.borderStrong,
              borderWidth: borders.thin,
            },
            thumbStyle,
          ]}
        />
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  hit: { height: HIT, justifyContent: "center" },
  track: { height: 4, borderRadius: Radius.pill, overflow: "hidden" },
  fill: { height: "100%" },
  thumb: { position: "absolute", left: 0, width: THUMB, height: THUMB, borderRadius: THUMB / 2 },
});
