import { Switch, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setReaderDemo } from '@/store/slices/readerExtrasSlice';
import { StyleSheet, View } from 'react-native';
import { AppleMusicFakePicker } from './AppleMusicFakePicker';
import { TestSection } from './TestSection';

/** Okuyucu demo verisi: editör gelene kadar okuyucunun yeni parçalarını denemek için. */
export function ReaderDemoPanel() {
  const dispatch = useAppDispatch();
  const enabled = useAppSelector(state => state.readerExtras.demo);
  return (
    <TestSection title="Okuyucu">
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text variant="label">Okuyucu demo verisi</Text>
          <Text variant="caption" tone="textSecondary">
            Açıkken her bölüm şarkı, ruh hali (yağmur), anket, 2 gün sonrasına prömiyerli plan ve sahte paragraf
            sayaçları taşır. Firestore’a bir şey yazılmaz; uygulama kapanınca kapanır.
          </Text>
        </View>
        <Switch checked={enabled} onChange={value => dispatch(setReaderDemo(value))} />
      </View>
      <AppleMusicFakePicker />
    </TestSection>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  flex: { flex: 1 },
});
