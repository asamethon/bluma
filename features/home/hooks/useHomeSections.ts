import { getRecommendations } from '@/features/story/services/recommendations';
import i18n from '@/i18n';
import { useAppSelector } from '@/store/hooks';
import type { Story } from '@/types';
import { useMemo, useState } from 'react';
import { buildHomeSections, type HomeFeed } from '../services/homeSections';
import { keepShelfOrder } from '../services/shelfOrder';

/**
 * Ana sayfa bölümleri: görünür hikâye havuzu + kişisel sinyaller → sıralı,
 * birbirini tekrar etmeyen bölüm listesi ve bölümlerin dışında kalan hikâyeler
 * (sonsuz kuyruk). Hesap saf fonksiyonda (`buildHomeSections`), burada yalnızca
 * store'dan dar dilimler seçilir.
 */
export function useHomeSections(pool: Story[], following: Story[], guest: boolean, refreshing = false): HomeFeed {
  const userId = useAppSelector(state => state.auth.user?.id);
  // İlkel anahtar: profil eşitlemesi her seferinde yeni dizi verir, raflar boşuna yeniden kurulmasın.
  const interestsKey = useAppSelector(state => state.auth.user?.interests?.join('\n') ?? '');
  const likedStories = useAppSelector(state => state.story.likedStories);
  const continueReading = useAppSelector(state => state.story.continueReading);

  const built = useMemo(() => buildHomeSections({
    pool,
    continueReading: guest ? [] : continueReading,
    following: guest ? [] : following,
    recommend: candidates => (userId
      ? getRecommendations(candidates, {
        likedStories,
        readingStories: continueReading.map(entry => entry.story),
        interests: interestsKey ? interestsKey.split('\n') : [],
        userId,
      }, i18n.language)
      : []),
  }), [continueReading, following, guest, interestsKey, likedStories, pool, userId]);

  // Önceki render'ın bilgisi (React'in "önceki prop'u sakla" kalıbı, effect'siz):
  // geç gelen veri rafın sırasını bozmaz, yalnız üyeliği günceller (bkz. keepShelfOrder).
  const [shown, setShown] = useState<{ from: HomeFeed; feed: HomeFeed } | null>(null);
  if (shown?.from !== built) {
    // Aşağı çekip yenilemede sıra baştan kurulur.
    const feed = keepShelfOrder(refreshing ? null : shown?.feed ?? null, built);
    setShown({ from: built, feed });
    return feed;
  }
  return shown.feed;
}
