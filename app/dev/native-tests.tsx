import { NativeTestsScreen } from '@/features/devtools/components/NativeTestsScreen';
import { isInternalBuild } from '@/features/devtools/utils/internalBuild';
import { Redirect } from 'expo-router';

/** Yalnız development/preview build; production kanalında ana sayfaya döner. */
export default function NativeTestsRoute() {
  return isInternalBuild ? <NativeTestsScreen /> : <Redirect href="/" />;
}
