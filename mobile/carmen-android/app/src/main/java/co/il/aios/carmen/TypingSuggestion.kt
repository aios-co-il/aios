package co.il.aios.carmen

import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.View
import android.widget.TextView
import org.json.JSONObject
import java.io.IOException
import kotlin.concurrent.thread

/**
 * The line under the chat input that offers what the user typed with its mistakes fixed. It asks
 * `suggest-correction` once they pause; a tap hands the fixed text to [onAccept], the cross waves
 * it off, and typing on takes it away. Nothing is ever replaced without that tap. Main thread.
 */
class TypingSuggestion(
    private val account: AiosAccount,
    private val row: View,
    private val label: TextView,
    dismiss: View,
    private val onAccept: (String) -> Unit,
) {
    private val main = Handler(Looper.getMainLooper())
    private var typed = ""
    private var offered: String? = null

    /** A text the user took or waved off, which is not asked about again. */
    private var settled: String? = null

    /** The organization that has no suggestions: its users' words are not sent. */
    private var offFor: String? = null

    init {
        label.setOnClickListener { offered?.let(::accept) }
        dismiss.setOnClickListener {
            settled = typed
            hide()
        }
    }

    /** The input now holds [text], typed by the user. */
    fun onTyped(text: String) {
        if (text.trim() == typed) return
        clear()
        typed = text.trim()
        if (typed != settled && isWorthAsking(typed)) main.postDelayed(::ask, PAUSE_MS)
    }

    /** Drops the offer and any question on its way: dictation fills the input, or the screen closes. */
    fun clear() {
        main.removeCallbacksAndMessages(null)
        typed = ""
        hide()
    }

    private fun ask() {
        val text = typed
        if (offFor != null && offFor == account.organization?.id) return
        thread(name = "carmen-typing-suggestion") {
            runCatching { account.suggestCorrection(text) }
                .onSuccess { answer -> main.post { show(text, answer) } }
                // Only an offer: the message goes as typed without it.
                .onFailure { Log.i(TAG, "No typing suggestion", it) }
        }
    }

    private fun show(text: String, answer: Answer) {
        offFor = answer.tenantId.takeUnless { answer.enabled }
        // Typed on, sent or dictated meanwhile.
        if (text != typed || text == settled) return
        val suggestion = answer.suggestion ?: return
        offered = suggestion
        label.text = label.context.getString(R.string.chat_suggestion, suggestion)
        row.visibility = View.VISIBLE
    }

    private fun accept(suggestion: String) {
        settled = suggestion.trim()
        hide()
        onAccept(suggestion)
    }

    private fun hide() {
        offered = null
        row.visibility = View.GONE
    }

    /** `suggest-correction`'s answer for one text, asked in the organization [tenantId]. */
    data class Answer(val tenantId: String, val enabled: Boolean, val suggestion: String?)

    companion object {
        private const val TAG = "TypingSuggestion"
        private const val PAUSE_MS = 900L

        // A word or two is still being thought of; a longer text was pasted (the function's own limit).
        private val LENGTHS = 8..1_000

        fun isWorthAsking(text: String): Boolean = text.trim().length in LENGTHS

        fun requestBody(tenantId: String, text: String): JSONObject =
            JSONObject().put("tenant_id", tenantId).put("text", text)

        /** Throws on an answer that does not say whether the organization has suggestions. */
        fun parse(tenantId: String, body: String): Answer {
            val json = JSONObject(body)
            if (!json.has("enabled")) throw IOException("suggest-correction returned no answer")
            val suggestion = if (json.isNull("suggestion")) null else json.getString("suggestion").ifBlank { null }
            return Answer(tenantId, json.getBoolean("enabled"), suggestion)
        }
    }
}
