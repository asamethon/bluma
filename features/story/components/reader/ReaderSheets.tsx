import AddToListSheet from '@/features/library/components/AddToListSheet';
import { ShareStorySheet } from '@/features/messaging/components/ShareStorySheet';
import ReportSheet from '@/features/moderation/components/ReportSheet';
import type { ReaderChapter } from '@/features/story/utils/readerContent';
import type { ChapterSong, ReaderMood, Story } from '@/types';
import { buildStoryShareUrl } from '@/utils/deepLinks';
import { Share } from 'react-native';
import type { ReaderOverlay } from '../../hooks/useReaderUi';
import type { ParagraphTarget } from '../../utils/paragraphComments';
import { ReaderChaptersSheet } from './ReaderChaptersSheet';
import { ReaderSettingsSheet } from './ReaderSettingsSheet';
import { ParagraphCommentsSheet } from './paragraph/ParagraphCommentsSheet';
import { AppleMusicConnectSheet } from './song/AppleMusicConnectSheet';
import { ListeningPathSheet } from './song/ListeningPathSheet';
import { SoundPanel } from './sound/SoundPanel';
import type { ReaderColors } from './types';

type Props = {
  story: Story;
  colors: ReaderColors;
  chapters: ReaderChapter[];
  chapterIndex: number;
  /** Bölümün ruh hali: Ses panelinde "Bölüme uygun" rozeti. */
  mood: ReaderMood | null;
  song: ChapterSong | null;
  chapterKey: string | null;
  /** Kalıcı bölüm kimliği (paragraf yorumları bununla yazılır). */
  chapterId: string | null;
  paragraph: ParagraphTarget | null;
  onCloseParagraph: () => void;
  overlay: ReaderOverlay;
  onClose: () => void;
  onOpen: (overlay: Exclude<ReaderOverlay, null>) => void;
  onSelectChapter: (index: number) => void;
};

/** Okuyucunun tüm yüzen katmanları tek yerde toplanır. */
export function ReaderSheets(props: Props) {
  const { story, overlay, onClose } = props;
  const shareLink = async () => {
    const url = buildStoryShareUrl(story.id);
    await Share.share({
      title: story.title,
      message: story.title ? `"${story.title}" hikayesini Bluma'da oku:\n${url}` : url,
    });
  };

  return (
    <>
      <ReaderSettingsSheet visible={overlay === 'settings'} colors={props.colors} onClose={onClose} />
      <ParagraphCommentsSheet
        storyId={story.id}
        authorId={story.authorId}
        chapterId={props.chapterId}
        chapterIndex={props.chapterIndex}
        target={props.paragraph}
        colors={props.colors}
        onClose={props.onCloseParagraph}
      />
      <SoundPanel visible={overlay === 'sound'} colors={props.colors} mood={props.mood} onClose={onClose} />
      <ListeningPathSheet
        visible={overlay === 'songPath' || overlay === 'songPathPlay'}
        play={overlay === 'songPathPlay'}
        colors={props.colors}
        song={props.song}
        storyId={story.id}
        chapterKey={props.chapterKey}
        onClose={onClose}
        onOpen={props.onOpen}
      />
      <AppleMusicConnectSheet
        visible={overlay === 'appleConnect'}
        colors={props.colors}
        song={props.song}
        storyId={story.id}
        chapterKey={props.chapterKey}
        onClose={onClose}
      />
      <ReaderChaptersSheet
        visible={overlay === 'chapters'}
        chapters={props.chapters}
        currentIndex={props.chapterIndex}
        colors={props.colors}
        onClose={onClose}
        onSelect={props.onSelectChapter}
      />
      <ReportSheet
        visible={overlay === 'report'}
        onClose={onClose}
        target={{ type: 'story', targetId: story.id, reportedUserId: story.authorId }}
      />
      <AddToListSheet visible={overlay === 'list'} onClose={onClose} storyId={story.id} />
      <ShareStorySheet
        visible={overlay === 'share'}
        onClose={onClose}
        onShareLink={shareLink}
        story={{
          id: story.id,
          title: story.title,
          coverImage: story.coverImage,
          authorName: story.author?.displayName || story.author?.username,
        }}
      />
    </>
  );
}
