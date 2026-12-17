import { Text } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import type { SongPath } from '@/store/slices/preferencesSlice';
import { useTranslation } from 'react-i18next';
import { openGooglePrivacy, openYouTubeTerms } from '@/utils/legal';
import { Pressable, StyleSheet, View } from 'react-native';
import type { ReaderColors } from '../types';
import { BrandBadge } from './BrandBadge';

type Props = { colors: ReaderColors; path: SongPath; selected: boolean; onSelect: (path: SongPath) => void };

/** Dinleme yolu seçeneği: rozet (görseli varsa), ad, ne olacağının dürüst tarifi, radyo. */
export function ListeningPathOption({ colors, path, selected, onSelect }: Props) {
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={() => onSelect(path)}
      style={[
        styles.box,
        selected
          ? { borderColor: colors.accent, borderWidth: 2, backgroundColor: colors.accentSoft }
          : { borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth, backgroundColor: colors.background },
      ]}
    >
      <BrandBadge path={path} size="lg" background={colors.background} border={colors.border} />
      <View style={styles.copy}>
        <Text variant="bodyStrong" color={colors.text}>{t(`reader.songPaths.${path}`)}</Text>
        <Text variant="caption" color={colors.textSecondary} style={styles.description}>
          {t(`reader.songPathDescription.${path}`)}
        </Text>
        {path === 'youtube' ? (
          <Text variant="caption" color={colors.textSecondary} style={styles.description}>
            <Text variant="caption" color={colors.onAccentSoft} accessibilityRole="link" suppressHighlighting onPress={openYouTubeTerms}>
              {t('reader.youtubeTerms')}
            </Text>
            {' · '}
            <Text variant="caption" color={colors.onAccentSoft} accessibilityRole="link" suppressHighlighting onPress={openGooglePrivacy}>
              {t('legal.googlePrivacy')}
            </Text>
          </Text>
        ) : null}
      </View>
      <View style={[styles.radio, { borderColor: selected ? colors.accent : colors.border }]}>
        {selected ? <View style={[styles.dot, { backgroundColor: colors.accent }]} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md, padding: 14, borderRadius: Radius.md },
  copy: { flex: 1, minWidth: 0 },
  description: { marginTop: 2 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
