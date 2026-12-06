import { categoryColor } from '@/constants/categories';
import { useAppSelector } from '@/store/hooks';
import { useMemo } from 'react';
import { cardTheme, type WrappedTheme } from '../theme';
import type { WrappedCardId } from '../types';
import { cardModel, type CardModel, type Voice } from '../utils/cardModel';
import { useWrapped } from './useWrapped';

export interface DeckCard {
  id: WrappedCardId;
  model: CardModel;
  /** Paylaşım görselinin "ben" dilindeki modeli. */
  shareModel: CardModel;
  theme: WrappedTheme;
}

/** Kartta görünen ad: görünen adın ilk kelimesi ("Defne"), yoksa kullanıcı adı. */
const firstName = (displayName?: string, username?: string) => (displayName?.trim().split(/\s+/)[0] || username || '');

/** Wrapped verisinden kart destesi: her kart için model, paylaşım modeli ve zemin. */
export function useWrappedDeck() {
  const wrapped = useWrapped();
  const displayName = useAppSelector(s => s.auth.user?.displayName);
  const username = useAppSelector(s => s.auth.user?.username);
  const { doc, community, plan } = wrapped;
  const name = firstName(displayName, username);

  const deck = useMemo<DeckCard[]>(() => {
    if (!doc || !plan) return [];
    const now = new Date();
    const build = (id: WrappedCardId, voice: Voice) => cardModel(id, { doc, community, plan, name, now, voice }, genre => categoryColor(genre));
    return plan.cards.map(card => ({
      id: card.id,
      model: build(card.id, 'you'),
      shareModel: build(card.id, 'me'),
      theme: cardTheme(card.id, { genre: doc.topGenre, opener: card.opener }),
    }));
  }, [community, doc, name, plan]);

  return { ...wrapped, deck, username: username ?? '' };
}
