import { ReaderScreen } from '@/features/story/components/reader/ReaderScreen';
import { useLocalSearchParams } from 'expo-router';

export default function StoryReaderRoute() {
  const { id, chapter, paragraph, commentId } = useLocalSearchParams<{ id: string; chapter?: string; paragraph?: string; commentId?: string }>();
  return <ReaderScreen storyId={String(id)} requestedChapter={chapter} paragraph={paragraph} commentId={commentId} />;
}
