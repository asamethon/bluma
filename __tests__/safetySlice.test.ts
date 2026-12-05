import reducer, {
  muteTagSet, muteUserSet, queueItemRemoved, queueReceived, sheetClosed, sheetOpened, toastHidden, toastShown,
} from '../store/slices/safetySlice';
import type { ReportQueueItem } from '../features/feed/types';

const init = reducer(undefined, { type: '@@init' });
const ece = { id: 'u1', username: 'eceokur', displayName: 'Ece', profileImage: null };

describe('safetySlice', () => {
  it('sayfa kapanınca içerik kapanma animasyonu için kalır', () => {
    const open = reducer(init, sheetOpened({ kind: 'menu', postId: '7' }));
    const closed = reducer(open, sheetClosed());
    expect(closed.sheetOpen).toBe(false);
    expect(closed.sheet).toEqual({ kind: 'menu', postId: '7' });
  });

  it('eski toast zamanlayıcısı yenisini kapatmaz', () => {
    const first = reducer(init, toastShown('bir'));
    const second = reducer(first, toastShown('iki', { type: 'unmuteTag', tag: 'sontren' }));
    const stale = reducer(second, toastHidden(first.toast!.id));
    expect(stale.toast?.message).toBe('iki');
    expect(reducer(stale, toastHidden(second.toast!.id)).toast).toBeNull();
  });

  it('sessize alma tekrarlanınca çift satır olmaz, geri alma satırı düşürür', () => {
    let s = reducer(init, muteUserSet({ user: ece, on: true }));
    s = reducer(s, muteUserSet({ user: ece, on: true }));
    expect(s.mutes.users).toHaveLength(1);
    s = reducer(s, muteUserSet({ user: ece, on: false }));
    expect(s.mutes.users).toHaveLength(0);
    s = reducer(s, muteTagSet({ tag: 'sontren', on: true }));
    expect(s.mutes.tags.map(m => m.tag)).toEqual(['sontren']);
  });

  it('kuyruk sayfaları eklenir, karar verilen gönderi düşer', () => {
    const item = (id: string) => ({ post: { id }, reports: 1, reasons: ['spam'], firstAt: '', lastAt: '', entries: [] }) as unknown as ReportQueueItem;
    let s = reducer(init, queueReceived({ items: [item('1')], nextCursor: 'c', append: false }));
    s = reducer(s, queueReceived({ items: [item('2')], nextCursor: null, append: true }));
    expect(s.queue.items.map(i => i.post?.id)).toEqual(['1', '2']);
    expect(reducer(s, queueItemRemoved('1')).queue.items.map(i => i.post?.id)).toEqual(['2']);
  });
});
