import { AnswerScreen } from '@/features/questions/components/AnswerScreen';
import { useLocalSearchParams } from 'expo-router';

export default function AnswerQuestionRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AnswerScreen questionId={id} />;
}
