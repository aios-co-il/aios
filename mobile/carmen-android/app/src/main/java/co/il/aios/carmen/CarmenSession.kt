package co.il.aios.carmen

import android.os.Handler
import android.os.Looper

/**
 * What the Carmen screen shows during an activation: her state and the conversation lines.
 * The service writes it from any thread; observers are called on the main thread.
 */
object CarmenSession {
    enum class State { ACKNOWLEDGING, CONNECTING, LISTENING, THINKING, SPEAKING, ENDED }

    data class Snapshot(val state: State, val lines: List<String>, val notice: String?)

    private val main = Handler(Looper.getMainLooper())
    private val observers = mutableSetOf<(Snapshot) -> Unit>()

    /** Carmen's voice level 0..1 while she speaks; drives the glow behind her portrait. */
    @Volatile
    var voiceLevel = 0f

    /** The caller's voice level 0..1 from the microphone; the call's screen frame follows it while she listens. */
    @Volatile
    var hearingLevel = 0f

    /** The user muted their microphone on the call screen; nothing is sent while true. */
    @Volatile
    var micMuted = false

    @Volatile
    var snapshot = Snapshot(State.ENDED, emptyList(), null)
        private set

    fun begin() {
        micMuted = false
        publish(Snapshot(State.ACKNOWLEDGING, emptyList(), null))
    }

    /** Tells the observers again, so a change of [micMuted] reaches the call screen. */
    fun refresh() = publish(snapshot)

    fun setState(state: State) {
        if (snapshot.state != state) publish(snapshot.copy(state = state))
    }

    fun addLine(line: String) = publish(snapshot.copy(lines = (snapshot.lines + line).takeLast(MAX_LINES)))

    fun notice(text: String) = publish(snapshot.copy(notice = text))

    fun observe(observer: (Snapshot) -> Unit) {
        observers += observer
        observer(snapshot)
    }

    fun unobserve(observer: (Snapshot) -> Unit) {
        observers -= observer
    }

    @Synchronized
    private fun publish(next: Snapshot) {
        snapshot = next
        main.post { observers.toList().forEach { it(next) } }
    }

    private const val MAX_LINES = 20
}
