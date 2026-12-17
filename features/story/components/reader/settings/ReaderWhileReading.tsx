import { Switch, Text } from '@/components/ui';
import { useAppSelector } from '@/store/hooks';
import { readerPreferenceActions } from '@/store/readerPreferences';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useReaderFeatures } from '../../../hooks/useReaderFeatures';
import { usableSongPath } from '../../../services/song/listeningPaths';
import type { ReaderColors } from '../types';
import { ReaderSettingRow } from './ReaderSettingRow';
import { SongPathOptions } from './SongPathOptions';

/**
 * Okuma Ayarları › Okurken (v4 Faz 3): yalnız açık özelliklerin satırları.
 * Hiçbiri açık değilse grup hiç çizilmez.
 */
export function ReaderWhileReading({ colors }: { colors: ReaderColors }) {
  const { t } = useTranslation();
  const features = useReaderFeatures();
  const paragraphComments = useAppSelector(state => state.preferences.paragraphComments);
  const moodSuggestion = useAppSelector(state => state.preferences.moodSuggestion);
  const songPath = useAppSelector(state => state.preferences.songPath);
  const [pathsOpen, setPathsOpen] = useState(false);
  if (!features.paragraphComments && !features.ambience && !features.song) return null;
  // Apple Music seçiliyken o yol kapandıysa (Android, bayrak) değer gösterilmez; ilk ▶'de yeniden sorulur.
  const shownPath = usableSongPath(songPath, { appleMusic: features.appleMusic, appleMusicLink: true });

  return (
    <View>
      <Text variant="overline" color={colors.textSecondary} style={styles.title}>{t('reader.whileReading')}</Text>
      {features.paragraphComments ? (
        <ReaderSettingRow
          colors={colors}
          icon="chatbubble-outline"
          title={t('reader.paragraphComments')}
          subtitle={t('reader.paragraphCommentsHint')}
          right={(
            <Switch
              checked={paragraphComments}
              tint={colors.accent}
              onChange={value => void readerPreferenceActions.setParagraphComments(value)}
            />
          )}
        />
      ) : null}
      {features.ambience ? (
        <ReaderSettingRow
          colors={colors}
          icon="rainy-outline"
          title={t('reader.moodSuggestion')}
          subtitle={t('reader.moodSuggestionHint')}
          divider={features.song}
          right={(
            <Switch
              checked={moodSuggestion}
              tint={colors.accent}
              onChange={value => void readerPreferenceActions.setMoodSuggestion(value)}
            />
          )}
        />
      ) : null}
      {features.song ? (
        <>
          <ReaderSettingRow
            colors={colors}
            icon="musical-notes-outline"
            title={t('reader.songPath')}
            subtitle={t('reader.songPathHint')}
            divider={pathsOpen}
            accessibilityState={{ expanded: pathsOpen }}
            onPress={() => setPathsOpen(open => !open)}
            right={(
              <View style={styles.value}>
                <Text variant="label" color={colors.textSecondary} numberOfLines={1}>
                  {shownPath ? t(`reader.songPaths.${shownPath}`) : t('reader.songPathAsk')}
                </Text>
                <Ionicons name={pathsOpen ? 'chevron-down' : 'chevron-forward'} size={16} color={colors.textSecondary} />
              </View>
            )}
          />
          {pathsOpen ? (
            <SongPathOptions
              colors={colors}
              value={shownPath}
              appleMusic={features.appleMusic}
              onPicked={() => setPathsOpen(false)}
            />
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { marginBottom: 2 },
  value: { flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: 150 },
});
