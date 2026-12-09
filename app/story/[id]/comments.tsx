import { CommentsScreen } from '@/features/story/components/comments/CommentsScreen';
import { useLocalSearchParams } from 'expo-router';

type Params = { id: string; chapter?: string; chapterId?: string; commentId?: string | string[]; paragraphFallback?: string };

export default function StoryCommentsRoute() {
  const { id, chapter, chapterId, commentId, paragraphFallback } = useLocalSearchParams<Params>();
  return (
    <CommentsScreen
      storyId={String(id)}
      chapter={chapter}
      chapterId={chapterId}
      commentId={Array.isArray(commentId) ? commentId[0] : commentId}
      paragraphFallback={paragraphFallback === '1'}
    />
  );
}
