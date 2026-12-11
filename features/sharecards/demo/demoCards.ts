import type { CardSpec } from '../types';

/** Native testler: yedi kart, sahte veriyle (tasarım panosundaki örnekler). */
const STORY = { id: 'demo-story', title: 'Son Tren' };

export type DemoCard = { label: string; spec: CardSpec; celebrate?: boolean };

export const DEMO_CARDS: DemoCard[] = [
  {
    label: 'Lansman',
    spec: {
      kind: 'launch', story: STORY, category: 'mystery', author: 'Mert',
      tagline: 'Gece yarısı, üç durak. Biri iniyor, biri hiç binmemeli.', chapters: 12,
    },
  },
  {
    label: 'Dönüm · okur',
    celebrate: true,
    spec: { kind: 'milestone', metric: 'readers', value: 100, userId: 'demo-user', author: 'Mert', handle: 'mertyazar', story: STORY, days: 41 },
  },
  { label: 'Dönüm · takipçi', celebrate: true, spec: { kind: 'milestone', metric: 'followers', value: 10, userId: 'demo-user', author: 'Mert' } },
  { label: 'Dönüm · bölüm', celebrate: true, spec: { kind: 'milestone', metric: 'chapters', value: 50, userId: 'demo-user', author: 'Mert' } },
  { label: 'Sadık Okur', celebrate: true, spec: { kind: 'loyal', story: STORY, reader: 'Ece' } },
  { label: 'İlk okurlardan', celebrate: true, spec: { kind: 'firstReaders', story: STORY, rank: 17, chapter: 12, premiere: 'Cuma 21:00' } },
  {
    label: 'Soru-Cevap',
    spec: {
      kind: 'qa', userId: 'demo-user', author: 'Mert', storyTitle: 'Son Tren',
      question: 'Son Tren gerçek bir hattan mı esinlendi?',
      answer: 'Evet ama hangisi olduğunu söylemem. İpucu: son durağı bir deniz feneri.',
    },
  },
];
