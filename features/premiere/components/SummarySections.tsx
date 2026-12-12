import { Avatar, Text } from '@/components/ui';
import { Fonts, Radius, Spacing, alpha, useTheme } from '@/constants/theme';
import { useChapterPoll } from '@/features/story/hooks/useChapterPoll';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import type { PremiereMoment, PremiereSummary } from '../types';

/** En çok konuşulan an: serif alıntı + "23 paragraf yorumu · sohbette 41 kez anıldı". */
export function SummaryMoment({ moment }: { moment: PremiereMoment['top'] }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  if (!moment) return null;
  const meta = [
    moment.paragraphComments ? t('premiere.summary.paragraphComments', { count: moment.paragraphComments }) : null,
    moment.chatMentions ? t('premiere.summary.chatMentions', { count: moment.chatMentions }) : null,
  ].filter(Boolean).join(' · ');
  return (
    <View style={styles.section}>
      <Text variant="subheading">{t('premiere.summary.moment')}</Text>
      <View style={[styles.quote, { backgroundColor: colors.surfaceVariant }]}>
        <Text style={[styles.quoteText, { color: colors.text }]} numberOfLines={6}>{moment.text}</Text>
        {meta ? <Text variant="caption" tone="textSecondary">{meta}</Text> : null}
      </View>
    </View>
  );
}

/** Anket (mevcut uç): seçenek çubukları ve toplam oy; anket yoksa çizilmez. */
export function SummaryPoll({ storyId, chapterId }: { storyId: string; chapterId: string }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { poll } = useChapterPoll({ storyId, chapterId, chapterKey: chapterId, hasPoll: true, demo: false });
  if (!poll || !poll.options.length) return null;
  const total = poll.totalVotes;
  return (
    <View style={styles.section}>
      <View style={styles.row}>
        <Text variant="subheading" style={styles.flex}>{t('premiere.summary.poll')}</Text>
        <Text variant="label" color={colors.primary}>{t('premiere.summary.votes', { count: total })}</Text>
      </View>
      {poll.options.map((option, index) => {
        const share = total ? Math.round(((option.votes ?? 0) / total) * 100) : 0;
        return (
          <View key={`${index}-${option.label}`} style={[styles.option, { backgroundColor: colors.surfaceVariant }]}>
            <View style={[styles.fill, { width: `${share}%`, backgroundColor: alpha(colors.primary, 0.18) }]} />
            <Text variant="label" style={styles.flex} numberOfLines={1}>{option.label}</Text>
            <Text variant="label">%{share}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** İlk okurlar: 5 avatar + "50 kişi 'İlk okurlardan' rozetini aldı". */
export function SummaryFirstReaders({ firstReaders }: { firstReaders: PremiereSummary['firstReaders'] }) {
  const { t } = useTranslation();
  if (!firstReaders.count) return null;
  return (
    <View style={styles.section}>
      <Text variant="subheading">{t('premiere.summary.firstReaders')}</Text>
      <View style={styles.row}>
        <View style={styles.avatars}>
          {firstReaders.users.map((user, index) => (
            <Avatar
              key={user.id}
              uri={user.profileImage ?? undefined}
              name={user.displayName || user.username || ''}
              size={28}
              shape="circle"
              style={index ? styles.overlap : undefined}
            />
          ))}
        </View>
        <Text variant="caption" tone="textSecondary" style={styles.flex}>
          {t('premiere.summary.firstReadersCount', { count: firstReaders.count })}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  flex: { flex: 1 },
  quote: { padding: Spacing.lg, borderRadius: Radius.md, gap: Spacing.sm },
  quoteText: { fontFamily: Fonts.serifItalic, fontSize: 16, lineHeight: 25 },
  option: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, height: 40, paddingHorizontal: Spacing.md,
    borderRadius: Radius.sm, overflow: 'hidden',
  },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  avatars: { flexDirection: 'row' },
  overlap: { marginLeft: -8 },
});
