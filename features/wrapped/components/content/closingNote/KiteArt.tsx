import { StyleSheet, View } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { easeOut, glide, NOTE_COLORS, type NoteFrame, phase } from './frame';

/** Kuyruk: "hikâye satırları"; genişlik, renk ve azalan opaklık tasarımdan. */
const TAIL = [
  { w: 58, color: NOTE_COLORS.white, opacity: 1 }, { w: 44, color: NOTE_COLORS.green, opacity: 0.9 },
  { w: 52, color: NOTE_COLORS.white, opacity: 0.8 }, { w: 36, color: NOTE_COLORS.red, opacity: 0.7 },
  { w: 46, color: NOTE_COLORS.white, opacity: 0.6 }, { w: 28, color: NOTE_COLORS.green, opacity: 0.5 },
  { w: 38, color: NOTE_COLORS.white, opacity: 0.4 },
] as const;
/** En uzun düzende uçurtma 110 → 88 (×0,8), kuyruk da ×0,8; ufuk 520 → 380. */
const COMPACT = 0.8;
/** Grup kutusu: dönüş ekseni uçurtmanın merkezi olsun diye merkez kutunun ortasında. */
const BOX = 400;

type TailSpec = (typeof TAIL)[number];

function TailRow({ row, i, left, top, k, time }: { row: TailSpec; i: number; left: number; top: number; k: number; time: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const p = phase(time, 600 + i * 70, 300, easeOut);
    return { opacity: row.opacity * p, transform: [{ translateX: -10 * k * (1 - p) }] };
  });
  return (
    <Animated.View
      style={[{ position: 'absolute', left, top, width: row.w * k, height: 4 * k, borderRadius: 2 * k, backgroundColor: row.color }, style]}
    />
  );
}

/** Uçurtma: gök (sayfa zemini) + gece yer + bal ufuk; uçurtma süzülerek gelir, kuyruk satır satır. */
export function KiteArt({ frame, compact, time }: { frame: NoteFrame; compact: boolean; time: SharedValue<number> }) {
  const k = frame.sv * (compact ? COMPACT : 1);
  const side = 110 * k;
  const half = (side * Math.SQRT2) / 2;
  const stick = side * Math.SQRT2 + 16 * k;
  const o = (BOX * frame.sv) / 2; // kutu içinde uçurtma merkezi
  const cx = frame.x(236);
  const cy = frame.top(compact ? 230 : 300);
  const group = useAnimatedStyle(() => {
    const p = phase(time, 0, 900, glide);
    return { opacity: p, transform: [{ translateY: 40 * frame.sv * (1 - p) }, { rotate: `${-6 * (1 - p)}deg` }] };
  });
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[styles.ground, { top: frame.top(compact ? 380 : 520) }]} />
      <View style={[styles.horizon, { top: frame.top(compact ? 380 : 520) }]} />
      <Animated.View style={[{ position: 'absolute', left: cx - o, top: cy - o, width: 2 * o, height: 2 * o }, group]}>
        <View style={{ position: 'absolute', left: o - side / 2, top: o - side / 2, width: side, height: side, backgroundColor: NOTE_COLORS.red, transform: [{ rotate: '45deg' }] }} />
        <View style={[styles.stick, { left: o - 1, top: o - stick / 2, width: 2, height: stick }]} />
        <View style={[styles.stick, { left: o - stick / 2, top: o - 1, width: stick, height: 2 }]} />
        {TAIL.map((row, i) => (
          <TailRow
            key={i}
            row={row}
            i={i}
            k={k}
            left={o + 7 * i * k - (1 - k / frame.sv) * 29 * frame.sv - (row.w * k) / 2}
            top={o + half + 10 * k + i * 16 * k}
            time={time}
          />
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  ground: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: NOTE_COLORS.ground },
  horizon: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: NOTE_COLORS.horizon, opacity: 0.9 },
  stick: { position: 'absolute', backgroundColor: '#FFFFFF', opacity: 0.9 },
});
