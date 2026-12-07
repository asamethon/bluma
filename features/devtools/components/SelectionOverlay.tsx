import { Text } from '@/components/ui';
import { Radius, useTheme } from '@/constants/theme';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { OVERLAY_ACTIONS, type SelectionTest } from '../hooks/useSelectionTest';

const MENU_HEIGHT = 40;
const GAP = 8;
const MENU_WIDTH = 270;

/**
 * Tasarımdaki ters renkli yüzen seçim menüsü (deneme). Seçimin pencere
 * dikdörtgenine göre üstte, yer yoksa altta durur. Ekranın kök katmanında çizilir.
 */
export function SelectionOverlay({ selection }: { selection: SelectionTest }) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const rootRef = useRef<View>(null);
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  const rect = selection.overlaySelection?.rect;

  const measure = () => rootRef.current?.measureInWindow((x, y) => setOrigin({ x, y }));

  let position = null;
  if (rect) {
    const above = rect.y - origin.y - MENU_HEIGHT - GAP;
    const top = above > 60 ? above : rect.y - origin.y + rect.height + GAP;
    const center = rect.x - origin.x + rect.width / 2;
    const left = Math.min(Math.max(center - MENU_WIDTH / 2, 12), width - MENU_WIDTH - 12);
    position = { top, left };
  }

  return (
    <View ref={rootRef} onLayout={measure} pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {position ? (
        <View style={[styles.menu, position, { backgroundColor: colors.text }]}>
          {OVERLAY_ACTIONS.map(action => (
            <Pressable key={action.key} onPress={() => selection.runOverlayAction(action.key)} style={styles.item} hitSlop={4}>
              <Text variant="label" style={{ color: colors.background }}>{action.title}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  menu: {
    position: 'absolute', height: MENU_HEIGHT, width: MENU_WIDTH, borderRadius: Radius.md,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 6,
  },
  item: { paddingHorizontal: 6, height: MENU_HEIGHT, justifyContent: 'center' },
});
