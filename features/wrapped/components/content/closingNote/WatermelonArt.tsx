import { StyleSheet, View } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { easeOut, NOTE_COLORS, type NoteFrame, phase } from './frame';

/** Dilim: kabuk, beyaz bant, et; düz kenar üstte. En uzun düzende r 150 → 92. */
const RINDS = [
  { r: 150, color: NOTE_COLORS.green, delay: 0 },
  { r: 136, color: NOTE_COLORS.white, delay: 100 },
  { r: 126, color: NOTE_COLORS.red, delay: 200 },
] as const;
const COMPACT_SCALE = 92 / 150;
/** Çekirdekler: merkeze göre (dx, dy) ve dönüş; en uzunda ×0,61. */
const SEEDS = [
  { dx: -54, dy: 26, rotate: -30 }, { dx: -22, dy: 58, rotate: 10 }, { dx: 10, dy: 24, rotate: -10 },
  { dx: 36, dy: 62, rotate: 25 }, { dx: 56, dy: 18, rotate: 40 }, { dx: -8, dy: 96, rotate: 0 },
] as const;
const SEED_SCALE = 0.61;

function Rind({ r, color, delay, cx, edge, time }: { r: number; color: string; delay: number; cx: number; edge: number; time: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const p = phase(time, delay, 600, easeOut);
    return { opacity: p, transform: [{ scale: 0.92 + 0.08 * p }] };
  });
  return (
    <Animated.View
      style={[{
        position: 'absolute', left: cx - r, top: edge, width: 2 * r, height: r, backgroundColor: color,
        borderBottomLeftRadius: r, borderBottomRightRadius: r, transformOrigin: 'top',
      }, style]}
    />
  );
}

type SeedSpec = (typeof SEEDS)[number];

/** Her çekirdek kendi merkezinde döner ve büyür (6 parça, tek zaman çizelgesi). */
function Seed({ seed, cx, edge, k, time }: { seed: SeedSpec; cx: number; edge: number; k: number; time: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const p = phase(time, 700, 400, easeOut);
    return { opacity: p, transform: [{ rotate: `${seed.rotate}deg` }, { scale: 0.92 + 0.08 * p }] };
  });
  const w = 7 * k;
  return (
    <Animated.View
      style={[{
        position: 'absolute', left: cx + seed.dx * k - w / 2, top: edge + seed.dy * k, width: w, height: 12 * k,
        borderRadius: 4 * k, backgroundColor: NOTE_COLORS.seed,
      }, style]}
    />
  );
}

/** Karpuz: gece zemininde yarım dilim. */
export function WatermelonArt({ frame, compact, time }: { frame: NoteFrame; compact: boolean; time: SharedValue<number> }) {
  const k = frame.sv * (compact ? COMPACT_SCALE : 1);
  const cx = frame.x(220);
  const edge = frame.top(compact ? 160 : 190);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {RINDS.map(rind => <Rind key={rind.color} r={rind.r * k} color={rind.color} delay={rind.delay} cx={cx} edge={edge} time={time} />)}
      {SEEDS.map(seed => (
        <Seed key={`${seed.dx}-${seed.dy}`} seed={seed} cx={cx} edge={edge} k={frame.sv * (compact ? SEED_SCALE : 1)} time={time} />
      ))}
    </View>
  );
}
