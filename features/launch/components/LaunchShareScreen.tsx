import { ShareScreen } from '@/features/sharecards/components/ShareScreen';
import { launchCardSpec } from '@/features/sharecards/utils/launchCard';
import { useStoryPreview } from '@/features/story/hooks/useStoryPreview';
import { useAppSelector } from '@/store/hooks';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * Kart ailesine geçmiş lansman (shareCards açık): ekran ve akış aynı
 * (Story · Gönderi, Instagram Story birincil, Gönderi · Mesaj), kart yeni
 * iskelette, köşe süsleri yok.
 */
export function LaunchShareScreen({ storyId }: { storyId: string }) {
  const { t } = useTranslation();
  const userId = useAppSelector(state => state.auth.user?.id);
  const preview = useStoryPreview(storyId);
  const story = preview.current;
  const allowed = !!story && story.isPublished && story.authorId === userId;
  const fallbackAuthor = t('common.authorUsername');
  const spec = useMemo(
    () => (allowed && story ? launchCardSpec(story, fallbackAuthor) : null),
    [allowed, story, fallbackAuthor],
  );

  return (
    <ShareScreen
      spec={spec}
      loading={preview.loading}
      emptyTitle={t('launch.unavailable')}
      emptyDescription={t('launch.ownerOnly')}
    />
  );
}
