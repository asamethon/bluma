import { Chip } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';
import type { TheoryFilter } from '../../hooks/useTheories';

type Props = { value: TheoryFilter; reached: number; chapterKnown: boolean; onChange: (filter: TheoryFilter) => void };

/** Tümü · Yazar beğendi · En çok konuşulan · N. bölüm (okurun bölümü). */
export function TheoryFilters({ value, reached, chapterKnown, onChange }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      <Chip label={t('feed.theories.all')} active={value === 'all'} onPress={() => onChange('all')} />
      <Chip
        label={t('feed.authorLiked')}
        icon="heart-outline"
        color={value === 'author_liked' ? undefined : colors.bloom}
        active={value === 'author_liked'}
        onPress={() => onChange('author_liked')}
      />
      <Chip label={t('feed.theories.discussed')} active={value === 'most_discussed'} onPress={() => onChange('most_discussed')} />
      {reached > 0 && chapterKnown ? (
        <Chip
          label={t('feed.theories.chapter', { number: reached })}
          active={value === 'chapter'}
          onPress={() => onChange('chapter')}
        />
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: Spacing.sm, paddingHorizontal: Spacing.screenX, paddingVertical: Spacing.md },
});
