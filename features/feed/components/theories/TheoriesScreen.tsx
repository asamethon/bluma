import { Button, IconButton, Screen, Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { useGuestGate } from '@/contexts/GuestContext';
import { useAppSelector } from '@/store/hooks';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheories } from '../../hooks/useTheories';
import { InTheoriesContext } from '../cards/InTheoriesContext';
import { PostListView } from '../PostListView';
import { EmptyTheories } from './EmptyTheories';
import { TheoryBanner } from './TheoryBanner';
import { UndoToast } from '@/features/safety/components/UndoToast';
import { TheoryFilters } from './TheoryFilters';

/** Bir hikâyenin teorileri (/story/[id]/theories): süzgeçler, örtü şeridi, liste, "Teorini paylaş". */
export default function TheoriesScreen() {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const { requireAuth } = useGuestGate();
  const isGuest = useAppSelector(s => s.auth.isGuest);
  const storyId = String(useLocalSearchParams<{ id: string }>().id);
  const theories = useTheories(storyId);
  const subtitle = [theories.storyTitle, theories.total !== null ? t('feed.theories.count', { count: theories.total }) : null]
    .filter(Boolean).join(' · ');

  const share = () => {
    if (isGuest) return requireAuth('feed');
    const linkable = theories.reached > 0 && theories.chapterId;
    router.push({
      pathname: '/post/compose',
      params: linkable ? {
        theoryStory: storyId, storyTitle: theories.storyTitle ?? '',
        chapterId: theories.chapterId!, chapterNumber: String(theories.reached),
      } : {},
    });
  };

  const header = (
    <>
      <TheoryFilters value={theories.filter} reached={theories.reached} chapterKnown={!!theories.chapterId} onChange={theories.setFilter} />
      <TheoryBanner storyId={storyId} reached={theories.reached} veiled={theories.veiled} />
    </>
  );

  return (
    <Screen edges={['top']} style={styles.root}>
      <View style={[styles.bar, { borderBottomColor: colors.divider, borderBottomWidth: borders.hair }]}>
        <IconButton icon="arrow-back" size={44} variant="outline" onPress={() => router.back()} accessibilityLabel={t('common.back')} />
        <View style={styles.titles}>
          <Text variant="heading" accessibilityRole="header">{t('feed.theories.title')}</Text>
          {subtitle ? <Text variant="body" tone="textSecondary" numberOfLines={1}>{subtitle}</Text> : null}
        </View>
      </View>
      <InTheoriesContext.Provider value>
        <PostListView
          key={theories.list}
          list={theories.list}
          fetchPage={theories.fetchPage}
          header={header}
          empty={<EmptyTheories />}
          bottomInset={bottom + 80}
        />
      </InTheoriesContext.Provider>
      <View style={[styles.footer, { paddingBottom: bottom + Spacing.sm, backgroundColor: colors.background, borderTopColor: colors.divider, borderTopWidth: borders.hair }]}>
        <Button label={t('feed.theories.share')} icon="bulb-outline" size="lg" fullWidth onPress={share} />
      </View>
      <UndoToast clearance={80} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.screenX, paddingVertical: Spacing.sm },
  titles: { flex: 1, minWidth: 0 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: Spacing.screenX, paddingTop: Spacing.md },
});
