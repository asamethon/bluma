import { useIsLoyalReader } from '../hooks/useIsLoyalReader';
import { LoyalBadge } from './LoyalBadge';

/** Kişi bu hikâyenin Sadık Okuruysa rozet; değilse hiçbir şey (liste store'dan, hikâye başına bir istek). */
export function LoyalReaderBadge({ storyId, userId }: { storyId: string | null | undefined; userId: string | null | undefined }) {
  return useIsLoyalReader(storyId, userId) ? <LoyalBadge /> : null;
}
