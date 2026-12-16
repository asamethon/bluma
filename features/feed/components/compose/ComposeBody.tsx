import { Avatar, Text } from '@/components/ui';
import { Fonts, Spacing, useTheme } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { splitBody } from '../../utils/bodyTokens';
import { MAX_BODY } from '../../utils/composeDraft';
import { avatarTint } from '../../utils/feedFormat';

/**
 * Sol sütunda avatar, sağda görünürlük + metin. Metin girerken #etiket ve
 * @anma renklenir: biçimli metin altta çizilir, saydam TextInput üstte durur
 * (çocuklu TextInput yapıştırmada ve yükseklikte güvenilmez).
 * Ekler (bölüm çipi, anket, medya) `children` ile metnin altına dizilir.
 * `showVisibility` false: görünürlük satırı yok (Soru yanıtla, tasarımda yok).
 */
export function ComposeBody({ body, onChange, placeholder, onSelectionChange, selection, children, showVisibility = true }: {
  body: string; onChange: (text: string) => void; placeholder: string; children?: ReactNode; showVisibility?: boolean;
} & Pick<TextInputProps, 'onSelectionChange' | 'selection'>) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const userId = useAppSelector(s => s.auth.user?.id ?? '');
  const name = useAppSelector(s => s.auth.user?.displayName ?? '');
  const photo = useAppSelector(s => s.auth.user?.profileImage ?? undefined);
  const isPrivate = useAppSelector(s => !!s.auth.user?.privacy?.privateAccount);
  return (
    <View style={styles.root}>
      <Avatar uri={photo} name={name} size={40} tint={avatarTint(userId)} />
      <View style={styles.column}>
        {showVisibility && (
          <Text variant="label" tone="textSecondary">
            {t(isPrivate ? 'feed.compose.visibilityFollowers' : 'feed.compose.visibilityEveryone')}
          </Text>
        )}
        <View>
          {/* Görünen katman: yüksekliği o belirler. Etiketler yalnız renklenir; kalın yazı imleci kaydırırdı. */}
          <Text style={[styles.input, { color: colors.text }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {splitBody(body).map((part, index) =>
              part.kind === 'text' ? part.text : (
                <Text key={index} style={[styles.input, { color: colors.primaryDark }]}>{part.text}</Text>
              ),
            )}
            {/* Sondaki boş satır da yer kaplasın */}
            {'\u200b'}
          </Text>
          {/* Yazılan katman: metni saydam, imleç ve seçim görünür. */}
          <TextInput
            value={body}
            onChangeText={onChange}
            onSelectionChange={onSelectionChange}
            selection={selection}
            placeholder={placeholder}
            placeholderTextColor={colors.textLight}
            multiline
            autoFocus
            maxLength={MAX_BODY * 2}
            scrollEnabled={false}
            style={[styles.input, StyleSheet.absoluteFill, styles.typing]}
            selectionColor={colors.primary}
          />
        </View>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', gap: Spacing.md, paddingHorizontal: Spacing.screenX, paddingTop: Spacing.lg },
  column: { flex: 1, minWidth: 0, gap: Spacing.xs },
  input: { fontFamily: Fonts.sansRegular, fontSize: 18, lineHeight: 26, padding: 0, textAlignVertical: 'top' },
  typing: { color: 'transparent' },
});
