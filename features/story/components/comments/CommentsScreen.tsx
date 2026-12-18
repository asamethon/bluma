import ReportSheet from '@/features/moderation/components/ReportSheet';
import { Screen } from '@/components/ui';
import { useTheme } from '@/constants/theme';
import { useComments } from '@/features/story/hooks/useComments';
import { useMentionSuggestions } from '@/features/story/hooks/useMentionSuggestions';
import { useKeyboardLift } from '@/features/story/hooks/useKeyboardLift';
import { showKeyboard } from '@/features/story/hooks/useReplyFocus';
import { useScrollToComment } from '@/features/story/hooks/useScrollToComment';
import { Ionicons } from '@expo/vector-icons';
import { FlashList, type ListRenderItem } from '@shopify/flash-list';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useCallback, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, TextInput, TouchableOpacity, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Comment } from '@/types';
import { createCommentsStyles } from '../../styles/commentsStyles';
import type { ThreadRow } from '../../utils/commentThreads';
import { CommentComposer } from './CommentComposer';
import { CommentsHeader } from './CommentsHeader';
import { CommentMentionList } from './CommentMentionList';
import { CommentThreadRow } from './CommentThread';

type Props = { storyId: string; chapter?: string; chapterId?: string; commentId?: string; paragraphFallback?: boolean };

export function CommentsScreen({ storyId, chapter, chapterId, commentId, paragraphFallback }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { top } = useSafeAreaInsets();
  const router = useRouter();
  const listRef = useRef<any>(null);
  const inputRef = useRef<TextInput>(null);
  const chapterIndex = chapter === undefined ? undefined : Number.parseInt(chapter, 10) || 0;
  const comments = useComments(storyId, chapterIndex, chapterId || undefined, { commentId, skip: !!paragraphFallback });
  const { report: reportComment, reply: replyTo, highlightId, isLiked, like, likesOf, remove, sendingIds, toggle } = comments;
  const styles = useMemo(() => createCommentsStyles(colors), [colors]);
  const mentions = useMentionSuggestions(comments.content, comments.setContent);
  const scrollTo = useScrollToComment(listRef, comments.rows, comments.highlightId, comments.settled);
  const keyboard = useKeyboardLift();
  const back = () => router.canGoBack() ? router.back() : router.push(`/story/${storyId}/preview` as never);

  const report = useCallback((comment: Comment) => reportComment({
    targetId: comment.id,
    reportedUserId: comment.user.id,
  }), [reportComment]);
  const reply = useCallback((comment: Comment) => {
    replyTo(comment);
    showKeyboard(inputRef.current);
    scrollTo(comment.id);
  }, [replyTo, scrollTo]);

  const renderRow = useCallback<ListRenderItem<ThreadRow>>(({ item, index }) => {
    const comment = item.type === 'toggle' ? undefined : item.comment;
    return (
      <CommentThreadRow
        row={item.type}
        comment={comment}
        rootId={item.type === 'root' ? item.key : item.rootId}
        hidden={item.type === 'toggle' ? item.hidden : 0}
        expanded={item.type === 'toggle' && item.expanded}
        liked={comment ? isLiked(comment.id) : false}
        likes={comment ? likesOf(comment) : 0}
        sending={!!comment && (!!comment.sending || sendingIds.has(comment.id))}
        highlight={!!comment && comment.id === highlightId}
        divider={item.type === 'root' && index > 0}
        onLike={like}
        onReply={reply}
        onDelete={remove}
        onReport={report}
        onToggle={toggle}
      />
    );
  }, [highlightId, isLiked, like, likesOf, remove, reply, report, sendingIds, toggle]);

  return (
    // Alt güvenli alan boşluğunu yazma alanı verir (bkz. useKeyboardLift).
    <Screen edges={[]} style={styles.container}>
      <CommentsHeader
        count={comments.count}
        safeTop={top}
        chapterIndex={chapterIndex}
        filterChapter={comments.filterChapter}
        styles={styles}
        onBack={back}
        onFilter={comments.setFilterChapter}
      />
      <Animated.View style={[styles.body, keyboard.resize]}>
        <FlashList
          key={comments.settled ? 'settled' : 'pending'}
          ref={listRef}
          data={comments.rows}
          keyExtractor={item => item.key}
          getItemType={item => item.type}
          renderItem={renderRow}
          style={styles.commentsList}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          // Klavye açıkken son satırlar da yazma alanının üstüne kaydırılabilsin (Yanıtla).
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="chatbubble-outline" size={48} color={colors.textSecondary} />
              <Text style={styles.emptyStateTitle}>{t('comments.emptyTitle')}</Text>
              <Text style={styles.emptyStateMessage}>{t('commentsScreen.emptyMessage')}</Text>
            </View>
          }
          ListFooterComponent={comments.hasMore ? (
            <TouchableOpacity style={styles.loadMoreButton} onPress={comments.loadMore}>
              <Text style={styles.loadMoreText}>{t('commentsScreen.loadMore')}</Text>
            </TouchableOpacity>
          ) : null}
        />
        <CommentComposer
          user={comments.currentUser}
          content={comments.content}
          replyingToName={comments.replyTo?.name}
          inputRef={inputRef}
          styles={styles}
          onChange={mentions.onChange}
          onCancelReply={comments.cancelReply}
          onSubmit={() => {
            mentions.close();
            comments.submit();
          }}
          aboveInput={<CommentMentionList suggestions={mentions.users} visible={mentions.visible} onSelect={mentions.select} />}
        />
      </Animated.View>
      <ReportSheet
        visible={!!comments.reportTarget}
        onClose={comments.closeReport}
        target={comments.reportTarget ? {
          type: 'comment',
          targetId: comments.reportTarget.targetId,
          reportedUserId: comments.reportTarget.reportedUserId,
          contextId: storyId,
        } : null}
      />
    </Screen>
  );
}
