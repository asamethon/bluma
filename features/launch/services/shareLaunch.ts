import { shareCard } from '@/features/sharecards/services/shareCard';
import i18n from '@/i18n';
import { buildStoryShareUrl } from '@/utils/deepLinks';
import type { LaunchTarget } from '../types';

type Params = {
  target: LaunchTarget;
  imageUri: string;
  storyId: string;
  title: string;
};

/** Eski lansman kartı (shareCards kapalıyken): ortak paylaşım yolu, lansman metniyle. */
export async function shareLaunch({ target, imageUri, storyId, title }: Params) {
  const url = buildStoryShareUrl(storyId);
  await shareCard({
    target,
    imageUri,
    url,
    message: i18n.t('launch.shareMessage', { title, url }),
    title: `${title} • Bluma`,
  });
}
