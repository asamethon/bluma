import { BookLaunchScreen } from '@/features/launch/components/BookLaunchScreen';
import { LaunchShareScreen } from '@/features/launch/components/LaunchShareScreen';
import { useShareCardsEnabled } from '@/features/sharecards/hooks/useShareCardsEnabled';
import { useLocalSearchParams } from 'expo-router';

/** shareCards kapalıyken bugünkü lansman kartı; açıkken kart ailesindeki hâli. */
export default function BookLaunchRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const cards = useShareCardsEnabled();
  return cards ? <LaunchShareScreen storyId={String(id)} /> : <BookLaunchScreen storyId={String(id)} />;
}
