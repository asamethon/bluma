import { Switch, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setDemoQuickCountdown, setReaderDemo } from '@/store/slices/readerExtrasSlice';
import { StyleSheet, View } from 'react-native';
import { AppleMusicFakePicker } from './AppleMusicFakePicker';
import { TestSection } from './TestSection';

/** Okuyucu demo verisi: editör gelene kadar okuyucunun yeni parçalarını denemek için. */
export function ReaderDemoPanel() {
  const dispatch = useAppDispatch();
  const enabled = useAppSelector(state => state.readerExtras.demo);
  const quick = useAppSelector(state => state.readerExtras.demoQuickCountdown);
  return (
    <TestSection title="Okuyucu">
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text variant="label">Okuyucu demo verisi</Text>
          <Text variant="caption" tone="textSecondary">
            Açıkken her bölüm şarkı, ruh hali (yağmur), anket, 2 gün sonrasına prömiyerli plan, 14 dk önce
            başlamış prömiyer ve sahte paragraf sayaçları taşır. Firestore’a bir şey yazılmaz; uygulama kapanınca
            kapanır.
          </Text>
        </View>
        <Switch checked={enabled} onChange={value => dispatch(setReaderDemo(value))} />
      </View>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text variant="label">Kısa geri sayım</Text>
          <Text variant="caption" tone="textSecondary">
            Demo planı 2 gün yerine bölüm açıldıktan 2 dakika sonra: süre dolunca kartın sonraki bölüme dönüşünü
            denemek için.
          </Text>
        </View>
        <Switch checked={quick} onChange={value => dispatch(setDemoQuickCountdown(value))} />
      </View>
      <AppleMusicFakePicker />
    </TestSection>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  flex: { flex: 1 },
});
