import { Button, MenuButton, Text, type MenuItem } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { shortTimeAgo } from '@/utils/time';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import type { Question } from '../types';
import { AskerAvatar } from './AskerAvatar';

export type RowAction = 'answer' | 'delete' | 'report' | 'block' | 'open' | 'share';
type Props = { id: string; onAction: (action: RowAction, question: Question) => void };

/**
 * Gelen soru (#54): anonimde "?" ve "Anonim okur". Yanıt bekleyende Yanıtla ·
 * Sil, yanıtlananda Gönderiyi aç · Paylaş; taşmada Şikâyet et (adlıysa Engelle).
 */
export const QuestionInboxRow = memo(function QuestionInboxRow({ id, onAction }: Props) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  const question = useAppSelector(state => state.questions.items[id]);
  if (!question) return null;
  const name = question.asker ? question.asker.displayName || `@${question.asker.username ?? ''}` : t('questions.inbox.anonymous');
  const pending = question.status === 'pending';
  const menu: MenuItem[] = [
    { id: 'report', label: t('questions.inbox.report'), symbol: 'flag', onPress: () => onAction('report', question) },
    ...(question.asker && !question.anonymous ? [{
      id: 'block', label: t('questions.inbox.block'), symbol: 'nosign', destructive: true,
      onPress: () => onAction('block', question),
    }] : []),
  ];

  return (
    <View style={[styles.root, { borderBottomColor: colors.divider, borderBottomWidth: borders.hair }]}>
      <AskerAvatar asker={question.anonymous ? null : question.asker} />
      <View style={styles.main}>
        <Text variant="caption" tone="textSecondary" numberOfLines={1}>
          <Text variant="label">{name}</Text>{` · ${shortTimeAgo(question.createdAt)}`}
        </Text>
        <Text variant="bodyStrong" style={styles.body}>{question.body}</Text>
        <View style={styles.actions}>
          {pending ? (
            <>
              <Button label={t('questions.inbox.answer')} size="sm" onPress={() => onAction('answer', question)} />
              <Button label={t('questions.inbox.delete')} size="sm" variant="ghost" onPress={() => onAction('delete', question)} />
            </>
          ) : (
            <>
              <Button label={t('questions.inbox.share')} size="sm" icon="share-outline" onPress={() => onAction('share', question)} />
              <Button label={t('questions.inbox.open')} size="sm" variant="ghost" onPress={() => onAction('open', question)} />
            </>
          )}
          <View style={styles.spacer} />
          <MenuButton items={menu} size={32} iconSize={18} glass={false} accessibilityLabel={t('common.more')} />
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  root: { flexDirection: 'row', gap: Spacing.md, paddingHorizontal: Spacing.screenX, paddingVertical: Spacing.lg },
  main: { flex: 1, minWidth: 0 },
  body: { marginTop: 2 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: Spacing.md },
  spacer: { flex: 1 },
});
