import { Spacing } from '@/constants/theme';
import { PremiereEventCard } from '@/features/premiere/components/PremiereEventCard';
import type { RoomView } from '@/features/premiere/types';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import type { Post } from '../../types';
import { MediaGrid } from './MediaGrid';
import { PollCard } from './PollCard';
import { QuoteBlock } from './QuoteBlock';
import { QuotedPost } from './QuotedPost';
import { SongCard } from './SongCard';
import { StoryAttachment } from './StoryAttachment';

/** Şarkı bir bölüme bağlıysa (bölüm olayı) "Bölüm şarkısı · Hikâye, N. bölüm". */
const songContext = (post: Post, t: TFunction) =>
  post.story && post.chapter?.number
    ? t('feed.song.context', { story: post.story.title, number: post.chapter.number })
    : null;

/**
 * Kartın ekleri (akış kartı ve detay aynı): görsel, alıntı, hikâye, şarkı, anket, alıntılanan gönderi.
 * `premiere`: açık prömiyer odası varsa bölüm kutusu yerine "Prömiyer başladı" kutusu.
 */
export function PostAttachments({ post, premiere = null }: { post: Post; premiere?: RoomView | null }) {
  const { t } = useTranslation();
  const isEvent = post.kind === 'event';
  return (
    <View style={styles.root}>
      {post.media ? <MediaGrid media={post.media} /> : null}
      {post.quote ? <QuoteBlock text={post.quote.text} story={post.story} /> : null}
      {premiere && post.story && post.chapter ? (
        <PremiereEventCard story={post.story} chapter={post.chapter} view={premiere} />
      ) : post.story && !post.quote ? (
        <StoryAttachment story={post.story} chapter={isEvent ? post.chapter : null} withRead={isEvent} />
      ) : null}
      {post.song ? <SongCard song={post.song} context={songContext(post, t)} /> : null}
      {post.poll ? <PollCard postId={post.id} poll={post.poll} /> : null}
      {post.quotedPost ? <QuotedPost post={post.quotedPost} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ root: { gap: Spacing.md, marginTop: 10 } });
