import { commonPast, properLocative, properPast, properPossessive, spokenTail } from '@/features/wrapped/utils/turkish';

describe('Wrapped Türkçe ekleri', () => {
  it('özel ad + geçmiş zaman', () => {
    expect(properPast('Kırık Camlar')).toBe("Kırık Camlar'dı");
    expect(properPast('Son Tren')).toBe("Son Tren'di");
    expect(properPast('Adanın Defteri')).toBe("Adanın Defteri'ydi");
    expect(properPast('Üç Şekerli Kahve')).toBe("Üç Şekerli Kahve'ydi");
    expect(properPast('Gece Yarısı 2')).toBe("Gece Yarısı 2'ydi");
    expect(properPast('Kayıp Kuyu')).toBe("Kayıp Kuyu'ydu");
    expect(properPast('Sessiz Göl')).toBe("Sessiz Göl'dü");
    expect(properPast('KARANLIĞIN ÇEKİMİ')).toBe("KARANLIĞIN ÇEKİMİ'ydi");
    expect(properPast('Yasak aşk')).toBe("Yasak aşk'tı");
  });

  it('sayı + iyelik, okunuşa göre', () => {
    expect(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '40', '60', '100', '1.000'].map(n => properPossessive(n)))
      .toEqual(["1'i", "2'si", "3'ü", "4'ü", "5'i", "6'sı", "7'si", "8'i", "9'u", "10'u", "11'i", "40'ı", "60'ı", "100'ü", "1.000'i"]);
    expect(spokenTail(2000)).toBe('bin');
  });

  it('tür + geçmiş zaman, kesmesiz', () => {
    expect(['gizem', 'romantik', 'dram', 'macera', 'korku', 'komedi', 'şiir', 'bilim kurgu', 'fantastik'].map(commonPast))
      .toEqual(['gizemdi', 'romantikti', 'dramdı', 'maceraydı', 'korkuydu', 'komediydi', 'şiirdi', 'bilim kurguydu', 'fantastikti']);
  });

  it('tarih + bulunma eki', () => {
    expect(['7 Mart', '1 Nisan', '3 Eylül', '9 Ekim', '2 Aralık', '5 Ocak', '6 Temmuz'].map(properLocative))
      .toEqual(["7 Mart'ta", "1 Nisan'da", "3 Eylül'de", "9 Ekim'de", "2 Aralık'ta", "5 Ocak'ta", "6 Temmuz'da"]);
  });
});
