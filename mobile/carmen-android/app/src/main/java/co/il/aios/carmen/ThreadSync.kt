package co.il.aios.carmen

import android.os.Handler
import android.os.Looper
import android.util.Log
import kotlin.concurrent.thread

/**
 * Keeps the conversation on screen, with a project or with the user's own Claude, in step with
 * what the user said to it on WhatsApp, on calls and in Claude, while the chat screen is visible
 * ([start] to [stop]). Main thread.
 */
class ThreadSync(private val account: AiosAccount) {
    private val main = Handler(Looper.getMainLooper())
    private var reading = false
    private var readKey: String? = null
    private var readAt = 0L

    /** Who was asked about ([AiosAccount.choiceOwner]) and whether they have their own Claude; asked once a visit. */
    @Volatile private var ownClaude: Pair<String, Boolean>? = null

    private val tick = object : Runnable {
        override fun run() {
            read()
            main.postDelayed(this, TICK_MS)
        }
    }

    /** Reads at once, then every [EVERY_MS], and as soon as another conversation is on screen. */
    fun start() {
        stop()
        readAt = 0
        ownClaude = null
        tick.run()
    }

    fun stop() = main.removeCallbacks(tick)

    private fun read() {
        val key = CarmenChat.current.project?.id
        val owner = account.choiceOwner ?: return
        if (key == null && ownClaude == owner to false) return
        val now = System.currentTimeMillis()
        if (reading || CarmenChat.busy || (key == readKey && now - readAt < EVERY_MS)) return

        reading = true
        readKey = key
        readAt = now
        thread(name = "carmen-chat-thread") {
            val said = runCatching { rows(key, owner)?.let(SharedThread::parse) }
                .onFailure { Log.w(TAG, "Reading the shared thread failed; trying again", it) }
                .getOrNull()
            main.post {
                reading = false
                // The app may have moved to another organization meanwhile.
                if (said != null && account.choiceOwner == owner) CarmenChat.showThread(key, said)
            }
        }
    }

    /** Blocking. The thread of project [key], or of the user's own Claude; null for a user without one. */
    private fun rows(key: String?, owner: String): String? {
        if (key != null) return account.projectThread(SharedThread.body(key))
        val known = ownClaude?.takeIf { it.first == owner } ?: (owner to account.hasOwnClaude()).also { ownClaude = it }
        return if (known.second) account.ownClaudeThread() else null
    }

    private companion object {
        const val TAG = "ThreadSync"
        const val TICK_MS = 2_000L
        const val EVERY_MS = 20_000L
    }
}
