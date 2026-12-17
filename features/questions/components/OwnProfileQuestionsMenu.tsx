import { MenuButton } from '@/components/ui';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import { usePendingQuestions } from '../hooks/useQuestionInbox';
import { useQuestionsEnabled } from '../hooks/useQuestionsEnabled';

type Props = { color?: string; glassColorScheme?: 'light' | 'dark' };

/** Kendi profilinin taşma menüsü: "Gelen sorular · 6 yanıt bekliyor" (bayrak kapalıyken düğme yok). */
export function OwnProfileQuestionsMenu({ color, glassColorScheme }: Props) {
  const { t } = useTranslation();
  const router = useRouter();
  const enabled = useQuestionsEnabled();
  const pending = usePendingQuestions(enabled);
  if (!enabled) return null;
  const label = pending ? t('questions.entryOwn.menu', { count: pending }) : t('questions.entryOwn.title');
  return (
    <MenuButton
      items={[{ id: 'questions', label, symbol: 'bubble.left.and.text.bubble.right', onPress: () => router.push('/questions') }]}
      color={color}
      glassColorScheme={glassColorScheme}
      accessibilityLabel={t('common.more')}
    />
  );
}
