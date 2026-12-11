import { Button, Sheet, Text, useSheetAction } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import type { AttachmentPanel, ChapterAttachmentsModel } from '../../../hooks/useChapterAttachments';
import { AMBIENCE_ICONS } from '../../../services/ambience/ambienceCatalog';

type RowProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  hint: string;
  filled: boolean;
  /** Eklenemiyorsa (anket: hikâye yayında değil ya da bölüm yayında) düğme yok. */
  disabled?: boolean;
  onPress: () => void;
};

function AttachmentRow({ icon, title, hint, filled, disabled, onPress }: RowProps) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  return (
    <View style={[styles.row, { borderBottomColor: colors.border, borderBottomWidth: borders.hair }]}>
      <View style={[styles.icon, { backgroundColor: filled ? colors.primarySoft : colors.surfaceVariant }]}>
        <Ionicons name={icon} size={18} color={filled ? colors.primary : colors.textSecondary} />
      </View>
      <View style={styles.copy}>
        <Text variant="bodyStrong" numberOfLines={1}>{title}</Text>
        <Text variant="caption" tone="textSecondary" numberOfLines={2}>{hint}</Text>
      </View>
      {disabled ? null : filled ? (
        <Button label={t('studio.attachments.change')} variant="outline" size="sm" onPress={onPress} />
      ) : (
        <Button
          label={t('studio.attachments.add')}
          icon="add"
          variant="ghost"
          size="sm"
          onPress={onPress}
          style={{ backgroundColor: colors.primarySoft }}
        />
      )}
    </View>
  );
}

/** Ekler alt sayfası: üç satır, dolu "Değiştir" / boş "Ekle"; kaldırma her ekin kendi sayfasında. */
export function AttachmentsSheet({ a }: { a: ChapterAttachmentsModel }) {
  const { t } = useTranslation();
  const after = useSheetAction(a.close);
  const go = (panel: AttachmentPanel) => after.schedule(() => a.open(panel));
  const pollHint = !a.pollAvailable
    ? t('studio.attachments.pollUnavailable')
    : a.pollLocked && !a.hasPoll
      ? t('studio.attachments.pollLockedEmpty')
      : t(a.hasPoll ? 'studio.attachments.pollFilledHint' : 'studio.attachments.pollHint');

  return (
    <Sheet visible={a.panel === 'menu'} onClose={a.close} onClosed={after.run} title={t('studio.attachments.sheetTitle')}>
      <AttachmentRow
        icon="musical-notes-outline"
        title={a.song ? `${a.song.title} · ${a.song.artist}` : t('studio.attachments.songAdd')}
        hint={t('studio.attachments.songHint')}
        filled={!!a.song}
        onPress={() => go('song')}
      />
      <AttachmentRow
        icon="reorder-three-outline"
        title={a.hasPoll ? a.poll?.question ?? t('studio.attachments.poll.title') : t('studio.attachments.pollAdd')}
        hint={pollHint}
        filled={a.hasPoll}
        disabled={!a.pollAvailable || (a.pollLocked && !a.hasPoll)}
        onPress={() => go('poll')}
      />
      <AttachmentRow
        icon={a.mood ? AMBIENCE_ICONS[a.mood] : 'cloudy-outline'}
        title={a.mood
          ? t('studio.attachments.moodFilled', { mood: t(`reader.moods.${a.mood}`) })
          : t('studio.attachments.moodAdd')}
        hint={t('studio.attachments.moodHint')}
        filled={!!a.mood}
        onPress={() => go('mood')}
      />
      <Text variant="caption" tone="textSecondary" style={styles.footer}>{t('studio.attachments.footer')}</Text>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.screenX,
  },
  icon: { width: 36, height: 36, borderRadius: Radius.sm, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0 },
  footer: { paddingHorizontal: Spacing.screenX, paddingTop: Spacing.md },
});
