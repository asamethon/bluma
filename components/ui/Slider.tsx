import { useState } from "react";
import { StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from "react-native";
import { Radius, useTheme } from "@/constants/theme";

const THUMB = 22;

/**
 * Düz kaydırıcı (0–1): dokun ya da sürükle, ek native bağımlılık yok. Dikey
 * kaydırma içinde sürüklerken yanıtı bırakmaz. Renkler verilmezse temadan.
 */
export function Slider({
  value,
  onChange,
  accessibilityLabel,
  fill,
  track,
  thumb,
  thumbBorder,
}: {
  value: number;
  onChange: (value: number) => void;
  accessibilityLabel: string;
  fill?: string;
  track?: string;
  thumb?: string;
  thumbBorder?: string;
}) {
  const { colors, borders } = useTheme();
  const [width, setWidth] = useState(1);
  const clamped = Math.min(1, Math.max(0, value));
  const update = (event: GestureResponderEvent) =>
    onChange(Math.min(1, Math.max(0, event.nativeEvent.locationX / width)));
  const step = (delta: number) => onChange(Math.min(1, Math.max(0, clamped + delta)));

  return (
    <View
      onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width || 1)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={update}
      onResponderMove={update}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={event => step(event.nativeEvent.actionName === "increment" ? 0.1 : -0.1)}
      style={styles.hit}
    >
      <View pointerEvents="none" style={[styles.track, { backgroundColor: track ?? colors.surfaceVariant }]}>
        <View style={[styles.fill, { width: `${clamped * 100}%`, backgroundColor: fill ?? colors.primary }]} />
      </View>
      <View
        pointerEvents="none"
        style={[
          styles.thumb,
          {
            left: Math.max(0, clamped * width - THUMB / 2),
            backgroundColor: thumb ?? colors.surface,
            borderColor: thumbBorder ?? colors.borderStrong,
            borderWidth: borders.thin,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hit: { height: 32, justifyContent: "center" },
  track: { height: 4, borderRadius: Radius.pill, overflow: "hidden" },
  fill: { height: "100%" },
  thumb: { position: "absolute", width: THUMB, height: THUMB, borderRadius: THUMB / 2 },
});
