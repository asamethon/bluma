import { Text } from '@/components/ui';
import { Motion, Radius, Spacing, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { MAX_BODY, type Tool } from '../../utils/composeDraft';
import { CountRing } from './CountRing';

const ICONS: Record<Exclude<Tool, 'gif'>, keyof typeof Ionicons.glyphMap> = {
  image: 'image-outline',
  story: 'book-outline',
  song: 'musical-notes-outline',
  poll: 'reorder-three-outline',
  chapter: 'link-outline',
};

function ToolButton({ tool, enabled, onPress }: { tool: Tool; enabled: boolean; onPress: (tool: Tool) => void }) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  const color = enabled ? colors.primary : colors.textLight;
  return (
    <Pressable
      onPress={() => onPress(tool)}
      disabled={!enabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={t(`feed.compose.tools.${tool}`)}
      accessibilityState={{ disabled: !enabled }}
      style={({ pressed }) => [styles.tool, { opacity: pressed ? Motion.pressOpacity : 1 }]}
    >
      {tool === 'gif' ? (
        <View style={[styles.gif, { borderColor: color, borderWidth: borders.thin * 1.5 }]}>
          <Text variant="labelSm" color={color} style={styles.gifText}>GIF</Text>
        </View>
      ) : (
        <Ionicons name={ICONS[tool]} size={24} color={color} />
      )}
    </Pressable>
  );
}

/** Klavyenin üstündeki şerit: ek araçları ve "N/500" sayacı. */
export function ComposeToolbar({ tools, isEnabled, onTool, length }: {
  tools: Tool[]; isEnabled: (tool: Tool) => boolean; onTool: (tool: Tool) => void; length: number;
}) {
  const { colors, borders } = useTheme();
  const over = length > MAX_BODY;
  return (
    <View style={[styles.root, { backgroundColor: colors.surface, borderTopColor: colors.border, borderTopWidth: borders.hair }]}>
      {tools.map(tool => <ToolButton key={tool} tool={tool} enabled={isEnabled(tool)} onPress={onTool} />)}
      <View style={styles.counter}>
        <Text variant="label" color={over ? colors.error : colors.textSecondary}>{`${length}/${MAX_BODY}`}</Text>
        <CountRing ratio={length / MAX_BODY} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', height: 52, paddingHorizontal: Spacing.md },
  tool: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  gif: { paddingHorizontal: 3, borderRadius: Radius.xs, height: 18, justifyContent: 'center' },
  gifText: { fontSize: 10, lineHeight: 13 },
  counter: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
});
