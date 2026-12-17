import { cardModel } from '@/features/wrapped/utils/cardModel';
import { selectCards } from '@/features/wrapped/utils/selectCards';
import { staggerTiming } from '@/features/wrapped/utils/stagger';
import { community, NOW, STATES } from './support/wrappedFixtures';

describe('Kart girişi', () => {
  it('7 bloğa kadar toplam giriş 600 ms, adım 60-90 ms', () => {
    for (let n = 1; n <= 7; n += 1) {
      const { step, duration } = staggerTiming(n);
      expect(step * (n - 1) + duration).toBeLessThanOrEqual(600);
      expect(step).toBeGreaterThanOrEqual(60);
      expect(step).toBeLessThanOrEqual(90);
    }
  });

  it('en kalabalık kart 7 bloğu geçmez', () => {
    for (const doc of Object.values(STATES)) {
      const plan = selectCards(doc, community);
      for (const card of plan.cards) {
        for (const voice of ['you', 'me'] as const) {
          const model = cardModel(card.id, { doc, community, plan, name: 'Defne', now: NOW, voice }, () => '#000');
          expect(model.blocks.length).toBeLessThanOrEqual(7);
        }
      }
    }
  });
});
