import type { ChapterCommentStats, ChapterExtras, NextChapterInfo } from '@/types';
import { chapterLines } from './paragraphAnchors';

/**
 * Okuyucu demo verisi (yalnız iç build'ler, Native testler › "Okuyucu demo
 * verisi"). Editör Faz 4'te geldiği için okuyucunun yeni parçaları bu paketle
 * denenir. Firestore'a hiçbir şey yazmaz; açıkken her bölüm bu ekleri taşır.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** Apple Music'te (tr) ve YouTube'da bulunan gerçek bir parça. */
const DEMO_EXTRAS: ChapterExtras = {
  song: {
    provider: 'itunes',
    trackId: 847718927,
    title: 'Gymnopedie No.1',
    artist: 'Erik Satie',
    artworkUrl: 'https://is1-ssl.mzstatic.com/image/thumb/Music124/v4/fd/fe/23/fdfe23c0-ed10-4485-a8e1-702a99a8336c/859712317261_cover.tif/300x300bb.jpg',
    durationMs: 190981,
    appleMusicUrl: 'https://music.apple.com/tr/album/gymnopedie-no-1/847714522?i=847718927',
    storefront: 'tr',
  },
  mood: 'rain',
  hasPoll: true,
  premiereStartsAt: null,
};

/**
 * Sahte paragraf sayaçları (≥20 accent, 99+ için 120). Uzun bölümde 1., 3. ve 6.
 * yorumlanabilir paragrafa; kısa bölümde baştan sırayla. Tek `\n` ile yazılmış
 * bölüm okuyucuda tek paragraftır (bölme `\n\n`), o yüzden tek sayaç alır.
 */
const DEMO_COUNTS = [3, 24, 120];
const SPREAD_POSITIONS = [0, 2, 5];
const SHORT_POSITIONS = [0, 1, 2];

export type ReaderDemo = {
  extras: ChapterExtras;
  nextChapter: NextChapterInfo;
  stats: ChapterCommentStats;
};

const MINUTE_MS = 60_000;

export function buildReaderDemo(params: {
  paragraphs: readonly string[];
  chapterNumber: number;
  now: number;
  /** Native testler › Kısa geri sayım: plan 2 gün yerine 2 dakika sonra (süre dolunca dönüş). */
  quickCountdown?: boolean;
}): ReaderDemo {
  // Birim satır (§4): demo sayaçları da satır anahtarlarına yazılır.
  const keys = chapterLines(params.paragraphs).flat().map(line => line.key).filter((key): key is string => !!key);
  const paragraphCounts: Record<string, number> = {};
  const positions = keys.length > SPREAD_POSITIONS[2] ? SPREAD_POSITIONS : SHORT_POSITIONS;
  positions.forEach((position, index) => {
    const key = keys[position];
    if (key) paragraphCounts[key] = DEMO_COUNTS[index];
  });
  const total = Object.values(paragraphCounts).reduce((sum, count) => sum + count, 0);
  // Prömiyer sohbeti girişi (1 saatlik süre): bölüm 14 dk önce prömiyerle açılmış gibi.
  const premiereStartsAt = Math.floor(params.now / MINUTE_MS) * MINUTE_MS - 14 * MINUTE_MS;
  const publishAt = params.quickCountdown
    ? Math.ceil(params.now / 1000) * 1000 + 2 * MINUTE_MS
    // Saate yuvarlanır: her render'da değişen zaman, bileşenleri boşuna yenilerdi.
    : Math.ceil((params.now + 2 * DAY_MS) / 3_600_000) * 3_600_000;
  return {
    extras: { ...DEMO_EXTRAS, premiereStartsAt },
    nextChapter: {
      chapterId: 'demo-next',
      number: params.chapterNumber + 1,
      title: 'Yağmurdan sonra',
      publishAt,
      premiere: true,
    },
    stats: { paragraphCounts, paragraphAnchors: {}, commentsCount: total + 5 },
  };
}
