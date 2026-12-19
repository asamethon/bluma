import { Text } from '@/components/ui';
import { COVER_ASPECT, StoryCover } from '@/components/ui/story-card/StoryCover';
import { alpha, Radius, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import type { FeedStory } from '../../types';
import { coverOf } from '../../utils/feedFormat';

/** Ek kapağı: 56×84 (bölüm kutusunda 64×96). +18'de görsel örtülü, sol üstte "18+" işareti. */
export function AttachmentCover({ story, large }: { story: FeedStory; large?: boolean }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const size = large ? styles.large : styles.small;
  if (!story.isAdult) return <StoryCover story={coverOf(story)} radius={Radius.sm} style={size} />;
  return (
    <View style={size} accessibilityLabel={t('feed.adultCover')}>
      <StoryCover story={{ ...coverOf(story), coverImage: null }} radius={Radius.sm} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, styles.veil, { backgroundColor: colors.surfaceVariant }]}>
        <Ionicons name="eye-off-outline" size={20} color={colors.textLight} />
      </View>
      <View style={[styles.mark, { backgroundColor: alpha(colors.error, 0.85) }]}>
        <Text variant="labelSm" color="#FFFFFF" style={styles.markText}>18+</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Yükseklik StoryCover'ın 2:3 oranından.
  small: { width: 56, aspectRatio: COVER_ASPECT },
  large: { width: 64, aspectRatio: COVER_ASPECT },
  veil: { alignItems: 'center', justifyContent: 'center', borderRadius: Radius.sm, margin: 1 },
  mark: { position: 'absolute', top: 6, left: 8, height: 18, paddingHorizontal: 5, borderRadius: Radius.pill, justifyContent: 'center' },
  markText: { fontSize: 10, lineHeight: 14 },
});
