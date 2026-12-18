import type { Theme } from '@/constants/theme';
import { createCommentComposerStyles } from './comments/composer';
import { createCommentsChromeStyles } from './comments/chrome';

export const createCommentsStyles = (colors: Theme['colors']) => ({
  ...createCommentsChromeStyles(colors),
  ...createCommentComposerStyles(colors),
});
