import { useState } from 'react';
import { questionActions } from '../services/questionActions';
import type { AskError } from '../types';
import { questionProblem } from '../utils/text';

/** AskSheet'in geçici durumu: metin, "Adımı gizle", gönderiliyor, hata, gönderildi. */
export function useAskQuestion(userId: string, allowAnonymous: boolean) {
  const [body, setBody] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<AskError | null>(null);
  const [sent, setSent] = useState(false);
  const problem = questionProblem(body);

  const change = (text: string) => {
    setBody(text);
    setError(null);
  };
  const send = async () => {
    if (problem || sending) return;
    setSending(true);
    const result = await questionActions.ask(userId, body, allowAnonymous && anonymous);
    setSending(false);
    if (result.ok) setSent(true);
    else setError(result.error);
  };
  const reset = () => {
    setBody('');
    setAnonymous(false);
    setError(null);
    setSent(false);
  };

  return {
    body, change, anonymous: allowAnonymous && anonymous, setAnonymous, sending, sent, send, reset,
    error: error ?? (problem === 'empty' ? null : problem),
    ready: !problem && !sending,
  };
}
