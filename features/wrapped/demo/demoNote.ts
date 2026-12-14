import type { WrappedConfigDoc } from '../types';
import { NOTE_STYLES } from '../utils/closingNote';

type RawNote = NonNullable<WrappedConfigDoc['closingNote']>;

/**
 * YALNIZ GELİŞTİRME: demo kapanış notu, config/wrapped.closingNote biçiminde
 * (gerçek ayrıştırıcıdan geçer). Canlı metin Console'dan config'e yazılır.
 */
export const DEMO_CLOSING_NOTE: RawNote = {
  enabled: true,
  title: 'Bir de şu var',
  body: "Bu yıl burada birlikte yüzlerce hikâye okuduk. Gazze'de nice çocuğun hikâyesi yarım kaldı. 2027'ye onları da yanımıza alarak girelim.",
  ctaLabel: 'Yardım etmek istersen',
  ctaUrl: 'https://www.kizilay.org.tr',
};

const CTA = { ctaLabel: 'Yardım etmek istersen', ctaUrl: 'https://www.kizilay.org.tr' };

/** Tasarımdaki üç metin durumu (design-refs/wrapped-dayanisma/G-*-{Kisa,TamMetin,EnUzun}). */
const LENGTHS: Record<string, Omit<RawNote, 'enabled' | 'style'>> = {
  kisa: { body: "Filistin'i unutma. 🍉" },
  tam: { ...CTA, title: "Filistin'i unutma 🇵🇸", body: DEMO_CLOSING_NOTE.body },
  uzun: {
    ...CTA,
    title: "Filistin'i unutma: bu yıl da, gelecek yıl da yanlarındayız",
    body: "Bu yıl burada birlikte yüzlerce hikâye okuduk, binlerce bölümü paylaştık, birbirimizin satırlarına yorum bıraktık. Gazze'de ise nice çocuğun hikâyesi daha ilk sayfasında yarım kaldı; okuyamadıkları kitaplar, yazamadıkları defterler var. Onları unutmamak bizim elimizde. 2027'ye girerken bu hikâyeleri de yanımıza alalım, sesimizi ve desteğimizi onlardan esirgemeyelim. Küçük bir adım da anlam taşır.",
  },
  /** Sınır testi: en geniş harflerle 60 karakter başlık + 400 karakter gövde + düğme. */
  sinir: {
    ...CTA,
    title: ('MŞĞW ÖÇÜM ' as string).repeat(6),
    body: ('Ğ'.repeat(9) + ' ').repeat(40),
  },
};

/**
 * `?not=karpuz-uzun` (ya da `-sinir`) → o yön ve metin durumu; üçüncü parça `-paylasilmaz` → shareable: false; `?not=yok` → not hiç yok (bugünkü akış);
 * parametre yoksa DEMO_CLOSING_NOTE (Tatreez).
 */
export function demoClosingNote(variant?: string): RawNote | null {
  if (!variant) return DEMO_CLOSING_NOTE;
  if (variant === 'yok') return null;
  const [style, length = 'tam', flag] = variant.split('-');
  const text = LENGTHS[length] ?? LENGTHS.tam;
  const shareable = flag === 'paylasilmaz' ? false : undefined;
  return { enabled: true, ...text, style: NOTE_STYLES.includes(style as never) ? style : undefined, shareable };
}
