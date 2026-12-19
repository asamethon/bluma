import { Text } from '@/components/ui';
import { Motion, Radius, Spacing, useTheme } from '@/constants/theme';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import type { ParagraphSort, ParagraphTarget } from '../../../utils/paragraphComments';
import type { ReaderColors } from '../types';

/** Sayfanın başında yorumlanan satır: serif italik, alıntı tonu; altında yeri. */
export function ParagraphQuote({ colors, target, chapter }: { colors: ReaderColors; target: ParagraphTarget; chapter: number }) {
  const { fonts } = useTheme();
  const { t } = useTranslation();
  return (
    <View style={[styles.quote, { backgroundColor: colors.surfaceVariant }]}>
      <Text numberOfLines={4} style={[styles.quoteText, { color: colors.text, fontFamily: fonts.serifItalic }]}>
        {target.excerpt}
      </Text>
      <Text variant="caption" color={colors.textSecondary} style={styles.where}>
        {t('reader.paragraphSheet.where', { paragraph: target.textParagraph ?? target.paragraph, chapter })}
      </Text>
    </View>
  );
}

const SORTS: readonly ParagraphSort[] = ['popular', 'recent'];

/** Popüler · Yeni: okuyucu paletinde iki seçimli etiket (Chip dili, palet renkleriyle). */
export function ParagraphSortTabs({ colors, sort, onChange }: {
  colors: ReaderColors;
  sort: ParagraphSort;
  onChange: (value: ParagraphSort) => void;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      {SORTS.map(value => {
        const active = value === sort;
        return (
          <Pressable
            key={value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(value)}
            style={({ pressed }) => [
              styles.tab,
              {
                backgroundColor: active ? colors.accentSoft : 'transparent',
                borderColor: active ? colors.accent : colors.border,
              },
              pressed && { opacity: Motion.pressOpacity },
            ]}
          >
            <Text variant="label" color={active ? colors.onAccentSoft : colors.text}>
              {t(`reader.paragraphSheet.${value}`)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  quote: { marginHorizontal: Spacing.screenX, marginBottom: 6, paddingVertical: Spacing.md, paddingHorizontal: 14, borderRadius: Radius.md },
  quoteText: { fontSize: 16, lineHeight: 25 },
  where: { marginTop: 6 },
  tabs: { flexDirection: 'row', gap: Spacing.sm, paddingHorizontal: Spacing.screenX, paddingTop: Spacing.sm, paddingBottom: Spacing.xs },
  tab: { height: 28, paddingHorizontal: Spacing.md, borderRadius: Radius.sm, borderWidth: 1, justifyContent: 'center' },
});
