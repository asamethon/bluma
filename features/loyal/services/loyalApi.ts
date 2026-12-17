/**
 * Sadık Okur uçları (docs/AKIS-API.md "Sadık Okurlar"). Yalnız ağ; önbellek ve
 * demo loyalActions.ts'te. İkisi de misafire açık; girişliyse `me` de gelir.
 */
import { readerRequest } from '@/features/story/services/readerApi';
import type { LoyalList, ReaderBadge } from '../types';

const id = (value: string) => encodeURIComponent(value);

export const loyalApi = {
  readers: (storyId: string) =>
    readerRequest<LoyalList>('GET', `/v1/stories/${id(storyId)}/loyal-readers`, { auth: 'optional' }),
  badges: (userId: string) =>
    readerRequest<{ badges: ReaderBadge[] }>('GET', `/v1/users/${id(userId)}/badges`, { auth: 'optional' }),
};
