import { Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { ScrollView, StyleSheet } from 'react-native';
import type { ComposerModel } from '../../../hooks/useComposer';
import { ScheduleForm } from '../schedule/ScheduleForm';
import { PublishImprint } from './PublishImprint';
import { PublishTabs } from './PublishTabs';

/** PublishSheet › Planla. Planlanamayan bölümde çipler yerine tek satır açıklama. */
export function PublishScheduleTab({ c }: { c: ComposerModel }) {
  const schedule = c.publishSheet.schedule;
  const story = c.story;
  return (
    <ScrollView contentContainerStyle={styles.body}>
      <PublishImprint c={c} storyTitle={story?.title ?? ''} cover={story?.coverImage} category={story?.category} />
      <PublishTabs schedule={schedule} />
      {schedule.blockerText ? (
        <Text variant="body" tone="textSecondary">{schedule.blockerText}</Text>
      ) : (
        <ScheduleForm choice={schedule.choice} busy={schedule.busy} onConfirm={() => void schedule.confirm()} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: Spacing.screenX, paddingTop: Spacing.xs, gap: Spacing.md },
});
