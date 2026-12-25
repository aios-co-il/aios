package co.il.aios.carmen

import android.view.Window
import android.widget.EditText
import android.widget.ScrollView
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat

/**
 * Keeps the chat's input ready for typing. A message bubble can be selected, so it takes focus:
 * `fullScroll(FOCUS_DOWN)` moved the focus onto the newest bubble and the cursor left the input
 * after every send. Scrolling by position leaves the focus where it is.
 */
object ChatInputFocus {
    /** Scrolls to the newest message without taking the focus from the input. */
    fun scrollToEnd(scroll: ScrollView) {
        scroll.post { scroll.smoothScrollTo(0, scroll.getChildAt(0)?.height ?: 0) }
    }

    /** Puts the cursor in the input and opens the keyboard, as when the chat opens or a message goes. */
    fun ready(window: Window, input: EditText) {
        input.requestFocus()
        input.post { WindowCompat.getInsetsController(window, input).show(WindowInsetsCompat.Type.ime()) }
    }
}
