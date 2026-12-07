import type { ThemeColors } from '@/constants/Colors';
import type { ReadingAccent } from '@/store/preferencesStore';
import type { useReaderChapters } from '../../hooks/useReaderChapters';
import type { useReaderStory } from '../../hooks/useReaderStory';
import type { useReaderUi } from '../../hooks/useReaderUi';

export type ReaderColors = Pick<
  ThemeColors,
  'background' | 'surface' | 'surfaceVariant' | 'text' | 'textSecondary' | 'border' | 'borderStrong'
> & ReadingAccent;

/** Okuyucunun görünüm modelleri — ekran ile kanvas arasında tek parça geçer. */
export type ReaderStoryState = ReturnType<typeof useReaderStory>;
export type ReaderChaptersState = ReturnType<typeof useReaderChapters>;
export type ReaderUiState = ReturnType<typeof useReaderUi>;
