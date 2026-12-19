import { Text } from '@/components/ui';
import { StoryCover } from '@/components/ui/story-card/StoryCover';
import { Motion, Radius, Spacing, useTheme } from '@/constants/theme';
import { SharedStory } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

/** Sohbette paylaşılan hikâye kartı — baloncuğun içinde ölçülü bir künye. */
function SharedStoryCardBase({
  story,
  mine,
  onPress,
}: {
  story: SharedStory;
  mine: boolean;
  onPress?: (storyId: string) => void;
}) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();

  return (
    <Pressable
      onPress={() => onPress?.(story.id)}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: mine ? 'transparent' : colors.border,
          borderWidth: mine ? 0 : borders.thin,
          opacity: pressed ? Motion.pressOpacity : 1,
        },
      ]}
    >
      <StoryCover
        story={{ id: story.id, coverImage: story.coverImage, isCompleted: false, chaptersCount: 0 }}
        radius={Radius.xs}
        showChapterBadge={false}
        style={styles.cover}
      />

      <View style={styles.body}>
        <Text variant="overline" color={colors.primary}>{t('common.story')}</Text>
        <Text variant="bodyStrong" numberOfLines={2}>{story.title}</Text>
        {!!story.authorName && (
          <Text variant="caption" tone="textLight" numberOfLines={1}>{story.authorName}</Text>
        )}
      </View>

      <Ionicons name="chevron-forward" size={17} color={colors.textLight} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    width: 252,
    padding: Spacing.md,
    borderRadius: Radius.md,
  },
  cover: { width: 44 },
  body: { flex: 1, minWidth: 0, gap: 2 },
});

export const SharedStoryCard = React.memo(SharedStoryCardBase);
