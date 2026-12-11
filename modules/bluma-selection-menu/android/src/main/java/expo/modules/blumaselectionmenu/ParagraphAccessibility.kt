package expo.modules.blumaselectionmenu

import android.graphics.Rect
import android.os.Bundle
import android.view.View
import android.widget.TextView
import androidx.core.view.accessibility.AccessibilityNodeInfoCompat
import androidx.core.view.accessibility.AccessibilityNodeInfoCompat.AccessibilityActionCompat
import androidx.customview.widget.ExploreByTouchHelper

/**
 * Tek metin bölümünde (3.11.2) TalkBack her paragrafı ayrı okur: paragraf başına sanal
 * düğüm, sınırı TextView'ın satırlarından. Her düğümde "Yorum yaz" özel eylemi var.
 * Host, TextView'ı saran BlumaSelectionMenuView; koordinatlar host'a göre (px).
 */
class ParagraphAccessibility(
  private val host: View,
  private val textView: () -> TextView?,
  private val onComment: (Int) -> Unit,
) : ExploreByTouchHelper(host) {
  var starts: List<Int> = emptyList()
  var commentLabel: String = ""

  private fun range(index: Int, length: Int): IntRange? {
    val start = starts.getOrNull(index)?.coerceIn(0, length) ?: return null
    val end = (starts.getOrNull(index + 1) ?: length).coerceIn(0, length)
    return if (end > start) start until end else null
  }

  private fun paragraphText(view: TextView, index: Int): String? {
    val range = range(index, view.text.length) ?: return null
    return view.text.subSequence(range.first, range.last + 1).toString().trim().ifEmpty { null }
  }

  /** TextView'ın host içindeki konumu (iç içe sarmalayıcılar dahil). */
  private fun offsetOf(view: TextView): Pair<Int, Int> {
    var x = view.totalPaddingLeft - view.scrollX
    var y = view.totalPaddingTop - view.scrollY
    var current: View? = view
    while (current != null && current !== host) {
      x += current.left
      y += current.top
      current = current.parent as? View
    }
    return x to y
  }

  private fun bounds(view: TextView, index: Int): Rect? {
    val layout = view.layout ?: return null
    val range = range(index, view.text.length) ?: return null
    val first = layout.getLineForOffset(range.first)
    val last = layout.getLineForOffset(range.last)
    var left = Float.MAX_VALUE
    var right = 0f
    for (line in first..last) {
      left = minOf(left, layout.getLineLeft(line))
      right = maxOf(right, layout.getLineRight(line))
    }
    val (x, y) = offsetOf(view)
    return Rect(x + left.toInt(), y + layout.getLineTop(first), x + right.toInt(), y + layout.getLineBottom(last))
  }

  override fun getVirtualViewAt(x: Float, y: Float): Int {
    val view = textView() ?: return INVALID_ID
    for (index in starts.indices) {
      if (bounds(view, index)?.contains(x.toInt(), y.toInt()) == true) return index
    }
    return INVALID_ID
  }

  override fun getVisibleVirtualViews(ids: MutableList<Int>) {
    val view = textView() ?: return
    for (index in starts.indices) if (paragraphText(view, index) != null) ids.add(index)
  }

  override fun onPopulateNodeForVirtualView(id: Int, node: AccessibilityNodeInfoCompat) {
    val view = textView()
    node.text = view?.let { paragraphText(it, id) } ?: ""
    node.setBoundsInParent(view?.let { bounds(it, id) } ?: Rect(0, 0, 1, 1))
    if (commentLabel.isNotEmpty()) {
      node.addAction(AccessibilityActionCompat(R.id.bluma_a11y_comment, commentLabel))
    }
  }

  override fun onPerformActionForVirtualView(id: Int, action: Int, arguments: Bundle?): Boolean {
    if (action != R.id.bluma_a11y_comment) return false
    onComment(id)
    return true
  }
}
