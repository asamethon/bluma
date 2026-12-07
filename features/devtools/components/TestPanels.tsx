import { Button, Text } from '@/components/ui';
import { isMusicKitAvailable } from '@/modules/bluma-music-kit';
import type { AmbienceTest } from '../hooks/useAmbienceTest';
import { TEST_SONG, type MusicTest } from '../hooks/useMusicTest';
import { useWidgetTest } from '../hooks/useWidgetTest';
import { ButtonRow, StatusLine, TestSection } from './TestSection';
import { VolumeBar } from './VolumeBar';

const yesNo = (value: boolean | undefined) => (value == null ? '—' : value ? 'evet' : 'hayır');

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export function MusicPanel({ music }: { music: MusicTest }) {
  return (
    <TestSection title="Apple Music (MusicKit)">
      <StatusLine label="Modül" value={isMusicKitAvailable ? 'yüklü' : 'binary’de yok'} />
      <StatusLine label="Yetki" value={music.auth} />
      <StatusLine label="Katalog çalabilir (abonelik)" value={yesNo(music.subscription?.canPlayCatalogContent)} />
      <StatusLine label="Abone olabilir" value={yesNo(music.subscription?.canBecomeSubscriber)} />
      <StatusLine label="Bölgede çalınabilir (canPlay)" value={yesNo(music.canPlay ?? undefined)} />
      <StatusLine label="Şarkı" value={`${TEST_SONG.title} · ${TEST_SONG.artist}`} />
      <StatusLine label="Oynatma" value={`${music.status} · ${clock(music.progress.time)} / ${clock(music.progress.duration)}`} />
      {music.error ? <Text variant="caption" tone="error">{music.error}</Text> : null}
      <ButtonRow>
        <Button label="Yetki iste" size="sm" variant="outline" onPress={music.requestAuth} />
        <Button label="Bölge" size="sm" variant="outline" onPress={music.checkRegion} />
        <Button label="Çal" size="sm" icon="play" onPress={music.play} />
        <Button label="Duraklat" size="sm" variant="secondary" onPress={music.pause} />
        <Button label="Durdur" size="sm" variant="secondary" onPress={music.stop} />
      </ButtonRow>
    </TestSection>
  );
}

export function AmbiencePanel({ ambience }: { ambience: AmbienceTest }) {
  return (
    <TestSection title="Ambiyans">
      <StatusLine label="Durum" value={ambience.playing ? 'döngüde çalıyor' : 'durdu'} />
      <StatusLine label="Ses seviyesi" value={`%${Math.round(ambience.volume * 100)}`} />
      <VolumeBar value={ambience.volume} onChange={ambience.setVolume} />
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
