import { Text } from '@/components/ui';
import { Motion, Spacing, useTheme } from '@/constants/theme';
import type { Story } from '@/types';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useLoyalReaders } from '../hooks/useLoyalReaders';
import { trackLoyalReadersOpen } from '../services/loyalEvents';
import { useStandingCopy } from '../hooks/useStandingCopy';
import { loyalReadersHref } from '../utils/routes';
import { LoyalAvatar } from './LoyalAvatar';

/**
 * Hikâye sayfası · Sadık Okurlar (LoyalReadersRow #55, Tur 3 "Hikaye-Yeni-Parcalar"):
 * bölüm başlığı + "Tümü", beş avatar (bal halkası, madalya), sıra metni.
 * Yetişkin hikâyede, liste boşken ya da servis yanıt vermezken hiç çizilmez.
 */
function LoyalReadersRowView({ story }: { story: Story }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const loyal = useLoyalReaders({ id: story.id, authorId: story.authorId, adult: story.targetAudience === 'adult' });
  const standing = useStandingCopy(loyal.standing);
  if (!loyal.enabled || loyal.readers.length === 0) return null;
  const openAll = () => {
    trackLoyalReadersOpen('story_page');
    router.push(loyalReadersHref(story));
  };
  const pressed = (state: { pressed: boolean }) => ({ opacity: state.pressed ? Motion.pressOpacity : 1 });

  return (
    <View style={styles.section} testID="story-loyal-readers">
      <View style={styles.header}>
        <Text variant="heading" accessibilityRole="header">{t('loyal.title')}</Text>
        <Pressable onPress={openAll} hitSlop={8} accessibilityRole="button" style={pressed}>
          <Text variant="label" color={colors.primary}>{t('loyal.all')}</Text>
        </Pressable>
      </View>
      <View style={styles.avatars}>
        {loyal.readers.map(reader => {
          const name = reader.user.displayName || reader.user.username || '';
          return (
            <Pressable
              key={reader.user.id}
              onPress={() => router.push(`/user/${reader.user.id}` as never)}
              accessibilityRole="link"
              accessibilityLabel={t('loyal.rankLabel', { rank: reader.rank, name })}
              style={state => [styles.person, pressed(state)]}
            >
              <LoyalAvatar user={reader.user} size={52} medal />
              <Text variant="caption" numberOfLines={1} style={styles.name}>{name}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text variant="caption" tone="textSecondary">{standing.row}</Text>
    </View>
  );
}

export const LoyalReadersRow = memo(LoyalReadersRowView);

const styles = StyleSheet.create({
  section: { paddingHorizontal: Spacing.screenX, marginBottom: Spacing.section, gap: Spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md },
  avatars: { flexDirection: 'row', gap: 8 },
  person: { flex: 1, maxWidth: 62, alignItems: 'center', gap: 6 },
  name: { maxWidth: 62 },
});
