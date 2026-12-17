import { Avatar, Text } from '@/components/ui';
import { alpha, Radius, Spacing, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { Pressable, StyleSheet, View } from 'react-native';
import type { ChapterLink, FeedUser } from '../../types';
import { avatarTint } from '../../utils/feedFormat';
import { useInTheories } from './InTheoriesContext';

/**
 * "Teori" işareti + bağlı bölüm künyesi (TheoryTag + ChapterLinkChip).
 * Teoride künyeye dokunmak hikâyenin Teoriler sayfasını açar; Teoriler'in
 * içinde çip gizli, künye düz metin.
 */
export function ChapterLinkRow({ link, theory }: { link: ChapterLink; theory: boolean }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const inTheories = useInTheories();
  const linkable = theory && !inTheories;
  return (
    <Pressable
      style={styles.row}
      disabled={!linkable}
      onPress={() => router.push(`/story/${link.storyId}/theories`)}
      accessibilityRole={linkable ? 'link' : undefined}
      accessibilityHint={linkable ? t('feed.theories.open') : undefined}
    >
      {linkable ? (
        <View style={[styles.tag, { backgroundColor: alpha(colors.primary, 0.12) }]}>
          <Ionicons name="bulb-outline" size={12} color={colors.primary} />
          <Text variant="labelSm" color={colors.primary}>{t('feed.theory')}</Text>
        </View>
      ) : null}
      <View style={[styles.tag, { borderColor: colors.border, borderWidth: 1 }]}>
        <Ionicons name="bookmark-outline" size={12} color={colors.textSecondary} />
        <Text variant="labelSm" tone="textSecondary" numberOfLines={1}>
          {link.chapterNumber
            ? t('feed.chapterLink', { story: link.storyTitle ?? '', number: link.chapterNumber })
            : link.storyTitle ?? ''}
        </Text>
      </View>
    </Pressable>
  );
}

/** Yazar bu teoriyi beğendi (AuthorLikedMark). */
export function AuthorLikedMark({ author }: { author: FeedUser | null }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  return (
    <View style={styles.liked}>
      <View>
        <Avatar uri={author?.profileImage ?? undefined} name={author?.displayName} size={20} tint={author ? avatarTint(author.id) : undefined} />
        <Ionicons name="heart" size={12} color={colors.bloom} style={styles.heart} />
      </View>
      <Text variant="caption" tone="textSecondary">{t('feed.authorLiked')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs, marginBottom: Spacing.xs },
  tag: {
    flexDirection: 'row', alignItems: 'center', gap: 4, height: 24,
    paddingHorizontal: Spacing.sm, borderRadius: Radius.xs, maxWidth: '100%',
  },
  liked: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  heart: { position: 'absolute', right: -4, bottom: -3 },
});
