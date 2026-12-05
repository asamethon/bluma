import { formatDuration, toFeedSong } from '@/features/feed/utils/itunesSong';

describe('toFeedSong', () => {
  it('iTunes satırını FeedSong yapar ve kapağı büyütür', () => {
    expect(toFeedSong({
      kind: 'song', trackId: 42, trackName: 'Gece Treni', artistName: 'Kuzey Sesi',
      artworkUrl100: 'https://is1.mzstatic.com/a/100x100bb.jpg', trackTimeMillis: 222000,
      trackViewUrl: 'https://music.apple.com/tr/album/x?i=42',
    })).toEqual({
      provider: 'itunes', trackId: 42, title: 'Gece Treni', artist: 'Kuzey Sesi',
      artworkUrl: 'https://is1.mzstatic.com/a/300x300bb.jpg', durationMs: 222000,
      appleMusicUrl: 'https://music.apple.com/tr/album/x?i=42',
    });
  });

  it('şarkı olmayan ya da eksik satırı eler', () => {
    expect(toFeedSong({ kind: 'music-video', trackId: 1, trackName: 'a', artistName: 'b' })).toBeNull();
    expect(toFeedSong({ kind: 'song', trackId: 1, artistName: 'b' })).toBeNull();
  });
});

describe('formatDuration', () => {
  it('m:ss biçimi', () => {
    expect(formatDuration(222000)).toBe('3:42');
    expect(formatDuration(65000)).toBe('1:05');
    expect(formatDuration(null)).toBeNull();
  });
});
