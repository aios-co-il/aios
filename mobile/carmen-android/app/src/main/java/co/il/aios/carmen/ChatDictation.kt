package co.il.aios.carmen

import android.annotation.SuppressLint
import android.content.Context
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.util.Log
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.io.RandomAccessFile
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.concurrent.thread

/**
 * Dictation on the chat screen: records the user's voice once, as 16 kHz mono PCM, into a WAV
 * file that [AiosAccount.transcribe] sends to `transcribe-voice` (open to every signed-in user).
 * Each piece of sound also goes to [onSound], so the live words ([LiveDictationPreview]) hear the
 * same recording instead of asking for the microphone a second time, which many phones refuse.
 * The text lands in the input for the user to read and send; nothing is sent by itself.
 * Main thread, except [onSound] (the recording thread) and [AiosAccount.transcribe].
 */
class ChatDictation(
    context: Context,
    private val onLimitReached: () -> Unit,
    private val onSound: (ByteArray, Int) -> Unit = { _, _ -> },
) {

    private val folder = context.cacheDir
    // Each take has its own file, so a writer that is still finishing never touches the next one.
    private var file = File(folder, FILE_NAME)
    private var record: AudioRecord? = null
    private var worker: Thread? = null
    @Volatile private var running = false

    val recording: Boolean get() = record != null

    /** Starts recording; throws when the microphone cannot be opened. */
    @SuppressLint("MissingPermission") // ChatActivity asks for RECORD_AUDIO before it starts.
    fun start() {
        file = File(folder, "dictation-${System.nanoTime()}.wav")
        val minBuffer = AudioRecord.getMinBufferSize(SAMPLE_RATE, CHANNEL, ENCODING)
        if (minBuffer <= 0) throw IOException("No recording buffer for $SAMPLE_RATE Hz")
        val source = AudioRecord(MediaRecorder.AudioSource.MIC, SAMPLE_RATE, CHANNEL, ENCODING, maxOf(minBuffer, CHUNK_BYTES * 4))
        if (source.state != AudioRecord.STATE_INITIALIZED) {
            source.release()
            throw IOException("The microphone could not be opened")
        }
        try {
            source.startRecording()
            if (source.recordingState != AudioRecord.RECORDSTATE_RECORDING) {
                throw IOException("The microphone did not start recording")
            }
        } catch (error: Exception) {
            source.release()
            throw error
        }
        record = source
        running = true
        val take = file
        worker = thread(name = "carmen-chat-dictation-record") { write(source, take) }
    }

    /** Copies the sound into the WAV file until [stop], within transcribe-voice's limit. */
    private fun write(source: AudioRecord, file: File) {
        val chunk = ByteArray(CHUNK_BYTES)
        var bytes = 0L
        var limitReached = false
        val finished = runCatching {
            RandomAccessFile(file, "rw").use { out ->
                out.setLength(0)
                out.write(wavHeader(0))
                try {
                    while (running) {
                        val read = source.read(chunk, 0, chunk.size)
                        if (read < 0) throw IOException("AudioRecord.read returned $read")
                        if (read == 0) continue
                        out.write(chunk, 0, read)
                        bytes += read
                        onSound(chunk, read)
                        if (bytes >= MAX_SOUND_BYTES && !limitReached) {
                            limitReached = true
                            onLimitReached()
                        }
                    }
                } finally {
                    // The sound written before a read error is still a valid WAV.
                    out.seek(0)
                    out.write(wavHeader(bytes))
                }
            }
        }.onFailure { Log.w(TAG, "Recording dictation failed", it) }.isSuccess
        if (bytes == 0L || !finished) file.delete()
    }

    /** Stops recording and returns the file, or null when nothing usable was recorded. */
    fun stop(): File? {
        val active = record ?: return null
        record = null
        running = false
        runCatching { active.stop() }
        val writer = worker
        writer?.join(STOP_WAIT_MS)
        worker = null
        active.release()
        // A writer still running has not finished the file: nothing is sent.
        if (writer?.isAlive == true) {
            Log.w(TAG, "Dictation writer did not finish in time; the take is dropped")
            return null
        }
        return file.takeIf { it.length() > WAV_HEADER_BYTES }
    }

    /** Drops a recording in progress, for a screen that closes while the user speaks. */
    fun cancel() {
        stop()
        file.delete()
    }

    companion object {
        private const val TAG = "ChatDictation"
        const val FILE_NAME = "dictation.wav"
        const val CONTENT_TYPE = "audio/wav"
        const val SAMPLE_RATE = 16_000
        const val CHANNEL = AudioFormat.CHANNEL_IN_MONO
        const val ENCODING = AudioFormat.ENCODING_PCM_16BIT
        private const val BYTES_PER_SECOND = SAMPLE_RATE * 2
        // A tenth of a second of sound per piece.
        private const val CHUNK_BYTES = BYTES_PER_SECOND / 10
        private const val WAV_HEADER_BYTES = 44
        // Under transcribe-voice's 10 MB with room to spare: about five minutes.
        const val MAX_SOUND_BYTES = 9L * 1024 * 1024
        private const val STOP_WAIT_MS = 1_000L

        /** The 44-byte header of a 16 kHz mono 16-bit WAV file holding [soundBytes] of sound. */
        fun wavHeader(soundBytes: Long): ByteArray = ByteBuffer.allocate(WAV_HEADER_BYTES).order(ByteOrder.LITTLE_ENDIAN).apply {
            put("RIFF".toByteArray(Charsets.US_ASCII))
            putInt((36 + soundBytes).toInt())
            put("WAVE".toByteArray(Charsets.US_ASCII))
            put("fmt ".toByteArray(Charsets.US_ASCII))
            putInt(16)
            putShort(1) // PCM
            putShort(1) // mono
            putInt(SAMPLE_RATE)
            putInt(BYTES_PER_SECOND)
            putShort(2) // bytes per frame
            putShort(16) // bits per sample
            put("data".toByteArray(Charsets.US_ASCII))
            putInt(soundBytes.toInt())
        }.array()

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
