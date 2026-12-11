import { Button, Chip, Switch, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useScheduleTest } from '../hooks/useScheduleTest';
import { ButtonRow, StatusLine, TestSection } from './TestSection';

const when = (ms: number) => new Date(ms).toLocaleString('tr-TR', { weekday: 'short', hour: '2-digit', minute: '2-digit' });

/** Planlı yayın denemesi: seçili kendi hikâyende planla / iptal / şimdi yayınla (sunucu: PR 4.2). */
export function ScheduleTestPanel() {
  const test = useScheduleTest();
  const planned = test.schedule.scheduled;
  return (
    <TestSection title="Planlı yayın denemesi">
      {test.stories.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {test.stories.map(story => (
            <Chip key={story.id} label={story.title || story.id} active={story.id === test.storyId}
              onPress={() => test.select(story.id)} />
          ))}
        </ScrollView>
      ) : (
        <Text variant="caption" tone="textSecondary">Yayında hikâyen yok ya da profil henüz yüklenmedi (Profil sekmesini aç).</Text>
      )}
      <StatusLine label="Planlı bölüm" value={planned
        ? `${planned.title} · ${when(planned.publishAt)}${planned.premiere ? ' · prömiyer' : ''}${test.schedule.demo ? ' (demo)' : ''}`
        : test.schedule.loaded ? 'yok' : '—'} />
      <StatusLine label="Bekleyen" value={test.schedule.waiting == null ? '—' : `${test.schedule.waiting} kişi bekliyor`} />
      {test.inspection ? (
        <>
          <StatusLine label="draftChapters" value={test.inspection.draft.join(', ') || 'boş'} />
          <StatusLine label="scheduledChapters" value={test.inspection.scheduled.join(', ') || 'boş'} />
          <StatusLine label="chapters" value={`${test.inspection.chapters.length} bölüm · son: ${test.inspection.chapters.at(-1) ?? '—'}`} />
          <StatusLine label="nextChapter" value={test.inspection.nextChapter} />
        </>
      ) : null}
      <View style={styles.row}>
        <Text variant="label" style={styles.flex}>Prömiyer</Text>
        <Switch checked={test.premiere} onChange={test.togglePremiere} />
      </View>
      <View style={styles.row}>
        <Text variant="label" style={styles.flex}>Bu hikâyenin bildirimlerini kapat</Text>
        <Switch checked={test.muted} onChange={test.toggleMute} disabled={!test.storyId} />
      </View>
      {test.message ? <Text variant="caption" tone="textSecondary">{test.message}</Text> : null}
      <ButtonRow>
        <Button label="5 dk sonra planla" size="sm" icon="time-outline" onPress={test.scheduleIn5} disabled={!test.storyId || test.busy} />
        <Button label="İptal" size="sm" variant="outline" onPress={test.cancel} disabled={!test.storyId || test.busy} />
        <Button label="Şimdi yayınla" size="sm" variant="secondary" onPress={test.publishNow} disabled={!test.storyId || test.busy} />
        <Button label="Yenile" size="sm" variant="secondary" onPress={test.refresh} disabled={!test.storyId || test.busy} />
      </ButtonRow>
    </TestSection>
  );
}

const styles = StyleSheet.create({
  chips: { gap: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  flex: { flex: 1 },
});
