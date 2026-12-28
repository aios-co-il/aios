package co.il.aios.carmen

import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.ParcelFileDescriptor
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.util.Log
import androidx.annotation.RequiresApi
import java.io.IOException
import java.util.concurrent.ArrayBlockingQueue
import kotlin.concurrent.thread

/**
 * The words shown while the user dictates: the phone's own speech recognizer, so the text grows on
 * screen as they speak. It is only a preview: [ChatDictation]'s recording goes to
 * `transcribe-voice` at the end, and that text replaces this one.
 *
 * From Android 13 the recognizer hears [ChatDictation]'s own recording through a pipe ([feed]), in
 * one session for the whole dictation, since many phones give the microphone to one recorder at a
 * time. Before that it listens to the microphone itself, restarted after each pause. Where the
 * phone has no recognizer, or it fails, there is simply no preview. Main thread, except [feed].
 */
class LiveDictationPreview(private val context: Context, private val onText: (String) -> Unit) {

    private val main = Handler(Looper.getMainLooper())
    private var recognizer: SpeechRecognizer? = null
    private val heard = StringBuilder()
    private var partial = ""
    // The recognizer now listening. A closed one can still deliver words, which are ignored.
    private var session = 0
    private var restarts = 0
    @Volatile private var pipe: SoundPipe? = null

    /** Everything heard so far, the words still being recognized last. */
    val text: String get() = joined(heard.toString(), partial)

    fun start() {
        heard.clear()
        partial = ""
        restarts = 0
        if (!SpeechRecognizer.isRecognitionAvailable(context)) return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) listenToRecording() else listen()
    }

    fun stop() {
        session++
        pipe?.close()
        pipe = null
        recognizer?.destroy()
        recognizer = null
    }

    /** A piece of the recording, from [ChatDictation]'s thread; dropped when nobody listens. */
    fun feed(sound: ByteArray, length: Int) {
        pipe?.offer(sound.copyOf(length))
    }

    @RequiresApi(Build.VERSION_CODES.TIRAMISU)
    private fun listenToRecording() {
        val sound = runCatching { SoundPipe.open() }.getOrElse {
            Log.i(TAG, "Live dictation preview has no pipe", it)
            return
        }
        pipe = sound
        runCatching {
            val created = SpeechRecognizer.createSpeechRecognizer(context)
            recognizer = created
            created.apply {
                setRecognitionListener(Listener(++session))
                startListening(
                    baseIntent()
                        .putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE, sound.readSide)
                        .putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_CHANNEL_COUNT, 1)
                        .putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_ENCODING, ChatDictation.ENCODING)
                        .putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_SAMPLING_RATE, ChatDictation.SAMPLE_RATE)
                        .putExtra(RecognizerIntent.EXTRA_SEGMENTED_SESSION, RecognizerIntent.EXTRA_AUDIO_SOURCE),
                )
            }
        }.onFailure {
            // No preview this time; the recording itself goes on.
            Log.i(TAG, "Live dictation preview did not start", it)
            recognizer?.destroy()
            recognizer = null
            sound.close()
            pipe = null
        }
    }

    private fun listen() {
        recognizer?.destroy()
        recognizer = SpeechRecognizer.createSpeechRecognizer(context).apply {
            setRecognitionListener(Listener(++session))
            startListening(baseIntent())
        }
    }

    private fun baseIntent(): Intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
        .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        .putExtra(RecognizerIntent.EXTRA_LANGUAGE, LANGUAGE)
        .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)

    private inner class Listener(private val mine: Int) : RecognitionListener {
        private val closed: Boolean get() = mine != session

        override fun onPartialResults(results: Bundle) {
            if (closed) return
            partial = best(results)
            onText(text)
        }

        override fun onResults(results: Bundle) {
            if (closed) return
            addHeard(results)
            again()
        }

        override fun onSegmentResults(segmentResults: Bundle) {
            if (!closed) addHeard(segmentResults)
        }

        override fun onEndOfSegmentedSession() = Unit

        override fun onError(error: Int) {
            if (closed) return
            // A pause ends a microphone session (no match, timeout); anything else ends the preview.
            if (pipe == null && (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT)) return again()
            Log.i(TAG, "Live dictation preview stopped (recognizer error $error)")
            main.post { if (!closed) stop() }
        }

        override fun onReadyForSpeech(params: Bundle?) = Unit
        override fun onBeginningOfSpeech() = Unit
        override fun onRmsChanged(rmsdB: Float) = Unit
        override fun onBufferReceived(buffer: ByteArray?) = Unit
        override fun onEndOfSpeech() = Unit
        override fun onEvent(eventType: Int, params: Bundle?) = Unit
    }

    private fun addHeard(results: Bundle) {
        heard.replace(0, heard.length, joined(heard.toString(), best(results)))
        partial = ""
        onText(text)
    }

    private fun again() {
        if (pipe != null) return
        if (++restarts > MAX_RESTARTS) return stop()
        listen()
    }

    private fun best(results: Bundle): String =
        results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()?.trim().orEmpty()

    /**
     * The recording on its way to the recognizer: pieces wait in a short queue for a writer
     * thread, so a slow reader never holds up the recording; when the queue is full they drop.
     */
    private class SoundPipe(val readSide: ParcelFileDescriptor, private val writeSide: ParcelFileDescriptor) {
        private val queue = ArrayBlockingQueue<ByteArray>(QUEUE_PIECES)
        @Volatile private var open = true

        private val writer = thread(name = "carmen-dictation-preview-pipe") {
            ParcelFileDescriptor.AutoCloseOutputStream(writeSide).use { out ->
                try {
                    while (open) {
                        val piece = queue.take()
                        if (piece.isEmpty()) break
                        out.write(piece)
                    }
                } catch (_: InterruptedException) {
                } catch (error: IOException) {
                    Log.i(TAG, "Live dictation preview pipe closed", error)
                }
            }
        }

        fun offer(piece: ByteArray) {
            if (open) queue.offer(piece)
        }

        fun close() {
            open = false
            queue.clear()
            queue.offer(ByteArray(0))
            // Held until the session ends: the recognizer reads the intent after startListening returns.
            runCatching { readSide.close() }
        }

        companion object {
            // Three seconds of sound at ChatDictation's tenth-of-a-second pieces.
            private const val QUEUE_PIECES = 30

            fun open(): SoundPipe {
                val (read, write) = ParcelFileDescriptor.createPipe()
                return SoundPipe(read, write)
            }
        }
    }

    companion object {
        private const val TAG = "LiveDictationPreview"
        private const val LANGUAGE = "he-IL"
        // A microphone session ends at each pause; this covers a long dictation with many pauses.
        private const val MAX_RESTARTS = 600

        fun joined(first: String, second: String): String = listOf(first, second).filter { it.isNotBlank() }.joinToString(" ")
    }
}
