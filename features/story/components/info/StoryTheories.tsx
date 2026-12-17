import { Avatar, Text } from '@/components/ui';
import { Motion, Radius, Spacing, alpha, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useStoryTopTheory } from '../../hooks/useStoryTopTheory';

/**
 * Hikâye sayfası · Teoriler (Tur 3 "Hikaye-Yeni-Parcalar"): bölüm başlığı + "24
 * teori", en çok beğenilen teori (okurun vardığı bölüme kadar) ve "Tüm teorileri
 * gör (okuduğun yere kadar açık)" → mevcut Teoriler ekranı. Teori yoksa çizilmez.
 */
function StoryTheoriesView({ storyId }: { storyId: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const theory = useStoryTopTheory(storyId);
  if (!theory) return null;
  const { post, total } = theory;
  const name = post.author.displayName || (post.author.username ? `@${post.author.username}` : t('common.anonymous'));
  const pressed = (state: { pressed: boolean }) => ({ opacity: state.pressed ? Motion.pressOpacity : 1 });

  return (
    <View style={styles.section} testID="story-theories">
      <View style={styles.header}>
        <Text variant="heading" accessibilityRole="header">{t('feed.theories.title')}</Text>
        <Text variant="label" color={colors.primary}>{t('feed.theories.count', { count: total })}</Text>
      </View>
      <Pressable
        onPress={() => router.push(`/post/${post.id}` as never)}
        accessibilityRole="button"
        style={state => [styles.card, { backgroundColor: colors.surfaceVariant }, pressed(state)]}
      >
        <View style={styles.byline}>
          <Avatar uri={post.author.profileImage ?? undefined} name={name} size={20} />
          <Text variant="label" numberOfLines={1} style={styles.shrink}>{name}</Text>
          <View style={[styles.chip, { backgroundColor: alpha(colors.primary, 0.12) }]}>
            <Ionicons name="bulb-outline" size={11} color={colors.primary} />
            <Text variant="labelSm" color={colors.primary}>{t('feed.theory')}</Text>
          </View>
        </View>
        <Text variant="body" numberOfLines={3}>{post.body}</Text>
        {post.authorLiked && (
          <View style={styles.byline}>
            <Ionicons name="heart" size={12} color={colors.accent} />
            <Text variant="caption" tone="textSecondary">{t('feed.authorLiked')}</Text>
          </View>
        )}
      </Pressable>
      <Pressable
        onPress={() => router.push(`/story/${storyId}/theories` as never)}
        hitSlop={8}
        accessibilityRole="button"
        style={state => [styles.more, pressed(state)]}
      >
        <Text variant="label" color={colors.primary}>{t('storyPage.theories.seeAll')}</Text>
      </Pressable>
    </View>
  );
}

export const StoryTheories = memo(StoryTheoriesView);

const styles = StyleSheet.create({
  section: { paddingHorizontal: Spacing.screenX, marginBottom: Spacing.section, gap: Spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md },
  card: { borderRadius: Radius.md, padding: Spacing.md, gap: Spacing.sm },
  byline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  shrink: { flexShrink: 1 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 1, borderRadius: Radius.xs },
  more: { alignSelf: 'flex-start' },
});
