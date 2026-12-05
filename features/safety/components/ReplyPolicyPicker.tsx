import { Text } from '@/components/ui';
import { Motion, Spacing, useTheme } from '@/constants/theme';
import type { ReplyPolicy } from '@/features/feed/types';
import { useAppSelector } from '@/store/hooks';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { safetyActions } from '../services/safetyActions';
import { FlowHeader } from './FlowParts';

const POLICIES: ReplyPolicy[] = ['everyone', 'following', 'mentioned'];

/** Kendi gönderinde "Yanıtları kimler yazabilir": seçince anında değişir (optimistic). */
export function ReplyPolicyPicker({ postId }: { postId: string }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const current = useAppSelector(s => s.feed.posts[postId]?.replyPolicy);
  return (
    <View>
      <FlowHeader title={t('safety.replyPolicy.title')} />
      {POLICIES.map(policy => (
        <Pressable
          key={policy}
          onPress={() => {
            void safetyActions.setReplyPolicy(postId, policy);
            safetyActions.close();
          }}
          accessibilityRole="radio"
          accessibilityState={{ checked: current === policy }}
          style={({ pressed }) => [styles.row, { opacity: pressed ? Motion.pressOpacity : 1 }]}
        >
          <Text variant="bodyLg" style={styles.label}>{t(`safety.replyPolicy.${policy}`)}</Text>
          {current === policy ? <Ionicons name="checkmark" size={20} color={colors.primary} /> : null}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 51, paddingHorizontal: Spacing.screenX },
  label: { flex: 1 },
});
