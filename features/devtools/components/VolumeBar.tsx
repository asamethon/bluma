import { useTheme } from '@/constants/theme';
import { useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';

/** Basit ses seviyesi kaydırıcısı (0–1): dokun ya da sürükle. Ek native bağımlılık yok. */
export function VolumeBar({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(1);
  const update = (event: GestureResponderEvent) =>
    onChange(Math.min(1, Math.max(0, event.nativeEvent.locationX / width)));
  return (
    <View
      onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width || 1)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={update}
      onResponderMove={update}
      accessibilityRole="adjustable"
      accessibilityLabel="Ses seviyesi"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
      style={styles.hit}
    >
      <View style={[styles.track, { backgroundColor: colors.surfaceVariant }]} pointerEvents="none">
        <View style={[styles.fill, { width: `${value * 100}%`, backgroundColor: colors.primary }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hit: { height: 36, justifyContent: 'center' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%' },
});
