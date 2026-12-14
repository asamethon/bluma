import { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { NOTE_COLORS, type NoteFrame, phase } from './frame';

/** 11 satırlık tatreez motifi, 8 sütunda tekrar (r kırmızı, g yeşil, . boş). */
export const TATREEZ_MOTIF = [
  'r.r.r.r.', '........', '...r....', '..r.r...', '.r.g.r..', 'r.ggg.r.', '.r.g.r..', '..r.r...', '...r....', '........', 'r.r.r.r.',
] as const;

const PITCH = 10;
const CELL = 8;
/** Sütun 0 çerçevenin 10 pt solundan başlar (kenar taşması bilinçli). */
const START_X = -10;
const STITCH_MS = 80;
const COLUMN_MS = 18;
const ROW_MS = 22;

interface CellSpec { key: string; left: number; top: number; color: string; delay: number }

/** Yalnız dolu hücreler; desen ekranda ortalanır, gecikme soldan sağa, yukarıdan aşağı. */
function bandCells(width: number, sv: number, reversed: boolean): CellSpec[] {
  const shift = (width - 440 * sv) / 2;
  const first = Math.floor((-shift / sv - START_X) / PITCH) - 1;
  const last = Math.ceil((width - shift) / sv / PITCH) + 1;
  const rows = reversed ? [...TATREEZ_MOTIF].reverse() : TATREEZ_MOTIF;
  const cells: CellSpec[] = [];
  rows.forEach((row, r) => {
    for (let c = first; c <= last; c += 1) {
      const mark = row[((c % 8) + 8) % 8];
      if (mark === '.') continue;
      cells.push({
        key: `${r}-${c}`,
        left: shift + (START_X + c * PITCH) * sv,
        top: r * PITCH * sv,
        color: mark === 'r' ? NOTE_COLORS.red : NOTE_COLORS.green,
        delay: (c - first) * COLUMN_MS + r * ROW_MS,
      });
    }
  });
  return cells;
}

const Cell = memo(function Cell({ spec, size, time }: { spec: CellSpec; size: number; time: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ opacity: phase(time, spec.delay, STITCH_MS) }));
  return <Animated.View style={[{ position: 'absolute', left: spec.left, top: spec.top, width: size, height: size, backgroundColor: spec.color }, style]} />;
});

function Band({ cells, size, time, still, style }: { cells: CellSpec[]; size: number; time: SharedValue<number>; still: boolean; style: object }) {
  return (
    <View style={[styles.band, style]}>
      {cells.map(spec => (still
        ? <View key={spec.key} style={{ position: 'absolute', left: spec.left, top: spec.top, width: size, height: size, backgroundColor: spec.color }} />
        : <Cell key={spec.key} spec={spec} size={size} time={time} />))}
    </View>
  );
}

/**
 * Tatreez: kâğıt zeminde üstte ve altta işlenen iki bant (en uzun düzende de sabit).
 * `still`: paylaşım görselinde animasyonsuz düz hücreler (yüzlerce animasyon stili kurulmaz).
 * `lift`: alt bant bu kadar yukarı alınır (karttaki Paylaş düğmesine yer).
 */
export function TatreezArt({ frame, time, still = false, lift = 0 }: { frame: NoteFrame; time: SharedValue<number>; still?: boolean; lift?: number }) {
  const { width, sv } = frame;
  const top = useMemo(() => bandCells(width, sv, false), [width, sv]);
  const bottom = useMemo(() => bandCells(width, sv, true), [width, sv]);
  const height = 11 * PITCH * sv;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Band cells={top} size={CELL * sv} time={time} still={still} style={{ top: frame.top(140), height }} />
      <Band cells={bottom} size={CELL * sv} time={time} still={still} style={{ bottom: frame.bottom(52) + lift, height }} />
    </View>
  );
}

const styles = StyleSheet.create({
  band: { position: 'absolute', left: 0, right: 0, overflow: 'hidden' },
});
