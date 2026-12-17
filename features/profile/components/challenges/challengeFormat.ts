import { formatCount } from '@/utils/format';

/** XP gösterimi; sayaçlarla aynı dile göre kısaltma (tr "1,2 bin", en "1.2K"). */
export const formatXp = (value: number) => formatCount(value);
