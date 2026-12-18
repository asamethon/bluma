import { searchUsers } from '@/features/search/services/userSearch';
import type { User } from '@/types';
import { useCallback, useEffect, useState } from 'react';
import { Keyboard } from 'react-native';

const TRIGGER = /(?:^|\s)@([a-zA-Z0-9_]*)$/;
const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Yorum yazarken "@" sonrası kullanıcı önerileri. Klavye kapanınca öneriler gizlenir
 * (dış sisteme abonelik: tek effect burada). Arama kısa bir gecikmeyle, sonuncusu kazanır.
 */
export function useMentionSuggestions(content: string, setContent: (value: string) => void) {
  const [state, setState] = useState<{ query: string | null; users: User[] }>({ query: null, users: [] });

  useEffect(() => {
    const hide = () => setState({ query: null, users: [] });
    const subscriptions = [Keyboard.addListener('keyboardDidHide', hide), Keyboard.addListener('keyboardWillHide', hide)];
    return () => subscriptions.forEach(item => item.remove());
  }, []);

  useEffect(() => {
    if (state.query === null) return undefined;
    const query = state.query;
    const timer = setTimeout(() => {
      void searchUsers(query)
        .then(results => setState(current => (current.query === query ? { query, users: results.slice(0, 6) } : current)))
        .catch(() => setState(current => (current.query === query ? { query, users: [] } : current)));
    }, 20);
    return () => clearTimeout(timer);
  }, [state.query]);

  const onChange = useCallback((value: string) => {
    setContent(value);
    const match = value.match(TRIGGER);
    setState(current => (match ? { query: match[1] || '', users: current.users } : { query: null, users: [] }));
  }, [setContent]);

  const select = useCallback((username: string) => {
    if (!username || state.query === null) return;
    setContent(content.replace(new RegExp(`@${escape(state.query)}$`), `@${username} `));
    setState({ query: null, users: [] });
  }, [content, setContent, state.query]);

  const close = useCallback(() => setState({ query: null, users: [] }), []);

  return { visible: state.query !== null, users: state.users, onChange, select, close };
}
