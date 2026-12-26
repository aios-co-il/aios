package co.il.aios.carmen

import kotlin.math.sin

/**
 * How bright the glow around the screen is during a call, so it is plain that a call runs: it
 * breathes softly all the time, beats with her voice while she speaks and with the caller's while
 * she listens, and waits quietly while she thinks. Pure.
 */
object CallFrameGlow {
    /** The loudness the glow follows now: hers while she speaks, the caller's while she listens. */
    fun target(state: CarmenSession.State, spoken: Float, heard: Float, muted: Boolean): Float = when (state) {
        CarmenSession.State.SPEAKING -> spoken
        CarmenSession.State.LISTENING -> if (muted) 0f else heard
        else -> 0f
    }

    /** The glow's opacity 0..1 for the state, the followed loudness and the time in seconds. */
    fun alpha(state: CarmenSession.State, level: Float, seconds: Double): Float = when (state) {
        CarmenSession.State.SPEAKING, CarmenSession.State.LISTENING ->
            0.35f + 0.08f * sin(seconds * 2.4).toFloat() + level.coerceIn(0f, 1f) * 0.57f
        CarmenSession.State.ENDED -> 0f
        else -> 0.3f + 0.12f * sin(seconds * 4).toFloat()
    }.coerceIn(0f, 1f)
}
