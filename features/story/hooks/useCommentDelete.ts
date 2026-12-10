import { useAppDispatch } from '@/store/hooks';
import { commentDeleteSettled, commentDeleteStarted } from '@/store/slices/storySlice';
import { storyActions } from '@/store/storyStore';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

/**
 * Yorum silme (genel liste ve paragraf sayfası). Yorum ve yanıtları anında gizlenir;
 * silme başarısız olursa geri gelir ve Türkçe hata gösterilir — hata yutulmaz.
 */
export function useCommentDelete(storyId: string) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  return useCallback((commentId: string) => {
    dispatch(commentDeleteStarted(commentId));
    void storyActions.deleteComment(storyId, commentId)
      .then(result => {
        if (!result.success) Alert.alert(t('common.error'), result.error || t('comments.deleteFailed'));
      })
      .finally(() => dispatch(commentDeleteSettled(commentId)));
  }, [dispatch, storyId, t]);
}
