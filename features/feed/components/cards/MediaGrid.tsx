import { Text } from '@/components/ui';
import { alpha, Radius, useTheme } from '@/constants/theme';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import type { Post } from '../../types';
import { singleMediaRatio } from '../../utils/feedFormat';

const GAP = 3;

/** 1-4 görsel ya da tek GIF. Tek görsel kendi oranında, fazlası ızgarada. */
export function MediaGrid({ media }: { media: NonNullable<Post['media']> }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const items = media.items.slice(0, 4);
  const tile = (index: number, style?: object) => {
    const item = items[index];
    return (
      <Image
        key={item.url}
        source={{ uri: item.url }}
        style={[styles.fill, { backgroundColor: colors.surfaceVariant }, style]}
        contentFit="cover"
        cachePolicy="memory-disk"
        accessibilityLabel={item.alt ?? undefined}
        autoplay={media.kind === 'gif'}
      />
    );
  };

  let body;
  if (items.length === 1) body = tile(0, { aspectRatio: singleMediaRatio(items[0]) });
  else if (items.length === 3) {
    body = (
      <View style={[styles.row, styles.grid]}>
        <View style={styles.col}>{tile(0, styles.flex)}</View>
        <View style={styles.col}>{tile(1, styles.flex)}{tile(2, styles.flex)}</View>
      </View>
    );
  } else {
    const rows = items.length === 2 ? [[0, 1]] : [[0, 1], [2, 3]];
    body = (
      <View style={[styles.col, styles.grid]}>
        {rows.map(row => <View key={row[0]} style={[styles.row, styles.flex]}>{row.map(index => tile(index, styles.flex))}</View>)}
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {body}
      {media.kind === 'gif' ? (
        <View style={[styles.gif, { backgroundColor: alpha(colors.black, 0.6) }]}>
          <Text variant="labelSm" color="#fff">{t('feed.gif')}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { borderRadius: Radius.lg, overflow: 'hidden' },
  grid: { aspectRatio: 4 / 3, gap: GAP },
  row: { flexDirection: 'row', gap: GAP },
  col: { flex: 1, gap: GAP },
  flex: { flex: 1 },
  fill: { width: '100%' },
  gif: { position: 'absolute', left: 8, bottom: 8, paddingHorizontal: 6, paddingVertical: 2, borderRadius: Radius.xs },
});
