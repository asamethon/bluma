import { useAppDispatch } from '@/store/hooks';
import { commentDeleteFailed, commentDeleteStarted } from '@/store/slices/storySlice';
import { storyActions } from '@/store/storyStore';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

/**
 * Yorum silme (genel liste ve paragraf sayfası). Yorum ve yanıtları anında gizlenir ve
 * başarıda gizli kalır; silme başarısız olursa geri gelir ve hata gösterilir — hata yutulmaz.
 */
export function useCommentDelete(storyId: string) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  return useCallback((commentId: string) => {
    dispatch(commentDeleteStarted(commentId));
    const failed = (message?: string) => {
      dispatch(commentDeleteFailed(commentId));
      Alert.alert(t('common.error'), message || t('comments.deleteFailed'));
    };
    void storyActions.deleteComment(storyId, commentId)
      .then(result => { if (!result.success) failed(result.error); })
      .catch(() => failed());
  }, [dispatch, storyId, t]);
}
