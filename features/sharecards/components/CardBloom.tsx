import { View } from 'react-native';
import { BLOOM } from '../palette';

// Pano çiçeği: 24'lük kutuda beş yaprak dairesi + göbek.
const PETALS = [[12, 6.8], [16.95, 10.39], [15.06, 16.21], [8.94, 16.21], [7.05, 10.39]] as const;

export function CardBloom({ size }: { size: number }) {
  const unit = size / 24;
  const dot = (cx: number, cy: number, r: number, color: string, key: string) => (
    <View
      key={key}
      style={{
        position: 'absolute', left: (cx - r) * unit, top: (cy - r) * unit,
        width: r * 2 * unit, height: r * 2 * unit, borderRadius: r * unit, backgroundColor: color,
      }}
    />
  );
  return (
    <View style={{ width: size, height: size }}>
      {PETALS.map(([cx, cy], index) => dot(cx, cy, 4.6, BLOOM.petal, `p${index}`))}
      {dot(12, 12, 3.1, BLOOM.core, 'core')}
    </View>
  );
}
