package co.il.aios.carmen

import android.os.Handler
import android.os.Looper
import android.util.Log
import kotlin.concurrent.thread

/**
 * Brings the projects' answers into their conversations while the chat screen is visible
 * ([start] to [stop]): the ones that came while it was closed too, on the first read. Main thread.
 */
class ProjectInbox {
    private val main = Handler(Looper.getMainLooper())
    private var reading = false

    private val tick = object : Runnable {
        override fun run() {
            read()
            main.postDelayed(this, ProjectReplies.POLL_MS)
        }
    }

    fun start() {
        stop()
        tick.run()
    }

    fun stop() = main.removeCallbacks(tick)

    private fun read() {
        if (reading) return
        val due = CarmenChat.dueWatches(System.currentTimeMillis())
        if (due.isEmpty()) return

        reading = true
        thread(name = "carmen-chat-projects") {
            val answers = due.map { watch ->
                watch to runCatching { watch.replies.poll(watch.conversation) }
                    .onFailure { Log.w(TAG, "Reading a project's answers failed; trying again", it) }
                    .getOrDefault(emptyList())
            }
            main.post {
                reading = false
                CarmenChat.deliver(answers, System.currentTimeMillis())
            }
        }
    }

    private companion object {
        const val TAG = "ProjectInbox"
    }
}
