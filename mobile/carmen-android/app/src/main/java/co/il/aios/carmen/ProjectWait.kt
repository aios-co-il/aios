package co.il.aios.carmen

/**
 * The requests of a voice call that a Claude project has received and not answered yet. While
 * one is out, the call shows that it is working, checks for the answer more often, and does not
 * end for silence. A request with no answer after [MAX_WAIT_MS] no longer counts.
 */
class ProjectWait(private val now: () -> Long = System::currentTimeMillis) {
    private val sentAt = ArrayDeque<Long>()

    @Synchronized
    fun sent() {
        sentAt.addLast(now())
    }

    @Synchronized
    fun answered() {
        sentAt.removeFirstOrNull()
    }

    @Synchronized
    fun isWaiting(): Boolean {
        sentAt.removeAll { now() - it >= MAX_WAIT_MS }
        return sentAt.isNotEmpty()
    }

    /** How long until the next check for answers. */
    fun pollMs(): Long = if (isWaiting()) WAITING_POLL_MS else ProjectReplies.POLL_MS

    companion object {
        const val MAX_WAIT_MS = 3 * 60_000L
        const val WAITING_POLL_MS = 1_500L
    }
}
