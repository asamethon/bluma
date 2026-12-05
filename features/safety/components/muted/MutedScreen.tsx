import { EmptyState, IconButton, Screen, SegmentedControl, Skeleton, Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import type { FeedUser } from '@/features/feed/types';
import { formatRelativeTime } from '@/features/story/utils/time';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, View } from 'react-native';
import { type MutedTab, useMutedLists } from '../../hooks/useMutedLists';
import { safetyActions } from '../../services/safetyActions';
import { AddTagMute } from './AddTagMute';
import { UndoToast } from '../UndoToast';
import { MutedRow } from './MutedRow';

type Row = { key: string; user?: FeedUser; tag?: string; at?: string };
const handleOf = (u: FeedUser) => (u.username ? `@${u.username}` : '');
const joined = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(' · ');

/** Profil › Ayarlar › Sessize alınanlar: Kişiler / Etiketler / Engellenenler (yalnızca sen görürsün). */
export default function MutedScreen() {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const lists = useMutedLists();

  const rows: Row[] = lists.tab === 'users'
    ? lists.users.map(m => ({ key: m.user.id, user: m.user, at: m.mutedAt }))
    : lists.tab === 'tags'
      ? lists.tags.map(m => ({ key: m.tag, tag: m.tag, at: m.mutedAt }))
      : lists.blocked.map(u => ({ key: u.id, user: u }));
  const blockedTab = lists.tab === 'blocked';
  const undo = (row: Row) => {
    if (blockedTab && row.user) void safetyActions.unblock(row.user);
    else if (row.user) void safetyActions.unmute({ type: 'unmuteUser', user: row.user });
    else if (row.tag) void safetyActions.unmute({ type: 'unmuteTag', tag: row.tag });
  };
  const loading = lists.status !== 'ready' && lists.status !== 'error' && rows.length === 0;

  return (
    <Screen edges={['top']} style={styles.root}>
      <View style={[styles.bar, { borderBottomColor: colors.divider, borderBottomWidth: borders.hair }]}>
        <IconButton icon="arrow-back" size={44} variant="outline" onPress={() => router.back()} accessibilityLabel={t('common.back')} />
        <View style={styles.titles}>
          <Text variant="heading" accessibilityRole="header">{t('safety.muted.title')}</Text>
          <Text variant="body" tone="textSecondary">{t('safety.muted.onlyYou')}</Text>
        </View>
      </View>
      <View style={styles.tabs}>
        <SegmentedControl
          value={lists.tab}
          onChange={value => lists.setTab(value as MutedTab)}
          options={[
            { value: 'users', label: t('safety.muted.tabUsers', { count: lists.users.length }) },
            { value: 'tags', label: t('safety.muted.tabTags', { count: lists.tags.length }) },
            { value: 'blocked', label: t('safety.muted.tabBlocked', { count: lists.blocked.length }) },
          ]}
        />
      </View>
      <FlatList
        data={rows}
        keyExtractor={row => row.key}
        ListHeaderComponent={<Text variant="body" tone="textSecondary" style={styles.intro}>{t(`safety.muted.intro.${lists.tab}`)}</Text>}
        renderItem={({ item }) => (
          <MutedRow
            user={item.user}
            tag={item.tag}
            subtitle={joined(item.user ? handleOf(item.user) : null, item.at ? formatRelativeTime(item.at) : null)}
            action={t(blockedTab ? 'safety.muted.unblock' : 'safety.muted.unmute')}
            onAction={() => undo(item)}
          />
        )}
        ListEmptyComponent={loading ? <Skeleton height={64} style={styles.skeleton} /> : (
          <EmptyState icon={blockedTab ? 'ban-outline' : 'volume-mute-outline'} title={t(`safety.muted.empty.${lists.tab}`)} />
        )}
        ListFooterComponent={lists.tab === 'tags' ? <AddTagMute /> : null}
        keyboardShouldPersistTaps="handled"
      />
      <UndoToast clearance={16} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.screenX, paddingVertical: Spacing.sm },
  titles: { flex: 1, minWidth: 0 },
  tabs: { paddingHorizontal: Spacing.screenX, paddingTop: Spacing.md },
  intro: { fontSize: 14, lineHeight: 20, paddingHorizontal: Spacing.screenX, paddingTop: Spacing.md, paddingBottom: Spacing.sm },
  skeleton: { marginHorizontal: Spacing.screenX, marginTop: Spacing.md },
});
