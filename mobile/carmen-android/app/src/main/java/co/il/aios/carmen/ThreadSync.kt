package co.il.aios.carmen

import android.os.Handler
import android.os.Looper
import android.util.Log
import kotlin.concurrent.thread

/**
 * Keeps the project's conversation on screen in step with what the user said to it on WhatsApp,
 * on calls and in Claude, while the chat screen is visible ([start] to [stop]). Main thread.
 */
class ThreadSync(private val account: AiosAccount) {
    private val main = Handler(Looper.getMainLooper())
    private var reading = false
    private var readKey: String? = null
    private var readAt = 0L

    private val tick = object : Runnable {
        override fun run() {
            read()
            main.postDelayed(this, TICK_MS)
        }
    }

    /** Reads at once, then every [EVERY_MS], and as soon as another conversation is on screen. */
    fun start() {
        stop()
        readKey = null
        tick.run()
    }

    fun stop() = main.removeCallbacks(tick)

    private fun read() {
        val key = CarmenChat.current.project?.id ?: return
        val now = System.currentTimeMillis()
        if (reading || CarmenChat.busy || (key == readKey && now - readAt < EVERY_MS)) return

        reading = true
        readKey = key
        readAt = now
        thread(name = "carmen-chat-thread") {
            val said = runCatching { SharedThread.parse(account.projectThread(SharedThread.body(key))) }
                .onFailure { Log.w(TAG, "Reading the shared thread failed; trying again", it) }
                .getOrNull()
            main.post {
                reading = false
                if (said != null) CarmenChat.showThread(key, said)
            }
        }
    }

    private companion object {
        const val TAG = "ThreadSync"
        const val TICK_MS = 2_000L
        const val EVERY_MS = 20_000L
    }
}
