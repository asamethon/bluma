import { safetyActions } from '@/features/safety/services/safetyActions';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';
import type { RowAction } from '../components/QuestionInboxRow';
import { questionActions } from '../services/questionActions';
import type { Question } from '../types';
import { useShareAnswer } from './useShareAnswer';

/** Gelen kutusu satırlarının aksiyonları; şikâyet sayfasının hedefi ekranda durur. */
export function useInboxActions() {
  const { t } = useTranslation();
  const router = useRouter();
  const share = useShareAnswer();
  const [reporting, setReporting] = useState<Question | null>(null);

  const onAction = useCallback((action: RowAction, question: Question) => {
    if (action === 'answer') router.push({ pathname: '/questions/[id]/answer', params: { id: question.id } });
    else if (action === 'open' && question.answerPostId) router.push(`/post/${question.answerPostId}`);
    else if (action === 'share') void share(question);
    else if (action === 'report') setReporting(question);
    else if (action === 'delete') {
      Alert.alert(t('questions.inbox.deleteTitle'), t('questions.inbox.deleteMessage'), [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('questions.inbox.delete'), style: 'destructive',
          onPress: () => void questionActions.remove(question).then(ok => {
            if (!ok) Alert.alert(t('common.error'), t('questions.inbox.deleteFailed'));
          }),
        },
      ]);
    } else if (action === 'block' && question.asker) {
      const asker = question.asker;
      Alert.alert(t('questions.inbox.blockTitle', { name: asker.displayName }), t('questions.inbox.blockMessage'), [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('questions.inbox.block'), style: 'destructive',
          // Mevcut Firestore engelleme yolu; sunucu da eşitlemeden sonra bu soranın sorularını gizler.
          onPress: () => {
            void safetyActions.block(asker);
            questionActions.dropAsker(asker.id);
          },
        },
      ]);
    }
  }, [router, share, t]);

  return { onAction, reporting, closeReport: useCallback(() => setReporting(null), []) };
}
