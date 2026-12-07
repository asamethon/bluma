import { Text } from '@/components/ui';
import { StyleSheet, View } from 'react-native';
import type { ReaderColors } from '../types';

/**
 * Marka rozeti yer tutucusu (karar §10-17): resmi Apple Music / YouTube /
 * Spotify rozetleri Samet'ten gelince burası görsele döner.
 */
export function BrandBadge({ colors, label, size = 'sm' }: { colors: ReaderColors; label: string; size?: 'sm' | 'lg' | 'xl' }) {
  return (
    <View style={[styles[size], { borderColor: colors.border }]}>
      <Text variant="labelSm" color={colors.textSecondary} style={size === 'sm' ? styles.smText : styles.lgText}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  sm: { height: 18, paddingHorizontal: 5, borderRadius: 4, borderWidth: 1, borderStyle: 'dashed', justifyContent: 'center' },
  smText: { fontSize: 10, lineHeight: 14 },
  lg: { width: 40, height: 40, borderRadius: 8, borderWidth: 1, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  xl: { width: 56, height: 56, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  lgText: { fontSize: 9.5, lineHeight: 13, textAlign: 'center' },
});
