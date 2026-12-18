import { Text } from '@/components/ui';
import { MenuButton, type MenuItem } from '@/components/ui/MenuButton';
import { Motion, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

type ActionsProps = { reply?: boolean; menu: MenuItem[]; onReply: () => void };

/** Metnin altındaki sade aksiyon satırı: "Yanıtla" ve "⋯" (Sil / Şikâyet et). */
export function CommentActions({ reply, menu, onReply }: ActionsProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  return (
    <View style={[styles.actions, reply && styles.actionsReply]}>
      <Pressable
        accessibilityRole="button"
        hitSlop={10}
        onPress={onReply}
        style={({ pressed }) => pressed && { opacity: Motion.pressOpacity }}
      >
        <Text variant={reply ? 'labelSm' : 'caption'} color={colors.textSecondary}>{t('commentsScreen.reply')}</Text>
      </Pressable>
      {menu.length ? (
        <MenuButton
          items={menu}
          size={reply ? 22 : 26}
          iconSize={reply ? 14 : 16}
          color={colors.textSecondary}
          glass={false}
          accessibilityLabel={t('reader.paragraphSheet.more')}
          dismissKeyboardOnOpen
        />
      ) : null}
    </View>
  );
}

type LikeProps = { liked: boolean; count: number; reply?: boolean; onPress: () => void };

/** Satırın sağındaki beğeni: kalp + sayı; beğenilmişse dolu ve birincil renkte. */
export function CommentLike({ liked, count, reply, onPress }: LikeProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const tint = liked ? colors.primary : colors.textSecondary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: liked }}
      accessibilityLabel={t('reader.paragraphSheet.like', { count })}
      hitSlop={10}
      onPress={onPress}
      style={({ pressed }) => [styles.like, pressed && { opacity: Motion.pressOpacity }]}
    >
      <Ionicons name={liked ? 'heart' : 'heart-outline'} size={reply ? 14 : 16} color={tint} />
      {count > 0 ? <Text variant="labelSm" color={tint}>{count}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 28, marginTop: 2 },
  actionsReply: { minHeight: 24, gap: 12 },
  like: { alignItems: 'center', minWidth: 28, paddingTop: 4, gap: 1 },
});
