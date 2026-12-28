import * as client from '@/features/moderation/utils/blockedTitle';
// Sunucu eşi (düz JS): eski sürümlerden gelen adları gizler.
import * as server from '../server/shared/blockedTitle';

const BLOCKED = ['yarak', 'YARAK', 'Yarrak', 'yaraaak', 'y a r a k', 'y.a.r.a.k', 'y4r4k', 'Yarağım', 'Dalyarak',
  'Orospu Çocuğu', '0rospu', 'Siktir Git', 'sikiş', 'Sik', 'Amına Koyayım', 'amina koyim', 'AMK', 'Götveren', 'Fuck You'];
const ALLOWED = ['', 'Yara', 'Yaralı Kuş', 'Yaratık', 'Yarın', 'Yaramaz', 'Klasik Bir Aşk', 'Sıkı Dostlar', 'Sık Dişini',
  'Sıktı Artık', 'SIKI TUT', 'Beni Götür', 'Got You', 'Amina', 'Amin', 'Amcam', 'I Am', 'Müzik', 'Eksik', 'Sikke', 'Niger',
  '1984', '4 a 1', 'Piçin Oğlu', 'Kaşar', 'Tasarım', 'Taşa Kazınan', 'Moby Dick', 'قصة بلا عنوان', '마피아 러브'];

it.each(BLOCKED)('engeller: %s', title => {
  expect(client.isBlockedTitle(title)).toBe(true);
  expect(server.isBlockedTitle(title)).toBe(true);
});

it.each(ALLOWED)('geçirir: %s', title => {
  expect(client.isBlockedTitle(title)).toBe(false);
  expect(server.isBlockedTitle(title)).toBe(false);
});

it('istemci ve sunucu listeleri aynıdır', () => {
  expect([client.EXACT, client.PREFIX, client.FOLDED_PREFIX]).toEqual([server.EXACT, server.PREFIX, server.FOLDED_PREFIX]);
});
