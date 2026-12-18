import { Text } from '@/components/ui';
import { Motion, useTheme } from '@/constants/theme';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { CommentLayout } from './commentLayout';

type Props = {
  hidden: number;
  expanded: boolean;
  onPress: () => void;
  /** Uygulama teması dışında bir palette (okuyucu) çizilirken. */
  color?: string;
  /** Satırın kendi yatay boşluğu (paragraf sayfası liste kenar boşluğu vermez). */
  inset?: number;
};

/** Katlı thread'in altında "N yanıtı gör"; açıkken "Yanıtları gizle". */
export function RepliesToggle({ hidden, expanded, onPress, color, inset = 0 }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const tint = color ?? colors.textSecondary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.row, { paddingLeft: inset + CommentLayout.replyIndent }, pressed && { opacity: Motion.pressOpacity }]}
    >
      <View style={[styles.rule, { backgroundColor: tint }]} />
      <Text variant="labelSm" color={tint}>
        {expanded ? t('commentsScreen.hideReplies') : t('commentsScreen.viewReplies', { count: hidden })}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 2, paddingBottom: 10, alignSelf: 'flex-start' },
  rule: { width: 24, height: StyleSheet.hairlineWidth * 2, opacity: 0.5 },
});
