import { cardBackground, cardLink, decodeCardSpec, encodeCardSpec } from '@/features/sharecards/utils/cardSpec';
import { firstLine } from '@/features/sharecards/utils/launchCard';
import type { CardSpec } from '@/features/sharecards/types';

const loyal: CardSpec = { kind: 'loyal', story: { id: 's1', title: 'Son Tren' }, reader: 'Ece' };

describe('kart tanımı', () => {
  it('rota parametresinden aynen geri okunur', () => {
    expect(decodeCardSpec(encodeCardSpec(loyal))).toEqual(loyal);
  });

  it('bozuk, eksik ya da bilinmeyen tür null döner', () => {
    expect(decodeCardSpec(undefined)).toBeNull();
    expect(decodeCardSpec('{')).toBeNull();
    expect(decodeCardSpec(JSON.stringify({ kind: 'poster' }))).toBeNull();
    expect(decodeCardSpec(JSON.stringify({ kind: 'loyal', reader: 'Ece' }))).toBeNull();
    expect(decodeCardSpec(JSON.stringify({ kind: 'qa', question: 'x' }))).toBeNull();
  });

  it('zemin: varsayılan türe göre, geçerli seçim önce gelir', () => {
    expect(cardBackground(loyal)).toBe('night');
    expect(cardBackground({ ...loyal, background: 'lilac' })).toBe('lilac');
    expect(cardBackground({ ...loyal, background: 'neon' as never })).toBe('night');
  });

  it('bağlantı: hikâyeye bağlı kart hikâyeye, değilse profile gider', () => {
    expect(cardLink(loyal)).toMatch(/\/story\/s1$/);
    expect(cardLink({ kind: 'milestone', metric: 'followers', value: 10, userId: 'u1', author: 'Mert' })).toMatch(/\/user\/u1$/);
    expect(cardLink({ kind: 'qa', userId: 'u1', author: 'Mert', question: 'q', answer: 'a' })).toMatch(/\/user\/u1$/);
  });

  it('lansman tanıtımı ilk dolu satırdır', () => {
    expect(firstLine('\n  Gece yarısı, üç durak.\nİkinci satır')).toBe('Gece yarısı, üç durak.');
    expect(firstLine(undefined)).toBe('');
  });
});
