import { Button, Switch, Text } from '@/components/ui';
import { isMusicKitAvailable } from '@/modules/bluma-music-kit';
import { StyleSheet, View } from 'react-native';
import type { AmbienceTest } from '../hooks/useAmbienceTest';
import { TEST_SONG, type MusicTest } from '../hooks/useMusicTest';
import { useWidgetTest } from '../hooks/useWidgetTest';
import { ButtonRow, StatusLine, TestSection } from './TestSection';
import { VolumeBar } from './VolumeBar';

const yesNo = (value: boolean | undefined) => (value == null ? '—' : value ? 'evet' : 'hayır');

export function MusicPanel({ music }: { music: MusicTest }) {
  const playback = music.mode === 'preview'
    ? `önizleme · ${music.previewStatus.playing ? 'çalıyor' : 'duraklatıldı'} · ${Math.round(music.previewStatus.currentTime)} sn`
    : music.status;
  return (
    <TestSection title="Apple Music (MusicKit)">
      <StatusLine label="Modül" value={isMusicKitAvailable ? 'yüklü' : 'binary’de yok'} />
      <StatusLine label="Yetki" value={music.auth} />
      <StatusLine label="Katalog çalabilir (abonelik)" value={yesNo(music.subscription?.canPlayCatalogContent)} />
      <StatusLine label="Abone olabilir" value={yesNo(music.subscription?.canBecomeSubscriber)} />
      <StatusLine label="Şarkı" value={`${TEST_SONG.title} · ${TEST_SONG.artist}`} />
      <StatusLine label="Oynatma" value={playback} />
      {music.error ? <Text variant="caption" tone="error">{music.error}</Text> : null}
      <ButtonRow>
        <Button label="Yetki iste" size="sm" variant="outline" onPress={music.requestAuth} />
        <Button label="Çal" size="sm" icon="play" onPress={music.play} />
        <Button label="Duraklat" size="sm" variant="secondary" onPress={music.pause} />
        <Button label="Durdur" size="sm" variant="secondary" onPress={music.stop} />
      </ButtonRow>
      <Text variant="caption" tone="textSecondary">Abonelik yoksa Çal, 30 sn iTunes önizlemesini çalar.</Text>
    </TestSection>
  );
}

export function AmbiencePanel({ ambience }: { ambience: AmbienceTest }) {
  return (
    <TestSection title="Ambiyans">
      <StatusLine label="Durum" value={ambience.playing ? 'döngüde çalıyor' : 'durdu'} />
      <StatusLine label="Ses seviyesi" value={`%${Math.round(ambience.volume * 100)}`} />
      <VolumeBar value={ambience.volume} onChange={ambience.setVolume} />
      <View style={styles.switchRow}>
        <View style={styles.flex}>
          <Text variant="label">Kilit ekranı kontrolü</Text>
          <Text variant="caption" tone="textSecondary">Açıkken ambiyans diğer sesleri durdurur (doNotMix).</Text>
        </View>
        <Switch checked={ambience.lockScreen} onChange={ambience.setLockScreen} />
      </View>
      <ButtonRow>
        <Button label="Çal" size="sm" icon="play" onPress={ambience.play} />
        <Button label="Durdur" size="sm" variant="secondary" onPress={ambience.stop} />
      </ButtonRow>
    </TestSection>
  );
}

export function WidgetPanel() {
  const widget = useWidgetTest();
  return (
    <TestSection title="Widget">
      <StatusLine label="App Group" value={widget.appGroup} />
      <StatusLine label="Örnek" value={`${widget.sample.continueTitle} · ${widget.sample.continueChapter}`} />
      <StatusLine label="Gruptan geri okunan başlık" value={widget.readBack ?? '—'} />
      <ButtonRow>
        <Button label="Örnek veriyi yaz + yenile" size="sm" icon="refresh" onPress={widget.write} />
        <Button label="Temizle" size="sm" variant="secondary" onPress={widget.clear} />
      </ButtonRow>
    </TestSection>
  );
}

const styles = StyleSheet.create({
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
});
