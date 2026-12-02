import { announcementRecipients } from '@/features/notifications/utils/announcementRecipients';

describe('announcementRecipients', () => {
  it('takipçi ve okurları tekrarsız birleştirir, yazarı çıkarır', () => {
    expect(announcementRecipients('author', ['a', 'b', 'author'], ['b', 'c', 'author', 'c']))
      .toEqual(['a', 'b', 'c']);
  });

  it('okur sınırı yalnızca takipçi olmayan okurları sayar', () => {
    const readers = ['f1', 'r1', 'r2', 'r3'];
    expect(announcementRecipients('author', ['f1'], readers, 2)).toEqual(['f1', 'r1', 'r2']);
  });

  it('boş kimlikleri atlar', () => {
    expect(announcementRecipients('author', [''], ['', 'r1'])).toEqual(['r1']);
  });
});
