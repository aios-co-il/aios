package co.il.aios.carmen

/**
 * Guards against double activation: a wake phrase only activates Carmen when she is armed
 * (listening and not already in a session) and the cooldown since the last activation and since
 * the last session's end passed, so the end of a call cannot wake her again. A tap is deliberate
 * and does not wait for the cooldown.
 * A session that is never closed expires after [maxSessionMs] so the gate cannot stay stuck.
 */
class ActivationGate(
    private val cooldownMs: Long = DEFAULT_COOLDOWN_MS,
    private val maxSessionMs: Long = DEFAULT_MAX_SESSION_MS,
) {
    enum class State { IDLE, ARMED, ACTIVE }

    var state: State = State.IDLE
        private set
    private var activatedAt: Long? = null
    private var endedAt: Long? = null

    fun arm() {
        state = State.ARMED
    }

    fun disarm() {
        state = State.IDLE
    }

    /** Returns true when this detection should activate Carmen. */
    fun tryActivate(nowMs: Long, tapped: Boolean = false): Boolean {
        val last = activatedAt
        if (state == State.ACTIVE && last != null && nowMs - last >= maxSessionMs) {
            state = State.ARMED
        }
        if (state != State.ARMED) return false
        if (!tapped && listOfNotNull(last, endedAt).any { nowMs - it < cooldownMs }) return false
        state = State.ACTIVE
        activatedAt = nowMs
        return true
    }

    fun endSession(nowMs: Long) {
        if (state != State.ACTIVE) return
        state = State.ARMED
        endedAt = nowMs
    }

    companion object {
        const val DEFAULT_COOLDOWN_MS = 3_000L
        // Backstop only: a live conversation ends itself after silence. OpenAI ends a Realtime session at 60 minutes.
        const val DEFAULT_MAX_SESSION_MS = 60 * 60_000L
    }
}
