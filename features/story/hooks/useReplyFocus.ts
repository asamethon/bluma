import type { Comment } from '@/types';
import { useCallback, useRef } from 'react';
import { Keyboard, Platform, type FlatList, type TextInput } from 'react-native';
import { threadOf } from '../utils/commentThreads';

/**
 * Klavye açılınca (açıksa hemen) bir kez çalışır; klavye hiç açılmazsa dinleyici düşer.
 * Android'de sayfanın klavye payı da aynı olayda verilir (useAndroidKeyboardInset): kaydırma,
 * liste daraldıktan sonra yapılsın diye bir sonraki karelere ertelenir.
 */
function afterKeyboard(run: () => void) {
  if (Keyboard.isVisible()) {
    run();
    return;
  }
  const subscription = Keyboard.addListener('keyboardDidShow', () => {
    subscription.remove();
    if (Platform.OS === 'android') setTimeout(run, 120);
    else run();
  });
  setTimeout(() => subscription.remove(), 3000);
}

/**
 * Yazma alanına odaklanıp klavyeyi açar. Android'de geri tuşu klavyeyi kapatınca alan odakta
 * kalır; odaklı alana `focus()` klavyeyi yeniden açmaz, bu yüzden önce bırakılıp yeniden odaklanır.
 */
export function showKeyboard(input: TextInput | null) {
  if (!input) return;
  if (Platform.OS === 'android' && input.isFocused()) {
    input.blur();
    setTimeout(() => input.focus(), 50);
    return;
  }
  input.focus();
}

/**
 * Paragraf sayfasında "Yanıtla" (ana ekranla aynı): yazma alanına odaklanır, klavye açılınca
 * liste yanıtlanan thread'e kayar. Kök yanıtlanıyorsa thread'in başı, yanıt yanıtlanıyorsa
 * sonu (yanıtlanan satır ve altındaki yeni yanıtın yeri) görünür.
 */
export function useReplyFocus(threads: readonly Comment[] | null) {
  const listRef = useRef<FlatList<Comment>>(null);
  const inputRef = useRef<TextInput>(null);
  const focus = useCallback((comment: Comment) => {
    showKeyboard(inputRef.current);
    const root = threadOf(threads ?? [], comment.id);
    const index = root ? (threads ?? []).indexOf(root) : -1;
    if (index < 0) return;
    afterKeyboard(() => listRef.current?.scrollToIndex({ index, viewPosition: comment.parentId ? 1 : 0, animated: true }));
  }, [threads]);
  return { listRef, inputRef, focus };
}
