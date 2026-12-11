import { buildProfileShareUrl, buildStoryShareUrl } from '@/utils/deepLinks';
import type { CardBackground, CardKind, CardSpec } from '../types';

/** Varsayılan zeminler (tasarım panosu): kutlamalar kâğıt, rozetler gece, Soru-Cevap mor. */
const DEFAULT_BACKGROUND: Record<CardKind, CardBackground> = {
  launch: 'paper',
  milestone: 'paper',
  loyal: 'night',
  firstReaders: 'night',
  qa: 'lilac',
};

const BACKGROUNDS: readonly CardBackground[] = ['paper', 'night', 'lilac'];
const KINDS: readonly CardKind[] = ['launch', 'milestone', 'loyal', 'firstReaders', 'qa'];

export const cardBackground = (spec: CardSpec): CardBackground =>
  spec.background && BACKGROUNDS.includes(spec.background) ? spec.background : DEFAULT_BACKGROUND[spec.kind];

/** Kartın paylaşılan bağlantısı: hikâyeye bağlıysa hikâye, değilse yazarın profili. */
export function cardLink(spec: CardSpec): string {
  switch (spec.kind) {
    case 'milestone':
      return spec.story ? buildStoryShareUrl(spec.story.id) : buildProfileShareUrl(spec.userId);
    case 'qa':
      return buildProfileShareUrl(spec.userId);
    default:
      return buildStoryShareUrl(spec.story.id);
  }
}

/** Rota parametresi: kart JSON olarak taşınır. */
export const encodeCardSpec = (spec: CardSpec): string => JSON.stringify(spec);

/** Bozuk ya da eksik parametre `null` döner; ekran boş durumu gösterir. */
export function decodeCardSpec(raw: unknown): CardSpec | null {
  if (typeof raw !== 'string' || !raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<CardSpec> | null;
    if (!value || typeof value !== 'object' || !KINDS.includes(value.kind as CardKind)) return null;
    const spec = value as CardSpec;
    if (spec.kind === 'qa' || spec.kind === 'milestone') return typeof spec.userId === 'string' ? spec : null;
    return spec.story && typeof spec.story.id === 'string' ? spec : null;
  } catch {
    return null;
  }
}

/** Paylaşım ve kutlama ekranlarının rotası (kart parametresiyle). */
export const shareCardHref = (spec: CardSpec, screen: 'card' | 'celebrate' = 'card') => ({
  pathname: screen === 'card' ? '/share/card' as const : '/share/celebrate' as const,
  params: { card: encodeCardSpec(spec) },
});
