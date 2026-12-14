import { Sheet, Switch } from '@/components/ui';
import { Fonts } from '@/constants/tokens';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { DeckCard } from '../../hooks/useWrappedDeck';
import { useWrappedCardShare } from '../../hooks/useWrappedCardShare';
import { WrappedColors } from '../../theme';
import { shareLink } from '../../utils/noteShare';
import { upperTr } from '../../utils/resolveCopy';
import { ShareCaptureHost } from './ShareCaptureHost';
import { WrappedCopyToast } from './WrappedCopyToast';
import { SHARE_IMAGE, WrappedShareImage } from './WrappedShareImage';

/** Paylaş alt sayfası her zaman açık zeminde (kart zemini ne olursa olsun). */
const PALETTE = { surface: '#FFFEFF', text: WrappedColors.ink, textSecondary: WrappedColors.inkMuted, border: WrappedColors.hairline };
const THUMB_WIDTH = 96;
const THUMB_SCALE = THUMB_WIDTH / SHARE_IMAGE.width;

export function WrappedShareSheet({ deck, index, username, showAuthor, onShowAuthor, onClose }: {
  deck: DeckCard[];
  /** Paylaşılan kartın sırası; null = kapalı. */
  index: number | null;
  username: string;
  showAuthor: boolean;
  onShowAuthor: (value: boolean) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const share = useWrappedCardShare();
  const insets = useSafeAreaInsets();
  // Toast tasarımda ekranın üstünde (başlığın altı); sayfa Modal içinde olduğundan
  // gövdenin pencere konumunu basışta ölçüp oraya göre yerleştiririz.
  const bodyRef = useRef<View>(null);
  const [bodyTop, setBodyTop] = useState(0);
  const shareToInstagram = () => {
    bodyRef.current?.measureInWindow((_x, y) => setBodyTop(y));
    if (card) share.share('instagram', card);
  };
  const card = index === null ? null : deck[index];
  const hideAuthor = !showAuthor && card?.id === 'author';

  return (
    <Sheet visible={!!card} onClose={onClose} palette={PALETTE}>
      {card ? (
        <View ref={bodyRef} style={styles.body}>
          <View style={[styles.toast, { top: insets.top + 59 - bodyTop }]} pointerEvents="none">
            <WrappedCopyToast kind={share.toast} />
          </View>
          <View style={styles.preview}>
            <View style={styles.thumb} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <View style={styles.thumbInner}>
                <WrappedShareImage model={card.shareModel} note={card.note} theme={card.theme} username={username} hideAuthor={hideAuthor} />
              </View>
            </View>
            <View style={styles.previewText}>
              <Text style={styles.position}>{upperTr(t('wrapped.share.position', { current: index! + 1, total: deck.length }))}</Text>
              <Text style={styles.title}>{t(`wrapped.cardName.${card.id}`)}</Text>
              <Text style={styles.sub}>{t('wrapped.share.sub')}</Text>
            </View>
          </View>

          {card.id === 'author' ? (
            <Pressable
              style={styles.toggle}
              onPress={() => onShowAuthor(!showAuthor)}
              accessibilityRole="switch"
              accessibilityState={{ checked: showAuthor }}
              accessibilityLabel={t('wrapped.share.showAuthor')}
              accessibilityHint={t(showAuthor ? 'wrapped.share.showAuthorOn' : 'wrapped.share.showAuthorOff')}
            >
              <View style={styles.toggleText} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                <Text style={styles.toggleTitle}>{t('wrapped.share.showAuthor')}</Text>
                <Text style={styles.toggleSub}>{t(showAuthor ? 'wrapped.share.showAuthorOn' : 'wrapped.share.showAuthorOff')}</Text>
              </View>
              <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                <Switch checked={showAuthor} onChange={onShowAuthor} tint={WrappedColors.purple} />
              </View>
            </Pressable>
          ) : null}

          <Pressable
            onPress={shareToInstagram}
            disabled={!!share.busy}
            style={({ pressed }) => [styles.primary, { backgroundColor: share.busy === 'instagram' ? '#B9AAED' : WrappedColors.purple, opacity: pressed ? 0.85 : 1 }]}
          >
            <Ionicons name="logo-instagram" size={20} color="#FFFFFF" />
            <Text style={styles.primaryText}>{t(share.busy === 'instagram' ? 'wrapped.share.opening' : 'wrapped.share.instagram')}</Text>
          </Pressable>
          <View style={styles.row}>
            {(['save', 'more'] as const).map(target => (
              <Pressable
                key={target}
                onPress={() => card && share.share(target, card)}
                disabled={!!share.busy}
                style={({ pressed }) => [styles.secondary, { opacity: pressed || share.busy === target ? 0.6 : 1 }]}
              >
                <Ionicons name={target === 'save' ? 'arrow-down' : 'ellipsis-horizontal'} size={20} color={WrappedColors.ink} />
                <Text style={styles.secondaryText}>{t(`wrapped.share.${target}`)}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.callout}>
            <View style={styles.linkIcon}><Ionicons name="link" size={18} color={WrappedColors.purple} /></View>
            <Text style={styles.calloutText}>{t(shareLink(card, '').kind === 'note' ? 'wrapped.share.noteLinkHint' : 'wrapped.share.linkHint')}</Text>
          </View>
          <ShareCaptureHost captureRef={share.ref} card={card} username={username} hideAuthor={hideAuthor} />
        </View>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 8, gap: 14 },
  toast: { position: 'absolute', left: 20, right: 20, alignItems: 'center' },
  preview: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  thumb: { width: THUMB_WIDTH, height: SHARE_IMAGE.height * THUMB_SCALE, borderRadius: 8, overflow: 'hidden' },
  thumbInner: {
    width: SHARE_IMAGE.width, height: SHARE_IMAGE.height, transform: [{ scale: THUMB_SCALE }],
    marginLeft: -(SHARE_IMAGE.width * (1 - THUMB_SCALE)) / 2, marginTop: -(SHARE_IMAGE.height * (1 - THUMB_SCALE)) / 2,
  },
  previewText: { flex: 1, gap: 6 },
  position: { fontFamily: Fonts.sansSemiBold, fontSize: 12, lineHeight: 16, letterSpacing: 1.6, color: WrappedColors.inkFaint },
  title: { fontFamily: Fonts.serifSemiBold, fontSize: 22, lineHeight: 29, color: WrappedColors.ink },
  sub: { fontFamily: Fonts.sans, fontSize: 14, lineHeight: 20, color: WrappedColors.inkMuted },
  toggle: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 12,
    borderWidth: 1, borderColor: WrappedColors.hairline,
  },
  toggleText: { flex: 1 },
  toggleTitle: { fontFamily: Fonts.sansSemiBold, fontSize: 15, lineHeight: 21, color: WrappedColors.ink },
  toggleSub: { fontFamily: Fonts.sans, fontSize: 13, lineHeight: 18, color: WrappedColors.inkMuted },
  primary: { height: 52, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  primaryText: { fontFamily: Fonts.sansSemiBold, fontSize: 16, lineHeight: 22, color: '#FFFFFF' },
  row: { flexDirection: 'row', gap: 10 },
  secondary: {
    flex: 1, height: 52, borderRadius: 12, backgroundColor: '#EFECF8', flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  secondaryText: { fontFamily: Fonts.sansSemiBold, fontSize: 16, lineHeight: 22, color: WrappedColors.ink },
  callout: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: 12, backgroundColor: '#EFEBFA' },
  linkIcon: { width: 18, height: 18, transform: [{ rotate: '-45deg' }] },
  calloutText: { flex: 1, fontFamily: Fonts.sans, fontSize: 13, lineHeight: 19, color: '#4B4458' },
});
