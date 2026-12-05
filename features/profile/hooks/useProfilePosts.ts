import { useFeedList } from '@/features/feed/hooks/useFeedList';
import { discoverActions } from '@/features/feed/services/discoverActions';
import { listKeys } from '@/features/feed/utils/listKeys';
import { useFlag } from '@/features/flags/hooks/useFlag';
import { useMemo } from 'react';

/**
 * Profilin ikinci sekmesi. `feed` bayrağı açıkken "Gönderiler": kişinin Akış
 * gönderileri + panosuna yazılanlar (sunucu tek liste döner). Kapalıyken null;
 * ekran eski "Konuşmalar" sekmesini gösterir. Liste sekme açılınca yüklenir.
 */
export function useProfilePosts(userId: string | undefined, active: boolean) {
  const enabled = useFlag('feed');
  const id = userId ?? '';
  const feed = useFeedList(listKeys.user(id), discoverActions.userPostsFetcher(id), enabled && !!id && active);
  const loading = feed.keys.length === 0 && !feed.exhausted && feed.status !== 'error';
  // Ekranın useMemo/useCallback bağımlılığı: her render'da yeni nesne olmasın.
  return useMemo(
    () => (enabled ? { keys: feed.keys, loading, loadMore: feed.loadMore } : null),
    [enabled, feed.keys, feed.loadMore, loading],
  );
}
