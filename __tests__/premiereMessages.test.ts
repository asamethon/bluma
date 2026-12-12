import type { PremiereMessage } from '@/features/premiere/types';
import {
  lastServerId, mergeMessages, settlePending, unseenCount, visibleMessages,
} from '@/features/premiere/utils/messages';
import { pickMoment } from '@/features/premiere/utils/moment';
import { labelFromParams, premiereRoomPath } from '@/features/premiere/utils/routes';

const user = (id: string) => ({ id, username: id, displayName: id.toUpperCase(), profileImage: null });
const message = (id: string, extra: Partial<PremiereMessage> = {}): PremiereMessage => ({
  id, user: user('u1'), body: `m${id}`, quoteText: null, paragraphKey: null,
  createdAt: `2026-12-13T21:00:${id.padStart(2, '0').slice(-2)}.000Z`, isAuthor: false, isLoyalReader: false, mine: false, ...extra,
});

describe('premiere messages', () => {
  it('merges polls in id order, dedupes and drops removed ids', () => {
    const merged = mergeMessages([message('1'), message('3')], [message('2'), message('3'), message('4')], ['1']);
    expect(merged.map(item => item.id)).toEqual(['2', '3', '4']);
  });

  it('keeps pending messages last and replaces the pending twin when the poll brings it', () => {
    const pending = message('pending:1', { body: 'merhaba', mine: true });
    const current = mergeMessages([message('5')], [pending]);
    expect(current.map(item => item.id)).toEqual(['5', 'pending:1']);
    expect(lastServerId(current)).toBe('5');
    const polled = mergeMessages(current, [message('6', { body: 'merhaba', mine: true })]);
    expect(polled.map(item => item.id)).toEqual(['5', '6']);
  });

  it('settles a pending message once, even if the poll arrived first', () => {
    const sent = message('7', { body: 'x', mine: true });
    expect(settlePending([message('pending:2', { mine: true })], 'pending:2', sent).map(item => item.id)).toEqual(['7']);
    expect(settlePending([sent, message('pending:2', { mine: true })], 'pending:2', sent).map(item => item.id)).toEqual(['7']);
  });

  it('hides blocked authors and reported messages', () => {
    const list = [message('1'), message('2', { user: user('blocked') }), message('3')];
    expect(visibleMessages(list, new Set(['blocked']), new Set(['3'])).map(item => item.id)).toEqual(['1']);
    expect(visibleMessages(list, new Set(), new Set())).toBe(list);
  });

  it('counts unseen messages from others after the seen id', () => {
    const list = [message('1'), message('2'), message('3', { mine: true }), message('4'), message('pending:1', { mine: true })];
    expect(unseenCount(list, '2')).toBe(1);
    expect(unseenCount(list, null)).toBe(0);
    expect(lastServerId([])).toBeNull();
  });
});

describe('premiere moment', () => {
  const lines = ['Kapı açıldı.', 'Fener iki kez yandı.', 'Son.'];
  const keys = ['k1', 'k2', 'k3'];

  it('prefers the paragraph with most comments and adds chat mentions only for the same line', () => {
    expect(pickMoment(lines, keys, { k1: 2, k2: 9 }, { paragraphKey: 'k2', messages: 4 }))
      .toEqual({ text: 'Fener iki kez yandı.', paragraphComments: 9, chatMentions: 4 });
    expect(pickMoment(lines, keys, { k1: 2 }, { paragraphKey: 'k3', messages: 4 }))
      .toEqual({ text: 'Kapı açıldı.', paragraphComments: 2, chatMentions: 0 });
  });

  it('falls back to the chat paragraph, and hides an unknown line', () => {
    expect(pickMoment(lines, keys, {}, { paragraphKey: 'k3', messages: 5 }))
      .toEqual({ text: 'Son.', paragraphComments: 0, chatMentions: 5 });
    expect(pickMoment(lines, keys, {}, { paragraphKey: 'gone', messages: 5 })).toBeNull();
    expect(pickMoment(lines, keys, {}, null)).toBeNull();
  });
});

describe('premiere routes', () => {
  it('builds notification paths for room and summary', () => {
    expect(premiereRoomPath('c 12', { storyId: 's1', storyTitle: 'Son Tren', chapterNumber: 12 }, 'room'))
      .toBe('/premiere/c%2012?story=s1&title=Son%20Tren&n=12&src=notification');
    expect(premiereRoomPath('c12', { storyId: 's1' }, 'summary')).toBe('/premiere/c12/summary?story=s1');
  });

  it('reads a label from params, tolerating missing parts', () => {
    expect(labelFromParams({ story: 's1', title: 'T', n: '3', ct: 'Durak' }))
      .toEqual({ storyId: 's1', storyTitle: 'T', chapterNumber: 3, chapterTitle: 'Durak' });
    expect(labelFromParams({ n: 'x' })).toEqual({ storyId: '', storyTitle: '', chapterNumber: 0, chapterTitle: null });
  });
});
