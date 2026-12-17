import { Switch, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { questionActions } from '@/features/questions/services/questionActions';
import { hasDateTimePicker, hasMediaLibrary, nativeComponentProbe } from '@/lib/nativeCapabilities';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setAuthorDemo } from '@/store/slices/authorScheduleSlice';
import { loyalCleared } from '@/store/slices/loyalSlice';
import { StyleSheet, View } from 'react-native';
import { StatusLine, TestSection } from './TestSection';

const present = (value: boolean) => (value ? 'var' : 'binary’de yok');

/** Yazar demo verisi + Faz 4'ün native yetenekleri (PR 4.0n gelene kadar ikisi de yok). */
export function AuthorDemoPanel() {
  const dispatch = useAppDispatch();
  const since = useAppSelector(state => state.authorSchedule.demoSince);
  return (
    <TestSection title="Yazar">
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text variant="label">Yazar demo verisi</Text>
          <Text variant="caption" tone="textSecondary">
            Açıkken her hikâyede sahte planlı bölüm (“Üçüncü Durak”, 2 gün sonra, prömiyer) ve “42 kişi bekliyor”
            görünür. Yazara Sor da sunucusuz çalışır: her profilde açık soru kutusu, Gelen sorular’da 6 soru,
            Akış’ta Mert’in iki Soru-Cevap’ı. Sadık Okurlar da sunucusuz: her hikâyede beş okur ve “Sen 9.
            sıradasın”, Stüdyo › İstatistikler’de liste, kendi profilinde iki rozet. Firestore’a bir şey
            yazılmaz; uygulama kapanınca kapanır.
          </Text>
        </View>
        <Switch
          checked={since != null}
          onChange={value => {
            dispatch(setAuthorDemo(value ? Date.now() : null));
            // Sadık Okur listeleri demo ile gerçek arasında karışmasın.
            dispatch(loyalCleared());
            if (value) questionActions.seedDemoFeed();
          }}
        />
      </View>
      <StatusLine label="Tarih seçici (datetimepicker)" value={present(hasDateTimePicker())} />
      <StatusLine label="Galeriye kaydet (media-library)" value={present(hasMediaLibrary())} />
      <StatusLine label="Tespit sağlaması (RNSScreen)" value={present(nativeComponentProbe())} />
    </TestSection>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  flex: { flex: 1 },
});
