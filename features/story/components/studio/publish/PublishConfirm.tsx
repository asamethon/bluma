import { Button, ListRow, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';
import type { ComposerModel } from '../../../hooks/useComposer';
import { usePublishAudience } from '../../../hooks/usePublishAudience';
import { CONTENT_WARNING_KEYS } from '../../../utils/contentWarnings';
import { needsStoryInfo, titleMissing } from '../../../utils/publishSheet';
import { PublishAudienceRow } from './PublishAudienceRow';
import { PublishImprint } from './PublishImprint';
import { PublishStoryInfoFields } from './PublishStoryInfoFields';
import { PublishTabs } from './PublishTabs';

/** Onay hâli. Gövde her açılışta yeniden kurulur: kitle sayısı taze; eksik bilgi taslağı hook'ta. */
type Props = { c: ComposerModel; onEditInfo: () => void; onPickCover: () => void };

export function PublishConfirm({ c, onEditInfo, onPickCover }: Props) {
  const { t } = useTranslation();
  const s = c.publishSheet;
  const story = c.story;
  const [ask] = useState(() => ({
    title: titleMissing(story?.title),
    category: (story?.category || 'other') === 'other',
    cover: s.firstPublish && !story?.coverImage,
  }));
  const fix = s.fix;
  const audience = usePublishAudience(story?.authorId, story?.id ?? '', !s.firstPublish);

  const title = fix.title ?? story?.title ?? '';
  const category = fix.category ?? story?.category ?? 'other';
  const cover = fix.coverImage ?? story?.coverImage ?? null;
  const blocked = needsStoryInfo(title, category);
  const warnings = (story?.contentWarnings ?? [])
    .map(id => (CONTENT_WARNING_KEYS[id] ? t(CONTENT_WARNING_KEYS[id]) : id))
    .join(', ');

  return (
    <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={styles.body}>
      <PublishImprint c={c} storyTitle={title.trim() || story?.title || ''} cover={cover} category={category} />
      <PublishTabs schedule={s.schedule} />
      {ask.title || ask.category || ask.cover ? (
        <PublishStoryInfoFields
          ask={ask}
          title={title}
          category={category}
          cover={cover}
          onChange={s.editFix}
          onPickCover={onPickCover}
        />
      ) : null}
      <PublishAudienceRow audience={audience} firstPublish={s.firstPublish} />
      <ListRow
        icon="alert-circle-outline"
        title={t('studio.publishSheet.warningTitle')}
        subtitle={warnings || t('studio.publishSheet.warningNone')}
        divider={false}
        onPress={onEditInfo}
      />
      <Text variant="caption" tone="textSecondary">
        {t(blocked ? 'studio.publishSheet.infoRequired'
          : s.schedule.planned ? 'studio.scheduleMenu.publishNowHint' : 'studio.publishSheet.note')}
      </Text>
      <Button
        label={t('studio.publishSheet.publishNow')}
        disabled={blocked}
        loading={c.publishing}
        onPress={s.confirm}
      />
      <Button label={t('common.cancel')} variant="ghost" disabled={c.publishing} onPress={s.close} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: Spacing.screenX, paddingTop: Spacing.xs, gap: Spacing.md },
});
