import { needsStoryInfo, titleMissing } from '@/features/story/utils/publishSheet';

jest.mock('@/i18n', () => ({ __esModule: true, default: { t: (key: string) => (key === 'studio.untitledStory' ? 'Adsız Hikâye' : key) } }));

describe('PublishSheet eksik bilgi ölçütü', () => {
  it('başlık en az 3 harf olmalı ve varsayılan ad sayılmaz', () => {
    expect(titleMissing(undefined)).toBe(true);
    expect(titleMissing('  ab ')).toBe(true);
    expect(titleMissing('Adsız Hikâye')).toBe(true);
    expect(titleMissing('Son Tren')).toBe(false);
  });

  it('tür "other" ise yayın beklemeli', () => {
    expect(needsStoryInfo('Son Tren', 'other')).toBe(true);
    expect(needsStoryInfo('Son Tren', 'mystery')).toBe(false);
    expect(needsStoryInfo('', 'mystery')).toBe(true);
  });
});
