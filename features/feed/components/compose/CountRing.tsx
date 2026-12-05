import { useTheme } from '@/constants/theme';
import { StyleSheet, View } from 'react-native';

const SIZE = 22;
const STROKE = 2.5;

/** Yarım daire maskesiyle çizilen ilerleme halkası (svg'siz). */
function Half({ color, degrees, side }: { color: string; degrees: number; side: 'left' | 'right' }) {
  return (
    <View style={[styles.half, side === 'left' ? styles.left : styles.right]}>
      <View
        style={[
          styles.ring,
          side === 'left' ? styles.ringLeft : styles.ringRight,
          { borderColor: color, transform: [{ rotate: `${degrees}deg` }] },
        ]}
      />
    </View>
  );
}

/** Karakter sayacı halkası: dolu oran 0–1; sınır aşılınca kırmızı. */
export function CountRing({ ratio }: { ratio: number }) {
  const { colors } = useTheme();
  const clamped = Math.min(1, Math.max(0, ratio));
  const color = ratio > 1 ? colors.error : ratio > 0.9 ? colors.warning : colors.primary;
  const turn = clamped * 360;
  return (
    <View style={[styles.root, { borderColor: colors.border }]}>
      {/* Sağ yarım 0–180°, sol yarım 180–360° */}
      <Half side="right" color={color} degrees={Math.min(turn, 180) - 135} />
      {turn > 180 ? <Half side="left" color={color} degrees={turn - 315} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: STROKE },
  half: { position: 'absolute', top: -STROKE, width: SIZE / 2, height: SIZE, overflow: 'hidden' },
  right: { left: SIZE / 2 - STROKE },
  left: { left: -STROKE },
  ring: { position: 'absolute', top: 0, width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: STROKE },
  // Halkanın yalnız bir yarısı renkli; döndükçe maskenin içine girer.
  ringRight: { left: -SIZE / 2, borderLeftColor: 'transparent', borderBottomColor: 'transparent' },
  ringLeft: { left: 0, borderRightColor: 'transparent', borderTopColor: 'transparent' },
});
