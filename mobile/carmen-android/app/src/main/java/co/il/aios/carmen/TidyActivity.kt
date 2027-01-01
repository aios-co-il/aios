package co.il.aios.carmen

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.util.Log
import android.view.View
import android.widget.Button
import android.widget.ListView
import android.widget.TextView
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.IntentSenderRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import kotlin.concurrent.thread

/**
 * What can be tidied, of one kind ([TidyKind]), opened by the assistant ([TidyPhone]): it searches, the
 * user ticks groups and approves, and the last approval can be taken back. Nothing on the phone
 * changes without a tap here.
 */
class TidyActivity : AppCompatActivity() {
    private lateinit var kind: TidyKind
    private lateinit var job: TidyJob
    private lateinit var rows: TidyRows
    private val pictures = TidyPictures()

    /** A search or a change runs; the buttons wait for it. */
    private var busy = false

    /** The list is what the last search found; false while none succeeded. */
    @Volatile private var searched = false

    /** What the last approval did, shown above the list that the new search finds. */
    private var lastDone = ""
    private var afterSystem: (() -> String)? = null

    private val askPermissions: ActivityResultLauncher<Array<String>> = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
        if (allowed()) search() else showMissingPermission()
    }

    private val askSystem: ActivityResultLauncher<IntentSenderRequest> = registerForActivityResult(ActivityResultContracts.StartIntentSenderForResult()) { answer ->
        val accepted = afterSystem
        afterSystem = null
        if (answer.resultCode == RESULT_OK && accepted != null) work { settle(TidyOutcome.Done(accepted())) } else render()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_tidy)
        keepClearOfSystemBars()
        kind = TidyKind.entries.firstOrNull { it.name == intent.getStringExtra(KIND) } ?: return finish()
        job = kind.job(applicationContext)
        rows = TidyRows(pictures) { render() }

        findViewById<TextView>(R.id.tidy_title).setText(kind.title)
        findViewById<ListView>(R.id.tidy_list).adapter = rows
        findViewById<Button>(R.id.tidy_close).setOnClickListener { finish() }
        findViewById<Button>(R.id.tidy_all).setOnClickListener { rows.tickAll(rows.picked().size < rows.count) }
        findViewById<Button>(R.id.tidy_approve).setOnClickListener {
            val picked = rows.picked()
            work { settle(job.apply(picked)) }
        }
        findViewById<Button>(R.id.tidy_undo).setOnClickListener { work { settle(job.undo()) } }
        when {
            allowed() -> search()
            job.permissions.isEmpty() -> showMissingPermission()
            else -> askPermissions.launch(job.permissions.toTypedArray())
        }
    }

    override fun onRestart() {
        super.onRestart()
        // Back from the phone's settings, where the permission may have been given.
        if (findViewById<View>(R.id.tidy_permission).visibility == View.VISIBLE && allowed()) search()
    }

    override fun onDestroy() {
        pictures.stop()
        super.onDestroy()
    }

    private fun allowed() = job.permissions.all { checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED } &&
        (!job.allFilesAccess || PhoneDocuments.allowed())

    private fun search() = work {
        searched = false
        val groups = job.scan(::showProgress) { isDestroyed }
        runOnUiThread {
            busy = false
            searched = true
            rows.show(groups)
        }
    }

    /** Runs on the working thread: says how the change ended and searches again, or asks Android first. */
    private fun settle(outcome: TidyOutcome) = runOnUiThread {
        busy = false
        when (outcome) {
            is TidyOutcome.Done -> {
                lastDone = outcome.message
                search()
            }
            is TidyOutcome.AskSystem -> {
                afterSystem = outcome.accepted
                render()
                askSystem.launch(IntentSenderRequest.Builder(outcome.dialog).build())
            }
        }
    }

    /** One [step] at a time, off the main thread. A failed one says so and leaves the list as it was. */
    private fun work(step: () -> Unit) {
        if (busy) return
        busy = true
        render()
        thread(name = "carmen-tidy") {
            runCatching(step).onFailure {
                Log.w(TAG, "Tidying ${kind.apiName} failed", it)
                runOnUiThread {
                    busy = false
                    lastDone = getString(R.string.tidy_failed)
                    render()
                }
            }
        }
    }

    private fun showProgress(done: Int, total: Int) = runOnUiThread {
        if (busy) findViewById<TextView>(R.id.tidy_note).text = getString(R.string.tidy_progress, done, total)
    }

    private fun render() {
        if (isDestroyed) return
        val picked = rows.picked().size
        findViewById<View>(R.id.tidy_permission).visibility = View.GONE
        findViewById<TextView>(R.id.tidy_note).text = when {
            busy -> getString(R.string.tidy_working)
            !searched -> ""
            rows.count == 0 -> getString(R.string.tidy_nothing)
            else -> getString(kind.note)
        }
        findViewById<TextView>(R.id.tidy_done).apply {
            text = lastDone
            visibility = if (lastDone.isEmpty()) View.GONE else View.VISIBLE
        }
        findViewById<Button>(R.id.tidy_all).apply {
            visibility = if (rows.count == 0) View.GONE else View.VISIBLE
            setText(if (picked < rows.count) R.string.tidy_tick_all else R.string.tidy_tick_none)
            isEnabled = !busy
        }
        findViewById<Button>(R.id.tidy_approve).apply {
            visibility = if (rows.count == 0) View.GONE else View.VISIBLE
            text = getString(kind.approve, picked)
            isEnabled = !busy && picked > 0
            alpha = if (isEnabled) 1f else DISABLED_ALPHA
        }
        findViewById<Button>(R.id.tidy_undo).apply {
            visibility = if (job.canUndo()) View.VISIBLE else View.GONE
            isEnabled = !busy
        }
    }

    private fun showMissingPermission() {
        render()
        findViewById<TextView>(R.id.tidy_note).setText(R.string.tidy_permission_needed)
        findViewById<Button>(R.id.tidy_permission).apply {
            visibility = View.VISIBLE
            // After a second refusal Android shows no request any more: only the settings are left.
            val canAsk = job.permissions.any(::shouldShowRequestPermissionRationale)
            setOnClickListener {
                when {
                    canAsk -> askPermissions.launch(job.permissions.toTypedArray())
                    job.allFilesAccess -> startActivity(PhoneDocuments.accessScreen(context))
                    else -> startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null)))
                }
            }
        }
    }

    companion object {
        private const val TAG = "TidyActivity"
        private const val KIND = "kind"

        /** The button's own background looks the same when it can't be pressed. */
        private const val DISABLED_ALPHA = 0.4f

        fun intent(context: Context, kind: TidyKind): Intent =
            Intent(context, TidyActivity::class.java).putExtra(KIND, kind.name)
    }
}
