import { Fonts } from '@/constants/theme';
import React from 'react';
import { Text as RNText, TextStyle } from 'react-native';

import { parseItalic, type ItalicRange } from './italic';

export { normalizeRanges, parseItalic, serializeItalic, type ItalicRange } from './italic';

export function renderInlineFormatting(
  text: string,
  italicStyle: TextStyle = { fontFamily: Fonts.serifItalic }
): React.ReactNode {
  if (!text.includes('_')) return text;
  const { display, ranges } = parseItalic(text);
  return renderWithRanges(display, ranges, italicStyle);
}

export function renderWithRanges(
  display: string,
  ranges: ItalicRange[],
  italicStyle: TextStyle
): React.ReactNode {
  if (!ranges.length) return display;
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  let key = 0;
  for (const r of ranges) {
    if (r.start > cursor) parts.push(display.slice(cursor, r.start));
    parts.push(
      <RNText key={key++} style={italicStyle}>
        {display.slice(r.start, r.end)}
      </RNText>
    );
    cursor = r.end;
  }
  if (cursor < display.length) parts.push(display.slice(cursor));
  return parts;
}
