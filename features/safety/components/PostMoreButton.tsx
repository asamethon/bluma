import { IconButton } from '@/components/ui';
import { useTheme } from '@/constants/theme';
import { useGuestGate } from '@/contexts/GuestContext';
import { useAppSelector } from '@/store/hooks';
import { useTranslation } from 'react-i18next';
import { safetyActions } from '../services/safetyActions';

/** Kartın ve detayın ⋯ düğmesi; misafire giriş kapısını açar. */
export function PostMoreButton({ postId }: { postId: string }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { requireAuth } = useGuestGate();
  const isGuest = useAppSelector(s => s.auth.isGuest);
  return (
    <IconButton
      icon="ellipsis-horizontal"
      size={28}
      iconSize={18}
      glass={false}
      color={colors.textSecondary}
      accessibilityLabel={t('safety.menu.more')}
      onPress={() => (isGuest ? requireAuth('feed') : safetyActions.open({ kind: 'menu', postId }))}
    />
  );
}
