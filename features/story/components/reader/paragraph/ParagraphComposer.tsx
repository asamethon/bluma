import { Text } from '@/components/ui';
import { Motion, Radius, Spacing, useTheme } from '@/constants/theme';
import type { Comment } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import type { ReaderColors } from '../types';

const MAX_LENGTH = 1000;

type Props = {
  colors: ReaderColors;
  draft: string;
  replyTo: Comment | null;
  submitting: boolean;
  /** Misafirde alan yerine dokunulabilir yer tutucu: giriş kapısını açar. */
  guest: boolean;
  onFocusGuest: () => void;
  onChange: (value: string) => void;
  onCancelReply: () => void;
  onSubmit: () => void;
};

/** Sayfanın altındaki yazma çubuğu; yanıt modunda üstünde "… adlı kişiye yanıt" şeridi. */
export function ParagraphComposer(props: Props) {
  const { colors } = props;
  const { fonts } = useTheme();
  const { t } = useTranslation();
  const replyName = props.replyTo
    ? props.replyTo.user.displayName || props.replyTo.user.username || t('common.anonymous')
    : null;
  const canSend = !!props.draft.trim() && !props.submitting;

  return (
    <View style={[styles.wrap, { borderTopColor: colors.border, backgroundColor: colors.surface }]}>
      {replyName ? (
        <View style={styles.replying}>
          <Text variant="caption" color={colors.textSecondary} numberOfLines={1} style={styles.flex}>
            {t('reader.paragraphSheet.replyingTo', { name: replyName })}
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.cancel')} hitSlop={10} onPress={props.onCancelReply}>
            <Ionicons name="close" size={16} color={colors.textSecondary} />
          </Pressable>
        </View>
      ) : null}
      <View style={styles.row}>
        {props.guest ? (
          <Pressable accessibilityRole="button" onPress={props.onFocusGuest} style={[styles.input, { borderColor: colors.border }]}>
            <Text variant="body" color={colors.textSecondary}>{t('reader.paragraphSheet.placeholder')}</Text>
          </Pressable>
        ) : (
          <TextInput
            value={props.draft}
            onChangeText={props.onChange}
            placeholder={t(replyName ? 'reader.paragraphSheet.replyPlaceholder' : 'reader.paragraphSheet.placeholder')}
            placeholderTextColor={colors.textSecondary}
            multiline
            maxLength={MAX_LENGTH}
            style={[styles.input, { borderColor: colors.border, color: colors.text, fontFamily: fonts.sansRegular }]}
          />
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('reader.paragraphSheet.send')}
          accessibilityState={{ disabled: !canSend }}
          disabled={!canSend}
          onPress={props.onSubmit}
          style={({ pressed }) => [
            styles.send,
            { backgroundColor: canSend ? colors.accent : colors.surfaceVariant },
            pressed && { opacity: Motion.pressOpacity },
          ]}
        >
          {props.submitting
            ? <ActivityIndicator size="small" color={colors.onAccent} />
            : <Ionicons name="arrow-up" size={18} color={canSend ? colors.onAccent : colors.textSecondary} />}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: Spacing.screenX, paddingTop: 10 },
  replying: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingBottom: Spacing.sm },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingTop: 11,
    paddingBottom: 11,
    fontSize: 15,
    lineHeight: 21,
  },
  send: { width: 44, height: 44, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
});
