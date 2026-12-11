import { IconButton, ListRow, Sheet, Switch, useSheetAction } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useGuestGate } from '@/contexts/GuestContext';
import AddToListSheet from '@/features/library/components/AddToListSheet';
import ReportSheet from '@/features/moderation/components/ReportSheet';
import { useAppSelector } from '@/store/hooks';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useStoryMute } from '../../hooks/useStoryMute';

type Props = { storyId: string; authorId: string; onShare: () => void };
type Overlay = 'menu' | 'list' | 'report' | null;

/**
 * Hikâye sayfasının taşma menüsü (Tur 3 "Hikaye-Menu", PR 4.6): "Bu hikâyenin
 * bildirimlerini kapat" anahtarı, Hikâyeyi paylaş, Kitaplığa ekle (okuma
 * listeleri), Şikâyet et. Paylaş/liste/şikâyet okuyucunun mevcut sayfalarıdır;
 * menü kapandıktan sonra açılırlar (`useSheetAction`). Yazar kendi hikâyesinde
 * susturma ve şikâyet görmez; misafir susturma görmez.
 */
export function StoryPageMenu({ storyId, authorId, onShare }: Props) {
  const { t } = useTranslation();
  const { requireAuth } = useGuestGate();
  const userId = useAppSelector(state => state.auth.user?.id ?? null);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const mute = useStoryMute(storyId);
  const close = useCallback(() => setOverlay(null), []);
  const after = useSheetAction(close);
  const isAuthor = !!userId && userId === authorId;
  const canMute = !!userId && !isAuthor;

  const open = () => {
    if (canMute) mute.load();
    setOverlay('menu');
  };
  const gated = (next: Exclude<Overlay, 'menu' | null>, reason: 'save' | 'default') =>
    after.schedule(() => { if (requireAuth(reason)) setOverlay(next); });

  return (
    <>
      <IconButton
        icon="ellipsis-horizontal"
        iconSize={20}
        size={38}
        variant="outline"
        accessibilityLabel={t('common.more')}
        onPress={open}
      />
      <Sheet visible={overlay === 'menu'} onClose={close} onClosed={after.run}>
        <View style={styles.rows}>
          {canMute && (
            <ListRow
              icon="notifications-off-outline"
              title={t('storyPage.menu.mute')}
              subtitle={t('storyPage.menu.muteHint')}
              showChevron={false}
              disabled={mute.muted === undefined}
              onPress={() => mute.toggle(!mute.muted)}
              right={<Switch checked={!!mute.muted} disabled={mute.muted === undefined} onChange={mute.toggle} />}
            />
          )}
          <ListRow icon="share-outline" title={t('reader.shareStory')} showChevron={false} onPress={() => after.schedule(onShare)} />
          <ListRow
            icon="bookmark-outline"
            title={t('storyPage.menu.addToLibrary')}
            showChevron={false}
            divider={!isAuthor}
            onPress={() => gated('list', 'save')}
          />
          {!isAuthor && (
            <ListRow
              icon="flag-outline"
              title={t('storyPage.menu.report')}
              destructive
              showChevron={false}
              divider={false}
              onPress={() => gated('report', 'default')}
            />
          )}
        </View>
      </Sheet>
      <AddToListSheet visible={overlay === 'list'} onClose={close} storyId={storyId} />
      <ReportSheet
        visible={overlay === 'report'}
        onClose={close}
        target={{ type: 'story', targetId: storyId, reportedUserId: authorId }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  rows: { paddingHorizontal: Spacing.screenX, paddingTop: Spacing.xs },
});
