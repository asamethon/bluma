import { BloomMark } from '@/components/ui';
import { View } from 'react-native';
import { WrappedColors } from '../../theme';

/** Üç eğik kart: giriş kartı (mini), yükleniyor ve kapanış aynı izi taşır. */
export function CardStack({ colors, width, bloom = false }: { colors: [string, string, string]; width: number; bloom?: boolean }) {
  // Kapanış çerçevesi: 64×100 kartlar, 52pt adım, ±8°, yanlar 14pt aşağıda; sağdaki en üstte.
  const height = width * 1.5625;
  const card = (color: string, rotate: number, x: number, lift: number) => (
    <View style={{
      position: 'absolute', left: x, top: lift, width, height, borderRadius: width * 0.1, backgroundColor: color,
      transform: [{ rotate: `${rotate}deg` }],
    }} />
  );
  return (
    <View style={{ width: width * 2.66, height: height * 1.2, alignSelf: 'center' }}>
      {card(colors[0], -8, 0, height * 0.14)}
      {card(colors[1], 0, width * 0.8125, 0)}
      {card(colors[2], 8, width * 1.625, height * 0.14)}
      {bloom ? (
        <View style={{ position: 'absolute', left: width * 0.8125, width, top: height * 0.32, alignItems: 'center' }}>
          <BloomMark size={width * 0.5} color={WrappedColors.rose} coreColor={WrappedColors.honey} />
        </View>
      ) : null}
    </View>
  );
}
