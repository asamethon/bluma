import { EmptyState } from '@/components/ui';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import type { ProfileTab } from '../profileRows';

type Props = { tab: ProfileTab; onCompose: () => void; posts?: boolean };

/** Kendi profilimin boş sekmesi: her zaman tek net bir sonraki adım verir. */
export function OwnProfileEmpty({ tab, onCompose, posts }: Props) {
  const { t } = useTranslation();
  const router = useRouter();

  if (tab === 'stories') {
    return (
      <EmptyState
        compact
        icon="book-outline"
        title={t('profileScreen.noPublishedStories')}
        actionLabel={t('profileScreen.writeFirstStory')}
        onAction={() => router.push('/(tabs)/write')}
      />
    );
  }
  return (
    <EmptyState
      compact
      icon={posts ? 'chatbubbles-outline' : 'chatbubble-ellipses-outline'}
      title={t(posts ? 'profileScreen.noPosts' : 'profileScreen.noMessagesShared')}
      actionLabel={t(posts ? 'profileScreen.sharePost' : 'profileScreen.shareMessage')}
      onAction={onCompose}
    />
  );
}
