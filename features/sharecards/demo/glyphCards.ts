import type { CardSpec, CardStory } from '../types';
import type { DemoCard } from './demoCards';

/**
 * Native testler › Paylaşılabilir kartlar › "Türkçe sınır": kesilme testi.
 * En büyük rakamlar (1.000 okur, 100 takipçi, 50. bölüm, #50) ve Türkçe
 * büyük harfler (İ, Ş, Ğ, Ç, Ö, Ü) ile en uzun başlık: her satırın tepesi
 * ve altı (ş, ğ kuyrukları) görünmeli; büyük harf künyede "İ" noktalı kalmalı.
 */
const TITLE = "İğneada'da Şüpheli Ölüm: Çığ Düşen Gecenin Üç Öğretmeni ve Ğ Harfinin Sırrı";
const STORY: CardStory = { id: 'demo-glyph', title: TITLE };
const AUTHOR = 'Şükrü Öğütçü';

const card = (label: string, spec: CardSpec, celebrate = true): DemoCard => ({ label, spec, celebrate });

export const GLYPH_CARDS: DemoCard[] = [
  card('Lansman · uzun', {
    kind: 'launch', story: STORY, category: 'mystery', author: AUTHOR, chapters: 100,
    tagline: 'İçimdeki ışığı söndüren Ğ değil, Ş idi; Ü gibi iki noktada durdum, Çığ gibi düştüm.',
  }, false),
  card('Dönüm · 1.000 okur', {
    kind: 'milestone', metric: 'readers', value: 1000, userId: 'demo-user', author: AUTHOR, handle: 'şükrüöğütçü', story: STORY, days: 365,
  }),
  card('Dönüm · 100 takipçi', { kind: 'milestone', metric: 'followers', value: 100, userId: 'demo-user', author: AUTHOR }),
  card('Dönüm · 50. bölüm', { kind: 'milestone', metric: 'chapters', value: 50, userId: 'demo-user', author: AUTHOR }),
  card('Sadık Okur · uzun', { kind: 'loyal', story: STORY, reader: 'İpek Şahingöz Çağlayan' }),
  card('İlk okurlar · #50', { kind: 'firstReaders', story: STORY, rank: 50, chapter: 50, premiere: 'Çarşamba 21:00' }),
  card('Soru-Cevap · uzun', {
    kind: 'qa', userId: 'demo-user', author: 'Ümit Çağlayan', asker: 'Özge Işık', storyTitle: TITLE,
    question: "İğneada'daki öğretmenin gerçek adı Şükrü mü, yoksa Çağrı mı? Ölüm gecesi Üsküdar'da mıydı?",
    answer: 'İkisi de değil. Öğretmenin adını son bölümde, Iğdır treninin düdüğüyle öğreneceksin; Şükrü yalnızca gölgesi. Çığ düştüğünde Ümit oradaydı, Özge değil.',
  }, false),
];
