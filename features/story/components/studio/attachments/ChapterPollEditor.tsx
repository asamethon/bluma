import { Button, PollOptionInputs, Sheet, Switch, Text } from '@/components/ui';
import { Fonts, Radius, Spacing, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import type { ChapterAttachmentsModel } from '../../../hooks/useChapterAttachments';
import { POLL_MAX_OPTIONS, POLL_QUESTION_MAX, pollDraftBody, pollDraftFrom } from '../../../utils/chapterPollDraft';

type Status = 'idle' | 'saving' | 'invalid' | 'locked' | 'failed';

/** Sayfa her açılışta yeniden kurulur: taslak kayıtlı anketten (ya da boş) başlar. */
function PollEditorBody({ a }: { a: ChapterAttachmentsModel }) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  const [draft, setDraft] = useState(() => pollDraftFrom(a.poll));
  const [status, setStatus] = useState<Status>('idle');
  const locked = a.pollLocked;
  const busy = status === 'saving';

  const edit = (fields: Partial<typeof draft>) => {
    setDraft(current => ({ ...current, ...fields }));
    if (status !== 'idle') setStatus('idle');
  };
  const save = async () => {
    const body = pollDraftBody(draft);
    if (!body) return setStatus('invalid');
    setStatus('saving');
    const result = await a.savePoll(body);
    if (result === 'saved') return a.close();
    setStatus(result);
  };
  const remove = async () => {
    setStatus('saving');
    if (await a.removePoll()) return a.close();
    setStatus('failed');
  };

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      // Sayfa klavyenin arkasına taşabiliyor; kaydet düğmesi erişilebilir kalsın.
      automaticallyAdjustKeyboardInsets
      contentContainerStyle={styles.body}
    >
      <Text variant="label" tone="textSecondary">{t('studio.attachments.poll.question')}</Text>
      <TextInput
        value={draft.question}
        onChangeText={question => edit({ question })}
        editable={!locked}
        placeholder={t('studio.attachments.poll.questionPlaceholder')}
        placeholderTextColor={colors.textLight}
        maxLength={POLL_QUESTION_MAX}
        style={[
          styles.question,
          { color: locked ? colors.textSecondary : colors.text, borderColor: colors.border, borderWidth: borders.thin },
          locked && { backgroundColor: colors.surfaceVariant },
        ]}
        selectionColor={colors.primary}
      />
      <Text variant="label" tone="textSecondary" style={styles.label}>
        {t('studio.attachments.poll.options', { min: 2, max: POLL_MAX_OPTIONS })}
      </Text>
      <PollOptionInputs
        options={draft.options}
        editable={!locked}
        onOption={(index, text) => edit({ options: draft.options.map((option, i) => (i === index ? text : option)) })}
      />
      {!locked && draft.options.length < POLL_MAX_OPTIONS ? (
        <Pressable onPress={() => edit({ options: [...draft.options, ''] })} accessibilityRole="button" style={styles.addOption}>
          <Ionicons name="add" size={18} color={colors.primary} />
          <Text variant="bodyStrong" tone="primary">{t('studio.attachments.poll.addOption')}</Text>
        </Pressable>
      ) : null}
      <View style={[styles.reveal, { borderColor: colors.border, borderTopWidth: borders.hair }]}>
        <Ionicons name="notifications-outline" size={18} color={colors.textSecondary} />
        <View style={styles.revealCopy}>
          <Text variant="bodyStrong">{t('studio.attachments.poll.reveal')}</Text>
          <Text variant="caption" tone="textSecondary">{t('studio.attachments.poll.revealHint')}</Text>
        </View>
        <Switch checked={draft.revealNext} disabled={locked} onChange={revealNext => edit({ revealNext })} />
      </View>
      <Text variant="caption" tone={status === 'idle' || busy ? 'textSecondary' : 'error'}>
        {t(locked ? 'studio.attachments.poll.locked' : status === 'idle' || busy
          ? 'studio.attachments.poll.note' : `studio.attachments.poll.${status}`)}
      </Text>
      <View style={styles.actions}>
        {a.hasPoll ? (
          <Button
            label={t('studio.attachments.poll.remove')}
            variant="ghost"
            palette={{ fg: colors.error }}
            disabled={busy}
            onPress={() => void remove()}
            style={styles.flex}
          />
        ) : null}
        {locked ? null : (
          <Button
            label={t(a.hasPoll ? 'common.save' : 'studio.attachments.poll.add')}
            loading={busy}
            onPress={() => void save()}
            style={styles.primary}
          />
        )}
      </View>
    </ScrollView>
  );
}

/** Bölüm sonu anketi: soru + 2-4 seçenek + "Sonucu sonraki bölümde açıkla". */
export function ChapterPollEditor({ a }: { a: ChapterAttachmentsModel }) {
  const { t } = useTranslation();
  return (
    <Sheet visible={a.panel === 'poll'} onClose={a.close} title={t('studio.attachments.poll.title')}>
      <PollEditorBody a={a} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: Spacing.screenX, paddingTop: Spacing.xs, gap: Spacing.sm },
  question: {
    minHeight: 46, borderRadius: Radius.lg, paddingHorizontal: 14, paddingVertical: 10,
    fontFamily: Fonts.sansRegular, fontSize: 16,
  },
  label: { marginTop: Spacing.sm },
  addOption: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: Spacing.xs },
  reveal: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingTop: Spacing.md, marginTop: Spacing.xs },
  revealCopy: { flex: 1, minWidth: 0 },
  actions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm },
  flex: { flex: 1 },
  primary: { flex: 1.4 },
});
