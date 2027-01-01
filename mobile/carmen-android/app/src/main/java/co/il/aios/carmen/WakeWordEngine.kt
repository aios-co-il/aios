package co.il.aios.carmen

import android.content.Context
import android.media.AudioManager
import org.json.JSONObject
import org.vosk.Model
import org.vosk.Recognizer
import org.vosk.android.RecognitionListener
import org.vosk.android.SpeechService
import android.os.Handler
import android.os.Looper
import java.io.IOException
import kotlin.concurrent.thread

/** On-device wake word detector. Audio never leaves the phone. */
interface WakeWordEngine {
    interface Listener {
        fun onReady()
        /** [wake] is the wake name heard, which says whether the call goes to a project. */
        fun onWakeWord(words: List<RecognizedWord>, wake: WakeName)
        fun onError(message: String, error: Throwable?)
    }

    fun start(listener: Listener)

    /** Releases the microphone while Carmen speaks or holds a conversation, and takes it back. */
    fun setPaused(paused: Boolean)

    fun stop()
}

/** Vosk offline recognizer restricted to [WakePhraseMatcher.grammar]. */
class VoskWakeWordEngine(
    private val context: Context,
    private val matcher: WakePhraseMatcher = WakePhraseMatcher(names = WakePhraseMatcher.namesFor(BuildConfig.ASSISTANT_LOOK)),
) : WakeWordEngine {

    private var model: Model? = null
    private var speechService: SpeechService? = null
    private var recognizer: Recognizer? = null
    private var listener: WakeWordEngine.Listener? = null
    @Volatile private var stopped = false
    private val main = Handler(Looper.getMainLooper())
    private val audio = context.getSystemService(AudioManager::class.java)

    override fun start(listener: WakeWordEngine.Listener) {
        this.listener = listener
        thread(name = "carmen-model") {
            val loaded = try {
                Model(SpeechModelStore(context).ensureModel().absolutePath)
            } catch (e: IOException) {
                main.post { listener.onError("Could not load the speech model", e) }
                return@thread
            }
            main.post {
                // Listening may have been stopped while the model was still loading.
                if (stopped) {
                    loaded.close()
                    return@post
                }
                model = loaded
                if (startRecognizer(loaded, listener)) listener.onReady()
            }
        }
    }

    private fun startRecognizer(loaded: Model, listener: WakeWordEngine.Listener): Boolean = try {
        val created = Recognizer(loaded, SAMPLE_RATE, matcher.grammar).also { recognizer = it }
        created.setWords(true)
        speechService = SpeechService(created, SAMPLE_RATE).also {
            it.startListening(recognitionListener(listener))
        }
        true
    } catch (e: IOException) {
        listener.onError("Could not open the microphone", e)
        false
    }

    private fun recognitionListener(listener: WakeWordEngine.Listener) = object : RecognitionListener {
        override fun onPartialResult(hypothesis: String?) = Unit
        override fun onFinalResult(hypothesis: String?) = Unit
        override fun onTimeout() = Unit

        override fun onResult(hypothesis: String?) {
            val words = parseWords(hypothesis ?: return)
            matcher.match(words, musicPlaying = audio.isMusicActive)?.let { listener.onWakeWord(words, it) }
        }

        override fun onError(exception: Exception?) {
            listener.onError("Recognizer failed", exception)
        }
    }

    override fun setPaused(paused: Boolean) {
        if (paused) {
            releaseMicrophone()
        } else if (!stopped && speechService == null) {
            val loaded = model ?: return
            listener?.let { startRecognizer(loaded, it) }
        }
    }

    private fun releaseMicrophone() {
        speechService?.stop()
        speechService?.shutdown()
        speechService = null
        recognizer?.close()
        recognizer = null
    }

    override fun stop() {
        stopped = true
        releaseMicrophone()
        model?.close()
        model = null
    }

    private fun parseWords(json: String): List<RecognizedWord> {
        val result = JSONObject(json).optJSONArray("result") ?: return emptyList()
        return (0 until result.length()).map { i ->
            val item = result.getJSONObject(i)
            RecognizedWord(item.getString("word"), item.optDouble("conf", 0.0), item.getDouble("start"), item.getDouble("end"))
        }
    }

    private companion object {
        const val SAMPLE_RATE = 16_000f
    }
}
