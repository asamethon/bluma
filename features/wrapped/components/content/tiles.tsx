import { BloomMark } from '@/components/ui';
import { categoryColor } from '@/constants/categories';
import { Fonts } from '@/constants/tokens';
import { Image } from 'expo-image';
import { View } from 'react-native';
import { CardText } from './CardText';
import type { WrappedAuthorRef, WrappedStoryRef } from '../../types';
import { WrappedColors } from '../../theme';
import { upperTr } from '../../utils/resolveCopy';
import type { PartProps } from './parts';

/** Kapak (44×66) + tür künyesi + başlık + yazar satırı. */
export function StoryTile({ story, eyebrow, meta, theme, s }: PartProps & { story: WrappedStoryRef; eyebrow: string; meta: string }) {
  const genre = categoryColor(story.genre ?? 'other');
  // Tür zemininde aynı renkte kapak kaybolur: gece tonuna düş.
  const coverColor = genre.toLowerCase() === theme.bg.toLowerCase() ? WrappedColors.nightRaised : genre;
  return (
    <View style={{
      flexDirection: 'row', alignItems: 'center', gap: 14 * s, padding: 14 * s, borderRadius: 12 * s,
      backgroundColor: theme.surface, borderWidth: theme.light ? 1 : 0, borderColor: theme.divider,
    }}>
      <View style={{ width: 44 * s, height: 66 * s, borderRadius: 4 * s, backgroundColor: coverColor, overflow: 'hidden', justifyContent: 'flex-end', padding: 6 * s }}>
        {story.coverImage ? (
          <Image source={{ uri: story.coverImage }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} contentFit="cover" />
        ) : (
          <CardText numberOfLines={3} style={{ fontFamily: Fonts.serifSemiBold, fontSize: 9 * s, lineHeight: 12 * s, color: '#FFFFFF' }}>{story.title}</CardText>
        )}
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 * s }}>
        <CardText style={{ fontFamily: Fonts.sansSemiBold, fontSize: 11 * s, lineHeight: 16 * s, letterSpacing: 1.6 * s, color: theme.sub }}>
          {upperTr(eyebrow)}
        </CardText>
        <CardText numberOfLines={1} style={{ fontFamily: Fonts.serifSemiBold, fontSize: 20 * s, lineHeight: 26 * s, color: theme.ink }}>{story.title}</CardText>
        <CardText numberOfLines={1} style={{ fontFamily: Fonts.sans, fontSize: 14 * s, lineHeight: 20 * s, color: theme.sub }}>{meta}</CardText>
      </View>
    </View>
  );
}

/** Hikâye kartının raf şeridi: uğranan türlerin renkleri, sığmayan "+N". */
export function ShelfStrip({ colors, more, caption, theme, s }: PartProps & { colors: string[]; more: number; caption: string }) {
  // CSS gibi: 7 yuva satıra sığmazsa karolar eşit daralır.
  const tile = { width: 52 * s, height: 78 * s, borderRadius: 4 * s, flexShrink: 1 };
  return (
    <View>
      <View style={{ flexDirection: 'row', gap: 10 * s }}>
        {colors.map((color, index) => <View key={index} style={[tile, { backgroundColor: color }]} />)}
        {more > 0 ? (
          <View style={[tile, { borderWidth: 1.5, borderStyle: 'dashed', borderColor: theme.light ? WrappedColors.hairline : theme.divider, alignItems: 'center', justifyContent: 'center' }]}>
            <CardText style={{ fontFamily: Fonts.sansSemiBold, fontSize: 12 * s, lineHeight: 16 * s, color: theme.light ? WrappedColors.inkFaint : theme.sub }}>
              +{more.toLocaleString('tr-TR')}
            </CardText>
          </View>
        ) : null}
      </View>
      <CardText style={{ fontFamily: Fonts.sans, fontSize: 13 * s, lineHeight: 19 * s, marginTop: 10 * s, color: theme.light ? WrappedColors.inkFaint : theme.sub }}>
        {caption}
      </CardText>
    </View>
  );
}

/** Avatar(96, gül halka) + ad + künye. Gizli varyant: çiçekli avatar, "bir yazar". */
export function AuthorBlock({ author, hidden, hiddenName, hiddenSub, theme, s }: PartProps & {
  author: WrappedAuthorRef; hidden?: boolean; hiddenName: string; hiddenSub: string;
}) {
  const size = 96 * s;
  const name = hidden ? hiddenName : author.displayName;
  const sub = hidden ? hiddenSub : [author.username ? `@${author.username}` : null, author.topStoryTitle].filter(Boolean).join(' · ');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 * s }}>
      <View style={{
        width: size, height: size, borderRadius: size / 2, borderWidth: 3 * s, borderColor: WrappedColors.rose,
        backgroundColor: hidden ? WrappedColors.nightPurple : WrappedColors.roseSoft, alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
      }}>
        {hidden ? (
          <BloomMark size={44 * s} color={WrappedColors.rose} coreColor={WrappedColors.honey} />
        ) : author.profileImage ? (
          <Image source={{ uri: author.profileImage }} style={{ width: size, height: size }} contentFit="cover" />
        ) : (
          <CardText style={{ fontFamily: Fonts.serifSemiBold, fontSize: 44 * s, lineHeight: 57 * s, color: WrappedColors.rose }}>
            {upperTr(name.trim().charAt(0) || 'B')}
          </CardText>
        )}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <CardText numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: Fonts.serifSemiBold, fontSize: 40 * s, lineHeight: 52 * s, color: theme.ink }}>
          {name}
        </CardText>
        {sub ? <CardText numberOfLines={1} style={{ fontFamily: Fonts.sans, fontSize: 15 * s, lineHeight: 20 * s, color: theme.sub }}>{sub}</CardText> : null}
      </View>
    </View>
  );
}
