import { Text } from '@/components/ui';
import { useTheme } from '@/constants/theme';
import { useGuestGate } from '@/contexts/GuestContext';
import { formatCompactCount } from '@/features/story/utils/readerContent';
import { useAppSelector } from '@/store/hooks';
import { storyActions } from '@/store/storyStore';
import type { NextChapterInfo, Story } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { Animated as AnimatedType } from 'react-native';
import { Animated, Pressable, View } from 'react-native';
import { readerStyles as styles } from '../../styles/readerStyles';
import { useOpenChapterComments } from '../../hooks/useOpenChapterComments';
import { ReaderPrimaryAction } from './ReaderPrimaryAction';
import { MusicBar } from './song/MusicBar';
import type { ReaderColors } from './types';

type Props = {
  story: Story;
  /** Genel listede görünecek yorum sayısı (useReaderCommentCount). */
  commentCount: number;
  colors: ReaderColors;
  animation: AnimatedType.Value;
  visible: boolean;
  safeBottom: number;
  guest: boolean;
  chapterIndex: number;
  /** Bölümün kalıcı kimliği; bilinmiyorsa null (yorumlar sıra numarasıyla süzülür). */
  chapterId: string | null;
  hasNext: boolean;
  /** Planlı sonraki bölüm: geri sayım sürerken birincil aksiyon "Hatırlat". */
  nextChapter: NextChapterInfo | null;
  demo: boolean;
  onNext: () => void;
  onShare: () => void;
  /** MusicBar'daki ambiyans sayacı Ses panelini açar. */
  onOpenSound: () => void;
  /** Metinle kayan YouTube oynatıcısı ekranda değil: MusicBar onun yerine görünür. */
  youtubeOffscreen: boolean;
  /** MusicBar'da ada / kapağa dokunuş: oynatıcıya kaydırır. */
  onShowPlayer: () => void;
};

/**
 * Alt çubuk: hikâye aksiyonları solda, okumayı sürdüren birincil aksiyon sağda.
 * Apple Music çalarken (ya da YouTube oynatıcısı ekrandan çıkınca) MusicBar
 * hemen üstünde, çubukla birlikte gizlenir.
 */
export function ReaderBottomBar(props: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { requireAuth } = useGuestGate();
  const liked = useAppSelector(state => state.story.likedStories.some(item => item.id === props.story.id));
  const saved = useAppSelector(state => state.story.savedStories.some(item => item.id === props.story.id));

  const openComments = useOpenChapterComments(props.story.id, props.chapterIndex, props.chapterId);
  const like = () => {
    if (requireAuth('like')) void storyActions.likeStory(props.story.id);
  };
  const save = () => {
    if (requireAuth('save')) void storyActions.saveStory(props.story.id);
  };

  const stat = (
    icon: keyof typeof Ionicons.glyphMap,
    label: string | null,
    active: boolean,
    activeColor: string,
    onPress: () => void,
    accessibilityLabel: string,
  ) => (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={styles.chromeStat}
    >
      <Ionicons name={icon} size={21} color={active ? activeColor : props.colors.textSecondary} />
      {label !== null && (
        <Text variant="label" color={active ? activeColor : props.colors.textSecondary}>{label}</Text>
      )}
    </Pressable>
  );

  return (
    <Animated.View
      style={[
        styles.bottomDock,
        {
          opacity: props.animation,
          transform: [{
            translateY: props.animation.interpolate({
              inputRange: [0, 1], outputRange: [76 + props.safeBottom, 0],
            }),
          }],
        },
      ]}
      pointerEvents={props.visible ? 'box-none' : 'none'}
    >
      <MusicBar
        colors={props.colors}
        onOpenSound={props.onOpenSound}
        youtubeOffscreen={props.youtubeOffscreen}
        onShowPlayer={props.onShowPlayer}
      />
      <View
        style={[
          styles.bottomChrome,
          { paddingBottom: props.safeBottom + 12, backgroundColor: props.colors.background, borderTopColor: props.colors.border },
        ]}
      >
      {stat(liked ? 'heart' : 'heart-outline', formatCompactCount(props.story.likesCount), liked, colors.bloom, like, t('reader.likeStory'))}
      {stat('chatbubble-outline', formatCompactCount(props.commentCount), false, colors.bloom, openComments, t('notifSettings.comments'))}
      {stat(
        saved ? 'bookmark' : 'bookmark-outline', null, saved, colors.secondary, save,
        t(saved ? 'storyScreen.inLibrary' : 'storyScreen.addToLibrary'),
      )}
      {stat('share-social-outline', null, false, colors.primary, props.onShare, t('reader.shareStory'))}
      <View style={styles.flexSpacer} />
      <ReaderPrimaryAction
        storyId={props.story.id}
        chapterIndex={props.chapterIndex}
        hasNext={props.hasNext}
        guest={props.guest}
        nextChapter={props.nextChapter}
        demo={props.demo}
        onNext={props.onNext}
      />
      </View>
    </Animated.View>
  );
}
