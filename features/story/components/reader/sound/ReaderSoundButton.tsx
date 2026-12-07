import { IconButton } from '@/components/ui';
import { useAppSelector } from '@/store/hooks';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useReaderFeatures } from '../../../hooks/useReaderFeatures';
import type { ReaderColors } from '../types';

type Props = { colors: ReaderColors; glassScheme: 'light' | 'dark'; onPress: () => void };

/**
 * Üst çubukta Aa'nın solundaki "Ses" düğmesi. Bir ses çalarken ikon vurgu
 * renginde ve köşede küçük, sabit (nabızsız) nokta.
 */
export function ReaderSoundButton({ colors, glassScheme, onPress }: Props) {
  const { t } = useTranslation();
  const { ambience, song } = useReaderFeatures();
  const playing = useAppSelector(state => (
    Object.keys(state.readerAudio.ambience).length > 0 || state.readerSong.nowPlaying?.status === 'playing'
  ));
  if (!ambience && !song) return null;

  return (
    <View>
      <IconButton
        icon="headset-outline"
        size={38}
        iconSize={19}
        color={playing ? colors.accent : colors.text}
        glassColorScheme={glassScheme}
        accessibilityLabel={playing ? t('reader.soundPlaying') : t('reader.sound')}
        onPress={onPress}
      />
      {playing ? (
        <View
          pointerEvents="none"
          style={[styles.dot, { backgroundColor: colors.accent, borderColor: colors.background }]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dot: { position: 'absolute', top: 6, right: 6, width: 10, height: 10, borderRadius: 5, borderWidth: 2 },
});
