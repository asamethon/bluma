import { Text } from '@/components/ui';
import { Motion, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import type { ReaderColors } from '../types';
import { endStyles as styles } from './endStyles';

type Link = { number: number; title: string };

type Props = {
  colors: ReaderColors;
  next: Link | null;
  previous: Link | null;
  onNext: () => void;
  onPrevious: () => void;
};

/**
 * Sonraki bölüm kartı (adıyla davet eder) ve sessiz "Önceki" satırı. Planlı
 * bölümün geri sayım kartı PR 3.13'te bu kartın yerine geçer.
 */
export function ChapterEndNav({ colors, next, previous, onNext, onPrevious }: Props) {
  const { t } = useTranslation();
  const { borders } = useTheme();
  const label = ({ number, title }: Link) => (title ? `${number}. ${title}` : t('story.chapterN', { number }));
  if (!next && !previous) return null;
  return (
    <View>
      {next && (
        <Pressable
          onPress={onNext}
          accessibilityRole="button"
          accessibilityLabel={`${t('reader.nextChapter')}: ${label(next)}`}
          style={({ pressed }) => [styles.nextCard, {
            backgroundColor: colors.surface, borderColor: colors.border, borderWidth: borders.hair,
            opacity: pressed ? Motion.pressOpacity : 1,
          }]}
        >
          <View style={styles.nextText}>
            <Text variant="labelSm" color={colors.textSecondary}>{t('reader.nextChapter')}</Text>
            <Text variant="bodyStrong" color={colors.text} numberOfLines={1}>{label(next)}</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.text} />
        </Pressable>
      )}
      {previous && (
        <Pressable
          onPress={onPrevious}
          accessibilityRole="button"
          hitSlop={4}
          style={({ pressed }) => [styles.previous, { opacity: pressed ? Motion.pressOpacity : 1 }]}
        >
          <Ionicons name="chevron-back" size={15} color={colors.textSecondary} />
          <Text variant="label" color={colors.textSecondary} numberOfLines={1}>
            {t('reader.end.previous', { chapter: label(previous) })}
          </Text>
        </Pressable>
      )}
    </View>
  );
}
