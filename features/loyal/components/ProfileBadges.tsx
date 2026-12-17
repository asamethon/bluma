import { Text } from '@/components/ui';
import { Motion, Radius, Spacing, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { memo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useProfileBadges } from '../hooks/useProfileBadges';
import type { ReaderBadge } from '../types';

const keyOf = (badge: ReaderBadge) => `${badge.kind}:${badge.story.id}:${badge.chapterId ?? ''}`;

/** Tek rozet: bal rengi etiket, "Sadık Okur · Son Tren · 2." ya da "İlk okurlardan · Son Tren". */
const BadgeChip = memo(function BadgeChip({ badge, onOpen }: { badge: ReaderBadge; onOpen: (storyId: string) => void }) {
  const { colors, scheme } = useTheme();
  const { t } = useTranslation();
  const loyal = badge.kind === 'loyal_reader';
  const label = loyal
    ? t('loyal.profile.loyal', { title: badge.story.title, rank: badge.rank })
    : t('loyal.profile.firstReader', { title: badge.story.title });
  return (
    <Pressable
      onPress={() => onOpen(badge.story.id)}
      accessibilityRole="link"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.chip, { backgroundColor: colors.secondaryLight, opacity: pressed ? Motion.pressOpacity : 1 }]}
    >
      <Ionicons
        name={loyal ? 'ribbon-outline' : 'medal-outline'}
        size={13}
        color={scheme === 'dark' ? colors.secondary : colors.secondaryDark}
      />
      <Text variant="labelSm" color={colors.text} numberOfLines={1} style={styles.label}>{label}</Text>
    </Pressable>
  );
});

/** Profilde okur rozetleri (PR 4.11). Rozet yoksa hiç çizilmez; dokununca hikâye sayfası. */
export function ProfileBadges({ userId }: { userId: string | undefined }) {
  const { t } = useTranslation();
  const router = useRouter();
  const badges = useProfileBadges(userId);
  const open = useCallback((storyId: string) => router.push(`/story/${storyId}/info` as never), [router]);
  const render = useCallback(({ item }: { item: ReaderBadge }) => <BadgeChip badge={item} onOpen={open} />, [open]);
  if (badges.length === 0) return null;
  return (
    <View style={styles.section} testID="profile-badges">
      <Text variant="overline" tone="textSecondary" style={styles.title}>{t('loyal.profile.title')}</Text>
      <FlatList
        horizontal
        data={badges}
        keyExtractor={keyOf}
        renderItem={render}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.list}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: Spacing.md, gap: Spacing.xs },
  title: { paddingHorizontal: Spacing.screenX },
  list: { paddingHorizontal: Spacing.screenX, gap: Spacing.sm },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 5, height: 28, paddingHorizontal: 10,
    borderRadius: Radius.sm, maxWidth: 260,
  },
  label: { flexShrink: 1 },
});
