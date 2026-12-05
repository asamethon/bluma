import { Screen } from '@/components/ui';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import type { FeedTab } from '../types';
import { ComposeFab } from './ComposeFab';
import { FeedHeader } from './FeedHeader';
import { UndoToast } from '@/features/safety/components/UndoToast';
import { FeedList } from './FeedList';

/** Akış sekmesi: başlık + sekmeye göre liste. Sekme seçimi ekrana özel geçici durum. */
export default function FeedScreen() {
  const [tab, setTab] = useState<FeedTab>('for_you');
  return (
    <Screen edges={[]} style={styles.root}>
      <FeedHeader tab={tab} onTabChange={setTab} />
      <FeedList key={tab} tab={tab} />
      <ComposeFab />
      <UndoToast />
    </Screen>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
