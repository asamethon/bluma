import { chapterEndNotifyMode, type ChapterEndNotifyInput } from '@/features/story/utils/chapterEndNotify';

const base: ChapterEndNotifyInput = {
  completed: false, ownStory: false, countdownShown: false, subscribed: false, permission: 'askable', touched: false,
};

describe('chapterEndNotifyMode', () => {
  it('abone olmayan okura teklif edilir (izin ne olursa olsun)', () => {
    for (const permission of ['askable', 'blocked', 'granted', 'provisional', 'unsupported', null] as const) {
      expect(chapterEndNotifyMode({ ...base, permission })).toBe('offer');
    }
  });
  it('tamamlanan hikâyede çıkmaz', () => {
    expect(chapterEndNotifyMode({ ...base, completed: true })).toBe('hidden');
  });
  it('yazarın kendi hikâyesinde çıkmaz', () => {
    expect(chapterEndNotifyMode({ ...base, ownStory: true })).toBe('hidden');
  });
  it('geri sayım kartı görünüyorsa ikinci satır çıkmaz', () => {
    expect(chapterEndNotifyMode({ ...base, countdownShown: true })).toBe('hidden');
  });
  it('abonelik henüz okunmadıysa çizilmez', () => {
    expect(chapterEndNotifyMode({ ...base, subscribed: undefined })).toBe('hidden');
  });
  it('abone ama izin sorulmamış ya da geçici: izin yükseltmesi teklif edilir', () => {
    expect(chapterEndNotifyMode({ ...base, subscribed: true, permission: 'askable' })).toBe('upgrade');
    expect(chapterEndNotifyMode({ ...base, subscribed: true, permission: 'provisional' })).toBe('upgrade');
  });
  it('abone ama Ayarlar\'da kapalı: şimdi dokunduysa izin yolu, önceki oturumdan geliyorsa gizli', () => {
    expect(chapterEndNotifyMode({ ...base, subscribed: true, permission: 'blocked', touched: true })).toBe('upgrade');
    expect(chapterEndNotifyMode({ ...base, subscribed: true, permission: 'blocked' })).toBe('hidden');
  });
  it('abone ve izin tamam: önceki oturumdan geliyorsa gizli, şimdi dokunduysa onay', () => {
    for (const permission of ['granted', 'unsupported', null] as const) {
      expect(chapterEndNotifyMode({ ...base, subscribed: true, permission })).toBe('hidden');
      expect(chapterEndNotifyMode({ ...base, subscribed: true, permission, touched: true })).toBe('on');
    }
  });
});
