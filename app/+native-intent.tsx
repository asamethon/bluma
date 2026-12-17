import { admitOpen } from '@/features/navigation/services/appRouter';
import { systemPathHref } from '@/features/navigation/services/systemPath';

/**
 * Derin bağlantı / evrensel bağlantı girişi. Soğuk açılış olduğu gibi geçer;
 * uygulama açıkken gelen bağlantı, push'larla aynı kuraldan geçer: yığının
 * tepesindeki sayfaysa ya da çift tetiklendiyse yok sayılır (null = gitme).
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  if (initial) return path;
  const href = systemPathHref(path);
  if (href === null) return path;
  return admitOpen(href) ? path : null;
}
