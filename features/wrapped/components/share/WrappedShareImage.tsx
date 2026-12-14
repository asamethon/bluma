import { BloomMark } from '@/components/ui';
import { Fonts } from '@/constants/tokens';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import type { WrappedTheme } from '../../theme';
import type { WrappedClosingNote } from '../../types';
import type { CardModel } from '../../utils/cardModel';
import { NoteShareContent } from '../content/closingNote/NoteShareContent';
import { upperTr } from '../../utils/resolveCopy';
import { WrappedContent } from '../content/WrappedContent';
import { ShareImageScopeProvider } from '../content/CardText';

/**
 * 1080×1920 paylaşım görseli, 432×768 mantıksal noktada çizilir (×2,5).
 * Instagram'ın üst/alt arayüzünün kapattığı ~250px (100pt) bantlara önemli bir
 * şey konmaz: logo satırı ve imza bu bantların içinde. Çerçeve çizgisi yok;
 * metinler sistem yazı boyutundan etkilenmez (görsel her cihazda aynı).
 */
export const SHARE_IMAGE = { width: 432, height: 768, exportWidth: 1080, exportHeight: 1920 } as const;
const CONTENT_SCALE = 1;

export function WrappedShareImage({ model, note = null, theme, username, hideAuthor }: {
  model: CardModel;
  /** Kapanış notu kartı: içerik yerine yönün çizimi + metin (NoteShareContent). */
  note?: WrappedClosingNote | null;
  theme: WrappedTheme;
  username: string;
  hideAuthor: boolean;
}) {
  const { t } = useTranslation();
  return (
    <ShareImageScopeProvider value>
      <View style={[styles.root, { backgroundColor: theme.bg }]} collapsable={false}>
        {note ? <NoteShareContent note={note} theme={theme} /> : null}
        <View style={styles.header}>
          <View style={styles.brand}>
            <BloomMark size={22} color={theme.petal} coreColor={theme.light ? theme.bg : theme.core} />
            <Text allowFontScaling={false} style={[styles.wordmark, { color: theme.ink }]}>bluma</Text>
          </View>
          <Text allowFontScaling={false} style={[styles.edition, { color: theme.sub }]}>{upperTr(t('wrapped.image.edition'))}</Text>
        </View>
        {note ? null : (
          <View style={styles.content}>
            <WrappedContent model={model} theme={theme} s={CONTENT_SCALE} hideAuthor={hideAuthor} />
          </View>
        )}
        <View style={styles.footer}>
          <Text allowFontScaling={false} numberOfLines={1} style={[styles.signature, { color: theme.ink }]}>{username ? `@${username}` : ''}</Text>
          <View style={styles.brand}>
            <BloomMark size={13} color={theme.petal} coreColor={theme.light ? theme.bg : theme.core} />
            <Text allowFontScaling={false} style={[styles.signature, { color: theme.ink }]}>{t('wrapped.image.cta')}</Text>
          </View>
        </View>
      </View>
    </ShareImageScopeProvider>
  );
}

const styles = StyleSheet.create({
  root: { width: SHARE_IMAGE.width, height: SHARE_IMAGE.height, overflow: 'hidden' },
  header: { position: 'absolute', top: 118, left: 42, right: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  wordmark: { fontFamily: Fonts.sansBold, fontSize: 17, lineHeight: 22 },
  edition: { fontFamily: Fonts.sansSemiBold, fontSize: 10, lineHeight: 14, letterSpacing: 1.6 },
  content: { position: 'absolute', top: 184, bottom: 168, left: 42, right: 42, justifyContent: 'center' },
  footer: { position: 'absolute', top: 618, left: 42, right: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  signature: { fontFamily: Fonts.sansSemiBold, fontSize: 12, lineHeight: 17, flexShrink: 1 },
});
