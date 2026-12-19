import { IconButton } from '@/components/ui';
import { StoryCover } from '@/components/ui/story-card/StoryCover';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { storyInfoFormStyles as styles } from '@/features/story/styles/storyInfoFormStyles';
import type { StoryCategory } from '@/types';
import { View } from 'react-native';

type Props = { coverImage: string | null; category: StoryCategory; onPick: () => void };

/** Kapak önizlemesi ve kapak seçme düğmesi. */
export function StoryCoverPicker({ coverImage, category, onPick }: Props) {
  const { colors } = useTheme();

  return (
    <View style={{ alignItems: 'center', paddingTop: Spacing.sm }}>
      <View style={styles.coverWrap}>
        <StoryCover
          story={{ id: 'draft', coverImage, category, isCompleted: false, chaptersCount: 0 }}
          radius={Radius.lg}
          showChapterBadge={false}
          style={styles.cover}
        />
        <IconButton
          icon="camera-outline"
          variant="bloom"
          size={34}
          color="#fff"
          onPress={onPick}
          
          style={[styles.coverBtn, { backgroundColor: colors.primary, borderColor: colors.background }]}
        />
      </View>
    </View>
  );
}
