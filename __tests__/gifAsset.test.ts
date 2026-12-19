import { isGifAsset } from '@/services/media/limits';

describe('isGifAsset', () => {
  it('mimeType varsa ona bakar', () => {
    expect(isGifAsset({ uri: 'file:///a.gif', mimeType: 'image/gif' })).toBe(true);
    expect(isGifAsset({ uri: 'file:///a.GIF', mimeType: 'image/jpeg' })).toBe(false);
    expect(isGifAsset({ uri: 'file:///a.heic', mimeType: 'image/heic' })).toBe(false);
  });

  it('mimeType yoksa uzantıya bakar', () => {
    expect(isGifAsset({ uri: 'file:///cache/IMG_1.GIF' })).toBe(true);
    expect(isGifAsset({ uri: 'content://media/IMG_1.jpg?x=1' })).toBe(false);
    expect(isGifAsset({ uri: 'file:///cache/IMG_1.jpg', mimeType: null })).toBe(false);
  });
});
