import { isInternalBuild } from '@/features/devtools/utils/internalBuild';
import { ShareCardsDemo } from '@/features/sharecards/components/ShareCardsDemo';
import { Redirect } from 'expo-router';

/** Yalnız development/preview build: yedi kart, üç zemin, kutlama ekranı. */
export default function ShareCardsDemoRoute() {
  return isInternalBuild ? <ShareCardsDemo /> : <Redirect href="/" />;
}
