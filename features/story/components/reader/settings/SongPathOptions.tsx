import { Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import type { SongPath } from '@/store/slices/preferencesSlice';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';
import { listeningPaths } from '../../../services/song/listeningPaths';
import { changeSongPath } from '../../../services/song/songPath';
import type { ReaderColors } from '../types';

type Props = { colors: ReaderColors; value: SongPath | null; appleMusic: boolean; onPicked: () => void };

/** Okurken › Şarkı çalma yolu satırının altında açılan seçenekler (iç içe sayfa açılmaz). */
export function SongPathOptions({ colors, value, appleMusic, onPicked }: Props) {
  const { t } = useTranslation();
  // Ayarlarda şarkı yok: bağlantı çözülebilir sayılır; şarkısında bağlantı yoksa çalarken YouTube'a düşer.
  // Uygulama içi Apple Music varken bağlantı seçeneği görünmez (listeningPaths).
  const paths = listeningPaths({ appleMusic, appleMusicLink: true });
  return (
    <>
      {paths.map(path => {
        const selected = value === path;
        return (
          <Pressable
            key={path}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => {
              void changeSongPath(path, 'settings');
              onPicked();
            }}
            style={[styles.option, { borderBottomColor: colors.border }]}
          >
            <Text variant="body" color={selected ? colors.text : colors.textSecondary} style={styles.label}>
              {t(`reader.songPaths.${path}`)}
            </Text>
            {selected ? <Ionicons name="checkmark" size={18} color={colors.accent} /> : null}
          </Pressable>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingLeft: 20 + Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  label: { flex: 1 },
});
