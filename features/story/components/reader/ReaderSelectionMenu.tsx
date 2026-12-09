import { Text } from '@/components/ui';
import { Radius } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useReaderSelectionActions } from '../../hooks/useReaderSelectionActions';
import type { ParagraphTarget } from '../../utils/paragraphComments';
import type { ReaderColors } from './types';

const MENU_HEIGHT = 40;
const GAP = 8;
const EDGE = 12;
/** Seçimin üstünde bundan az yer varsa menü altına geçer (üst çubuk ve çentik). */
const TOP_ROOM = 60;

type Props = {
  storyId: string;
  storyTitle: string;
  chapterId: string | null;
  chapterIndex: number;
  colors: ReaderColors;
  onComment: (target: ParagraphTarget) => void;
};

/**
 * Tasarımdaki ters renkli yüzen seçim menüsü (v4 3.11): sistem menüsünün yerine,
 * seçimin üstünde (yer yoksa altında) durur. Ekranın kök katmanında çizilir;
 * seçim pencere koordinatında geldiği için kökün konumu düşülür.
 */
export function ReaderSelectionMenu({ storyId, storyTitle, chapterId, chapterIndex, colors, onComment }: Props) {
  const { width } = useWindowDimensions();
  const selection = useAppSelector(state => state.readerSelection.active);
  const hidden = useAppSelector(state => state.readerSelection.menuHidden);
  const actions = useReaderSelectionActions({ storyId, storyTitle, chapterId, chapterIndex, onComment });
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  const [menuWidth, setMenuWidth] = useState(0);
  const root = useRef<View>(null);

  // Başka bölümden/hikâyeden kalmış seçim (ekran kapandı, bölüm değişti) çizilmez.
  const current = selection && selection.storyId === storyId && selection.chapterIndex === chapterIndex;
  const rect = current && !hidden ? selection.rect : null;

  let position = null;
  if (rect) {
    const above = rect.y - origin.y - MENU_HEIGHT - GAP;
    const top = above > TOP_ROOM ? above : rect.y - origin.y + rect.height + GAP;
    const center = rect.x - origin.x + rect.width / 2;
    const left = Math.min(Math.max(center - menuWidth / 2, EDGE), width - menuWidth - EDGE);
    position = { top, left, opacity: menuWidth ? 1 : 0 };
  }

  return (
    <View
      ref={root}
      onLayout={() => root.current?.measureInWindow((x, y) => setOrigin({ x, y }))}
      pointerEvents="box-none"
      style={StyleSheet.absoluteFill}
    >
      {position && selection ? (
        <View
          accessibilityRole="menu"
          onLayout={event => setMenuWidth(event.nativeEvent.layout.width)}
          style={[styles.menu, position, { backgroundColor: colors.text }]}
        >
          {actions.actionsFor(selection).map(action => (
            <Pressable
              key={action.key}
              accessibilityRole="menuitem"
              onPress={() => actions.run(action.key, selection)}
              style={({ pressed }) => [styles.item, { opacity: pressed ? 0.6 : 1 }]}
              hitSlop={4}
            >
              <Text variant="label" color={colors.background}>{action.title}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  menu: {
    position: 'absolute', height: MENU_HEIGHT, borderRadius: Radius.md,
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6,
  },
  item: { paddingHorizontal: 10, height: MENU_HEIGHT, justifyContent: 'center' },
});
