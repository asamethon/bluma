import { Button, Sheet, Text, useSheetAction } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { CardStage } from '@/features/sharecards/components/CardStage';
import { useShareCard } from '@/features/sharecards/hooks/useShareCard';
import type { ReaderColors } from '@/features/story/components/reader/types';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { firstReaderAwarded } from '@/store/slices/premiereSlice';
import type { Story } from '@/types';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { trackFirstReaderShare } from '../services/premiereEvents';
import { premiereRoomHref } from '../utils/routes';

type Props = { story: Story; chapterId: string; chapterNumber: number; chapterTitle: string | null;
  startsAt: number; colors: ReaderColors };

/** "Cuma 21:00": kartın prömiyer satırı. */
function premiereWhen(startsAt: number, language: string) {
  const date = new Date(startsAt);
  const day = date.toLocaleDateString(language, { weekday: 'long' });
  return `${day.charAt(0).toLocaleUpperCase(language)}${day.slice(1)} ${date.toLocaleTimeString(language, { hour: '2-digit', minute: '2-digit' })}`;
}

/**
 * İlk okurlardan (Ilk-Okurlar): prömiyerde bölümü bitiren ilk 50'ye bölüm sonunda
 * küçük alt sayfa, okuyucu paletinde. Kart önizlemesi, Instagram'da paylaş,
 * Sohbete katıl. Konfeti yok.
 */
export function FirstReadersSheet({ story, chapterId, chapterNumber, chapterTitle, startsAt, colors }: Props) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const rank = useAppSelector(state => (state.premiere.firstReader?.chapterId === chapterId ? state.premiere.firstReader.rank : null));
  const close = () => dispatch(firstReaderAwarded(null));
  const after = useSheetAction(close);
  const spec = useMemo(() => (rank ? {
    kind: 'firstReaders' as const,
    story: { id: story.id, title: story.title, ...(story.coverImage ? { coverImage: story.coverImage } : {}) },
    rank,
    chapter: chapterNumber,
    premiere: premiereWhen(startsAt, i18n.language),
  } : null), [chapterNumber, i18n.language, rank, startsAt, story.coverImage, story.id, story.title]);
  const card = useShareCard(spec);
  const palette = { surface: colors.surface, text: colors.text, textSecondary: colors.textSecondary, border: colors.border };

  const share = () => {
    trackFirstReaderShare('share');
    void card.run('instagramStory');
  };
  const join = () => {
    trackFirstReaderShare('join_chat');
    after.schedule(() => router.push(premiereRoomHref(chapterId, {
      storyId: story.id, storyTitle: story.title, chapterNumber, chapterTitle,
    }, 'chapter_end')));
  };

  return (
    <Sheet visible={!!spec} onClose={close} onClosed={after.run} palette={palette}>
      {spec ? (
        <View style={styles.body}>
          <View style={styles.top}>
            <View style={styles.card}><CardStage spec={spec} format="story" cardRef={card.cardRef} maxWidthRatio={1} /></View>
            <View style={styles.copy}>
              <Text variant="overline" color={colors.accent}>{t('premiere.firstReader.badge')}</Text>
              <Text variant="titleSm" color={colors.text}>{t('premiere.firstReader.title')}</Text>
              <Text variant="body" color={colors.textSecondary}>
                {t('premiere.firstReader.body', { chapter: chapterNumber, rank: spec.rank })}
              </Text>
            </View>
          </View>
          <Button
            label={t('premiere.firstReader.share')}
            icon="share-outline"
            loading={card.busy !== null}
            onPress={share}
            fullWidth
            palette={{ bg: colors.accent, fg: colors.onAccent }}
          />
          <Button
            label={t('reader.premiere.join')}
            icon="chatbubbles-outline"
            variant="outline"
            onPress={join}
            fullWidth
            palette={{ fg: colors.text, border: colors.border }}
          />
        </View>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: Spacing.screenX, paddingBottom: Spacing.lg, gap: Spacing.md },
  top: { flexDirection: 'row', gap: Spacing.lg, alignItems: 'center', marginBottom: Spacing.sm },
  card: { width: 104, height: 185 },
  copy: { flex: 1, gap: Spacing.xs },
});
