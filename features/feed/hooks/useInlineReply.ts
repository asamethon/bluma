import { useState } from 'react';
import { Alert } from 'react-native';
import i18n from '@/i18n';
import { feedActions } from '../services/feedActions';
import { MAX_BODY } from '../utils/composeDraft';

/** Detaydaki satır içi yanıt: yalnız metin; gönderilince ağaca eklenir (threadActions). */
export function useInlineReply(postId: string) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const body = text.trim();
  const ready = body.length > 0 && body.length <= MAX_BODY && !sending;

  const send = async () => {
    if (!ready) return;
    setSending(true);
    try {
      await feedActions.createPost({ body, replyTo: postId });
      setText('');
    } catch {
      Alert.alert(i18n.t('common.error'), i18n.t('feed.compose.error'));
    } finally {
      setSending(false);
    }
  };

  return { text, setText, ready, sending, send };
}
