import { BloomMark } from '@/components/ui';
import { Fonts } from '@/constants/tokens';
import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';
import { CardText } from './CardText';
import type { WrappedTheme } from '../../theme';
import { WrappedColors } from '../../theme';
import { useCountUp } from '../../hooks/useCountUp';
import { upperTr } from '../../utils/resolveCopy';

/**
 * Kart atomları. Bütün ölçüler 440pt genişliğe göre (tasarım çerçevesi) ve
 * `s` ile ölçeklenir: paylaşım görseli aynı parçaları büyütüp çizer.
 * Satır yüksekliği ≥ 1,3 (İ/Ş/Ğ kırpılmasın); yalnız rakamlarda 1,15.
 */
export interface PartProps {
  theme: WrappedTheme;
  s: number;
  center?: boolean;
}

/** Spectral'in doğal satır yüksekliği (hhea 1059 + 463, upm 1000). */
const SERIF_NATURAL = 1.522;

/**
 * Tasarımdaki CSS `line-height:1.1`: yazı satır kutusunda ortalanır. RN iOS'ta
 * lineHeight fazlası alta gittiği için rakamlar yukarı yapışıyordu; satır
 * yüksekliği vermeden negatif dikey boşlukla aynı kutuyu kurarız (sığdırma da
 * böylece yalnız genişliğe bakar).
 */
const cssLine = (fontSize: number) => ({
  marginVertical: ((1.1 - SERIF_NATURAL) / 2) * fontSize,
  includeFontPadding: false,
});

export function Eyebrow({ text, badge, theme, s, center }: PartProps & { text: string; badge?: boolean }) {
  const label = (
    <CardText style={{
      fontFamily: Fonts.sansSemiBold, fontSize: 12 * s, lineHeight: 16 * s, letterSpacing: 1.6 * s,
      color: theme.sub, textAlign: center ? 'center' : 'left',
    }}>
      {upperTr(text)}
    </CardText>
  );
  if (!badge) return label;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * s }}>
      <BloomMark size={26 * s} color={theme.petal} coreColor={theme.light ? theme.bg : theme.core} />
      {label}
    </View>
  );
}

export function BigNumber({ value, prefix, size, accent, unit, unitIcon, theme, s }: PartProps & {
  value: string; prefix?: string; size: number; accent?: boolean; unit?: string; unitIcon?: 'heart' | 'chat';
}) {
  const fontSize = size * s;
  const shown = useCountUp(value);
  return (
    <View>
      <CardText
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{
          ...cssLine(fontSize), fontFamily: Fonts.serifSemiBold, fontSize, letterSpacing: -2 * s,
          color: accent ? theme.accent : theme.ink, marginLeft: -0.03 * fontSize, fontVariant: ['tabular-nums'],
        }}
      >
        {prefix ? <CardText style={{ color: theme.mark }}>{prefix}</CardText> : null}
        {shown}
      </CardText>
      {unit ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 * s, marginTop: unitIcon ? -6 * s : 0 }}>
          {unitIcon ? (
            <Ionicons name={unitIcon === 'heart' ? 'heart-outline' : 'chatbox-outline'} size={24 * s} color={WrappedColors.rose} />
          ) : null}
          <CardText style={{ fontFamily: Fonts.serifSemiBold, fontSize: (unitIcon ? 28 : 30) * s, lineHeight: (unitIcon ? 28 : 30) * s * 1.3, color: theme.ink }}>
            {unit}
          </CardText>
        </View>
      ) : null}
    </View>
  );
}

export function Title({ text, size, theme, s, center }: PartProps & { text: string; size: number }) {
  // Tür adı gibi tek kelimelik dev başlıklar satıra sığacak kadar küçülür.
  if (size >= 80) {
    return (
      <CardText
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{ ...cssLine(size * s), fontFamily: Fonts.serifSemiBold, fontSize: size * s, letterSpacing: -2 * s, color: theme.ink, textAlign: center ? 'center' : 'left' }}
      >
        {text}
      </CardText>
    );
  }
  return (
    <CardText style={{
      fontFamily: Fonts.serifSemiBold, fontSize: size * s, lineHeight: size * s * 1.3,
      color: theme.ink, textAlign: center ? 'center' : 'left',
    }}>
      {text}
    </CardText>
  );
}

export function Body({ text, size, theme, s, center }: PartProps & { text: string; size: number }) {
  return (
    <CardText style={{
      fontFamily: Fonts.sans, fontSize: size * s, lineHeight: size * s * 1.45, color: theme.sub,
      maxWidth: 360 * s, textAlign: center ? 'center' : 'left', alignSelf: center ? 'center' : 'flex-start',
    }}>
      {text}
    </CardText>
  );
}

function StatValue({ value, size, accent, theme, s }: PartProps & { value: string; size: number; accent?: boolean }) {
  const shown = useCountUp(value);
  return (
    <CardText
      numberOfLines={1}
      adjustsFontSizeToFit
      style={{
        ...cssLine(size * s), fontFamily: Fonts.serifSemiBold, fontSize: size * s, letterSpacing: -1 * s,
        color: accent ? theme.accent : theme.ink, fontVariant: ['tabular-nums'],
      }}
    >
      {shown}
    </CardText>
  );
}

export function Stats({ items, size, theme, s, center }: PartProps & {
  size: number; items: { value: string; label: string; accent?: boolean }[];
}) {
  return (
    <View style={{ flexDirection: 'row', gap: (center ? 36 : 28) * s, justifyContent: center ? 'center' : 'flex-start' }}>
      {items.map(item => (
        <View key={item.label} style={{ alignItems: center ? 'center' : 'flex-start', flexShrink: 1 }}>
          <StatValue value={item.value} size={size} accent={item.accent} theme={theme} s={s} />
          <CardText style={{
            fontFamily: Fonts.sansSemiBold, fontSize: 13 * s, lineHeight: 18 * s, letterSpacing: 1.2 * s,
            color: theme.sub, marginTop: 4 * s,
          }}>
            {upperTr(item.label)}
          </CardText>
        </View>
      ))}
    </View>
  );
}

export function Rule({ theme }: PartProps) {
  return <View style={{ height: 1, backgroundColor: theme.divider }} />;
}
