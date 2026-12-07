// Bluma yaması (scripts/nativePatches/uitextview.cjs): menü maddeleri, seçim dikdörtgeni,
// son satır konumu ve seçimi JS'ten temizleme. Orijinal: react-native-uitextview 2.7.1.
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
  onTextLayout?: CodegenTypes.BubblingEventHandler<TextLayoutEvent>
  onSelectionChange?: CodegenTypes.BubblingEventHandler<SelectionChangeEvent>
  onMenuAction?: CodegenTypes.BubblingEventHandler<MenuActionEvent>
}

export default codegenNativeComponent<NativeProps>('RNUITextView', {
  excludedPlatforms: ['android'],
})
