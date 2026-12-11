import { ShareScreen } from '@/features/sharecards/components/ShareScreen';
import { useCardSpecParam } from '@/features/sharecards/hooks/useCardSpecParam';

export default function ShareCardRoute() {
  return <ShareScreen spec={useCardSpecParam()} />;
}
