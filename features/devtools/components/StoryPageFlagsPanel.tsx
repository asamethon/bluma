import { Switch, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import type { FlagName } from '@/features/flags/flags';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setFlags } from '@/store/slices/flagsSlice';
import { StyleSheet, View } from 'react-native';
import { TestSection } from './TestSection';

/** Hikâye sayfasının yeni parçalarını açan bayraklar (PR 4.6). */
const FLAGS: { name: FlagName; hint: string }[] = [
  { name: 'scheduledPublish', hint: 'sıradaki bölüm bandı + taşma menüsü' },
  { name: 'chapterSong', hint: 'Soundtrack (okuyucunun şarkı kartı da)' },
  { name: 'presence', hint: '“N kişi şu an okuyor”' },
  { name: 'feed', hint: 'Teoriler bölümü' },
];

/**
 * Native testler: hikâye sayfası bayraklarını yalnız bu oturumda, yalnız bu
 * cihazda çevirir (sunucunun `scheduledPublish` işine dokunmaz). Sunucudan
 * bayrak yenilenince (ön plana dönüş, 15 dk) gerçek değerlere döner.
 */
export function StoryPageFlagsPanel() {
  const dispatch = useAppDispatch();
  const values = useAppSelector(state => state.flags.values);
  const toggle = (name: FlagName, next: boolean) =>
    dispatch(setFlags({ values: { ...values, [name]: next }, source: 'cache' }));
  return (
    <TestSection title="Hikâye sayfası (bu oturum)">
      {FLAGS.map(flag => (
        <View key={flag.name} style={styles.row}>
          <View style={styles.label}>
            <Text variant="label">{flag.name}</Text>
            <Text variant="caption" tone="textSecondary">{flag.hint}</Text>
          </View>
          <Switch checked={values[flag.name]} onChange={next => toggle(flag.name, next)} />
        </View>
      ))}
    </TestSection>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  label: { flex: 1 },
});
