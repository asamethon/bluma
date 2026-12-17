import i18n from '@/i18n';
import { nameParams } from '@/features/questions/utils/text';
import type { CardSpec } from '../types';

type Copy = { overline: string; title: string; body: string };

const fmt = (value: number) => new Intl.NumberFormat(i18n.language).format(value);

/** Kutlama ekranının üst metni; kart ne ise ekran onu anlatır. */
export function celebrationCopy(spec: CardSpec): Copy {
  const t = i18n.t.bind(i18n);
  switch (spec.kind) {
    case 'milestone': {
      const value = fmt(spec.value);
      const days = spec.days ? ` ${t('shareCards.celebrate.days', { value: fmt(spec.days) })}` : '';
      const body = spec.metric === 'readers'
        ? t('shareCards.celebrate.readersBody', { title: spec.story?.title ?? '', value })
        : t(`shareCards.celebrate.${spec.metric}Body`, { value });
      return {
        overline: t('shareCards.tag.milestone'),
        title: t(`shareCards.celebrate.${spec.metric}Title`, { value }),
        body: `${body}${days}`,
      };
    }
    case 'loyal':
      return {
        overline: t('shareCards.celebrate.newBadge'),
        // Türkçede "Son Tren’in Sadık Okuru oldun" (tamlayan eki); öbür dillerde ad olduğu gibi.
        title: t('shareCards.celebrate.loyalTitle', { titleOf: nameParams(spec.story.title, i18n.language).nameOf }),
        body: t('shareCards.celebrate.loyalBody'),
      };
    case 'firstReaders':
      return {
        overline: t('shareCards.celebrate.newBadge'),
        title: t('shareCards.celebrate.firstReadersTitle'),
        body: t('shareCards.celebrate.firstReadersBody', { title: spec.story.title, chapter: spec.chapter, rank: spec.rank }),
      };
    default:
      return { overline: t(`shareCards.tag.${spec.kind}`), title: t(`shareCards.screen.${spec.kind}`), body: '' };
  }
}
