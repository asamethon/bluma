import { Text } from '@/components/ui';
import type { SongPath } from '@/store/slices/preferencesSlice';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import type { ReaderColors } from '../types';
import { BRAND_BADGE_IMAGES } from './brandBadges';

type Props = { colors: ReaderColors; path: SongPath; label: string; size: 'lg' | 'xl' };

/**
 * Marka rozeti (karar §10-17): `brandBadges.ts`'te görseli olan yol resmî
 * rozetiyle, olmayan kesik çizgili yer tutucuyla (adıyla) çizilir. Ekran
 * okuyucudan gizli: yolun adı yanındaki metinde zaten okunuyor.
 */
export function BrandBadge({ colors, path, label, size }: Props) {
  const image = BRAND_BADGE_IMAGES[path];
  if (image) {
    return <Image source={image} style={styles[size]} contentFit="contain" accessible={false} />;
  }
  return (
    <View
      style={[styles[size], styles.placeholder, { borderColor: colors.border }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Text variant="labelSm" color={colors.textSecondary} style={styles.text}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  lg: { width: 40, height: 40, borderRadius: 8 },
  xl: { width: 56, height: 56, borderRadius: 12 },
  placeholder: { borderWidth: 1, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  text: { fontSize: 9.5, lineHeight: 13, textAlign: 'center' },
});
