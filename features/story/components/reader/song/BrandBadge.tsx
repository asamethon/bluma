import type { SongPath } from '@/store/slices/preferencesSlice';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { brandBadgeImage } from './brandBadges';

type Props = { path: SongPath; size: 'lg' | 'xl'; background: string; border: string };

/** "#rrggbb" / "#rgb" koyu mu; çözülemeyen renk açık sayılır. */
function isDark(color: string) {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color)?.[1];
  if (!hex) return false;
  const full = hex.length === 3 ? hex.replace(/./g, c => c + c) : hex;
  const [r, g, b] = [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128;
}

/**
 * Marka rozeti (karar §10-17): yalnız `brandBadges.ts`'te görseli eşlenmiş yol
 * resmî simgesiyle çizilir; eşlenmemişse hiçbir şey çizilmez (yanındaki metin
 * kalır). Simge düz beyaz (koyu temada siyah) zeminde durur: Spotify yeşili
 * yalnız siyah/beyaz zeminde, YouTube tek renk düz zeminde kullanılabilir;
 * sepya ya da vurgu rengi zemine konmaz. Ekran okuyucudan gizli: yolun adı
 * yanındaki metinde zaten okunuyor.
 */
export function BrandBadge({ path, size, background, border }: Props) {
  const image = brandBadgeImage(path);
  if (!image) return null;
  const tile = { backgroundColor: isDark(background) ? '#000000' : '#FFFFFF', borderColor: border };
  return (
    <View style={[styles[size], styles.tile, tile]} accessible={false}>
      <Image source={image} style={StyleSheet.absoluteFill} contentFit="contain" accessible={false} />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  lg: { width: 40, height: 40, borderRadius: 8 },
  xl: { width: 56, height: 56, borderRadius: 12 },
});
