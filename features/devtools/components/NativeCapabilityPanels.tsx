import { Button, Text } from '@/components/ui';
import { ScheduleDateTimePicker } from '@/features/story/components/ScheduleDateTimePicker';
import { useScheduleDateTimePicker } from '@/features/story/hooks/useScheduleDateTimePicker';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import ViewShot from 'react-native-view-shot';
import { useGallerySaveTest } from '../hooks/useGallerySaveTest';
import { ButtonRow, StatusLine, TestSection } from './TestSection';

/** PR 4.0n: PublishSheet › Planla › "Başka" seçicisi (iOS tarih+saat, Android gün sonra saat). */
export function DateTimePickerPanel() {
  const [picked, setPicked] = useState<Date | null>(null);
  const picker = useScheduleDateTimePicker(setPicked);
  return (
    <TestSection title="Tarih seçici">
      <StatusLine label="Pencere" value="en erken 15 dk, en geç 30 gün" />
      <StatusLine label="Seçilen" value={picked ? picked.toLocaleString('tr') : '—'} />
      <ButtonRow>
        <Button label="Tarih seçiciyi aç" size="sm" icon="calendar-outline" onPress={() => picker.open(picked ?? undefined)} />
      </ButtonRow>
      <ScheduleDateTimePicker picker={picker} />
    </TestSection>
  );
}

/** PR 4.0n: paylaşım kartı "Kaydet" (yalnız ekleme izni). */
export function GallerySavePanel() {
  const gallery = useGallerySaveTest();
  return (
    <TestSection title="Galeriye kaydet">
      <ViewShot ref={gallery.cardRef} style={styles.card}>
        <Text variant="overline" style={styles.ink}>bluma</Text>
        <Text variant="titleSm" style={styles.ink}>Örnek paylaşım kartı</Text>
        <Text variant="caption" style={styles.ink}>Native testler · PR 4.0n</Text>
      </ViewShot>
      <StatusLine label="Sonuç" value={gallery.status} />
      <ButtonRow>
        <Button label="Örnek kartı galeriye kaydet" size="sm" icon="download-outline" onPress={() => void gallery.save()} />
      </ButtonRow>
    </TestSection>
  );
}

// Kart ailesinin kâğıt zemini (V4-FAZ4-PLANI karar 6); tema değil, sabit görsel.
const styles = StyleSheet.create({
  card: {
    width: 162,
    height: 288,
    padding: 14,
    gap: 6,
    justifyContent: 'flex-end',
    backgroundColor: '#F8F7FC',
    alignSelf: 'center',
  },
  ink: { color: '#121116' },
});
