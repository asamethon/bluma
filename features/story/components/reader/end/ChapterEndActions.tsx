import { Text } from '@/components/ui';
import { Motion, alpha, useTheme } from '@/constants/theme';
import { formatCount } from '@/utils/format';
import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import type { ReaderColors } from '../types';
import { endStyles as styles } from './endStyles';

type Props = {
  colors: ReaderColors;
  /** Bölüm beğenisi (`chapterStats.likesCount`); okunamadıysa null. */
  like: { liked: boolean; count: number } | null;
  /** Bölüm yorum sayısı (`chapterStats.commentsCount`); kimliksiz bölümde null. */
  comments: number | null;
  onLike: () => void;
  onComments: () => void;
  onShare: () => void;
};

/**
 * Beğen · yorum · paylaş. Sayılar BÖLÜMÜNDÜR; alt çubuk hikâye sayılarını
 * gösterir (docs/V4-FAZ3-PLANI.md §10-10).
 */
export function ChapterEndActions({ colors, like, comments, onLike, onComments, onShare }: Props) {
  const { t } = useTranslation();
  const { colors: app } = useTheme();
  const button = (key: string, icon: ComponentProps<typeof Ionicons>['name'], text: string | null,
    onPress: () => void, accessibilityLabel: string, tint?: string) => (
    <Pressable
      key={key}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.action, {
        borderColor: tint ?? colors.border,
        backgroundColor: tint ? alpha(tint, 0.1) : 'transparent',
        opacity: pressed ? Motion.pressOpacity : 1,
      }]}
    >
      <Ionicons name={icon} size={18} color={tint ?? colors.text} />
      {text !== null && <Text variant="label" color={tint ?? colors.text}>{text}</Text>}
    </Pressable>
  );

  const likeText = like
    ? `${t(like.liked ? 'reader.end.liked' : 'reader.likeChapter')}${like.count > 0 ? ` · ${formatCount(like.count)}` : ''}`
    : null;

  return (
    <View style={styles.actions}>
      {like && likeText && button('like', like.liked ? 'heart' : 'heart-outline', likeText, onLike, likeText,
        like.liked ? app.bloom : undefined)}
      {button('comments', 'chatbubble-outline', comments ? formatCount(comments) : null, onComments,
        t('reader.end.comments', { count: comments ?? 0 }))}
      {button('share', 'share-outline', null, onShare, t('reader.end.share'))}
    </View>
  );
}
