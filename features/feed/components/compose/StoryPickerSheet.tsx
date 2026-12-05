import { EmptyState, Sheet, StoryRow } from '@/components/ui';
import type { Story } from '@/types';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet } from 'react-native';
import { useAttachableStories } from '../../hooks/useAttachableStories';

/** "Hikâye ekle": okuduğun ve yazdığın hikâyelerden biri gönderiye iliştirilir. */
export function StoryPickerSheet({ visible, onPick, onClose }: {
  visible: boolean; onPick: (story: Story) => void; onClose: () => void;
}) {
  const { t } = useTranslation();
  const stories = useAttachableStories();
  const renderItem = useCallback(
    ({ item }: { item: Story }) => <StoryRow story={item} onPress={() => { onPick(item); onClose(); }} />,
    [onClose, onPick],
  );
  return (
    <Sheet visible={visible} onClose={onClose} title={t('feed.compose.storyPicker.title')} subtitle={t('feed.compose.storyPicker.subtitle')}>
      <FlatList
        data={stories}
        keyExtractor={story => story.id}
        renderItem={renderItem}
        style={styles.list}
        ListEmptyComponent={<EmptyState icon="book-outline" title={t('feed.compose.storyPicker.empty')} />}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({ list: { maxHeight: 460 } });
