// Bluma yaması (scripts/nativePatches/uitextview.cjs): menü maddeleri, seçim dikdörtgeni,
// son satır konumu, seçimi JS'ten temizleme; 3.11.2: satır konumları, paragraf başına VoiceOver öğeleri. Orijinal: react-native-uitextview 2.7.1.
import {
  type CodegenTypes,
  type ColorValue,
  type ViewProps,
  codegenNativeComponent,
} from 'react-native'

interface TargetedEvent {
  target: CodegenTypes.Int32
}

interface TextLayoutEvent extends TargetedEvent {
  lines: string[]
  /** Son satırın kullanılan sağ kenarı, son satırın üstü ve yüksekliği (görünüm koordinatı, pt). */
  lastLineRight: CodegenTypes.Double
  lastLineTop: CodegenTypes.Double
  lastLineHeight: CodegenTypes.Double
  /**
   * 3.11.2 tek metin: her görsel satırın metindeki başlangıcı (UTF-16) ve
   * dikdörtgeni (görünüm koordinatı, pt). Paragraf sonu işaretleri ve odak
   * paragrafının yeri bunlardan hesaplanır.
   */
  lineStarts: CodegenTypes.Int32[]
  lineTops: CodegenTypes.Double[]
  lineRights: CodegenTypes.Double[]
  lineHeights: CodegenTypes.Double[]
}

/** VoiceOver: paragraf öğesinin "Yorum yaz" özel eylemi seçildi. */
interface AccessibilityCommentEvent extends TargetedEvent {
  paragraph: CodegenTypes.Int32
}

/**
 * Seçim değişti. `start === end` seçim temizlendi demektir. x/y/width/height
 * seçimin pencere koordinatındaki sınırı (pt); seçim yoksa hepsi 0.
 */
interface SelectionChangeEvent extends TargetedEvent {
  start: CodegenTypes.Int32
  end: CodegenTypes.Int32
  x: CodegenTypes.Double
  y: CodegenTypes.Double
  width: CodegenTypes.Double
  height: CodegenTypes.Double
}

/** Sistem menüsüne eklenen maddeye dokunuldu; seçim olayın ardından temizlenir. */
interface MenuActionEvent extends TargetedEvent {
  key: string
  start: CodegenTypes.Int32
  end: CodegenTypes.Int32
  text: string
}

type EllipsizeMode = 'head' | 'middle' | 'tail' | 'clip'

interface NativeProps extends ViewProps {
  numberOfLines?: CodegenTypes.Int32
  allowFontScaling?: CodegenTypes.WithDefault<boolean, true>
  ellipsizeMode?: CodegenTypes.WithDefault<EllipsizeMode, 'tail'>
  selectable?: boolean
  selectionColor?: ColorValue
  /** Sistem menüsünün başına eklenecek maddeler (anahtar ve başlık aynı sırada). */
  // Codegen ayrıştırıcısı dizi propunu ReadonlyArray<T> biçiminde bekler.
  // eslint-disable-next-line @typescript-eslint/array-type
  menuActionKeys?: ReadonlyArray<string>
  // eslint-disable-next-line @typescript-eslint/array-type
  menuActionTitles?: ReadonlyArray<string>
  /** true: sistem menüsü hiç açılmaz (menüyü JS çizer), tutamaçlar kalır. */
  hideSystemMenu?: CodegenTypes.WithDefault<boolean, false>
  /** Değiştikçe etkin seçim temizlenir. */
  clearSelectionToken?: CodegenTypes.WithDefault<CodegenTypes.Int32, 0>
  /**
   * 3.11.2: doluysa metin VoiceOver'a tek öğe değil, paragraf başına öğe olarak
   * verilir (her başlangıç bir paragraf). Başlık boş değilse her öğede
   * "Yorum yaz" özel eylemi olur.
   */
  // eslint-disable-next-line @typescript-eslint/array-type
  accessibilityParagraphStarts?: ReadonlyArray<CodegenTypes.Int32>
  accessibilityCommentTitle?: string
  onTextLayout?: CodegenTypes.BubblingEventHandler<TextLayoutEvent>
  onSelectionChange?: CodegenTypes.BubblingEventHandler<SelectionChangeEvent>
  onMenuAction?: CodegenTypes.BubblingEventHandler<MenuActionEvent>
  onAccessibilityComment?: CodegenTypes.BubblingEventHandler<AccessibilityCommentEvent>
}

export default codegenNativeComponent<NativeProps>('RNUITextView', {
  excludedPlatforms: ['android'],
})
