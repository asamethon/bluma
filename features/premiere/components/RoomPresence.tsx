import { Avatar, Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import type { PremiereMessage, PremiereUser, RoomView } from '../types';
import { clock } from '../utils/format';

const EMPTY: PremiereMessage[] = [];

/** Son konuşan üç kişi (yeniden eskiye, tekil). */
function recentSpeakers(messages: readonly PremiereMessage[]): PremiereUser[] {
  const seen = new Map<string, PremiereUser>();
  for (let index = messages.length - 1; index >= 0 && seen.size < 3; index -= 1) {
    const user = messages[index].user;
    if (!seen.has(user.id)) seen.set(user.id, user);
  }
  return [...seen.values()];
}

/** Açık oda künyesi: "64 kişi bölümü bitirip burada · 22:00'de kapanır" (sayılar birkaç sn gecikmeli). */
export function RoomPresence({ view }: { view: RoomView }) {
  const { colors } = useTheme();
  const { t, i18n } = useTranslation();
  const messages = useAppSelector(state => state.premiere.messages[view.chapterId] ?? EMPTY);
  const speakers = useMemo(() => recentSpeakers(messages), [messages]);
  const closes = t('premiere.room.closesAt', { time: clock(view.endsAt, i18n.language) });
  const text = view.inRoom ? `${t('premiere.room.inRoom', { count: view.inRoom })} · ${closes}` : closes;

  return (
    <View style={[styles.root, { borderBottomColor: colors.divider }]}>
      {speakers.length ? (
        <View style={styles.avatars}>
          {speakers.map((user, index) => (
            <Avatar
              key={user.id}
              uri={user.profileImage ?? undefined}
              name={user.displayName || user.username || t('common.anonymous')}
              size={20}
              shape="circle"
              style={index ? styles.overlap : undefined}
            />
          ))}
        </View>
      ) : null}
      <Text variant="caption" tone="textSecondary" style={styles.text}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  avatars: { flexDirection: 'row' },
  overlap: { marginLeft: -6 },
  text: { flex: 1 },
});
