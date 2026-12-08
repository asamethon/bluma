import { Text } from '@/components/ui';
import { Motion, Radius, Spacing, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ICON_PREVIEWS } from '../previews';

type Props = {
  id: string;
  label: string;
  selected: boolean;
  onSelect: (id: string) => void;
};

/** Seçicide tek ikon: önizleme, ad ve seçim işareti. */
export const AppIconTile = memo(function AppIconTile({ id, label, selected, onSelect }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      onPress={() => onSelect(id)}
      style={({ pressed }) => [
        styles.tile,
        { borderColor: selected ? colors.primary : colors.border, opacity: pressed ? Motion.pressOpacity : 1 },
      ]}
    >
      <Image source={ICON_PREVIEWS[id]} style={styles.preview} contentFit="cover" />
      <View style={styles.row}>
        <Text variant="bodyStrong" tone={selected ? 'primary' : 'text'} numberOfLines={1} style={styles.label}>{label}</Text>
        <Ionicons
          name={selected ? 'checkmark-circle' : 'ellipse-outline'}
          size={20}
          color={selected ? colors.primary : colors.borderStrong}
        />
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  tile: {
    flex: 1, padding: Spacing.md, gap: Spacing.md, alignItems: 'center',
    borderRadius: Radius.lg, borderWidth: StyleSheet.hairlineWidth,
  },
  preview: { width: 76, height: 76, borderRadius: 17 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, alignSelf: 'stretch', justifyContent: 'center' },
  label: { flexShrink: 1 },
});
