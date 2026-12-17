import { CategoryChip, IconButton, SectionHeader, Text, TextField } from '@/components/ui';
import { useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useSegments } from 'expo-router';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { searchStyles as styles } from '../styles/searchStyles';
import { SEARCH_GENRES } from '../types';

type Props = {
  topInset: number;
  query: string;
  genre: string | null;
  onQueryChange: (query: string) => void;
  onGenreChange: (genre: string | null) => void;
  onSubmitQuery: (query: string) => void;
  /** Arama kutusuyla Türler arasına girenler (son aramalar, Gündem). */
  children?: ReactNode;
};

export function SearchControls({
  topInset,
  query,
  genre,
  onQueryChange,
  onGenreChange,
  onSubmitQuery,
  children,
}: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  // Akış açıkken arama sekme değil, başlıktan açılan sayfa: geri düğmesi gerekir.
  const isPage = useSegments()[0] !== '(tabs)';

  return (
    <>
      <View style={[styles.headerRow, { paddingTop: topInset + 16 }]}>
        {isPage ? (
          <IconButton icon="chevron-back" size={40} onPress={() => router.back()} accessibilityLabel={t('common.back')} style={styles.back} />
        ) : null}
        <Text variant="overline" tone="textLight">{t('tabs.search')}</Text>
        <Text variant="display" numberOfLines={1}>{t('tabs.discover')}</Text>
      </View>

      <TextField
        icon="search-outline"
        shape="pill"
        placeholder={t('search.placeholder')}
        value={query}
        onChangeText={onQueryChange}
        returnKeyType="search"
        onSubmitEditing={() => onSubmitQuery(query)}
        containerStyle={styles.searchBar}
        right={query.length > 0 ? (
          <Pressable onPress={() => onQueryChange('')} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={colors.textLight} />
          </Pressable>
        ) : undefined}
      />

      {children}

      <View style={styles.sectionSpacing}>
        <SectionHeader title={t('search.genres')} />
        <View style={styles.genreGrid}>
          {SEARCH_GENRES.map(item => (
            <CategoryChip
              key={item}
              category={item}
              active={genre === item}
              shape="pill"
              onPress={() => onGenreChange(genre === item ? null : item)}
            />
          ))}
        </View>
      </View>
    </>
  );
}
