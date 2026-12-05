import { Screen } from '@/components/ui';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useFeedViewTracking } from '../hooks/useFeedViewTracking';
import type { FeedTab } from '../types';
import { ComposeFab } from './ComposeFab';
import { FeedHeader } from './FeedHeader';
import { FeedList } from './FeedList';

/** Akış sekmesi: başlık + sekmeye göre liste. Sekme seçimi ekrana özel geçici durum. */
export default function FeedScreen() {
  const [tab, setTab] = useState<FeedTab>('for_you');
  useFeedViewTracking(tab);
  return (
    <Screen edges={[]} style={styles.root}>
      <FeedHeader tab={tab} onTabChange={setTab} />
      <FeedList key={tab} tab={tab} />
      <ComposeFab />
    </Screen>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
