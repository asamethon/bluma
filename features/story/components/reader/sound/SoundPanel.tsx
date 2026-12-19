import { Sheet, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import type { ReaderMood } from '@/types';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
// Gesture-handler'ın ScrollView'ı: kaydırıcı yatay sürüklenirken liste kaymaz.
import { ScrollView } from 'react-native-gesture-handler';
import { AMBIENCE_SOUNDS } from '../../../services/ambience/ambienceCatalog';
import { stopAllAmbience } from '../../../services/ambience/ambienceEngine';
import type { ReaderColors } from '../types';
import { AmbienceRow } from './AmbienceRow';
import { SoundPanelSong } from './SoundPanelSong';

/**
 * Android'de ön plan hizmeti yok (4.0.0 / 28): ambiyans arka planda sistem
 * uygulamayı dondurunca (~1 dk) durur. iOS'ta arka plan sesi sınırsız.
 */
const AMBIENCE_NOTE_KEY = Platform.OS === 'android' ? 'reader.ambienceNoteAndroid' : 'reader.ambienceNote';

type Props = { visible: boolean; colors: ReaderColors; mood: ReaderMood | null; onClose: () => void };

/**
 * Ses paneli (üst çubuktaki Ses düğmesi): beş ambiyans, her birinin anahtarı
 * ve kendi seviyesi; birden fazlası karışır. "Bölüme uygun" yazarın seçtiği
 * ruh hali. Apple Music çalarken en üstte bölüm şarkısı satırı.
 */
export function SoundPanel({ visible, colors, mood, onClose }: Props) {
  const { t } = useTranslation();
  const mixing = useAppSelector(state => Object.keys(state.readerAudio.ambience).length);
  const palette = { surface: colors.surface, text: colors.text, textSecondary: colors.textSecondary, border: colors.border };

  return (
    <Sheet visible={visible} onClose={onClose} title={t('reader.sound')} palette={palette}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <SoundPanelSong colors={colors} />
        <View style={styles.header}>
          <Text variant="overline" color={colors.textSecondary} style={styles.title}>
            {mixing > 1 ? t('reader.ambienceMixing', { n: mixing }) : t('reader.ambience')}
          </Text>
          {mixing ? (
            <Pressable accessibilityRole="button" hitSlop={8} onPress={() => stopAllAmbience()}>
              <Text variant="label" color={colors.onAccentSoft}>{t('reader.stopAll')}</Text>
            </Pressable>
          ) : null}
        </View>
        {AMBIENCE_SOUNDS.map((sound, index) => (
          <AmbienceRow
            key={sound}
            sound={sound}
            colors={colors}
            suggested={sound === mood}
            divider={index < AMBIENCE_SOUNDS.length - 1}
          />
        ))}
        <Text variant="caption" color={colors.textSecondary} style={styles.note}>{t(AMBIENCE_NOTE_KEY)}</Text>
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.screenX, paddingBottom: Spacing.sm },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xs,
    gap: Spacing.sm,
    minHeight: 44,
  },
  // Büyük yazıda başlık daralır, "Hepsini durdur" kırpılmaz.
  title: { flexShrink: 1 },
  note: { marginTop: Spacing.sm },
});
