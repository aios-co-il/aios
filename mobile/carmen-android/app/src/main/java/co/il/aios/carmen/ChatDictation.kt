package co.il.aios.carmen

import android.content.Context
import android.media.MediaRecorder
import android.os.Build
import org.json.JSONObject
import java.io.File
import java.io.IOException

/**
 * Dictation on the chat screen: records the user's voice to a short AAC file, which
 * [AiosAccount.transcribe] sends to `transcribe-voice` (open to every signed-in user). The text
 * lands in the input for the user to read and send; nothing is sent by itself.
 * Main thread, except [AiosAccount.transcribe].
 */
class ChatDictation(context: Context, private val onLimitReached: () -> Unit) {

    private val file = File(context.cacheDir, FILE_NAME)
    private val app = context.applicationContext
    private var recorder: MediaRecorder? = null

    val recording: Boolean get() = recorder != null

    /** Starts recording; throws when the microphone cannot be opened. */
    fun start() {
        file.delete()
        recorder = newRecorder().apply {
            setAudioSource(MediaRecorder.AudioSource.MIC)
            setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
            setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
            setAudioSamplingRate(SAMPLE_RATE)
            setAudioEncodingBitRate(BIT_RATE)
            setMaxDuration(MAX_DURATION_MS)
            setOutputFile(file.absolutePath)
            setOnInfoListener { _, what, _ ->
                if (what == MediaRecorder.MEDIA_RECORDER_INFO_MAX_DURATION_REACHED) onLimitReached()
            }
            try {
                prepare()
                start()
            } catch (error: Exception) {
                release()
                throw error
            }
        }
    }

    private fun newRecorder(): MediaRecorder =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) MediaRecorder(app) else @Suppress("DEPRECATION") MediaRecorder()

    /** Stops recording and returns the file, or null when nothing usable was recorded. */
    fun stop(): File? {
        val active = recorder ?: return null
        recorder = null
        val stopped = runCatching { active.stop() }
        active.release()
        // stop() throws when no audio frame was written (a tap and an immediate second tap).
        return file.takeIf { stopped.isSuccess && it.length() > 0 }
    }

    /** Drops a recording in progress, for a screen that closes while the user speaks. */
    fun cancel() {
        stop()
        file.delete()
    }

    companion object {
        const val FILE_NAME = "dictation.m4a"
        const val CONTENT_TYPE = "audio/mp4"
        // Under transcribe-voice's 10 MB at BIT_RATE (about 40 minutes).
        const val MAX_DURATION_MS = 30 * 60 * 1000
        private const val SAMPLE_RATE = 16_000
        private const val BIT_RATE = 32_000

        /** The dictated text from `transcribe-voice`'s answer; throws on an answer without text. */
        fun transcript(body: String): String {
            val text = JSONObject(body).optString("text").trim()
            if (text.isEmpty()) throw IOException("transcribe-voice returned no text")
            return text
        }

        /** What the input holds after dictation: the dictated text after what was already typed. */
        fun appended(typed: String, dictated: String): String =
            if (typed.isBlank()) dictated else "${typed.trimEnd()} $dictated"
    }
}
