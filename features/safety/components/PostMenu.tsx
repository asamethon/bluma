import { sharePost } from '@/features/feed/services/sharePost';
import { useAppSelector } from '@/store/hooks';
import { useTranslation } from 'react-i18next';
import { Alert, View } from 'react-native';
import { safetyActions } from '../services/safetyActions';
import { SafetyRow, SafetyRule } from './SafetyRow';

/**
 * ⋯ menüsü. Başkasının gönderisi: paylaş, sessize al (kişi/etiket), engelle, şikâyet.
 * Kendi gönderin: paylaş, yanıt izni, sil. Aksiyonlar sayfayı kapatıp çalışır.
 */
export function PostMenu({ postId }: { postId: string }) {
  const { t } = useTranslation();
  const post = useAppSelector(s => s.feed.posts[postId]);
  const mine = useAppSelector(s => s.auth.user?.id === post?.author.id);
  if (!post) return null;
  const { author } = post;
  const handle = author.username ? `@${author.username}` : author.displayName;
  const tag = post.tags[0];
  const then = (action: () => void) => () => safetyActions.closeThen(action);

  const share = <SafetyRow icon="share-outline" title={t('safety.menu.share')} onPress={then(() => sharePost(post))} />;

  if (mine) {
    const confirmDelete = () => Alert.alert(t('safety.menu.deleteTitle'), t('safety.menu.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('safety.menu.delete'), style: 'destructive', onPress: then(() => void safetyActions.deletePost(postId)) },
    ]);
    return (
      <View>
        {share}
        {post.parentId ? null : (
          <SafetyRow
            icon="chatbubble-outline"
            title={t('safety.menu.replyPolicy')}
            subtitle={t(`safety.replyPolicy.${post.replyPolicy}`)}
            chevron
            onPress={() => safetyActions.open({ kind: 'replyPolicy', postId })}
          />
        )}
        <SafetyRule />
        <SafetyRow icon="trash-outline" title={t('safety.menu.delete')} danger onPress={confirmDelete} />
      </View>
    );
  }

  return (
    <View>
      {share}
      <SafetyRule />
      <SafetyRow
        icon="volume-mute-outline"
        title={t('safety.menu.muteUser', { handle })}
        subtitle={t('safety.menu.muteUserHint')}
        onPress={then(() => void safetyActions.muteUser(author))}
      />
      {tag ? (
        <SafetyRow glyph="#" title={t('safety.menu.muteTag', { tag })} onPress={then(() => void safetyActions.muteTag(tag))} />
      ) : null}
      <SafetyRow
        icon="ban-outline"
        title={t('safety.menu.block', { handle })}
        subtitle={t('safety.menu.blockHint')}
        onPress={() => safetyActions.open({ kind: 'block', user: author })}
      />
      <SafetyRule />
      <SafetyRow
        icon="flag-outline"
        title={t('safety.menu.report')}
        danger
        onPress={() => safetyActions.open({ kind: 'report', postId })}
      />
    </View>
  );
}
