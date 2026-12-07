import { Chip, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { resetFakeMusicKit } from '@/features/story/services/song/fakeMusicKit';
import { store } from '@/store';
import { useAppSelector } from '@/store/hooks';
import { setAppleMusicFake, setMusicNotice, setNowPlaying, type AppleMusicFake } from '@/store/slices/readerSongSlice';
import { StyleSheet, View } from 'react-native';

const MODES: { value: AppleMusicFake; label: string }[] = [
  { value: 'off', label: 'Kapalı' },
  { value: 'connect', label: 'İzin ver' },
  { value: 'connectDeny', label: 'Reddet' },
  { value: 'noSubscription', label: 'Abonelik yok' },
  { value: 'notInRegion', label: 'Bölge dışı' },
  { value: 'ok', label: 'Çalar' },
];

function choose(mode: AppleMusicFake) {
  resetFakeMusicKit(mode);
  store.dispatch(setNowPlaying(null));
  store.dispatch(setMusicNotice(null));
  store.dispatch(setAppleMusicFake(mode));
}

/**
 * Simülatörde MusicKit çalmaz: Apple Music yolunun arayüzü sahte istemciyle
 * denenir. "İzin ver / Reddet" bağlama açıklamasından başlar; diğerleri
 * izin verilmiş sayılır. Kalıcı değil; gerçek çalma cihazda.
 */
export function AppleMusicFakePicker() {
  const mode = useAppSelector(state => state.readerSong.appleMusicFake);
  return (
    <View>
      <Text variant="label">Apple Music sahte durumu</Text>
      <Text variant="caption" tone="textSecondary">
        Okuyucu gerçek MusicKit yerine sahte istemciyle konuşur (Android’de de görünür). Seçim yapınca çalan şarkı ve not sıfırlanır.
      </Text>
      <View style={styles.chips}>
        {MODES.map(item => (
          <Chip key={item.value} label={item.label} active={mode === item.value} onPress={() => choose(item.value)} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.sm },
});
