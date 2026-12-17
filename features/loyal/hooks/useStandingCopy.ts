import { useTranslation } from 'react-i18next';
import type { Standing } from '../utils/standing';

/**
 * Sıra metinleri. `row`: hikâye sayfasındaki tek satır. `title`/`body`: Sadık
 * Okurlar ekranının alt kartı (`null` = kart yok: yazar ve misafir).
 */
export function useStandingCopy(standing: Standing) {
  const { t } = useTranslation();
  const base = t('loyal.row.base');
  switch (standing.kind) {
    case 'none':
      return { row: base, title: null, body: null, read: false };
    case 'hidden':
      return { row: base, title: t('loyal.me.hidden'), body: t('loyal.me.hiddenHint'), read: false };
    case 'listed':
      return {
        row: `${base} ${t('loyal.row.listed')}`,
        title: t('loyal.me.rank', { rank: standing.rank }),
        body: t('loyal.me.listed'),
        read: false,
      };
    case 'toGo':
      return {
        row: `${base} ${t('loyal.row.rank', { rank: standing.rank })}`,
        title: t('loyal.me.rank', { rank: standing.rank }),
        body: t('loyal.me.toGo', { count: standing.toGo }),
        read: true,
      };
    case 'tonight':
      return {
        row: `${base} ${t('loyal.row.rank', { rank: standing.rank })}`,
        title: t('loyal.me.rank', { rank: standing.rank }),
        body: t('loyal.me.tonight'),
        read: false,
      };
    case 'closer':
      return standing.rank == null
        ? { row: `${base} ${t('loyal.row.closer')}`, title: t('loyal.row.closer'), body: null, read: true }
        : {
          row: `${base} ${t('loyal.row.rank', { rank: standing.rank })}`,
          title: t('loyal.me.rank', { rank: standing.rank }),
          body: t('loyal.row.closer'),
          read: true,
        };
  }
}
