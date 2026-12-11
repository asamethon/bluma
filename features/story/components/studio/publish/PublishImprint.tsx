import { Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import type { ComposerModel } from '../../../hooks/useComposer';
import { CoverThumb } from '../CoverThumb';

/** Künye: "12. Bölüm: Üçüncü Durak" + "Son Tren · 1.842 kelime · 9 dk · 3 ek". */
type Props = { c: ComposerModel; storyTitle: string; cover?: string | null; category?: string };

export function PublishImprint({ c, storyTitle, cover, category }: Props) {
  const { t } = useTranslation();
  const ext = c.attachments.visible ? c.attachments.count : 0;
  const meta = [
    storyTitle,
    t('studio.wordCount', { count: c.words, formatted: c.words.toLocaleString(i18n.language) }),
    t('studio.publishSheet.minutes', { minutes: c.readMin }),
    ext > 0 ? t('studio.publishSheet.attachments', { count: ext }) : null,
  ].filter(Boolean).join(' · ');

  return (
    <View style={styles.row}>
      <CoverThumb coverImage={cover ?? undefined} category={category} width={40} />
      <View style={styles.copy}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {t('studio.publishSheet.imprint', { number: c.index + 1, title: c.cur?.title ?? '' })}
        </Text>
        <Text variant="caption" tone="textSecondary" numberOfLines={1}>{meta}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  copy: { flex: 1, minWidth: 0, gap: 2 },
});
