import { FeedApiError } from '@/features/feed/services/feedHttp';
import { shareCardHref } from '@/features/sharecards/utils/cardSpec';
import { useAppSelector } from '@/store/hooks';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';
import { questionActions } from '../services/questionActions';
import { answerReady } from '../utils/text';
import { qaCardSpec } from '../utils/share';

const KNOWN = ['question_not_found', 'already_answered', 'too_long', 'empty_body'];

/**
 * Yanıtla ekranı: metin, gönderiliyor. Yanıt Akış'a düşer; ardından Soru-Cevap
 * paylaşım ekranı açılır (kapatınca Gelen sorular'a dönülür).
 */
export function useAnswerQuestion(questionId: string) {
  const { t } = useTranslation();
  const router = useRouter();
  const question = useAppSelector(state => state.questions.items[questionId]);
  const me = useAppSelector(state => state.auth.user?.id ?? '');
  const myName = useAppSelector(state => state.auth.user?.displayName ?? '');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);

  const submit = async () => {
    if (!question || sending || !answerReady(body)) return;
    setSending(true);
    try {
      const post = await questionActions.answer(question, body);
      router.replace(shareCardHref(qaCardSpec(question, post.body, { id: me, displayName: myName })));
    } catch (error) {
      const code = error instanceof FeedApiError && KNOWN.includes(error.code) ? error.code : 'failed';
      Alert.alert(t('common.error'), t(`questions.answer.errors.${code}`));
      setSending(false);
    }
  };

  return { question, body, setBody, sending, ready: answerReady(body) && !sending, submit };
}
