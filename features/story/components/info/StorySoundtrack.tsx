import { Text } from '@/components/ui';
import type { Story } from '@/types';
import { Motion, Spacing, useTheme } from '@/constants/theme';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useStorySoundtrack } from '../../hooks/useStorySoundtrack';
import { SoundtrackRow } from './SoundtrackRow';

const VISIBLE = 3;

/**
 * Hikâye sayfası · Soundtrack (Tur 3 "Hikaye-Yeni-Parcalar"): bölüm başlığı +
 * liste, kart değil. Üç şarkıdan fazlası "N şarkı daha" ile açılır (liste
 * bölüm sayısıyla sınırlı). Şarkı yoksa bölüm hiç çizilmez.
 */
function StorySoundtrackView({ story }: { story: Story }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { items, open } = useStorySoundtrack(story);
  const [expanded, setExpanded] = useState(false);
  if (items.length === 0) return null;
  const shown = expanded ? items : items.slice(0, VISIBLE);
  const rest = items.length - shown.length;

  return (
    <View style={styles.section} testID="story-soundtrack">
      <Text variant="heading" accessibilityRole="header">{t('storyPage.soundtrack.title')}</Text>
      <View>
        {shown.map(item => <SoundtrackRow key={item.chapterId} item={item} onOpen={open} />)}
      </View>
      {rest > 0 && (
        <Pressable
          onPress={() => setExpanded(true)}
          hitSlop={8}
          accessibilityRole="button"
          style={({ pressed }) => [styles.more, { opacity: pressed ? Motion.pressOpacity : 1 }]}
        >
          <Text variant="label" color={colors.primary}>{t('storyPage.soundtrack.more', { count: rest })}</Text>
        </Pressable>
      )}
    </View>
  );
}

export const StorySoundtrack = memo(StorySoundtrackView);

const styles = StyleSheet.create({
  section: { paddingHorizontal: Spacing.screenX, marginBottom: Spacing.section, gap: Spacing.xs },
  more: { alignSelf: 'flex-start', paddingTop: Spacing.sm },
});
