import { StoryCardSpine } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import type { Story } from '@/types';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { ScrollView, StyleSheet } from 'react-native';
import { trackFeedStoryOpen } from '../../services/feedEvents';
import { FeedEndTitle } from './FeedStates';

const SHELF_SIZE = 8;

/**
 * Liste sonu ve az içerik hâli: "Bugünlük bu kadar" + kapak rafı. Akış bitse
 * de okumaya bir kapı kalır; "henüz gönderi yok" hiç çıkmaz. Raf, Ana Sayfa'nın
 * zaten yüklediği hikâyelerden gelir (ek okuma yok); öneri kartlarında ve
 * akışta görünenler çıkarılmış hâlde (useFeedSuggestions).
 */
export function FeedEndShelf({ stories }: { stories: Story[] }) {
  const router = useRouter();
  const shelf = stories.slice(0, SHELF_SIZE);
  return (
    <>
      <FeedEndTitle />
      {shelf.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.shelf}>
          {shelf.map(story => (
            <StoryCardSpine key={story.id} story={story} onPress={() => {
                trackFeedStoryOpen(story.id, 'end_shelf');
                router.push(`/story/${story.id}/preview`);
              }} />
          ))}
        </ScrollView>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  shelf: { gap: Spacing.md, paddingHorizontal: Spacing.screenX, paddingVertical: Spacing.xl },
});
