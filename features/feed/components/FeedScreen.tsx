import { Screen } from '@/components/ui';
import { useState } from 'react';
import type { FeedTab } from '../types';
import { FeedHeader } from './FeedHeader';
import { FeedList } from './FeedList';

/** Akış sekmesi: başlık + sekmeye göre liste. Sekme seçimi ekrana özel geçici durum. */
export default function FeedScreen() {
  const [tab, setTab] = useState<FeedTab>('for_you');
  return (
    <Screen edges={[]}>
      <FeedHeader tab={tab} onTabChange={setTab} />
      <FeedList key={tab} tab={tab} />
    </Screen>
  );
}
