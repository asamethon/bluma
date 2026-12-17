/**
 * Sadık Okur demo verisi (Native testler › "Yazar demo verisi", yalnız iç
 * build'ler): sunucu ve bayrak olmadan liste, sıra metni, profil rozetleri ve
 * yazar istatistikleri. Hiçbir yere yazmaz. Gerçek rozetler (yorum, sohbet,
 * Akış) yerel Akış sunucusu + `seed-author-demo.js` ile denenir.
 */
import type { LoyalList, ReaderBadge } from '../types';

const READERS: [string, string, number, number][] = [
  ['ece', 'Ece', 12, 12],
  ['baran', 'Baran', 12, 12],
  ['su', 'Su', 12, 0],
  ['deniz', 'Deniz', 12, 0],
  ['ada', 'Ada', 11, 0],
];

/** Her hikâyede aynı beş okur; yazar değilse "Sen 9. sıradasın · 3 bölüm daha". */
export function demoLoyalList(isAuthor: boolean): LoyalList {
  const readers = READERS.map(([username, displayName, chapters, rereads], index) => ({
    user: { id: `demo-${username}`, username, displayName, profileImage: null },
    rank: index + 1, chapters, rereads,
  }));
  return isAuthor ? { readers } : { readers, me: { rank: 9, toGo: 3, listed: false } };
}

/** Kendi profilinde: bir Sadık Okur ve bir İlk okurlardan rozeti. */
export function demoBadges(): ReaderBadge[] {
  const story = { id: 'demo-sontren', title: 'Son Tren', coverImage: null };
  return [
    { kind: 'loyal_reader', story, rank: 2 },
    { kind: 'first_reader', story, chapterId: 'demo-chapter', rank: 7 },
  ];
}
