import { Avatar, IconButton, Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { useKeyboardLift } from '@/features/story/hooks/useKeyboardLift';
import { useTranslation } from 'react-i18next';
import { StyleSheet, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { MAX_MESSAGE, usePremiereComposer } from '../hooks/usePremiereComposer';

type Props = { chapterId: string; isAuthor: boolean; notice: string | null };

/**
 * Oda açıkken alttaki yazma alanı. Üstünde sabit, açık uyarı (karar §12-4):
 * "Sohbet bitince mesajlar bölümün yorumlarına taşınır." Klavye: useKeyboardLift
 * (alt güvenli alan boşluğunu `pad` verir).
 */
export function RoomComposer({ chapterId, isAuthor, notice }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const keyboard = useKeyboardLift();
  const composer = usePremiereComposer(chapterId, isAuthor);

  return (
    <Animated.View style={[styles.root, { borderTopColor: colors.divider, backgroundColor: colors.background }, keyboard.pad]}>
      {notice ? (
        <Text variant="caption" tone="textSecondary" style={styles.notice}>{t(notice)}</Text>
      ) : null}
      <View style={styles.row}>
        <Avatar uri={composer.avatar.uri ?? undefined} name={composer.avatar.name} size={30} shape="circle" />
        <TextInput
          testID="premiere-input"
          value={composer.text}
          onChangeText={composer.setText}
          placeholder={t('premiere.room.placeholder')}
          placeholderTextColor={colors.textLight}
          multiline
          maxLength={MAX_MESSAGE + 20}
          style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }]}
        />
        <IconButton
          icon="arrow-up"
          variant={composer.ready ? 'soft' : 'sunk'}
          size={40}
          disabled={!composer.ready}
          onPress={() => void composer.send()}
          accessibilityLabel={t('premiere.room.send')}
        />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, gap: Spacing.sm },
  notice: { textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.sm },
  input: {
    flex: 1, minHeight: 40, maxHeight: 120, borderWidth: StyleSheet.hairlineWidth, borderRadius: Radius.xl,
    paddingHorizontal: Spacing.lg, paddingTop: 10, paddingBottom: 10, fontSize: 15, lineHeight: 20,
  },
});
