import { Button, Text } from '@/components/ui';
import { Motion, Spacing, useTheme } from '@/constants/theme';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useLoyalReaders } from '../hooks/useLoyalReaders';
import { useThankReader } from '../hooks/useThankReader';
import { trackLoyalReadersOpen } from '../services/loyalEvents';
import { loyalReadersHref } from '../utils/routes';
import { LoyalReaderListRow } from './LoyalReaderListRow';

type Props = { story: { id: string; title: string; authorId: string; adult: boolean } };

/** Yazar istatistikleri · "Sadık okurların": her satırda "Teşekkür et" (Akış taslağı, okur etiketli). */
export function AuthorLoyalSection({ story }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const loyal = useLoyalReaders({ id: story.id, authorId: story.authorId, adult: story.adult });
  const thank = useThankReader(story.title);
  if (!loyal.enabled) return null;
  const openAll = () => {
    trackLoyalReadersOpen('stats');
    router.push(loyalReadersHref(story));
  };

  return (
    <View style={styles.section} testID="stats-loyal">
      <View style={styles.header}>
        <Text variant="heading" accessibilityRole="header">{t('loyal.stats.loyalTitle')}</Text>
        {loyal.readers.length > 0 ? (
          <Pressable onPress={openAll} hitSlop={8} accessibilityRole="button" style={({ pressed }) => ({ opacity: pressed ? Motion.pressOpacity : 1 })}>
            <Text variant="label" color={colors.primary}>{t('loyal.all')}</Text>
          </Pressable>
        ) : null}
      </View>
      {loyal.readers.length === 0 ? (
        <Text variant="caption" tone="textSecondary" style={styles.empty}>
          {loyal.status === 'loading' ? ' ' : t('loyal.emptyBody')}
        </Text>
      ) : loyal.readers.map(reader => (
        <LoyalReaderListRow
          key={reader.user.id}
          reader={reader}
          meta={t('loyal.stats.readings', { count: reader.chapters + reader.rereads })}
          divider
          right={<Button label={t('loyal.stats.thank')} variant="outline" size="sm" onPress={() => thank(reader.user)} />}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: Spacing.section },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: Spacing.screenX, marginBottom: Spacing.xs,
  },
  empty: { paddingHorizontal: Spacing.screenX },
});
