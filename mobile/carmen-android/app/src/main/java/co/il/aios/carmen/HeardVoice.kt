package co.il.aios.carmen

/**
 * Whether the user's microphone carried a voice lately, from the chunks a live conversation
 * sends: a conversation counts silence only when nobody spoke, so a long turn by the user is
 * never cut off in the middle as "idle".
 */
class HeardVoice(private val clock: () -> Long = System::currentTimeMillis) {
    @Volatile private var lastVoiceAt = 0L

    /** Notes a 16-bit little-endian chunk; a loud enough one counts as speech. */
    fun note(pcm: ByteArray) {
        if (rms(pcm) >= SPEECH_RMS) lastVoiceAt = clock()
    }

    fun within(windowMs: Long): Boolean = lastVoiceAt != 0L && clock() - lastVoiceAt < windowMs

    companion object {
        /** About -36 dBFS: speech near the phone, above a quiet room's hum. */
        const val SPEECH_RMS = 500.0

        fun rms(pcm: ByteArray): Double {
            val samples = pcm.size / 2
            if (samples == 0) return 0.0
            var sum = 0.0
            for (i in 0 until samples) {
                val sample = ((pcm[i * 2].toInt() and 0xFF) or (pcm[i * 2 + 1].toInt() shl 8)).toShort().toDouble()
                sum += sample * sample
            }
            return kotlin.math.sqrt(sum / samples)
        }
    }
}
