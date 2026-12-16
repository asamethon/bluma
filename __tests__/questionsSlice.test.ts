import type { Question } from '@/features/questions/types';
import { feedReset } from '@/store/slices/feedSlice';
import reducer, {
  boxFailed, boxReceived, inboxReceived, questionAnswered, questionLeftPending, questionRestored, settingsPatched,
  settingsReceived,
} from '@/store/slices/questionsSlice';

const question = (id: string, anonymous = true): Question => ({
  id, body: `q${id}`, anonymous, asker: anonymous ? null : { id: 'ece', username: 'ece', displayName: 'Ece', profileImage: null },
  status: 'pending', createdAt: '2026-12-16T10:00:00.000Z', answeredAt: null, answerPostId: null,
});
const loaded = () => reducer(undefined, inboxReceived({
  status: 'pending', more: false, page: { items: [question('1'), question('2', false), question('3')], nextCursor: 'c', pendingCount: 6 },
}));

describe('questions slice', () => {
  it('closed or failed box is remembered so the entry stays hidden and is not asked again', () => {
    const closed = reducer(undefined, boxReceived({ userId: 'u1', box: { open: false } }));
    expect(closed.boxes.u1).toEqual({ status: 'ready', box: { open: false } });
    expect(reducer(closed, boxFailed('u2')).boxes.u2).toEqual({ status: 'error', box: null });
  });

  it('pages append without duplicates and keep the pending count from the first page', () => {
    const more = reducer(loaded(), inboxReceived({
      status: 'pending', more: true, page: { items: [question('3'), question('4')], nextCursor: null },
    }));
    expect(more.inbox.pending.ids).toEqual(['1', '2', '3', '4']);
    expect(more.inbox.pending.cursor).toBeNull();
    expect(more.pendingCount).toBe(6);
  });

  it('optimistic delete drops the row and the count; failure puts it back in place', () => {
    const removed = reducer(loaded(), questionLeftPending('2'));
    expect(removed.inbox.pending.ids).toEqual(['1', '3']);
    expect(removed.pendingCount).toBe(5);
    const restored = reducer(removed, questionRestored({ id: '2', index: 1 }));
    expect(restored.inbox.pending.ids).toEqual(['1', '2', '3']);
    expect(restored.pendingCount).toBe(6);
    expect(reducer(removed, questionLeftPending('2')).pendingCount).toBe(5);
  });

  it('answered question moves to the answered tab once that tab has loaded', () => {
    const answeredLoaded = reducer(loaded(), inboxReceived({ status: 'answered', more: false, page: { items: [], nextCursor: null } }));
    const left = reducer(answeredLoaded, questionLeftPending('1'));
    const done = reducer(left, questionAnswered({ id: '1', postId: 'p1', at: '2026-12-16T11:00:00.000Z' }));
    expect(done.items['1']).toMatchObject({ status: 'answered', answerPostId: 'p1' });
    expect(done.inbox.answered.ids).toEqual(['1']);
    expect(done.inbox.pending.ids).toEqual(['2', '3']);
    // Sekme hiç açılmadıysa liste kurulmaz (ilk açılışta sunucudan gelir).
    expect(reducer(loaded(), questionAnswered({ id: '1', postId: 'p1', at: 'x' })).inbox.answered.ids).toEqual([]);
  });

  it('settings patch is optimistic and clears isDefault; logout resets everything', () => {
    const base = reducer(undefined, settingsReceived({ enabled: true, allowAnonymous: false, followersOnly: false, isDefault: true }));
    expect(reducer(base, settingsPatched({ allowAnonymous: true })).settings)
      .toEqual({ enabled: true, allowAnonymous: true, followersOnly: false, isDefault: false });
    expect(reducer(undefined, settingsPatched({ enabled: false })).settings).toBeNull();
    expect(reducer(loaded(), feedReset()).inbox.pending.ids).toEqual([]);
  });
});
