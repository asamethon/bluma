import { CelebrationScreen } from '@/features/sharecards/components/CelebrationScreen';
import { useCardSpecParam } from '@/features/sharecards/hooks/useCardSpecParam';

export default function CelebrateRoute() {
  return <CelebrationScreen spec={useCardSpecParam()} />;
}
