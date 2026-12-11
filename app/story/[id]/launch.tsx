import { BookLaunchScreen } from '@/features/launch/components/BookLaunchScreen';
import { LaunchShareScreen } from '@/features/launch/components/LaunchShareScreen';
import { useFlag } from '@/features/flags/hooks/useFlag';
import { useLocalSearchParams } from 'expo-router';

/** shareCards kapalıyken bugünkü lansman kartı; açıkken kart ailesindeki hâli. */
export default function BookLaunchRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const cards = useFlag('shareCards');
  return cards ? <LaunchShareScreen storyId={String(id)} /> : <BookLaunchScreen storyId={String(id)} />;
}
