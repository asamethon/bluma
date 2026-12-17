import { Text } from '@/components/ui';
import { Radius, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

/**
 * LoyalReaderBadge (V4-BILESENLER #13): adın yanında bal rengi küçük etiket,
 * "Sadık Okur". Yalnız o hikâyenin bağlamında çizilir (yorum, paragraf yorumu,
 * prömiyer sohbeti, hikâyeye bağlı Akış gönderisi). Görünüm: zemin
 * secondaryLight, ikon açıkta secondaryDark / koyuda secondary, yazı metin rengi.
 */
export const LoyalBadge = memo(function LoyalBadge() {
  const { colors, scheme } = useTheme();
  const { t } = useTranslation();
  const label = t('loyal.badge');
  return (
    <View style={[styles.badge, { backgroundColor: colors.secondaryLight }]} accessibilityLabel={label} testID="loyal-badge">
      <Ionicons name="ribbon-outline" size={11} color={scheme === 'dark' ? colors.secondary : colors.secondaryDark} />
      <Text variant="labelSm" color={colors.text} style={styles.label} numberOfLines={1}>{label}</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 3, height: 20, paddingHorizontal: 6,
    borderRadius: Radius.xs, flexShrink: 0,
  },
  // Tasarım 11px; yükseklik 20, Türkçe İ/ş için satır 1.4 (bkz. lineheight notu).
  label: { fontSize: 11, lineHeight: 15 },
});
