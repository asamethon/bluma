import { Divider, Text } from '@/components/ui';
import { Motion, Spacing } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { formatCount } from '@/utils/format';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { engagerActions } from '../../services/engagerActions';
import type { EngagerKind, Post } from '../../types';
import { EngagersSheet } from './EngagersSheet';

const KEYS = ['likes', 'reposts', 'quotes'] as const;
const LISTED: ReadonlySet<string> = new Set<EngagerKind>(['likes', 'reposts']);

/**
 * "88 beğeni · 6 yeniden paylaşım · 2 alıntı" — sıfır olan sayı gösterilmez. Yazarın kendi
 * gönderisinde beğeni ve yeniden paylaşım sayısına dokununca kimlerin yaptığı alt sayfada
 * açılır; başkasının gönderisinde sayılar düz metindir.
 */
export function DetailStats({ postId, counts }: { postId: string; counts: Post['counts'] }) {
  const { t } = useTranslation();
  const own = useAppSelector(s => !!s.auth.user?.id && s.feed.posts[postId]?.author.id === s.auth.user.id);
  // Son açılan tür kapanış animasyonunda da korunur (başlık ve liste kapanırken değişmesin).
  const [sheet, setSheet] = useState<{ kind: EngagerKind; open: boolean } | null>(null);
  const shown = KEYS.filter(key => counts[key] > 0);
  if (!shown.length) return null;

  const openSheet = (kind: EngagerKind) => {
    setSheet({ kind, open: true });
    void engagerActions.open(postId, kind);
  };

  return (
    <>
      <View style={styles.row}>
        {shown.map(key => {
          const label = (
            <Text variant="body" tone="textSecondary" style={styles.size}>
              <Text variant="bodyStrong" tone="text" style={styles.size}>{formatCount(counts[key])}</Text>
              {` ${t(`feed.detail.stats.${key}`, { count: counts[key] })}`}
            </Text>
          );
          if (!own || !LISTED.has(key)) return <View key={key}>{label}</View>;
          return (
            <Pressable
              key={key}
              onPress={() => openSheet(key as EngagerKind)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityHint={t(key === 'likes' ? 'feed.engagers.likes' : 'feed.engagers.reposts')}
              style={({ pressed }) => ({ opacity: pressed ? Motion.pressOpacity : 1 })}
            >
              {label}
            </Pressable>
          );
        })}
      </View>
      <Divider />
      {own && sheet ? (
        <EngagersSheet postId={postId} kind={sheet.kind} visible={sheet.open} onClose={() => setSheet({ ...sheet, open: false })} />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Spacing.xl, rowGap: Spacing.xs, paddingVertical: Spacing.md },
  size: { fontSize: 14 },
});
