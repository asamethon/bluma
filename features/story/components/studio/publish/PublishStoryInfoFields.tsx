import { CategoryChip, Text } from '@/components/ui';
import { Fonts, Radius, Spacing, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import type { StoryInfoFix } from '../../../services/publishStoryInfo';
import { WRITE_GENRES } from '../../../utils/writeGenres';
import { CoverThumb } from '../CoverThumb';

type Props = {
  /** Sayfa açılırken eksik olan alanlar (yazarken alan kaybolmasın diye sabit). */
  ask: { title: boolean; category: boolean; cover: boolean };
  title: string;
  category: string;
  cover: string | null;
  onChange: (fix: StoryInfoFix) => void;
  /** Galeri modalın üstünde açılamaz: çağıran sayfayı kapatıp seçiciyi sonra açar. */
  onPickCover: () => void;
};

/** İlk yayında eksik başlık, tür ve kapağı sayfa içinde sorar; kapak isteğe bağlı. */
export function PublishStoryInfoFields({ ask, title, category, cover, onChange, onPickCover }: Props) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();

  return (
    <View style={[styles.box, { borderColor: colors.border, borderWidth: borders.hair }]}>
      <Text variant="label" tone="textSecondary">{t('studio.publishSheet.infoLabel')}</Text>
      {ask.title ? (
        <TextInput
          value={title}
          onChangeText={next => onChange({ title: next })}
          placeholder={t('studio.publishSheet.titlePlaceholder')}
          placeholderTextColor={colors.textLight}
          maxLength={120}
          selectionColor={colors.primary}
          style={[styles.input, { color: colors.text, borderColor: colors.border, borderWidth: borders.thin }]}
        />
      ) : null}
      {ask.category ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {WRITE_GENRES.map(genre => (
            <CategoryChip
              key={genre}
              category={genre}
              shape="pill"
              active={category === genre}
              onPress={() => onChange({ category: genre })}
            />
          ))}
        </ScrollView>
      ) : null}
      {ask.cover ? (
        <Pressable onPress={onPickCover} accessibilityRole="button" style={styles.cover}>
          <CoverThumb coverImage={cover ?? undefined} category={category} width={34} />
          <View style={styles.coverCopy}>
            <Text variant="bodyStrong" tone="primary">
              {t(cover ? 'studio.publishSheet.coverChange' : 'studio.publishSheet.coverAdd')}
            </Text>
            <Text variant="caption" tone="textSecondary">{t('studio.publishSheet.coverHint')}</Text>
          </View>
          <Ionicons name="image-outline" size={18} color={colors.textSecondary} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: Radius.lg, padding: Spacing.md, gap: Spacing.sm },
  input: { minHeight: 44, borderRadius: Radius.md, paddingHorizontal: 12, fontFamily: Fonts.sansRegular, fontSize: 16 },
  chips: { gap: Spacing.xs, paddingVertical: 2 },
  cover: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  coverCopy: { flex: 1, minWidth: 0 },
});
