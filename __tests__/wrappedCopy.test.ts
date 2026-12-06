import { selectCards } from '@/features/wrapped/utils/selectCards';
import { wrappedCopy } from '@/features/wrapped/utils/wrappedCopy';
import type { WrappedCardId, WrappedUserDoc } from '@/features/wrapped/types';
import tr from '@/i18n/locales/tr.json';
import { base, community, NOW, STATES } from './support/wrappedFixtures';

/** Anahtarı tr.json'dan çözüp yer tutucuları doldurur: kullanıcının göreceği metin. */
function render(doc: WrappedUserDoc, card: WrappedCardId, name = 'Defne') {
  const plan = selectCards(doc, community);
  return wrappedCopy({ doc, community, plan, name, now: NOW })[card].map(({ key, params }) => {
    const text = key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], tr) as string;
    expect(typeof text).toBe('string');
    return text.replace(/{{(\w+)}}/g, (_, param: string) => String(params?.[param]));
  });
}

describe('Wrapped metinleri', () => {
  it('Kart 1: tarih eki, aralığa göre ikinci cümle; "Gece yarısından sonra" yok', () => {
    const lines = render(base({ joinedAt: '2026-03-07T09:00:00.000Z' }), 'joined');
    expect(lines).toEqual(['7 Mart\'ta geldin.', 'Neredeyse en başından beri buradasın.']);
    expect(render(base({ joinedAt: '2026-09-03T09:00:00.000Z' }), 'joined'))
      .toEqual(['3 Eylül\'de geldin.', 'Topluluğun en sıcak yüzlerinden birisin.']);
    expect(lines.join(' ')).not.toContain('Gece yarısından');
  });

  it('Kart 1 (Can): hoş geldin + kaç kapak', () => {
    expect(render(STATES.can, 'joined', 'Can')).toEqual([
      'Hoş geldin, Can. 18 gündür buradasın. 2026 kısa sürdü, 2027 senin yılın olabilir.',
      'Şimdilik 4 kapağı araladın. Rafın önünde durmak da bir başlangıç.',
    ]);
  });

  it('Kurucu: ilk 100 ve ilk 1.000', () => {
    expect(render(base({ founderNumber: 100 }), 'founder')[0]).toMatch(/^Bluma'nın ilk 100 kişisinden/);
    expect(render(STATES.defne, 'founder')[0]).toMatch(/^Bluma'nın ilk 1\.000 kişisinden/);
  });

  it('Kart 3: aralıklar ve tek hikâye (Mert)', () => {
    const visits = (n: number) => render(base({ visitedStories: n }), 'stories')[0];
    expect(visits(5)).toBe('5 kapağı araladın. Her birine bir bakış, bazısına bir gece.');
    expect(visits(6)).toBe('6 hikâyeye uğradın. Bir kitaplık rafı dolusu merak.');
    expect(visits(16)).toMatch(/^16 kapağı araladın\. Kimine/);
    expect(visits(1204)).toMatch(/^1\.204 kapağı/);
    expect(render(STATES.mert, 'stories')).toEqual([
      'Bir kapağı araladın.', 'Her raf tek bir kitapla başlar. Seninki Kırık Camlar\'dı.', '2027\'de raf büyür. Biz buradayız.',
    ]);
  });

  it('Kart 4: tür cümlesi + "N hikâyenin M\'i türdü"', () => {
    expect(render(STATES.defne, 'genre')).toEqual([
      'Her kapının ardına bakmadan duramıyorsun.', '23 hikâyenin 11\'i gizemdi.',
    ]);
    expect(render(STATES.eski, 'genre')[1]).toBe('7 hikâyenin 4\'ü fantastikti.');
  });

  it('Kart 5: yalnız "Kapısını en çok çaldığın yazar." + takip aralığı', () => {
    expect(render(STATES.defne, 'author')).toEqual([
      'Kapısını en çok çaldığın yazar.', '12 yazarı takip ettin. Hepsi yeni bölümü sana haber veriyor.',
    ]);
    expect(render(STATES.elif, 'author')[1]).toBe('3 yazarı takip ettin. Küçük ama seçici bir liste.');
    expect(render(base({ visitedStories: 3, topAuthor: { ...STATES.defne.topAuthor!, visits: 3 } }), 'author')).toHaveLength(1);
  });

  it('Kart 6: beğeni/yorum aralıkları, yorum 0 ise satır yok', () => {
    expect(render(STATES.defne, 'traces')).toEqual(['312 beğeni. Yazarların en sevdiği okur sensin, resmen.', '47 yorum. Yorumların kendi başına bir bölüm eder.']);
    expect(render(STATES.elif, 'traces')).toEqual(['128 beğeni. Cömertsin.']);
    expect(render(STATES.arda, 'traces')).toEqual(['6 beğeni. Az ama yerinde.', '1 yorum. Yazarlar bunları gerçekten okuyor.']);
  });

  it('Kart 7: okur + takipçi cümlesi; takipçi 0 ise gizli', () => {
    expect(render(STATES.defne, 'writer')).toEqual([
      '2 hikâye yayınladın.', 'Çoğu insan bunu hiç yapmaz.',
      '1.204 farklı kişi kapını çaldı.', '86 kişi bu yıl seni takibe aldı.',
    ]);
    const quiet = { ...STATES.defne.writer!, publishedStories: 1, readers: 7, newFollowers: 0 };
    expect(render(base({ writer: quiet }), 'writer')).toEqual(['Bir hikâye yayınladın.', 'Çoğu insan bunu hiç yapmaz.', '7 farklı kişi kapını çaldı.']);
  });

  it('Kart 7 (Arda): okur 0 → ilk hikâye varyantı, sayı satırı yok', () => {
    expect(render(STATES.arda, 'writer')).toEqual([
      'İlk hikâyeni yayınladın.', 'Çoğu insan bunu hiç yapmaz.', 'Sen yaptın: Adanın Defteri, 4 bölüm.',
      'Okurlar bazen geç gelir. 2027\'de bu kartı yeniden açacağız.',
    ]);
  });

  it('Kart 8: üye sayısı Türkçe biçimde, topluluk belgesinden', () => {
    expect(render(STATES.defne, 'community')[1]).toContain('İlk yılımızda 1.500 kişi olduk.');
  });

  it('planda olmayan kartın metni boş; hiçbir metinde "okudun" yok', () => {
    expect(render(STATES.mert, 'traces')).toEqual([]);
    const all = Object.values(STATES).flatMap(doc =>
      (['joined', 'founder', 'stories', 'genre', 'author', 'traces', 'writer', 'community'] as const).flatMap(card => render(doc, card)));
    expect(all.join(' ')).not.toMatch(/okudun|okuduğun|bitirdin/);
  });
});
