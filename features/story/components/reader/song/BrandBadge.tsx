import type { SongPath } from '@/store/slices/preferencesSlice';
import { Image } from 'expo-image';
import { StyleSheet } from 'react-native';
import { BRAND_BADGE_IMAGES } from './brandBadges';

type Props = { path: SongPath; size: 'lg' | 'xl' };

/**
 * Marka rozeti (karar §10-17): yalnız `brandBadges.ts`'te görseli eşlenmiş yol
 * resmî rozetiyle çizilir; eşlenmemişse hiçbir şey çizilmez (yanındaki metin
 * kalır). Görsel eşlenince kendiliğinden görünür. Ekran okuyucudan gizli: yolun
 * adı yanındaki metinde zaten okunuyor.
 */
export function BrandBadge({ path, size }: Props) {
  const image = BRAND_BADGE_IMAGES[path];
  if (!image) return null;
  return <Image source={image} style={styles[size]} contentFit="contain" accessible={false} />;
}

const styles = StyleSheet.create({
  lg: { width: 40, height: 40, borderRadius: 8 },
  xl: { width: 56, height: 56, borderRadius: 12 },
});
