package co.il.aios.carmen

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.util.Log

/**
 * The words shown while the user dictates: the phone's own speech recognizer, restarted after each
 * pause, so the text grows on screen as they speak. It is only a preview: [ChatDictation]'s
 * recording goes to `transcribe-voice` at the end, and that text replaces this one. Where the
 * phone has no recognizer, or it cannot share the microphone with the recording, there is simply
 * no preview. Main thread.
 */
class LiveDictationPreview(private val context: Context, private val onText: (String) -> Unit) {

    private var recognizer: SpeechRecognizer? = null
    private val heard = StringBuilder()
    private var partial = ""
    private var active = false
    private var restarts = 0

    /** Everything heard so far, the words still being recognized last. */
    val text: String get() = joined(heard.toString(), partial)

    fun start() {
        if (!SpeechRecognizer.isRecognitionAvailable(context)) return
        heard.clear()
        partial = ""
        restarts = 0
        active = true
        listen()
    }

    fun stop() {
        active = false
        recognizer?.destroy()
        recognizer = null
    }

    private fun listen() {
        recognizer?.destroy()
        recognizer = SpeechRecognizer.createSpeechRecognizer(context).apply {
            setRecognitionListener(listener)
            startListening(
                Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE, LANGUAGE)
                    .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true),
            )
        }
    }

    private val listener = object : RecognitionListener {
        override fun onPartialResults(results: Bundle) {
            partial = best(results)
            onText(text)
        }

        override fun onResults(results: Bundle) {
            heard.replace(0, heard.length, joined(heard.toString(), best(results)))
            partial = ""
            onText(text)
            again()
        }

        override fun onError(error: Int) {
            // A pause ends a session (no match, timeout); a busy or missing microphone ends the preview.
            if (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) return again()
            Log.i(TAG, "Live dictation preview stopped (recognizer error $error)")
            stop()
        }

        override fun onReadyForSpeech(params: Bundle?) = Unit
        override fun onBeginningOfSpeech() = Unit
        override fun onRmsChanged(rmsdB: Float) = Unit
        override fun onBufferReceived(buffer: ByteArray?) = Unit
        override fun onEndOfSpeech() = Unit
        override fun onEvent(eventType: Int, params: Bundle?) = Unit
    }

    private fun again() {
        if (!active || ++restarts > MAX_RESTARTS) return stop()
        listen()
    }

    private fun best(results: Bundle): String =
        results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()?.trim().orEmpty()

    companion object {
        private const val TAG = "LiveDictationPreview"
        private const val LANGUAGE = "he-IL"
        // A session ends at each pause; this covers a long dictation with many pauses.
        private const val MAX_RESTARTS = 600

        fun joined(first: String, second: String): String = listOf(first, second).filter { it.isNotBlank() }.joinToString(" ")
    }
}
