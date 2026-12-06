import type { WrappedUserDoc } from '@/features/wrapped/types';
import { cardModel, type Block, type Voice } from '@/features/wrapped/utils/cardModel';
import { resolveCopy } from '@/features/wrapped/utils/resolveCopy';
import { selectCards } from '@/features/wrapped/utils/selectCards';
import tr from '@/i18n/locales/tr.json';
import { base, community, NOW, STATES } from './support/wrappedFixtures';

const t = (key: string, params?: Record<string, unknown>) => {
  const text = key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], tr);
  if (typeof text !== 'string') throw new Error(`eksik anahtar: ${key}`);
  return text.replace(/{{(\w+)}}/g, (_, name: string) => String(params?.[name]));
};

/** Kartın kullanıcıya görünen bütün metni, blok sırasıyla. */
function texts(doc: WrappedUserDoc, id: Parameters<typeof cardModel>[0], voice: Voice = 'you', name = 'Defne') {
  const plan = selectCards(doc, community);
  const model = cardModel(id, { doc, community, plan, name, now: NOW, voice }, () => '#000');
  return model.blocks.flatMap((block: Block): string[] => {
    switch (block.kind) {
      case 'eyebrow': return [resolveCopy(t, block.text)];
      case 'title': return [resolveCopy(t, block.text)];
      case 'body': return block.lines.map(line => resolveCopy(t, line));
      case 'number': return [`${block.prefix ?? ''}${block.value}`, ...(block.unit ? [resolveCopy(t, block.unit)] : [])];
      case 'stats': return block.items.flatMap(item => [item.value, resolveCopy(t, item.label)]);
      case 'story': return [resolveCopy(t, block.eyebrow), block.story.title, resolveCopy(t, block.meta)];
      case 'shelf': return [resolveCopy(t, block.caption)];
      case 'author': return [block.author.displayName];
      default: return [];
    }
  });
}

describe('Wrapped kart metinleri ("sen")', () => {
  it('Kart 1: rakam + tarih eki; "Gece yarısından sonra" yok', () => {
    const lines = texts(base({ joinedAt: '2026-03-07T09:00:00.000Z' }), 'joined');
    expect(lines).toEqual(['İlk gününden beri', '287', 'gün', '7 Mart\'ta geldin.', 'Neredeyse en başından beri buradasın.']);
    expect(texts(base({ joinedAt: '2026-09-03T09:00:00.000Z' }), 'joined')[3]).toBe('3 Eylül\'de geldin.');
  });

  it('Kart 1 (Can): hoş geldin başlığı + kaç kapak', () => {
    expect(texts(STATES.can, 'joined', 'you', 'Can')).toEqual([
      'Bluma\'ya katıldın', 'Hoş geldin,\nCan.', '18 gündür buradasın. 2026 kısa sürdü, 2027 senin yılın olabilir.',
      'Şimdilik 4 kapağı araladın. Rafın önünde durmak da bir başlangıç.',
    ]);
  });

  it('Kurucu: #numara, ilk 100 / ilk 1.000', () => {
    expect(texts(STATES.defne, 'founder').slice(1, 3)).toEqual(['#347', 'Bluma\'nın ilk 1.000 kişisinden birisin.']);
    expect(texts(base({ founderNumber: 100 }), 'founder')[2]).toBe('Bluma\'nın ilk 100 kişisinden birisin.');
  });

  it('Kart 3: aralıklar ve tek hikâye (Mert)', () => {
    const body = (n: number) => texts(base({ visitedStories: n, visitedByGenre: { mystery: n } }), 'stories')[3];
    expect(body(5)).toBe('5 kapağı araladın. Her birine bir bakış, bazısına bir gece.');
    expect(body(6)).toBe('6 hikâyeye uğradın. Bir kitaplık rafı dolusu merak.');
    expect(body(1204)).toMatch(/^1\.204 kapağı araladın\. Kimine/);
    expect(texts(STATES.mert, 'stories')).toEqual([
      'Bluma\'daki ilk yılın', 'Bir kapağı araladın.', 'Her raf tek bir kitapla başlar. Seninki Kırık Camlar\'dı.',
      'Romantik', 'Kırık Camlar', 'Işık · 12 bölüm', '2027\'de raf büyür. Biz buradayız.',
    ]);
  });

  it('Kart 4: tür adı, cümle + "N hikâyenin M\'i türdü", raf karosu', () => {
    expect(texts(STATES.defne, 'genre')).toEqual([
      'En sevdiğin tür', 'Gizem', 'Her kapının ardına bakmadan duramıyorsun.', '23 hikâyenin 11\'i gizemdi.',
      'Gizem rafından', 'Son Tren', 'Işık · 31 bölüm · yayında',
    ]);
  });

  it('Kart 5: yalnız "Kapısını en çok çaldığın yazar." + takip sayısı ve aralık yorumu', () => {
    expect(texts(STATES.defne, 'author')).toEqual([
      'En çok uğradığın yazar', 'Işık', 'Kapısını en çok çaldığın yazar.', '12', 'yazarı takip ettin', 'Hepsi yeni bölümü sana haber veriyor.',
    ]);
    expect(texts(STATES.elif, 'author').at(-1)).toBe('Küçük ama seçici bir liste.');
  });

  it('Kart 6: beğeni/yorum aralıkları; yorum 0 ise rakamı da satırı da yok', () => {
    expect(texts(STATES.defne, 'traces')).toEqual(['Bıraktığın iz', '312', 'beğeni', '47', 'yorum', 'Yazarların en sevdiği okur sensin, resmen.', 'Yorumların kendi başına bir bölüm eder.']);
    expect(texts(STATES.elif, 'traces')).toEqual(['Bıraktığın iz', '128', 'beğeni', 'Cömertsin.']);
  });

  it('Kart 7: okur + takipçi cümlesi; takipçi 0 ise gizli', () => {
    expect(texts(STATES.defne, 'writer')).toEqual([
      'Yazar olarak sen', '2', 'hikâye', '19', 'bölüm', '2 hikâye yayınladın.', 'Çoğu insan bunu hiç yapmaz.',
      '1.204', 'okur', '86', 'yeni takipçi', '1.204 farklı kişi kapını çaldı.', '86 kişi bu yıl seni takibe aldı.',
    ]);
    const quiet = { ...STATES.defne.writer!, publishedStories: 1, readers: 7, newFollowers: 0 };
    expect(texts(base({ writer: quiet }), 'writer').slice(-3)).toEqual(['7', 'okur', '7 farklı kişi kapını çaldı.']);
  });

  it('Kart 7 (Arda): okur 0 → ilk hikâye varyantı, sayı yok', () => {
    const lines = texts(STATES.arda, 'writer');
    expect(lines.slice(0, 4)).toEqual(['Yazar olarak sen', 'İlk hikâyeni yayınladın.', 'Çoğu insan bunu hiç yapmaz.', 'Sen yaptın: Adanın Defteri, 4 bölüm.']);
    expect(lines.at(-1)).toBe('Okurlar bazen geç gelir. 2027\'de bu kartı yeniden açacağız.');
    expect(lines.join(' ')).not.toMatch(/\b0 okur/);
  });

  it('Kart 8: üye sayısı Türkçe biçimde, topluluk belgesinden', () => {
    expect(texts(STATES.defne, 'community').at(-1)).toContain('İlk yılımızda 1.500 kişi olduk.');
  });

  it('hiçbir metinde "okudun" yok', () => {
    const all = Object.values(STATES).flatMap(doc => selectCards(doc, community).cards.flatMap(card =>
      [...texts(doc, card.id), ...texts(doc, card.id, 'me')]));
    expect(all.join(' ')).not.toMatch(/okudun|okuduğun|okudum|bitirdin/);
  });
});

describe('Wrapped paylaşım görseli metinleri ("ben")', () => {
  it('tür, Kurucu ve topluluk tasarımdaki birinci tekil hâlleriyle', () => {
    expect(texts(STATES.defne, 'genre', 'me').slice(0, 4)).toEqual([
      'En sevdiğim tür', 'Gizem', 'Her kapının ardına bakmadan duramıyorum.', 'Uğradığım 23 hikâyenin 11\'i gizemdi.',
    ]);
    expect(texts(STATES.defne, 'founder', 'me').slice(2)).toEqual(['Bluma\'nın ilk 1.000 kişisinden biriyim.', 'Bin kişi olmadan önce oradaydım.']);
    expect(texts(STATES.defne, 'community', 'me').slice(-2)).toEqual(['Ben de bu hikâyenin\nbir satırıyım.', 'Ücretsiz, reklamsız, jetonsuz bir Türkçe hikâye topluluğu.']);
  });
});
