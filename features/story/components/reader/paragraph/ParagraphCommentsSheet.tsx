import { Sheet, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useGuestGate } from '@/contexts/GuestContext';
import ReportSheet from '@/features/moderation/components/ReportSheet';
import type { Comment } from '@/types';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, FlatList, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useParagraphComments } from '../../../hooks/useParagraphComments';
import type { ParagraphTarget } from '../../../utils/paragraphComments';
import type { ReaderColors } from '../types';
import { ParagraphCommentRow } from './ParagraphCommentRow';
import { ParagraphComposer } from './ParagraphComposer';
import { ParagraphQuote, ParagraphSortTabs } from './ParagraphSheetHeader';

type Props = {
  storyId: string;
  authorId: string | undefined;
  chapterId: string | null;
  chapterIndex: number;
  target: ParagraphTarget | null;
  colors: ReaderColors;
  onClose: () => void;
};

/**
 * Paragraf yorumları (V4-BILESENLER #38, PR 3.10): başta satırın kendisi,
 * Popüler · Yeni, yorumlar ve yanıtları, altta yazma çubuğu. Okuyucu paletinde.
 */
export function ParagraphCommentsSheet({ storyId, authorId, chapterId, chapterIndex, target, colors, onClose }: Props) {
  const { t } = useTranslation();
  const { height } = useWindowDimensions();
  const { requireAuth } = useGuestGate();
  const data = useParagraphComments({ storyId, chapterId, chapterIndex, target });
  const [reporting, setReporting] = useState<Comment | null>(null);
  const palette = { surface: colors.surface, text: colors.text, textSecondary: colors.textSecondary, border: colors.border };
  const { userId, like, remove, confirmRemove, setReplyTo } = data;

  const reply = useCallback((comment: Comment) => {
    if (requireAuth('comment')) setReplyTo(comment.parentId ? null : comment);
  }, [requireAuth, setReplyTo]);

  // iOS iç içe Alert'i düşürür (ilki kapanırken ikincisi açılmaz): kendi yorumunda menü
  // yok, doğrudan silme onayı; yazarın menüsünde yıkıcı "Sil" seçimi onayın kendisidir.
  const more = useCallback((comment: Comment) => {
    if (userId && comment.userId === userId) {
      confirmRemove(comment);
      return;
    }
    Alert.alert(t('reader.paragraphSheet.more'), undefined, [
      ...(userId && userId === authorId ? [{ text: t('common.delete'), style: 'destructive' as const, onPress: () => remove(comment) }] : []),
      { text: t('reader.paragraphSheet.report'), onPress: () => setReporting(comment) },
      { text: t('common.cancel'), style: 'cancel' as const },
    ]);
  }, [authorId, confirmRemove, remove, t, userId]);

  const renderItem = ({ item, index }: { item: Comment; index: number }) => (
    <View>
      <ParagraphCommentRow
        comment={item}
        colors={colors}
        authorId={authorId}
        likes={data.likesOf(item)}
        liked={data.isLiked(item.id)}
        divider={!item.replies?.length && index < (data.thread?.length ?? 0) - 1}
        onLike={like}
        onReply={reply}
        onMore={more}
      />
      {item.replies?.map((child, at) => (
        <ParagraphCommentRow
          key={child.id}
          comment={child}
          colors={colors}
          authorId={authorId}
          likes={data.likesOf(child)}
          liked={data.isLiked(child.id)}
          reply
          divider={at === item.replies!.length - 1 && index < (data.thread?.length ?? 0) - 1}
          onLike={like}
          onMore={more}
        />
      ))}
    </View>
  );

  return (
    <Sheet
      visible={!!target}
      onClose={onClose}
      title={t('reader.paragraphSheet.title', { count: data.total || target?.count || 0 })}
      palette={palette}
      contentStyle={{ height: height * 0.7 }}
    >
      {target ? <ParagraphQuote colors={colors} target={target} chapter={chapterIndex + 1} /> : null}
      <ParagraphSortTabs colors={colors} sort={data.sort} onChange={data.setSort} />
      {data.thread === null ? (
        <ActivityIndicator style={styles.state} color={colors.textSecondary} />
      ) : (
        <FlatList
          data={data.thread}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          style={styles.list}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={(
            <View style={styles.state}>
              <Text variant="subheading" color={colors.text} style={styles.center}>
                {t(data.failed ? 'reader.paragraphSheet.failed' : 'reader.paragraphSheet.empty')}
              </Text>
              {!data.failed ? (
                <Text variant="caption" color={colors.textSecondary} style={styles.center}>
                  {t('reader.paragraphSheet.emptyBody')}
                </Text>
              ) : null}
            </View>
          )}
        />
      )}
      <ParagraphComposer
        colors={colors}
        draft={data.draft}
        replyTo={data.replyTo}
        submitting={data.submitting}
        guest={!userId}
        onFocusGuest={() => requireAuth('comment')}
        onChange={data.setDraft}
        onCancelReply={() => setReplyTo(null)}
        onSubmit={() => void data.submit()}
      />
      <ReportSheet
        visible={!!reporting}
        onClose={() => setReporting(null)}
        target={reporting ? { type: 'comment', targetId: reporting.id, reportedUserId: reporting.userId, contextId: storyId } : null}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  listContent: { paddingBottom: Spacing.md },
  center: { textAlign: 'center' },
  state: { paddingVertical: Spacing.xxxl, paddingHorizontal: Spacing.screenX, gap: Spacing.xs, alignItems: 'center' },
});
