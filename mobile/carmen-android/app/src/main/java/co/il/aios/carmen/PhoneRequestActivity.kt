package co.il.aios.carmen

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.util.Log
import android.view.View
import android.widget.Button
import android.widget.TextView
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.Lifecycle
import kotlin.concurrent.thread

/**
 * One [PhoneRequest], opened from its notification or from the link Lilo or Zumi sent
 * (`/phone/<id>`), or chosen from all that wait when their bundle was tapped ([listIntent]). Any app can open this screen, so it only shows what the signed-in user asked
 * for, and nothing runs before their tap here.
 */
class PhoneRequestActivity : AppCompatActivity() {
    private val requests by lazy { PhoneRequests(this) }
    private var id: String? = null

    /** Whether the last sync reached the server, which knows a phone only from that. */
    @Volatile private var synced = false

    /** The request was taken to run, off the main thread; leaving the screen then closes it. */
    @Volatile private var ran = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_phone_request)
        keepClearOfSystemBars()
        findViewById<Button>(R.id.request_close).setOnClickListener { finish() }
        id = PhoneRequestWire.idIn(intent.data?.path)
        if (AiosAccount(this).choiceOwner != null) {
            load()
        } else {
            say(getString(R.string.request_sign_in), R.string.request_sign_in_open) {
                startActivity(Intent(this, MainActivity::class.java))
                finish()
            }
        }
    }

    override fun onStart() {
        super.onStart()
        PhoneRequests.onScreen = id
    }

    override fun onStop() {
        if (PhoneRequests.onScreen == id) PhoneRequests.onScreen = null
        if (ran) finish()
        super.onStop()
    }

    private fun load() {
        say(getString(R.string.request_loading))
        work {
            synced = RingSync(this).run()
            val waiting = requests.open()
            val listed = id == null && intent.data?.path == LIST_PATH
            val request = if (listed) waiting.singleOrNull() else waiting.firstOrNull { it.id == id }
            when {
                request != null -> prepare(request)
                listed && waiting.isNotEmpty() -> runOnUiThread { choose(waiting) }
                else -> runOnUiThread(::gone)
            }
        }
    }

    /** Choosing one only shows it; it still waits for the tap on its own screen. */
    private fun choose(waiting: List<PhoneRequest>) {
        if (isFinishing || isDestroyed) return
        AlertDialog.Builder(this)
            .setTitle(R.string.request_list_title)
            .setItems(waiting.map { PhoneRequests.describe(this, it) }.toTypedArray()) { _, place -> work { prepare(waiting[place]) } }
            .setOnCancelListener { finish() }
            .show()
    }

    /** Off the main thread: reading the names of all the apps takes a moment. */
    private fun prepare(request: PhoneRequest) {
        val problem = if (request.tool == OpenApp.TOOL) appProblem(PhoneRequestWire.appName(request)) else null
        runOnUiThread { ask(request, problem) }
    }

    private fun ask(request: PhoneRequest, problem: String?) {
        id = request.id
        if (lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)) PhoneRequests.onScreen = id
        requests.seen(request)
        if (problem != null) return say(problem)
        say(PhoneRequests.describe(this, request), R.string.request_run) { run(request) }
    }

    /** Why no single app can be opened for [name], found before the request is used up. */
    private fun appProblem(name: String): String? {
        val found = OpenApp(this).matching(name)
        return when (found.size) {
            0 -> getString(R.string.request_no_app, name)
            1 -> null
            else -> getString(R.string.request_many_apps, name, found.joinToString(", "))
        }
    }

    private fun run(request: PhoneRequest) {
        say(getString(R.string.request_loading))
        work {
            when (requests.take(request.id)) {
                TakenRequest.TAKEN -> {
                    // Before it runs: another app's screen may cover this one at once.
                    ran = true
                    val result = PhoneActions(applicationContext).run(request.tool, request.arguments)
                    // Only "play" waits for a conversation to end, and here there is none.
                    result.afterConversation?.invoke()
                    Log.i(TAG, "${request.tool}: ${result.output}")
                    runOnUiThread { say(PhoneRequests.outcome(this, request)) }
                }
                TakenRequest.UNSUPPORTED -> runOnUiThread { if (synced) say(getString(R.string.request_unsupported)) else offline() }
                TakenRequest.GONE -> runOnUiThread(::gone)
            }
        }
    }

    private fun gone() {
        id?.let(requests::dismiss)
        say(getString(R.string.request_gone))
    }

    /** Off the main thread. Without an answer nothing ran, and trying again shows whether it still waits. */
    private fun work(step: () -> Unit) {
        thread(name = "carmen-phone-request") {
            runCatching(step).onFailure {
                Log.w(TAG, "The phone request failed", it)
                runOnUiThread(::offline)
            }
        }
    }

    private fun offline() = say(getString(R.string.request_offline), R.string.request_retry, ::load)

    private fun say(text: String, action: Int? = null, onTap: () -> Unit = {}) {
        findViewById<TextView>(R.id.request_text).text = text
        findViewById<Button>(R.id.request_action).apply {
            visibility = if (action == null) View.GONE else View.VISIBLE
            action?.let(::setText)
            setOnClickListener { onTap() }
        }
    }

    companion object {
        private const val TAG = "PhoneRequestActivity"
        private const val LIST_PATH = "/phone"

        /** All the requests that wait, for the user to choose one. */
        fun listIntent(context: Context): Intent =
            Intent(context, PhoneRequestActivity::class.java).setData(Uri.parse("${BuildConfig.WEB_URL}$LIST_PATH"))

        fun intent(context: Context, id: String): Intent =
            Intent(context, PhoneRequestActivity::class.java).setData(Uri.parse("${BuildConfig.WEB_URL}/phone/$id"))
    }
}
