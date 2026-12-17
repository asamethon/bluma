import { Button, IconButton, SegmentedControl, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useGuestGate } from '@/contexts/GuestContext';
import { useAppSelector } from '@/store/hooks';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';
import { discoverActions } from '../../services/discoverActions';

export type TagSort = 'popular' | 'new';

type Props = { tag: string; sort: TagSort; onSortChange: (sort: TagSort) => void };

/** HashtagHeader (normal): #etiket, sayılar, "Bu etiketle yaz", sessize al, Popüler / Yeni. */
export function TagHeaderBlock({ tag, sort, onSortChange }: Props) {
  const { t } = useTranslation();
  const router = useRouter();
  const { requireAuth } = useGuestGate();
  const isGuest = useAppSelector(s => s.auth.isGuest);
  const total = useAppSelector(s => s.discover.tags[tag]?.totalPosts ?? null);
  const recent = useAppSelector(s => s.discover.tags[tag]?.posts24h ?? 0);
  const muted = useAppSelector(s => !!s.discover.tags[tag]?.muted);

  const write = () => (isGuest ? requireAuth('feed') : router.push({ pathname: '/post/compose', params: { tag } }));
  const toggleMute = () => {
    if (isGuest) return requireAuth('feed');
    discoverActions.toggleTagMute(tag).catch(() => Alert.alert(t('common.error'), t('feed.tag.muteError')));
  };

  return (
    <View style={styles.root}>
      <Text variant="title" style={styles.title} numberOfLines={2}>#{tag}</Text>
      <Text variant="body" tone="textSecondary" style={styles.meta}>
        {total === null ? ' ' : t('feed.tag.counts', { count: total, recent })}
      </Text>
      <View style={styles.actions}>
        <View style={styles.write}>
          <Button label={t('feed.tag.write')} icon="pencil-outline" size="md" fullWidth onPress={write} />
        </View>
        <IconButton
          icon={muted ? 'volume-high-outline' : 'volume-mute-outline'}
          size={46}
          variant="outline"
          onPress={toggleMute}
          accessibilityLabel={t(muted ? 'feed.tag.unmute' : 'feed.tag.mute')}
        />
      </View>
      {muted ? <Text variant="caption" tone="textSecondary" style={styles.mutedNote}>{t('feed.tag.mutedNote')}</Text> : null}
      <SegmentedControl
        value={sort}
        onChange={value => onSortChange(value as TagSort)}
        options={[
          { value: 'popular', label: t('feed.tag.popular') },
          { value: 'new', label: t('feed.tag.new') },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: Spacing.screenX },
  title: { fontSize: 32, lineHeight: 42, marginTop: Spacing.md },
  meta: { marginTop: 2 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: Spacing.lg, marginBottom: Spacing.md },
  write: { flex: 1 },
  mutedNote: { marginTop: -Spacing.xs, marginBottom: Spacing.md },
});
