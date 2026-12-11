import { Button, Sheet, Text } from '@/components/ui';
import { ChoiceTile } from '@/components/ui/ChoiceTile';
import { Spacing } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import type { ReaderMood } from '@/types';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import type { ChapterAttachmentsModel } from '../../../hooks/useChapterAttachments';
import { AMBIENCE_ICONS, AMBIENCE_SOUNDS } from '../../../services/ambience/ambienceCatalog';
import { startAmbience, stopAllAmbience } from '../../../services/ambience/ambienceEngine';

/** Sayfa her açılışta yeniden kurulur: seçim kayıtlı ruh halinden başlar. */
function MoodPickerBody({ a }: { a: ChapterAttachmentsModel }) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<ReaderMood | null>(a.mood);
  const playing = useAppSelector(state => (picked ? !!state.readerAudio.ambience[picked] : false));

  const pick = (mood: ReaderMood | null) => {
    if (playing) stopAllAmbience();
    setPicked(mood);
  };
  // "Dinle": ambiyans motoruyla önizleme (`ambience` bayrağından bağımsız).
  const listen = () => {
    if (!picked) return;
    if (playing) return stopAllAmbience();
    void startAmbience(picked);
  };
  const save = () => {
    a.setMood(picked);
    a.close();
  };

  return (
    <View style={styles.body}>
      <Text variant="body" tone="textSecondary">{t('studio.attachments.mood.hint')}</Text>
      <View style={styles.grid}>
        {AMBIENCE_SOUNDS.map(mood => (
          <View key={mood} style={styles.cell}>
            <ChoiceTile label={t(`reader.moods.${mood}`)} icon={AMBIENCE_ICONS[mood]} selected={picked === mood} onPress={() => pick(mood)} />
          </View>
        ))}
        <View style={styles.cell}>
          <ChoiceTile label={t('studio.attachments.mood.none')} icon="close-circle-outline" selected={!picked} onPress={() => pick(null)} />
        </View>
      </View>
      <View style={styles.actions}>
        <Button
          label={t(playing ? 'studio.attachments.mood.stop' : 'studio.attachments.mood.listen')}
          icon={playing ? 'stop' : 'play'}
          variant="secondary"
          disabled={!picked}
          onPress={listen}
          style={styles.flex}
        />
        <Button label={t('common.save')} disabled={picked === a.mood} onPress={save} style={styles.primary} />
      </View>
    </View>
  );
}

/** Bölümün ruh hali: altı karo (beş ses + Yok), "Dinle" ile önizleme. Kapanınca önizleme susar. */
export function MoodPicker({ a }: { a: ChapterAttachmentsModel }) {
  const { t } = useTranslation();
  return (
    <Sheet
      visible={a.panel === 'mood'}
      onClose={a.close}
      onClosed={() => stopAllAmbience({ fade: true })}
      title={t('studio.attachments.mood.title')}
    >
      <MoodPickerBody a={a} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: Spacing.screenX, gap: Spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -Spacing.xs },
  cell: { width: '33.33%', padding: Spacing.xs },
  actions: { flexDirection: 'row', gap: Spacing.sm },
  flex: { flex: 1 },
  primary: { flex: 1.4 },
});
