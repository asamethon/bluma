import { StoryCardSpine } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { FeedEndTitle } from './FeedStates';

const SHELF_SIZE = 8;

/**
 * Liste sonu ve az içerik hâli: "Bugünlük bu kadar" + kapak rafı. Akış bitse
 * de okumaya bir kapı kalır; "henüz gönderi yok" hiç çıkmaz. Raf, Ana Sayfa'nın
 * zaten yüklediği hikâyelerden gelir (ek okuma yok).
 */
export function FeedEndShelf() {
  const router = useRouter();
  const stories = useAppSelector(s => s.story.stories);
  const shelf = stories.slice(0, SHELF_SIZE);
  return (
    <>
      <FeedEndTitle />
      {shelf.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.shelf}>
          {shelf.map(story => (
            <StoryCardSpine key={story.id} story={story} onPress={() => router.push(`/story/${story.id}/preview`)} />
          ))}
        </ScrollView>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  shelf: { gap: Spacing.md, paddingHorizontal: Spacing.screenX, paddingVertical: Spacing.xl },
});
