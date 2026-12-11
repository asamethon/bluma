import ExpoModulesCore

/**
 * iOS'ta seçilebilir metin yamalı react-native-uitextview'dur (scripts/nativePatches/uitextview.cjs).
 * Bu modül yalnız binary yeteneğini bildirir: `singleText` = satır başlangıçları ve paragraf başına
 * VoiceOver öğeleri bu binary'nin yamasında var (3.11.2). Eski binary'de modül yoktur.
 */
public class BlumaSelectionMenuModule: Module {
  public func definition() -> ModuleDefinition {
    Name("BlumaSelectionMenu")

    Constant("singleText") { true }
  }
}
