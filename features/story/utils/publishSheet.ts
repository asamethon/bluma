import i18n from '@/i18n';

/** Yayın sayfasının hâli: onay, yayın sonrası kapanış ("Lansman yap") ya da plan kuruldu. */
export type PublishPhase = 'confirm' | 'done' | 'scheduled';

/** Başlık ve tür yayından önce zorunlu (bugünkü `needsStoryInfo` ölçütü). */
export const titleMissing = (title: string | undefined) => {
  const trimmed = (title || '').trim();
  return trimmed.length < 3 || trimmed === i18n.t('studio.untitledStory');
};

export const needsStoryInfo = (title: string | undefined, category: string) =>
  titleMissing(title) || category === 'other';
