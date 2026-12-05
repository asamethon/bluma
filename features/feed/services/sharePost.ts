import i18n from '@/i18n';
import { buildProfileShareUrl, buildStoryShareUrl } from '@/utils/deepLinks';
import { Share } from 'react-native';
import type { Post } from '../types';

/** Gönderinin bağlantısı: hikâye ekliyse hikâye, değilse yazarın profili (gönderi derin bağlantısı henüz yok). */
export function postShareUrl(post: Post) {
  return post.story ? buildStoryShareUrl(post.story.id) : buildProfileShareUrl(post.author.id);
}

/** Sistem paylaşım sayfası (iOS'ta "Kopyala" da buradan). */
export function sharePost(post: Post) {
  const url = postShareUrl(post);
  void Share.share({ message: i18n.t('feed.share.message', { name: post.author.displayName, url }), url });
}
