package expo.modules.blumaappicon

import android.content.ComponentName
import android.content.Context
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Alternatif uygulama ikonu: başlatıcıdaki her ikon bir activity-alias
 * (plugins/withAppIcons.js). Varsayılanın bileşen adı `.MainActivity` olarak
 * KALIR (gerçek aktivite `.MainActivityImpl`); güncellemede başlatıcı ikonu
 * kaybolmasın diye. Alternatifler `.AppIcon_<id>` (id'deki "-" yerine "_").
 *
 * Görünen görevi başlatan alias kapatılırsa sistem görevi kapatır; bu yüzden
 * seçim kaydedilir ve değişim uygulama arka plana geçince yapılır.
 */
class BlumaAppIconModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val prefs
    get() = context.getSharedPreferences("bluma-app-icon", Context.MODE_PRIVATE)

  override fun definition() = ModuleDefinition {
    Name("BlumaAppIcon")

    AsyncFunction("supportsAlternateIcons") { aliases().keys.any { it != DEFAULT } }

    /** Başlatıcıdaki (uygulanmış) ikon. */
    AsyncFunction("getAppIcon") { current() }

    /** Arka plana geçişte uygulanacak seçim; yoksa null. */
    AsyncFunction("getPendingAppIcon") { prefs.getString(PENDING, null) }

    /** "scheduled": arka plana geçişte uygulanacak; "applied": zaten o ikonda. */
    AsyncFunction("setAppIcon") { id: String ->
      if (!aliases().containsKey(id)) throw UnknownIconException(id)
      if (id == current()) {
        prefs.edit().remove(PENDING).apply()
        "applied"
      } else {
        prefs.edit().putString(PENDING, id).apply()
        "scheduled"
      }
    }

    OnActivityEntersBackground { applyPending() }
  }

  private fun applyPending() {
    val id = prefs.getString(PENDING, null) ?: return
    val all = aliases()
    val target = all[id] ?: return prefs.edit().remove(PENDING).apply()
    val pm = context.packageManager
    // Önce yenisi açılır, sonra diğerleri kapanır: başlatıcıda ikonsuz an olmasın.
    pm.setComponentEnabledSetting(target, PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP)
    for ((other, component) in all) {
      if (other == id) continue
      pm.setComponentEnabledSetting(component, PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP)
    }
    prefs.edit().remove(PENDING).apply()
  }

  /** Açık olan alias; hiçbiri açık görünmüyorsa varsayılan. */
  private fun current(): String {
    val pm = context.packageManager
    return aliasInfos().firstOrNull { (_, info) ->
      when (pm.getComponentEnabledSetting(ComponentName(context.packageName, info.name))) {
        PackageManager.COMPONENT_ENABLED_STATE_ENABLED -> true
        PackageManager.COMPONENT_ENABLED_STATE_DEFAULT -> info.enabled
        else -> false
      }
    }?.first ?: DEFAULT
  }

  private fun aliases(): Map<String, ComponentName> =
    aliasInfos().associate { (id, info) -> id to ComponentName(context.packageName, info.name) }

  /** Manifestteki ikon alias'ları (kapalılar dahil): `.MainActivity` → default, `.AppIcon_x_y` → x-y. */
  @Suppress("DEPRECATION")
  private fun aliasInfos(): List<Pair<String, ActivityInfo>> {
    val flags = PackageManager.GET_ACTIVITIES or PackageManager.MATCH_DISABLED_COMPONENTS
    val activities = context.packageManager.getPackageInfo(context.packageName, flags).activities ?: return emptyList()
    return activities.filter { it.targetActivity != null }.mapNotNull { info ->
      val simple = info.name.substringAfterLast('.')
      when {
        simple == "MainActivity" -> DEFAULT to info
        simple.startsWith(PREFIX) -> simple.removePrefix(PREFIX).replace('_', '-') to info
        else -> null
      }
    }
  }

  private class UnknownIconException(id: String) : CodedException("Bilinmeyen ikon: $id")

  companion object {
    private const val DEFAULT = "default"
    private const val PREFIX = "AppIcon_"
    private const val PENDING = "pending"
  }
}
