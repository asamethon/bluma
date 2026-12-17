import ExpoModulesCore
import UIKit

/**
 Alternatif uygulama ikonu. İkon setleri asset catalog'da `AppIcon-<id>` adıyla
 durur (plugins/withAppIcons.js); JS yalnız `<id>` ya da "default" görür.

 `setAlternateIconName` her çağrıda sistem uyarısını gösterir; resmî olarak
 kapatılamaz. Uygulama ön planda değilken çağrı hata verir, JS tarafı ön plana
 dönüşte bir kez yeniden dener.
 */
public class BlumaAppIconModule: Module {
  private static let prefix = "AppIcon-"

  public func definition() -> ModuleDefinition {
    Name("BlumaAppIcon")

    AsyncFunction("supportsAlternateIcons") { () -> Bool in
      UIApplication.shared.supportsAlternateIcons
    }.runOnQueue(.main)

    AsyncFunction("getAppIcon") { () -> String in
      guard let name = UIApplication.shared.alternateIconName, name.hasPrefix(Self.prefix) else {
        return "default"
      }
      return String(name.dropFirst(Self.prefix.count))
    }.runOnQueue(.main)

    /// iOS'ta bekleyen seçim olmaz: değişim hemen uygulanır.
    AsyncFunction("getPendingAppIcon") { () -> String? in nil }

    /// iOS'ta değişim hemen olur: "applied".
    AsyncFunction("setAppIcon") { (id: String, promise: Promise) in
      let target: String? = id == "default" ? nil : Self.prefix + id
      guard UIApplication.shared.supportsAlternateIcons else {
        promise.reject("E_UNSUPPORTED", "Alternatif ikon desteklenmiyor")
        return
      }
      if UIApplication.shared.alternateIconName == target {
        promise.resolve("applied")
        return
      }
      UIApplication.shared.setAlternateIconName(target) { error in
        if let error {
          promise.reject("E_SET_ICON", error.localizedDescription)
        } else {
          promise.resolve("applied")
        }
      }
    }.runOnQueue(.main)
  }
}
