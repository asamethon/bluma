import { Switch, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setFlags } from '@/store/slices/flagsSlice';
import { StyleSheet, View } from 'react-native';

/**
 * Native testler: shareCards bayrağını yalnız bu oturum için çevirir (lansman
 * yeni/eski kart). Sunucudan bayrak yenilenince (ön plana dönüş, 15 dk) gerçek
 * değere döner.
 */
export function ShareCardsFlagToggle() {
  const dispatch = useAppDispatch();
  const values = useAppSelector(state => state.flags.values);
  const toggle = (next: boolean) =>
    dispatch(setFlags({ values: { ...values, shareCards: next }, source: 'cache' }));
  return (
    <View style={styles.row}>
      <Text variant="body" style={styles.label}>shareCards (bu oturum)</Text>
      <Switch checked={values.shareCards} onChange={toggle} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  label: { flex: 1 },
});
