import { Avatar, Text } from '@/components/ui';
import { Radius, Spacing, Typography, useTheme } from '@/constants/theme';
import { useGuestGate } from '@/contexts/GuestContext';
import { useAppSelector } from '@/store/hooks';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useInlineReply } from '../../hooks/useInlineReply';
import { useTextSuggestions } from '../../hooks/useTextSuggestions';
import { SuggestionList } from '../compose/SuggestionList';
import { MAX_BODY } from '../../utils/composeDraft';
import { avatarTint } from '../../utils/feedFormat';

/** Alttaki yanıt çubuğu: bağlı bölüm notu + satır içi "Yanıtını yaz…" (misafirde giriş ister). */
export function ReplyBar({ postId }: { postId: string }) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  const { requireAuth } = useGuestGate();
  const isGuest = useAppSelector(s => s.auth.isGuest);
  const userId = useAppSelector(s => s.auth.user?.id ?? '');
  const name = useAppSelector(s => s.auth.user?.displayName ?? '');
  const photo = useAppSelector(s => s.auth.user?.profileImage ?? undefined);
  const canReply = useAppSelector(s => !!s.feed.posts[postId]?.canReply);
  const link = useAppSelector(s => s.feed.posts[postId]?.chapterLink);
  const reply = useInlineReply(postId);
  const suggest = useTextSuggestions(reply.text, reply.setText);
  if (!isGuest && !canReply) {
    return (
      <View style={[styles.root, { borderTopColor: colors.border, borderTopWidth: borders.hair }]}>
        <Text variant="caption" tone="textSecondary" style={styles.closed}>{t('feed.detail.repliesClosed')}</Text>
      </View>
    );
  }
  const guest = () => requireAuth('feed');

  return (
    <View style={[styles.root, { borderTopColor: colors.border, borderTopWidth: borders.hair }]}>
      {suggest.suggestions.length ? (
        <View style={styles.suggestions}><SuggestionList items={suggest.suggestions} onPick={suggest.pick} /></View>
      ) : null}
      {link?.chapterNumber ? (
        <View style={styles.note}>
          <Ionicons name="book-outline" size={14} color={colors.textSecondary} />
          <Text variant="caption" tone="textSecondary" numberOfLines={1} style={styles.noteText}>
            {t('feed.detail.replyLinked', { link: t('feed.chapterLink', { story: link.storyTitle ?? '', number: link.chapterNumber }) })}
          </Text>
        </View>
      ) : null}
      <View style={styles.row}>
        <Avatar uri={photo} name={name} size={32} tint={userId ? avatarTint(userId) : undefined} />
        {isGuest ? (
          <Pressable onPress={guest} accessibilityRole="button" style={[styles.field, { borderColor: colors.borderStrong, borderWidth: borders.thin }]}>
            <Text variant="body" tone="textLight">{t('feed.compose.replyPlaceholder')}</Text>
          </Pressable>
        ) : (
          <TextInput
            value={reply.text}
            onChangeText={reply.setText}
            onSelectionChange={suggest.onSelectionChange}
            selection={suggest.selection}
            placeholder={t('feed.compose.replyPlaceholder')}
            placeholderTextColor={colors.textLight}
            maxLength={MAX_BODY + 50}
            multiline
            style={[styles.field, styles.input, { borderColor: colors.borderStrong, borderWidth: borders.thin, color: colors.text }]}
          />
        )}
        <Pressable
          onPress={isGuest ? guest : reply.send}
          disabled={!isGuest && !reply.ready}
          accessibilityRole="button"
          accessibilityLabel={t('feed.detail.send')}
          style={[styles.send, { backgroundColor: reply.ready ? colors.primary : colors.primarySoft }]}
        >
          {reply.sending ? <ActivityIndicator color={colors.onPrimary} /> : (
            <Ionicons name="arrow-up" size={20} color={reply.ready ? colors.onPrimary : colors.textSecondary} />
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: Spacing.screenX, paddingTop: Spacing.md, paddingBottom: Spacing.sm },
  note: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: Spacing.md },
  noteText: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.md },
  field: { flex: 1, minHeight: 44, borderRadius: 22, paddingHorizontal: Spacing.lg, justifyContent: 'center' },
  input: { maxHeight: 120, paddingTop: 11, paddingBottom: 11, fontFamily: Typography.body.fontFamily, fontSize: 15, lineHeight: 21 },
  send: { width: 44, height: 44, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  closed: { textAlign: 'center', paddingBottom: Spacing.sm },
  // Liste kendi yatay boşluğunu taşır; çubuğun iç boşluğunu taşmasın diye geri alınır.
  suggestions: { marginHorizontal: -Spacing.screenX, marginTop: -Spacing.md, marginBottom: Spacing.sm },
});
