import type { MessagesPage, PremiereMessage } from '@/features/premiere/types';
import { feedReset } from '@/store/slices/feedSlice';
import reducer, { messageHidden, messagesReceived } from '@/store/slices/premiereSlice';

const message = (id: string): PremiereMessage => ({
  id, user: { id: 'u1', username: 'u1', displayName: 'U1', profileImage: null }, body: `m${id}`, quoteText: null,
  paragraphKey: null, createdAt: '2026-12-13T21:00:00.000Z', isAuthor: false, isLoyalReader: false, mine: false,
});
const page = (messages: PremiereMessage[], removedIds: string[] = []): MessagesPage => ({
  messages, removedIds, state: 'open', inRoom: null, messageCount: messages.length,
});

describe('premiere slice', () => {
  it('keeps the same list reference when a poll brings nothing new (rows do not re-render)', () => {
    const first = reducer(undefined, messagesReceived({ chapterId: 'c1', page: page([message('1')]) }));
    const idle = reducer(first, messagesReceived({ chapterId: 'c1', page: page([], ['9']) }));
    expect(idle.messages.c1).toBe(first.messages.c1);
    const removed = reducer(first, messagesReceived({ chapterId: 'c1', page: page([], ['1']) }));
    expect(removed.messages.c1).toEqual([]);
  });

  it('starts an empty list on the first empty poll', () => {
    const state = reducer(undefined, messagesReceived({ chapterId: 'c1', page: page([]) }));
    expect(state.messages.c1).toEqual([]);
  });

  it('forgets the previous account on sign-out', () => {
    let state = reducer(undefined, messagesReceived({ chapterId: 'c1', page: page([message('1')]) }));
    state = reducer(state, messageHidden({ chapterId: 'c1', id: '1', hidden: true }));
    expect(reducer(state, feedReset())).toEqual(reducer(undefined, { type: '@@init' }));
  });
});
