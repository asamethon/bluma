import { LoyalReadersScreen } from '@/features/loyal/components/LoyalReadersScreen';
import { useLocalSearchParams } from 'expo-router';

export default function LoyalReadersRoute() {
  const { id, title, authorId } = useLocalSearchParams<{ id: string; title?: string; authorId?: string }>();
  return <LoyalReadersScreen storyId={String(id)} title={title || undefined} authorId={authorId || undefined} />;
}
