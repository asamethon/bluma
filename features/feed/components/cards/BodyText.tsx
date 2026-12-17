import { Text } from '@/components/ui';
import { useTheme } from '@/constants/theme';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import type { StyleProp, TextStyle } from 'react-native';
import type { Post } from '../../types';
import { splitBody } from '../../utils/bodyTokens';

type Props = {
  body: string;
  mentions: Post['mentions'];
  numberOfLines?: number;
  style?: StyleProp<TextStyle>;
};

/**
 * Gönderi gövdesi: #etiket etiket sayfasına, @anma o kişinin profiline gider (aynı
 * renk ve ağırlık). Anma yalnız sunucunun çözdüğü kullanıcılar için; gerisi düz metin.
 */
export function BodyText({ body, mentions, numberOfLines, style }: Props) {
  const { colors } = useTheme();
  const router = useRouter();
  return (
    <Text variant="body" numberOfLines={numberOfLines} style={style}>
      {splitBody(body, { mentions }).map((part, index) => {
        if (part.kind === 'text') return part.text;
        const open = () => (part.kind === 'tag'
          ? router.push(`/tag/${encodeURIComponent(part.text.slice(1))}`)
          : router.push(`/user/${part.userId}`));
        return (
          <Text
            key={index}
            variant="bodyStrong"
            color={colors.primaryDark}
            style={style}
            onPress={open}
            accessibilityRole="link"
          >
            {part.text}
          </Text>
        );
      })}
    </Text>
  );
}
