import { Motion } from '@/constants/theme';
import { useState } from 'react';
import { Pressable } from 'react-native';
import { activeCelebration } from '../utils/activeCelebration';
import { CelebrationChip } from './CelebrationChip';
import { CelebrationSheet } from './CelebrationSheet';

/**
 * Kişiye özel, bir günlük rozet. Süresi dışında hiçbir şey çizmez.
 * Dokununca rozetin neden orada olduğunu anlatan sayfayı açar.
 */
export function CelebrationBadge({ celebration }: { celebration?: unknown }) {
  const [open, setOpen] = useState(false);
  const active = activeCelebration(celebration);
  if (!active) return null;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={active.label}
        hitSlop={8}
        onPress={() => setOpen(true)}
        style={({ pressed }) => ({ opacity: pressed ? Motion.pressOpacity : 1 })}
      >
        <CelebrationChip label={active.label} mark={active.mark} />
      </Pressable>
      <CelebrationSheet celebration={active} visible={open} onClose={() => setOpen(false)} />
    </>
  );
}
