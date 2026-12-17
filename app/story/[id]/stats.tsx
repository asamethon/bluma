import { AuthorStatsScreen } from '@/features/loyal/components/AuthorStatsScreen';
import { useLocalSearchParams } from 'expo-router';

export default function AuthorStatsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AuthorStatsScreen storyId={String(id)} />;
}
