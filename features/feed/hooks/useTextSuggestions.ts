import { searchUsers } from '@/features/search/services/userSearch';
import { useAppSelector } from '@/store/hooks';
import { useEffect, useMemo, useState } from 'react';
import type { NativeSyntheticEvent, TextInputSelectionChangeEventData } from 'react-native';
import { discoverActions } from '../services/discoverActions';
import { activeToken, applySuggestion } from '../utils/suggestToken';
import type { FeedUser } from '../types';

export type TextSuggestion =
  | { kind: 'mention'; key: string; user: FeedUser & { username: string } }
  | { kind: 'tag'; key: string; tag: string; posts: number };

const MAX = 5;
/** Kişi araması en az 2 harfle: tek harflik ön ek Firestore'da çok doküman okur. */
const MIN_MENTION = 2;
const lower = (value: string) => value.toLocaleLowerCase('tr-TR');

/**
 * Yazma alanında @anma ve #etiket önerileri (gönderi ekranı ve yanıt çubuğu).
 * İmleç ekrana özel geçici durum; kişiler userSearch'ten (250 ms bekleyip),
 * etiketler Gündem'den (önbellekli). Seçince kelime tamamlanır, imleç arkasına geçer.
 */
export function useTextSuggestions(text: string, setText: (text: string) => void) {
  const [cursor, setCursor] = useState<number | null>(null);
  const [forced, setForced] = useState<{ start: number; end: number } | null>(null);
  const [found, setFound] = useState<{ query: string; users: TextSuggestion[] }>({ query: '', users: [] });
  const trending = useAppSelector(s => s.discover.trending.items);
  const blocked = useAppSelector(s => s.moderation.blockedUserIds);
  const me = useAppSelector(s => s.auth.user?.id ?? null);

  const token = cursor === null ? null : activeToken(text, Math.min(cursor, text.length));
  const mentionQuery = token?.kind === 'mention' && token.query.length >= MIN_MENTION ? lower(token.query) : null;
  const tagActive = token?.kind === 'tag';

  // Gündem önbellekli (TTL); # yazılınca gerekirse bir kez yüklenir. Seçim olayı eski
  // metni gördüğünden (yapıştırma tek olay) tetik render'dan türetilen değere bağlı.
  useEffect(() => {
    if (tagActive) void discoverActions.loadTrending();
  }, [tagActive]);

  // Dış kaynak (Firestore) araması; yazdıkça eski istek düşer (useSearch ile aynı desen).
  useEffect(() => {
    if (!mentionQuery) return;
    const lifecycle = { active: true };
    const timeout = setTimeout(() => {
      void searchUsers(mentionQuery).then(users => {
        if (!lifecycle.active) return;
        setFound({
          query: mentionQuery,
          users: users.filter(user => !!user.username).map(user => ({
            kind: 'mention' as const,
            key: `u:${user.id}`,
            user: { id: user.id, username: user.username!, displayName: user.displayName, profileImage: user.profileImage ?? null },
          })),
        });
      });
    }, 250);
    return () => {
      lifecycle.active = false;
      clearTimeout(timeout);
    };
  }, [mentionQuery]);

  const suggestions = useMemo<TextSuggestion[]>(() => {
    if (token?.kind === 'tag') {
      const query = lower(token.query);
      return trending
        .filter(item => lower(item.tag).startsWith(query) && lower(item.tag) !== query)
        .slice(0, MAX)
        .map(item => ({ kind: 'tag', key: `t:${item.tag}`, tag: item.tag, posts: item.totalPosts }));
    }
    // Önceki sorgunun sonucu, yeni sorgu onun devamıysa süzülerek gösterilir (titreme olmasın).
    if (!mentionQuery || !mentionQuery.startsWith(found.query) || !found.query) return [];
    return found.users
      .filter(item => item.kind === 'mention' && item.user.id !== me && !blocked.includes(item.user.id))
      .filter(item => item.kind === 'mention'
        && (lower(item.user.username).startsWith(mentionQuery) || lower(item.user.displayName).startsWith(mentionQuery)))
      .slice(0, MAX);
  }, [blocked, found, me, mentionQuery, token?.kind, token?.query, trending]);

  const onSelectionChange = (event: NativeSyntheticEvent<TextInputSelectionChangeEventData>) => {
    const { start, end } = event.nativeEvent.selection;
    setForced(null);
    setCursor(start === end ? end : null);
  };

  const pick = (item: TextSuggestion) => {
    if (!token) return;
    const next = applySuggestion(text, token, item.kind === 'mention' ? item.user.username : item.tag);
    setText(next.text);
    setCursor(next.cursor);
    setForced({ start: next.cursor, end: next.cursor });
  };

  return { suggestions, onSelectionChange, selection: forced ?? undefined, pick };
}
