import { Avatar, Button, Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

type Props = { title: string; body: string | null; onRead?: () => void };

/** Sadık Okurlar ekranının altı: senin sıran ve hedefe kalan bölüm; "Oku" okuyucuya götürür. */
export function LoyalStandingCard({ title, body, onRead }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const name = useAppSelector(state => state.auth.user?.displayName || state.auth.user?.username || '');
  const photo = useAppSelector(state => state.auth.user?.profileImage);
  return (
    <View style={[styles.card, { backgroundColor: colors.surfaceVariant }]} testID="loyal-standing">
      <Avatar uri={photo || undefined} name={name} size={36} />
      <View style={styles.copy}>
        <Text variant="bodyStrong">{title}</Text>
        {body ? <Text variant="caption" tone="textSecondary">{body}</Text> : null}
      </View>
      {onRead ? <Button label={t('loyal.read')} size="sm" onPress={onRead} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: Spacing.screenX, marginTop: Spacing.lg, paddingVertical: Spacing.md, paddingHorizontal: 14,
    borderRadius: Radius.md, flexDirection: 'row', alignItems: 'center', gap: 10,
  },
  copy: { flex: 1, minWidth: 0 },
});
