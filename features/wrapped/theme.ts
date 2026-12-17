import { categoryColor } from '@/constants/categories';
import type { WrappedCardId, WrappedNoteStyle } from './types';

/**
 * Wrapped zeminleri (tasarım: "ZEMİN RİTMİ"). Zemin karta bağlıdır, sıraya değil;
 * kart atlansa da ritim bozulmaz. Gradyan/hale yok: düz renk alanları.
 */
export const WrappedColors = {
  purple: '#7057D9',
  purpleDark: '#5138B5',
  honey: '#E7B85C',
  rose: '#DE5B88',
  roseSoft: '#FCECF2',
  paper: '#F8F7FC',
  ink: '#211D2C',
  inkMuted: '#686171',
  inkFaint: '#938B9F',
  hairline: '#E4DFEC',
  night: '#121116',
  nightRaised: '#1B1921',
  nightPurple: '#272238',
  black: '#121116',
} as const;

export interface WrappedTheme {
  bg: string;
  ink: string;
  /** Yorum/künye metni. */
  sub: string;
  /** Vurgulu rakam (yazar kartında takip, yazar kartında okur...). */
  accent: string;
  /** Kurucu "#" gibi ikincil vurgu. */
  mark: string;
  /** Paylaş düğmesi zemini ve yazısı. */
  button: string;
  buttonInk: string;
  /** İlerleme çubuğunun boş kısmı. */
  track: string;
  /** Hikâye karosu / kart içi yüzey. */
  surface: string;
  /** Logo yaprağı ve çekirdeği. */
  petal: string;
  core: string;
  divider: string;
  /** Açık zemin: durum çubuğu koyu yazı ister. */
  light: boolean;
}

const onColor = (bg: string, over: Partial<WrappedTheme> = {}): WrappedTheme => ({
  bg, ink: '#FFFFFF', sub: 'rgba(255,255,255,0.72)', accent: WrappedColors.honey, mark: '#FFFFFF',
  button: 'rgba(255,255,255,0.14)', buttonInk: '#FFFFFF', track: 'rgba(255,255,255,0.3)',
  surface: 'rgba(255,255,255,0.12)', petal: '#FFFFFF', core: WrappedColors.honey,
  divider: 'rgba(255,255,255,0.18)', light: false, ...over,
});

const night = (bg: string): WrappedTheme => onColor(bg, {
  sub: 'rgba(255,255,255,0.6)', accent: WrappedColors.rose, petal: WrappedColors.rose,
  surface: 'rgba(255,255,255,0.08)', divider: 'rgba(255,255,255,0.14)',
});

const ink = (bg: string, over: Partial<WrappedTheme> = {}): WrappedTheme => ({
  bg, ink: WrappedColors.black, sub: 'rgba(18,17,22,0.7)', accent: WrappedColors.purpleDark,
  mark: WrappedColors.purpleDark, button: WrappedColors.black, buttonInk: '#FFFFFF',
  track: 'rgba(18,17,22,0.22)', surface: 'rgba(18,17,22,0.08)', petal: WrappedColors.black,
  core: WrappedColors.honey, divider: 'rgba(18,17,22,0.16)', light: true, ...over,
});

const PAPER = ink(WrappedColors.paper, {
  ink: WrappedColors.ink, sub: WrappedColors.inkMuted, button: WrappedColors.ink,
  track: 'rgba(33,29,44,0.18)', surface: '#FFFEFF', petal: WrappedColors.rose,
  divider: WrappedColors.hairline,
});

/** Komedi zemini (#D99427) beyaz yazıya 3:1 vermiyor: metin mürekkep. */
const INK_GENRES = new Set(['comedy']);

/** Gül zemininde mürekkep: beyaz yazı gülde 4,5:1 vermiyor; ikincil metin 0,86 opaklıkla ≈4,6:1. */
const ROSE = ink(WrappedColors.rose, { sub: 'rgba(18,17,22,0.86)', divider: 'rgba(18,17,22,0.2)' });
/** Tür kartı pembe tonluysa (romantik, şiir) okur tipi kartı bal zeminde: iki kart birbirine karışmasın. */
const PINK_GENRES = new Set(['romance', 'poetry']);

/** Kapanış notu (design-refs/wrapped-dayanisma): logo bayrak renklerinde, düğme metin renginde. */
const NOTE_RED = '#CE1126';
const NOTE_GREEN = '#007A3D';
const NOTE_PAPER = ink(WrappedColors.paper, {
  ink: WrappedColors.ink, sub: '#4A4458', button: 'transparent', buttonInk: WrappedColors.ink,
  track: 'rgba(33,29,44,0.18)', petal: NOTE_RED, core: NOTE_GREEN, divider: WrappedColors.hairline,
});
const noteNight = (bg: string) => onColor(bg, { sub: 'rgba(255,255,255,0.78)', petal: NOTE_RED, core: NOTE_GREEN });

export function noteTheme(style: WrappedNoteStyle = 'tatreez'): WrappedTheme {
  // Uçurtma: zemin gök (#1B1921); yer (#121116) çizimin parçası.
  return style === 'tatreez' ? NOTE_PAPER : noteNight(style === 'ucurtma' ? WrappedColors.nightRaised : WrappedColors.night);
}

export function cardTheme(id: WrappedCardId | 'closing', options: { genre?: string | null; opener?: boolean; noteStyle?: WrappedNoteStyle } = {}): WrappedTheme {
  switch (id) {
    case 'joined': return onColor(WrappedColors.purple);
    case 'founder': return ink(WrappedColors.honey);
    // Açılış kartı her zaman mor ya da bal: kâğıt Hikâye kartı açılışsa mor varyant.
    case 'stories': return options.opener ? onColor(WrappedColors.purple) : PAPER;
    case 'genre': {
      const bg = categoryColor(options.genre ?? 'other');
      return INK_GENRES.has(options.genre ?? '') ? ink(bg) : onColor(bg, { accent: '#FFFFFF' });
    }
    case 'reader': return PINK_GENRES.has(options.genre ?? '') ? ink(WrappedColors.honey) : ROSE;
    case 'author': return night(WrappedColors.nightRaised);
    case 'traces': return night(WrappedColors.nightPurple);
    case 'writer': return onColor(WrappedColors.purpleDark);
    case 'note': return noteTheme(options.noteStyle);
    case 'community':
    case 'closing': return night(WrappedColors.night);
  }
}
