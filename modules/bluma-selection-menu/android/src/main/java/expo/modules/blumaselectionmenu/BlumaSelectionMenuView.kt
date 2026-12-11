package expo.modules.blumaselectionmenu

import android.content.Context
import android.graphics.Rect
import android.text.Selection
import android.text.Spannable
import android.view.ActionMode
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.Menu
import android.view.MenuItem
import android.view.View
import android.view.View.OnLayoutChangeListener
import android.view.ViewGroup
import android.widget.TextView
import androidx.core.view.ViewCompat
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView

/**
 * Çocuğundaki TextView'ın (RN ReactTextView) seçim menüsünü yönetir.
 * - Sistem kipi: maddelerimiz menünün başına eklenir, dokununca `onMenuAction`.
 * - Gizli kip: sistem menüsü boş kalır, seçim ve sınırı `onSelectionChange` ile
 *   JS'e gider; tutamaçlar sistemin kendisidir.
 */
class BlumaSelectionMenuView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val onMenuAction by EventDispatcher()
  private val onSelectionChange by EventDispatcher()
  private val onAccessibilityComment by EventDispatcher()

  var actions: List<Pair<String, String>> = emptyList()
  var hideSystemMenu = false
  private var clearToken: Int? = null
  private var textView: TextView? = null
  private val paragraphs = ParagraphAccessibility(this, { textView }) { onAccessibilityComment(mapOf("paragraph" to it)) }
  private val relayout = OnLayoutChangeListener { _, _, _, _, _, _, _, _, _ -> paragraphs.invalidateRoot() }

  /** 3.11.2: boş değilse TalkBack metni paragraf paragraf okur (çocuk TextView gizlenir). */
  val paragraphStarts get() = paragraphs.starts
  val commentLabel get() = paragraphs.commentLabel

  fun updateParagraphs(starts: List<Int>, commentLabel: String) {
    paragraphs.starts = starts
    paragraphs.commentLabel = commentLabel
    applyParagraphMode()
    paragraphs.invalidateRoot()
  }

  private fun applyParagraphMode() {
    val active = paragraphs.starts.isNotEmpty()
    ViewCompat.setAccessibilityDelegate(this, if (active) paragraphs else null)
    textView?.importantForAccessibility =
      if (active) IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS else IMPORTANT_FOR_ACCESSIBILITY_AUTO
  }

  override fun dispatchHoverEvent(event: MotionEvent): Boolean =
    (paragraphs.starts.isNotEmpty() && paragraphs.dispatchHoverEvent(event)) || super.dispatchHoverEvent(event)

  override fun dispatchKeyEvent(event: KeyEvent): Boolean =
    (paragraphs.starts.isNotEmpty() && paragraphs.dispatchKeyEvent(event)) || super.dispatchKeyEvent(event)

  fun updateClearToken(token: Int) {
    if (clearToken != null && clearToken != token) clearSelection()
    clearToken = token
  }

  override fun onViewAdded(child: View?) {
    super.onViewAdded(child)
    child?.let(::findTextView)?.let(::attach)
  }

  private fun findTextView(view: View): TextView? {
    if (view is TextView) return view
    if (view is ViewGroup) {
      for (index in 0 until view.childCount) findTextView(view.getChildAt(index))?.let { return it }
    }
    return null
  }

  private fun attach(view: TextView) {
    if (textView === view) return
    textView?.removeOnLayoutChangeListener(relayout)
    textView = view
    view.customSelectionActionModeCallback = callback
    view.addOnLayoutChangeListener(relayout)
    applyParagraphMode()
  }

  private fun clearSelection() {
    val view = textView ?: return
    (view.text as? Spannable)?.let(Selection::removeSelection)
    view.clearFocus()
    emitSelection()
  }

  private fun emitSelection() {
    val view = textView ?: return
    val start = maxOf(0, minOf(view.selectionStart, view.selectionEnd))
    val end = maxOf(0, maxOf(view.selectionStart, view.selectionEnd))
    val rect = if (end > start) selectionBounds(view, start, end) else null
    val density = resources.displayMetrics.density
    onSelectionChange(mapOf(
      "start" to start,
      "end" to end,
      "x" to (rect?.left ?: 0) / density,
      "y" to (rect?.top ?: 0) / density,
      "width" to (rect?.width() ?: 0) / density,
      "height" to (rect?.height() ?: 0) / density,
    ))
  }

  /** Seçimin pencere koordinatındaki sınırı (px). */
  private fun selectionBounds(view: TextView, start: Int, end: Int): Rect? {
    val layout = view.layout ?: return null
    val firstLine = layout.getLineForOffset(start)
    val lastLine = layout.getLineForOffset(end)
    val left = if (firstLine == lastLine) layout.getPrimaryHorizontal(start) else layout.getLineLeft(firstLine)
    val right = if (firstLine == lastLine) layout.getPrimaryHorizontal(end) else layout.getLineRight(firstLine)
    val location = IntArray(2)
    view.getLocationInWindow(location)
    val offsetX = location[0] + view.totalPaddingLeft - view.scrollX
    val offsetY = location[1] + view.totalPaddingTop - view.scrollY
    var minX = minOf(left, right)
    var maxX = maxOf(left, right)
    for (line in firstLine + 1..lastLine) {
      minX = minOf(minX, layout.getLineLeft(line))
      maxX = maxOf(maxX, layout.getLineRight(line))
    }
    return Rect(
      offsetX + minX.toInt(),
      offsetY + layout.getLineTop(firstLine),
      offsetX + maxX.toInt(),
      offsetY + layout.getLineBottom(lastLine),
    )
  }

  private val callback = object : ActionMode.Callback {
    override fun onCreateActionMode(mode: ActionMode, menu: Menu): Boolean {
      if (hideSystemMenu) {
        menu.clear()
      } else {
        actions.forEachIndexed { index, (_, title) -> menu.add(Menu.NONE, ITEM_BASE + index, index, title) }
      }
      emitSelection()
      return true
    }

    override fun onPrepareActionMode(mode: ActionMode, menu: Menu): Boolean {
      if (hideSystemMenu && menu.size() > 0) {
        menu.clear()
        emitSelection()
        return true
      }
      emitSelection()
      return false
    }

    override fun onActionItemClicked(mode: ActionMode, item: MenuItem): Boolean {
      val index = item.itemId - ITEM_BASE
      val action = actions.getOrNull(index) ?: return false
      val view = textView ?: return false
      val start = maxOf(0, minOf(view.selectionStart, view.selectionEnd))
      val end = maxOf(0, maxOf(view.selectionStart, view.selectionEnd))
      onMenuAction(mapOf(
        "key" to action.first,
        "start" to start,
        "end" to end,
        "text" to view.text.subSequence(start, end).toString(),
      ))
      mode.finish()
      clearSelection()
      return true
    }

    override fun onDestroyActionMode(mode: ActionMode) {
      emitSelection()
    }
  }

  private companion object {
    // Sistem maddeleriyle çakışmayan kimlik aralığı.
    const val ITEM_BASE = 0x426C0000
  }
}
