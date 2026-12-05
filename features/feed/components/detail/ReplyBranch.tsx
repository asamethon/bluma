import { Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import type { ThreadEntry } from '@/store/slices/feedThreadSlice';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { threadActions } from '../../services/threadActions';
import { ReplyItem } from './ReplyItem';

/** Doğrudan yanıt + altındaki alt yanıtlar (sol çizgiyle) + "N yanıt daha". */
export const ReplyBranch = memo(function ReplyBranch({ rootId, entry, storyAuthorId }: {
  rootId: string; entry: ThreadEntry; storyAuthorId: string | null;
}) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const more = async () => {
    setLoading(true);
    await threadActions.loadSubReplies(rootId, entry.postId);
    setLoading(false);
  };
  return (
    <View style={styles.root}>
      <ReplyItem postId={entry.postId} storyAuthorId={storyAuthorId} />
      {entry.replyIds.length ? (
        <View style={[styles.children, { borderLeftColor: colors.border, borderLeftWidth: borders.thin }]}>
          {entry.replyIds.map(id => <ReplyItem key={id} postId={id} storyAuthorId={storyAuthorId} nested />)}
        </View>
      ) : null}
      {entry.more > 0 ? (
        <Pressable onPress={more} disabled={loading} accessibilityRole="button" style={styles.more}>
          {loading ? <ActivityIndicator size="small" color={colors.primary} /> : (
            <Text variant="bodyStrong" color={colors.primary}>{t('feed.detail.moreReplies', { count: entry.more })}</Text>
          )}
        </Pressable>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  root: { paddingHorizontal: Spacing.screenX, paddingBottom: Spacing.sm },
  // Çizgi, üst yanıtın avatar sütununun ortasından iner.
  children: { marginLeft: 17, paddingLeft: Spacing.xl, marginTop: Spacing.xs },
  more: { marginLeft: 48, paddingVertical: Spacing.sm, alignSelf: 'flex-start' },
});
