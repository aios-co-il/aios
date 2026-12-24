package co.il.aios.carmen

import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.View
import android.widget.ArrayAdapter
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ListView
import android.widget.TextView
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.widget.doAfterTextChanged
import kotlin.concurrent.thread

/**
 * The dialog that finds a client or a lead of the app's organization by name and hands it to
 * [onPicked]. The server searches, so an organization with many leads is not read whole.
 */
class RecordingTargetPicker(
    private val activity: AppCompatActivity,
    private val account: AiosAccount,
    private val kind: TargetKind,
    private val onPicked: (RecordingTarget) -> Unit,
) {

    private val handler = Handler(Looper.getMainLooper())
    private val names = ArrayAdapter<String>(activity, android.R.layout.simple_list_item_1)
    private val note = TextView(activity).apply { setPadding(0, dp(12), 0, dp(12)) }
    private var targets: List<RecordingTarget> = emptyList()
    private var searching = 0
    private var closed = false

    fun show() {
        val search = EditText(activity).apply {
            setHint(if (kind == TargetKind.CLIENT) R.string.recording_search_client else R.string.recording_search_lead)
            isSingleLine = true
        }
        val list = ListView(activity).apply { adapter = names }
        val content = LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(8), dp(20), 0)
            addView(search)
            addView(note)
            addView(list, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(LIST_HEIGHT_DP)))
        }
        val dialog = AlertDialog.Builder(activity)
            .setTitle(if (kind == TargetKind.CLIENT) R.string.recording_assign_client else R.string.recording_assign_lead)
            .setView(content)
            .setNegativeButton(R.string.recordings_cancel, null)
            .setOnDismissListener {
                closed = true
                handler.removeCallbacksAndMessages(null)
            }
            .show()

        list.setOnItemClickListener { _, _, position, _ ->
            val target = targets.getOrNull(position) ?: return@setOnItemClickListener
            dialog.dismiss()
            onPicked(target)
        }
        search.doAfterTextChanged { typed ->
            handler.removeCallbacksAndMessages(null)
            handler.postDelayed({ find(typed?.toString().orEmpty()) }, TYPING_PAUSE_MS)
        }
        find("")
    }

    /** Shows what matches [text]; the answer to an older search is dropped. */
    private fun find(text: String) {
        val search = ++searching
        if (targets.isEmpty()) showNote(R.string.recording_targets_loading)
        thread(name = "carmen-recording-targets") {
            val found = runCatching { account.recordingTargets(kind, text) }
            activity.runOnUiThread {
                if (closed || activity.isDestroyed || search != searching) return@runOnUiThread
                found.onFailure { Log.w(TAG, "Searching for a client or lead failed", it) }
                targets = found.getOrDefault(emptyList())
                names.clear()
                names.addAll(targets.map { it.label })
                when {
                    found.isFailure -> showNote(R.string.recording_targets_failed)
                    targets.isEmpty() -> showNote(R.string.recording_targets_none)
                    else -> note.visibility = View.GONE
                }
            }
        }
    }

    private fun showNote(text: Int) {
        note.setText(text)
        note.visibility = View.VISIBLE
    }

    private fun dp(value: Int): Int = (value * activity.resources.displayMetrics.density).toInt()

    private companion object {
        const val TAG = "RecordingTargetPicker"
        const val TYPING_PAUSE_MS = 300L
        const val LIST_HEIGHT_DP = 320
    }
}
