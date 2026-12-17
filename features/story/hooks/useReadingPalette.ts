import { useTheme } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { getReadingAccent, getReadingPalette } from '@/store/preferencesStore';
import { useMemo } from 'react';

/**
 * Okuma paleti (tema + vurgu). Nesne YALNIZ tema değişince yenilenir: her
 * render'da yeni nesne üretmek, kaydırma yönü değişip çubuklar açılıp
 * kapandıkça bütün bölümün (yüzlerce satırın) yeniden çizilmesine yol açıyordu.
 */
export function useReadingPalette() {
  const { colors, scheme } = useTheme();
  const readingTheme = useAppSelector(state => state.preferences.readingTheme);
  const reading = useMemo(() => ({
    ...(getReadingPalette(readingTheme) || colors),
    ...getReadingAccent(readingTheme, scheme === 'dark' ? 'dark' : 'light'),
  }), [colors, readingTheme, scheme]);
  const darkReading = readingTheme === 'dark' || readingTheme === 'black'
    || (readingTheme === 'light' && scheme === 'dark');
  return { reading, darkReading };
}
