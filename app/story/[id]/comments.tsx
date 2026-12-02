import { CommentsScreen } from '@/features/story/components/comments/CommentsScreen';
import { useLocalSearchParams } from 'expo-router';

export default function StoryCommentsRoute() {
  const { id, chapter, chapterId, commentId } = useLocalSearchParams<{ id: string; chapter?: string; chapterId?: string; commentId?: string }>();
  return <CommentsScreen storyId={String(id)} chapter={chapter} chapterId={chapterId} commentId={Array.isArray(commentId) ? commentId[0] : commentId} />;
}
