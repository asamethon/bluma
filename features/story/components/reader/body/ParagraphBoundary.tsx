import { logger } from '@/utils/logger';
import { Component, type ReactNode } from 'react';
import { Text, type StyleProp, type TextStyle } from 'react-native';
import { wellFormed } from '@/modules/bluma-selection-menu/src/wellFormed';
import { plainParagraph } from '../../../utils/readerSafeText';

type Props = { text: string; style: StyleProp<TextStyle>; children: ReactNode };

/**
 * Okuyucunun paragraf başına hata sınırı: bir paragrafı çizerken atılan hata
 * (beklenmedik biçim, eski veri) bütün okuyucuyu kök hata ekranına düşürmez;
 * o paragraf biçimsiz düz metin olarak çizilir, medya işareti atlanır.
 */
export class ParagraphBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    logger.error('Okuyucu paragrafı çizilemedi, düz metne düşüldü:', error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const text = plainParagraph(this.props.text);
    return text ? <Text style={this.props.style}>{wellFormed(text)}</Text> : null;
  }
}
