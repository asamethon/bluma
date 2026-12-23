import { Button, Sheet, Text } from '@/components/ui';
import { useTheme } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import type { PushPromptReason } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { TouchableOpacity, View } from 'react-native';
import { usePushPermissionWatcher } from '../hooks/usePushPermissionWatcher';
import { answerPushPrompt, finishPushPrompt } from '../services/pushPermission';
import { pushPromptStyles as styles } from '../styles/pushPromptStyles';

const decline = () => answerPushPrompt(false);

const accept = () => answerPushPrompt(true);

/** Gerekçe → çeviri anahtarı öneki (`pushPrompt.<önek>Title` / `Sub`). */
const COPY: Record<PushPromptReason, string> = { follow: 'follow', comment: 'comment', chapter_end: 'chapterEnd' };

/**
 * Sistem izni penceresinden ÖNCE gelen kendi kartımız. "Şimdi değil" sistem
 * hakkını yakmaz (iOS pencereyi yalnızca bir kez gösterir); "Aç" denince
 * pencere, kart tamamen kapandıktan sonra açılır. Kökte bir kez kurulur.
 */
export function PushPromptSheet() {
  usePushPermissionWatcher();
  const prompt = useAppSelector(state => state.notification.pushPrompt);
  const permission = useAppSelector(state => state.notification.pushPermission);
  const blocked = permission === 'blocked';
  const { colors } = useTheme();
  const { t } = useTranslation();
  const copy = COPY[prompt?.reason ?? 'follow'];
  // iOS geçici izni: bildirimler zaten sessizce geliyor, kart tam izne yükseltmeyi anlatır.
  const sub = blocked ? 'pushPrompt.blockedHint'
    : permission === 'provisional' ? 'pushPrompt.chapterEndProvisionalSub' : `pushPrompt.${copy}Sub`;

  return (
    <Sheet visible={!!prompt?.open} onClose={decline} onClosed={finishPushPrompt}>
      <View style={styles.content}>
        <View style={[styles.iconBox, { backgroundColor: colors.primarySoft }]}>
          <Ionicons name="notifications-outline" size={30} color={colors.primary} />
        </View>
        <Text variant="title" style={styles.title}>{t(`pushPrompt.${copy}Title`)}</Text>
        <Text variant="body" tone="textSecondary" style={styles.sub}>
          {t(sub)}
        </Text>
        <Button
          label={t(blocked ? 'pushPrompt.openSettings' : 'pushPrompt.enable')}
          variant="primary"
          size="lg"
          fullWidth
          onPress={accept}
        />
        <TouchableOpacity onPress={decline} style={styles.skip}>
          <Text variant="label" tone="textLight">{t('pushPrompt.later')}</Text>
        </TouchableOpacity>
      </View>
    </Sheet>
  );
}
