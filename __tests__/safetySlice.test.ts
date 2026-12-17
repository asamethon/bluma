import { queueTarget } from '@/features/safety/utils/queueTarget';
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
    expect(reducer(s, queueItemRemoved('post:1')).queue.items.map(i => i.post?.id)).toEqual(['2']);
  });

  it('birleşik kuyruk (PR 4.12): anahtar tür + kimlik, aynı kimlikli soru gönderiyi düşürmez', () => {
    const base = { reports: 1, reasons: ['spam'], firstAt: '', lastAt: '', entries: [] };
    const items = [
      { ...base, kind: 'post', post: { id: '7' } },
      { ...base, kind: 'question', question: { id: '7' } },
      { ...base, kind: 'premiere_message', message: { id: '9' } },
    ] as unknown as ReportQueueItem[];
    const s = reducer(init, queueReceived({ items, nextCursor: null, append: false }));
    expect(reducer(s, queueItemRemoved('question:7')).queue.items.map(i => i.kind)).toEqual(['post', 'premiere_message']);
    expect(queueTarget(items[2])).toEqual({ kind: 'premiere_message', id: '9' });
    expect(queueTarget({ ...base, kind: 'question', question: null } as unknown as ReportQueueItem)).toBeNull();
    expect(queueTarget({ ...base, post: { id: '3' } } as unknown as ReportQueueItem)).toEqual({ kind: 'post', id: '3' });
  });
});
