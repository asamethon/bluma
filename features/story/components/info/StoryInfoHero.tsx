import { GenreTag, ImageViewer, Text } from '@/components/ui';
import { StoryCover } from '@/components/ui/story-card/StoryCover';
import { LiveReadersBadge } from '@/features/presence/components/LiveReadersBadge';
import { Motion, Spacing, useTheme } from '@/constants/theme';
import type { StoryInfoStyles } from '@/features/story/styles/storyInfoStyles';
import type { Story } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

const WARNING_LABELS: Record<string, string> = {
  violence: 'studio.contentWarningViolence',
  sexualContent: 'studio.contentWarningSexual',
  abuse: 'studio.contentWarningAbuse',
  selfHarm: 'studio.contentWarningSelfHarm',
  suicide: 'studio.contentWarningSuicide',
  drugUse: 'studio.contentWarningDrug',
  strongLanguage: 'studio.contentWarningLanguage',
  darkThemes: 'studio.contentWarningDark',
};

type Props = {
  story: Story;
  styles: StoryInfoStyles;
  onAuthorPress: () => void;
};

export const StoryInfoHero = memo(function StoryInfoHero({ story, styles, onAuthorPress }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  // Kapağa dokununca tam ekran görüntüleyici (kapak yoksa dokunuş yok).
  const [viewing, setViewing] = useState(false);

  return (
    <View style={styles.hero}>
      <Pressable
        onPress={() => setViewing(true)}
        disabled={!story.coverImage}
        accessibilityRole="imagebutton"
        accessibilityLabel={t('imageViewer.open')}
        style={({ pressed }) => ({ opacity: pressed ? Motion.pressOpacity : 1 })}
      >
        <StoryCover story={story} showChapterBadge={false} style={styles.cover} />
      </Pressable>
      <ImageViewer uri={viewing ? story.coverImage ?? null : null} onClose={() => setViewing(false)} />
      <View style={styles.heroMeta}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <GenreTag category={story.category ?? 'other'} />
          {story.targetAudience === 'adult' && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: `${colors.error}1A` }}>
              <Ionicons name="warning" size={11} color={colors.error} />
              <Text variant="labelSm" color={colors.error}>18+</Text>
            </View>
          )}
        </View>
        <Text variant="title" numberOfLines={3}>{story.title}</Text>
        <Pressable
          onPress={onAuthorPress}
          disabled={!story.authorId}
          style={({ pressed }) => ({ opacity: pressed ? Motion.pressOpacity : 1 })}
        >
          <Text variant="label" tone="primary">
            @{story.author?.username || t('common.anonymous')}
          </Text>
        </Pressable>
        <LiveReadersBadge storyId={story.id} />
        {Array.isArray(story.contentWarnings) && story.contentWarnings.length > 0 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs, marginTop: Spacing.xs }}>
            {story.contentWarnings.slice(0, 3).map(w => (
              <View key={w} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: `${colors.warning}14` }}>
                <Ionicons name="warning-outline" size={11} color={colors.warning} />
                <Text variant="labelSm" color={colors.warning}>{t(WARNING_LABELS[w] || w)}</Text>
              </View>
            ))}
          </View>
        )}
        {Array.isArray(story.tags) && story.tags.length > 0 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs, marginTop: Spacing.xs }}>
            {story.tags.slice(0, 5).map(tag => (
              <View key={tag} style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: `${colors.primary}14` }}>
                <Text variant="labelSm" color={colors.primary}>#{tag}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </View>
  );
});
