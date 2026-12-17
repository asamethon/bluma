import { BloomMark, Button, IconButton, SegmentedControl, Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { useGuestGate } from '@/contexts/GuestContext';
import { useAppSelector } from '@/store/hooks';
import { selectUnreadNotificationCount } from '@/store/slices/notificationSlice';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { FeedTab } from '../types';

type Props = { tab: FeedTab; onTabChange: (tab: FeedTab) => void };

/**
 * Başlık: "Topluluk" üst satırı + büyük "Akış", arama, bildirim (misafirde
 * "Giriş yap"), altında Senin İçin / Takip. Liste kaydırılınca tek satıra iner
 * (Akis-Kaydirilmis çerçevesi); kaydırma durumu store'da (feed.scrolled).
 */
export function FeedHeader({ tab, onTabChange }: Props) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  const { top } = useSafeAreaInsets();
  const router = useRouter();
  const { startAuth } = useGuestGate();
  const isGuest = useAppSelector(s => s.auth.isGuest);
  const unread = useAppSelector(selectUnreadNotificationCount);
  const compact = useAppSelector(s => !!s.feed.scrolled[tab]);

  return (
    <View style={[styles.root, { paddingTop: top, borderBottomColor: colors.divider, borderBottomWidth: borders.hair }]}>
      <View style={styles.top}>
        {compact ? (
          <Text variant="titleSm" accessibilityRole="header">{t('feed.title')}</Text>
        ) : (
          <View style={styles.brand}>
            <BloomMark size={20} color={colors.primary} coreColor={colors.bloom} />
            <Text variant="overline" tone="textSecondary">{t('feed.community')}</Text>
          </View>
        )}
        <View style={styles.actions}>
          <IconButton icon="search-outline" size={40} onPress={() => router.push('/find')} accessibilityLabel={t('feed.search')} />
          {isGuest ? (
            <Button label={t('feed.signIn')} size="sm" variant="outline" onPress={() => startAuth('signup')} />
          ) : (
            <IconButton
              icon="notifications-outline"
              size={40}
              badge={unread}
              onPress={() => router.push('/notifications')}
              accessibilityLabel={t('feed.notifications')}
            />
          )}
        </View>
      </View>
      {compact ? null : <Text variant="display" accessibilityRole="header" style={styles.title}>{t('feed.title')}</Text>}
      <SegmentedControl
        value={tab}
        onChange={value => onTabChange(value as FeedTab)}
        options={[
          { value: 'for_you', label: t('feed.tabs.forYou') },
          { value: 'following', label: t('feed.tabs.following') },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: Spacing.screenX },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: Spacing.sm },
  actions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  brand: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  title: { marginBottom: Spacing.sm },
});
