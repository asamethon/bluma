import type { CardSpec } from '@/features/sharecards/types';
import type { Question } from '../types';

/** Soru-Cevap kartı (4.4 ShareScreen, mor zemin). Anonimde soranın adı karta girmez. */
export function qaCardSpec(question: Pick<Question, 'body' | 'anonymous' | 'asker'>, answer: string,
  author: { id: string; displayName: string }, storyTitle?: string): CardSpec {
  const asker = !question.anonymous && question.asker ? question.asker.displayName || question.asker.username || undefined : undefined;
  return {
    kind: 'qa', userId: author.id, author: author.displayName, question: question.body, answer,
    ...(asker ? { asker } : {}), ...(storyTitle ? { storyTitle } : {}),
  };
}
