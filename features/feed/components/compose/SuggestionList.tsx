import { Avatar, Text } from '@/components/ui';
import { Motion, Radius, Spacing, alpha, useTheme } from '@/constants/theme';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import type { TextSuggestion } from '../../hooks/useTextSuggestions';
import { avatarTint } from '../../utils/feedFormat';

/**
 * SuggestionPopover (Bileşenler): #etiket ve @kişi önerisi, ListRow dilinde
 * hairline ayraçlı satırlar. Yazma alanıyla klavye arasında durur.
 */
export function SuggestionList({ items, onPick }: { items: TextSuggestion[]; onPick: (item: TextSuggestion) => void }) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  if (!items.length) return null;
  return (
    <View
      accessibilityRole="list"
      style={[styles.root, { backgroundColor: colors.background, borderTopColor: colors.border, borderTopWidth: borders.hair }]}
    >
      {items.map((item, index) => (
        <Pressable
          key={item.key}
          onPress={() => onPick(item)}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.row,
            index > 0 && { borderTopColor: colors.divider, borderTopWidth: borders.hair },
            { opacity: pressed ? Motion.pressOpacity : 1 },
          ]}
        >
          {item.kind === 'mention' ? (
            <>
              <Avatar uri={item.user.profileImage ?? undefined} name={item.user.displayName} size={32} tint={avatarTint(item.user.id)} />
              <View style={styles.copy}>
                <Text variant="bodyStrong" numberOfLines={1}>{item.user.displayName}</Text>
                <Text variant="caption" tone="textSecondary" numberOfLines={1}>@{item.user.username}</Text>
              </View>
            </>
          ) : (
            <>
              <View style={[styles.glyph, { backgroundColor: alpha(colors.primary, 0.11) }]}>
                <Text variant="bodyStrong" color={colors.primary}>#</Text>
              </View>
              <View style={styles.copy}>
                <Text variant="bodyStrong" numberOfLines={1}>#{item.tag}</Text>
                <Text variant="caption" tone="textSecondary">{t('feed.compose.tagPosts', { count: item.posts })}</Text>
              </View>
            </>
          )}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: Spacing.screenX },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 52, paddingVertical: Spacing.sm },
  copy: { flex: 1, minWidth: 0 },
  glyph: { width: 32, height: 32, borderRadius: Radius.sm, alignItems: 'center', justifyContent: 'center' },
});
