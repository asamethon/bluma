import { Avatar, Text } from '@/components/ui';
import { Fonts, Radius, Spacing, alpha, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import type { PremiereMessage } from '../types';
import { clock } from '../utils/format';
import { isPending } from '../utils/messages';

type Props = { message: PremiereMessage; onMore: (message: PremiereMessage) => void };

/**
 * Sohbet satırı (#50): baloncuk değil yorum satırı. Yazar satırı yumuşak mor
 * zemin + Yazar rozeti; Sadık Okur rozeti; seçimden gelen alıntı serif blok.
 * Uzun basış: kendi mesajında silme, başkasınınkinde şikâyet (yazar siler de).
 */
export const MessageRow = memo(function MessageRow({ message, onMore }: Props) {
  const { colors } = useTheme();
  const { t, i18n } = useTranslation();
  const name = message.user.displayName || message.user.username || t('common.anonymous');
  const pending = isPending(message.id);

  return (
    <Pressable
      onLongPress={pending ? undefined : () => onMore(message)}
      delayLongPress={350}
      accessibilityHint={pending ? undefined : t('premiere.room.moreHint')}
      style={[styles.row, message.isAuthor && { backgroundColor: alpha(colors.primary, 0.08) }, pending && styles.pending]}
    >
      <Avatar uri={message.user.profileImage ?? undefined} name={name} size={30} shape="circle" />
      <View style={styles.body}>
        <View style={styles.meta}>
          <Text variant="label" numberOfLines={1} style={styles.name}>{name}</Text>
          {message.isAuthor ? (
            <Text variant="labelSm" color={colors.primary}>{t('premiere.room.author')}</Text>
          ) : message.isLoyalReader ? (
            <View style={[styles.loyal, { backgroundColor: alpha(colors.secondary, 0.18) }]}>
              <Ionicons name="ribbon-outline" size={10} color={colors.text} />
              <Text variant="labelSm">{t('premiere.room.loyal')}</Text>
            </View>
          ) : null}
          <Text variant="caption" tone="textSecondary">{clock(message.createdAt, i18n.language)}</Text>
        </View>
        <Text variant="body">{message.body}</Text>
        {message.quoteText ? (
          <View style={[styles.quote, { backgroundColor: colors.surfaceVariant }]}>
            <Text style={[styles.quoteText, { color: colors.textSecondary }]}>{message.quoteText}</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  pending: { opacity: 0.55 },
  body: { flex: 1, minWidth: 0, gap: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flexShrink: 1 },
  loyal: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, height: 18, borderRadius: Radius.xs },
  quote: { marginTop: Spacing.xs, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: Radius.sm },
  quoteText: { fontFamily: Fonts.serifItalic, fontSize: 14, lineHeight: 20 },
});
