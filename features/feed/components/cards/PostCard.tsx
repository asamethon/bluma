import { Spacing } from '@/constants/theme';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useAppSelector } from '@/store/hooks';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { usePremiereEvent } from '@/features/premiere/hooks/usePremiereEvent';
import { AskAuthorLink } from '@/features/questions/components/AskAuthorLink';
import { QuestionBlock } from '@/features/questions/components/QuestionBlock';
import { PostMoreButton } from '@/features/safety/components/PostMoreButton';
import { trackFeedPostOpen } from '../../services/feedEvents';
import { SpoilerGate } from '../spoiler/SpoilerGate';
import { PostActions } from './PostActions';
import { PostAttachments } from './PostAttachments';
import { PostBody } from './PostBody';
import { PostAvatar, PostHeader } from './PostHeader';
import { linkedStoryId } from '../../utils/feedFormat';
import { AuthorLikedMark, ChapterLinkRow } from './TheoryMeta';

/**
 * Akış'ın tek kart iskeleti (FeedPost): 40'lık avatar kolonu, künye, içerik,
 * dört aksiyon. Olay kartları (FeedEventCard) aynı iskelet, avatar rozetiyle.
 * Ekler tekildir (sunucu kuralı); hikâye eki görsellerle birlikte olabilir.
 */
export const PostCard = memo(function PostCard({ postId }: { postId: string }) {
  const post = useAppSelector(s => s.feed.posts[postId]);
  const router = useRouter();
  // Yeni bölüm prömiyerse ve oda açıksa "prömiyeri başladı" kartı (PR 4.9).
  const premiere = usePremiereEvent(postId);
  if (!post) return null;
  const eventType = premiere ? 'premiere_started' : post.eventType;
  const storyAuthor = post.chapterLink?.storyAuthor ?? post.story?.author ?? null;
  const open = () => {
    trackFeedPostOpen(postId);
    router.push(`/post/${postId}`);
  };

  return (
    <Pressable onPress={open} style={styles.root}>
      <PostAvatar user={post.author} eventType={eventType} />
      <View style={styles.content}>
        <View style={styles.head}>
          <View style={styles.headText}>
            <PostHeader user={post.author} eventType={eventType} createdAt={post.createdAt} storyId={linkedStoryId(post)} />
          </View>
          {post.kind === 'post' ? <PostMoreButton postId={post.id} /> : null}
        </View>
        {post.chapterLink ? <ChapterLinkRow link={post.chapterLink} theory={post.theory} /> : null}
        <SpoilerGate postId={post.id}>
          {post.question ? <QuestionBlock question={post.question} /> : null}
          {post.body ? <PostBody body={post.body} mentions={post.mentions} /> : null}
          {post.question ? <AskAuthorLink author={post.author} /> : null}
          <PostAttachments post={post} premiere={premiere} />
          {post.theory && post.authorLiked ? <AuthorLikedMark author={storyAuthor} /> : null}
        </SpoilerGate>
        <PostActions postId={post.id} />
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  root: { flexDirection: 'row', gap: Spacing.md, paddingHorizontal: Spacing.screenX, paddingTop: 14 },
  content: { flex: 1, minWidth: 0 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.xs, marginTop: -4 },
  headText: { flex: 1, minWidth: 0, paddingTop: 4 },
});
