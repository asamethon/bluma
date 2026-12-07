package expo.modules.blumaselectionmenu

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

class MenuActionRecord : Record {
  @Field val key: String = ""
  @Field val title: String = ""
}

/**
 * Okuyucunun metin seçimi menüsü (Android). İçindeki RN <Text selectable>'ın
 * seçim aksiyon kipine kendi maddelerimizi ekler ya da sistem menüsünü gizleyip
 * seçimi JS'e bildirir (menüyü JS çizer). Metin RN Text olarak kalır.
 */
class BlumaSelectionMenuModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("BlumaSelectionMenu")

    View(BlumaSelectionMenuView::class) {
      Events("onMenuAction", "onSelectionChange")

      Prop("menuActions") { view: BlumaSelectionMenuView, actions: List<MenuActionRecord> ->
        view.actions = actions.map { it.key to it.title }
      }

      Prop("hideSystemMenu") { view: BlumaSelectionMenuView, hide: Boolean ->
        view.hideSystemMenu = hide
      }

      Prop("clearSelectionToken") { view: BlumaSelectionMenuView, token: Int ->
        view.updateClearToken(token)
      }
    }
  }
}
