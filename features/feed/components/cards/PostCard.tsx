import { Spacing } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import type { TFunction } from 'i18next';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { MediaGrid } from './MediaGrid';
import { PollCard } from './PollCard';
import { PostActions } from './PostActions';
import { PostBody } from './PostBody';
import { PostAvatar, PostHeader } from './PostHeader';
import { QuoteBlock } from './QuoteBlock';
import { QuotedPost } from './QuotedPost';
import { SongCard } from './SongCard';
import { StoryAttachment } from './StoryAttachment';
import { AuthorLikedMark, ChapterLinkRow } from './TheoryMeta';
import type { Post } from '../../types';

/** Şarkı bir bölüme bağlıysa (bölüm olayı) "Bölüm şarkısı · Hikâye, N. bölüm". */
const songContext = (post: Post, t: TFunction) =>
  post.story && post.chapter?.number
    ? t('feed.song.context', { story: post.story.title, number: post.chapter.number })
    : null;

/**
 * Akış'ın tek kart iskeleti (FeedPost): 40'lık avatar kolonu, künye, içerik,
 * dört aksiyon. Olay kartları (FeedEventCard) aynı iskelet, avatar rozetiyle.
 * Ekler tekildir (sunucu kuralı); hikâye eki görsellerle birlikte olabilir.
 */
export const PostCard = memo(function PostCard({ postId }: { postId: string }) {
  const post = useAppSelector(s => s.feed.posts[postId]);
  const { t } = useTranslation();
  if (!post) return null;
  const isEvent = post.kind === 'event';
  const storyAuthor = post.chapterLink?.storyAuthor ?? post.story?.author ?? null;

  return (
    <View style={styles.root}>
      <PostAvatar user={post.author} eventType={post.eventType} />
      <View style={styles.content}>
        <PostHeader user={post.author} eventType={post.eventType} createdAt={post.createdAt} />
        {post.chapterLink ? <ChapterLinkRow link={post.chapterLink} theory={post.theory} /> : null}
        {post.body ? <PostBody body={post.body} /> : null}
        <View style={styles.attachments}>
          {post.media ? <MediaGrid media={post.media} /> : null}
          {post.quote ? <QuoteBlock text={post.quote.text} story={post.story} /> : null}
          {post.story && !post.quote ? (
            <StoryAttachment story={post.story} chapter={isEvent ? post.chapter : null} withRead={isEvent} />
          ) : null}
          {post.song ? <SongCard song={post.song} context={songContext(post, t)} /> : null}
          {post.poll ? <PollCard postId={post.id} poll={post.poll} /> : null}
          {post.quotedPost ? <QuotedPost post={post.quotedPost} /> : null}
        </View>
        {post.theory && post.authorLiked ? <AuthorLikedMark author={storyAuthor} /> : null}
        <PostActions postId={post.id} />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  root: { flexDirection: 'row', gap: Spacing.md, paddingHorizontal: Spacing.screenX, paddingTop: 14 },
  content: { flex: 1, minWidth: 0 },
  attachments: { gap: Spacing.md, marginTop: 10 },
});
