import { useLoyalCelebration } from '@/features/loyal/hooks/useLoyalCelebration';
import { CelebrationScreen } from '@/features/sharecards/components/CelebrationScreen';
import { useLocalSearchParams } from 'expo-router';

/** `loyal_reader` bildiriminin hedefi: Sadık Okur kutlaması + kart (Story'de paylaş · Kaydet). */
export default function LoyalCelebrateRoute() {
  const { storyId, storyTitle } = useLocalSearchParams<{ storyId?: string; storyTitle?: string }>();
  return <CelebrationScreen spec={useLoyalCelebration(storyId ?? '', storyTitle ?? '')} />;
}
