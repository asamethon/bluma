import { activeCelebration } from '@/features/celebration/utils/activeCelebration';

const base = { label: 'İyi ki doğdun', title: 't', note: 'n', startsAt: 1000, endsAt: 2000 };

describe('activeCelebration', () => {
  it('aralık içinde rozeti döndürür', () => {
    expect(activeCelebration(base, 1500)).toEqual(base);
  });
  it('başlamadan ve bittikten sonra gizler', () => {
    expect(activeCelebration(base, 999)).toBeNull();
    expect(activeCelebration(base, 2000)).toBeNull();
  });
  it('eksik ya da bozuk veriyi gizler', () => {
    expect(activeCelebration(undefined, 1500)).toBeNull();
    expect(activeCelebration({ ...base, label: ' ' }, 1500)).toBeNull();
    expect(activeCelebration({ ...base, endsAt: undefined }, 1500)).toBeNull();
  });
});
