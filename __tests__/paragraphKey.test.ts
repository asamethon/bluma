import {
  hammingDistance,
  normalizeParagraph,
  paragraphKey,
  paragraphKeys,
} from '@/features/story/utils/paragraphKey';

// Özgün, birbirinden bağımsız Türkçe paragraflar (spike 2'deki ölçümün yerine).
const PARAGRAPHS = [
  'Kasabaya ilk kar düştüğünde Elif pencerenin önünde oturmuş, sokak lambasının altında dönen tanelere bakıyordu. Annesi mutfakta çay demlerken radyodan eski bir şarkı yükseliyordu.',
  'Deniz feneri yıllardır kullanılmıyordu ama yaşlı bekçi her akşam merdivenleri tırmanıp camları siliyor, sanki bir gemi yolunu bulacakmış gibi lambayı yakmayı deniyordu.',
  'Mektup zarfın içinde ikiye katlanmış, kenarları sararmıştı. İmza yoktu; yalnızca köşeye mürekkeple çizilmiş küçük bir kuş vardı ve Kerem o kuşu daha önce bir yerde gördüğünü hatırladı.',
  'Tren istasyonundaki saat yine on dakika geri kalmıştı. Yolcular buna alışmıştı, kimse saate bakmıyor, herkes telefonundaki saati kontrol edip peronun ucuna doğru yürüyordu.',
  'Sınavdan çıktığında güneş batmak üzereydi. Defterini çantasına attı, kulaklığını taktı ve okulun arkasındaki çay bahçesine kadar hiç durmadan yürüdü; aklında tek bir soru dönüyordu.',
  'Eski kütüphanenin bodrumunda, tozlu rafların arasında adı hiçbir katalogda geçmeyen bir kitap buldular. Kapağında ne yazar adı ne de başlık vardı, yalnızca kabartma bir anahtar resmi.',
];

describe('normalizeParagraph', () => {
  it('italik/kalın işaretlerini, noktalamayı ve büyük harfi siler (Türkçe kurallarıyla)', () => {
    expect(normalizeParagraph('  _Işık_, **İzmir**’de… "söndü!"  ')).toBe('ışık izmir de söndü');
  });
});

describe('paragraphKey', () => {
  it('16 hex karakter üretir ve aynı metne aynı anahtarı verir', () => {
    const key = paragraphKey(PARAGRAPHS[0]);
    expect(key).toMatch(/^[0-9a-f]{16}$/);
    expect(paragraphKey(PARAGRAPHS[0])).toBe(key);
  });

  it('medya paragrafı ve boş kalan satır anahtar almaz', () => {
    expect(paragraphKey('[[img:https://example.com/a.webp]]')).toBeNull();
    expect(paragraphKey('***')).toBeNull();
    expect(paragraphKey('   ')).toBeNull();
  });

  it('noktalama ya da italik değişikliği anahtarı değiştirmez', () => {
    const edited = PARAGRAPHS[1].replace('Deniz feneri', '_Deniz feneri_').replace(/,/g, ';');
    expect(paragraphKey(edited)).toBe(paragraphKey(PARAGRAPHS[1]));
  });

  it('küçük düzenleme eşik (14) içinde kalır, farklı paragraflar uzak düşer', () => {
    const base = paragraphKey(PARAGRAPHS[2])!;
    const typo = paragraphKey(PARAGRAPHS[2].replace('sararmıştı', 'sararmış'))!;
    const added = paragraphKey(PARAGRAPHS[2].replace('küçük bir kuş', 'küçük, kanatları açık bir kuş'))!;
    expect(hammingDistance(base, typo)).toBeLessThanOrEqual(14);
    expect(hammingDistance(base, added)).toBeLessThanOrEqual(14);

    const keys = PARAGRAPHS.map(item => paragraphKey(item)!);
    for (let i = 0; i < keys.length; i++) {
      for (let j = i + 1; j < keys.length; j++) {
        expect(hammingDistance(keys[i], keys[j])).toBeGreaterThan(14);
      }
    }
  });
});

describe('paragraphKeys', () => {
  it('tekrar eden metne ~2, ~3 soneki verir; medya null kalır', () => {
    const keys = paragraphKeys(['Evet.', PARAGRAPHS[3], 'Evet!', '[[img:https://example.com/a.webp]]', 'evet']);
    const base = paragraphKey('Evet.');
    expect(keys).toEqual([base, paragraphKey(PARAGRAPHS[3]), `${base}~2`, null, `${base}~3`]);
  });
});

describe('hammingDistance', () => {
  it('soneki yok sayar, bitleri sayar', () => {
    expect(hammingDistance('0000000000000000', 'ffffffffffffffff')).toBe(64);
    expect(hammingDistance('0000000000000001~2', '0000000000000000')).toBe(1);
  });
});
