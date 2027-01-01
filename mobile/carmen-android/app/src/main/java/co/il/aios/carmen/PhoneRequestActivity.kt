package co.il.aios.carmen

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.util.Log
import android.view.View
import android.widget.Button
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import kotlin.concurrent.thread

/**
 * One [PhoneRequest], opened from its notification or from the link Lilo or Zumi sent
 * (`/phone/<id>`). Any app can open this screen, so it only shows what the signed-in user asked
 * for, and nothing runs before their tap here.
 */
class PhoneRequestActivity : AppCompatActivity() {
    private val requests by lazy { PhoneRequests(this) }
    private var id: String? = null

    /** The request ran; leaving the screen closes it. */
    private var ran = false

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
            // The server knows a phone from its first sync, which may not have happened yet.
            RingSync(this).let { if (!it.isFresh(System.currentTimeMillis())) it.run() }
            val request = requests.open().firstOrNull { it.id == id }
            // Reading the names of all the apps takes a moment, so it is done here too.
            val problem = request?.takeIf { it.tool == OpenApp.TOOL }?.let { appProblem(PhoneRequestWire.appName(it)) }
            runOnUiThread { if (request == null) gone() else ask(request, problem) }
        }
    }

    private fun ask(request: PhoneRequest, problem: String?) {
        requests.dismiss(request.id)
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
                    val result = PhoneActions(applicationContext).run(request.tool, request.arguments)
                    // Only "play" waits for a conversation to end, and here there is none.
                    result.afterConversation?.invoke()
                    val done = if (result.afterConversation != null) MediaAction.PLAY.done else result.output
                    runOnUiThread {
                        ran = true
                        say(done)
                    }
                }
                TakenRequest.UNSUPPORTED -> runOnUiThread { say(getString(R.string.request_unsupported)) }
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
                runOnUiThread { say(getString(R.string.request_offline), R.string.request_retry, ::load) }
            }
        }
    }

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

        fun intent(context: Context, id: String): Intent =
            Intent(context, PhoneRequestActivity::class.java).setData(Uri.parse("${BuildConfig.WEB_URL}/phone/$id"))
    }
}
