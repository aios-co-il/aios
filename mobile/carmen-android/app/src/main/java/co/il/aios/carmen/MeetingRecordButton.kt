package co.il.aios.carmen

import android.Manifest
import android.content.pm.PackageManager
import android.os.Handler
import android.os.Looper
import android.view.HapticFeedbackConstants
import android.widget.Button
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity

/**
 * The recordings tab's "הקלט שיחה" button: starts a meeting recording in the room
 * ([MeetingRecorderService]), shows its running time while it records, and stops it. A stopped
 * recording goes to [onFinished], which asks its name and sends it to be transcribed.
 */
class MeetingRecordButton(
    private val activity: AppCompatActivity,
    private val button: Button,
    private val onFinished: (PickedRecording) -> Unit,
) {
    private val handler = Handler(Looper.getMainLooper())
    private val tick = object : Runnable {
        override fun run() {
            render()
            if (MeetingRecorderService.recording) handler.postDelayed(this, TICK_MS)
        }
    }

    private val askMic = activity.registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) begin() else Toast.makeText(activity, R.string.meeting_mic_needed, Toast.LENGTH_LONG).show()
    }

    init {
        button.setOnClickListener { toggle() }
    }

    /** Call from onResume: follows a recording that runs or ended while the tab was away. */
    fun resume() {
        MeetingRecorderService.onChanged = { handler.post { changed() } }
        changed()
    }

    fun pause() {
        MeetingRecorderService.onChanged = null
        handler.removeCallbacks(tick)
    }

    private fun toggle() {
        button.performHapticFeedback(HapticFeedbackConstants.CONFIRM)
        if (MeetingRecorderService.recording) return MeetingRecorderService.stop(activity)
        val granted = activity.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
        if (granted) begin() else askMic.launch(Manifest.permission.RECORD_AUDIO)
    }

    private fun begin() {
        MeetingRecorderService.start(activity)
        Toast.makeText(activity, R.string.meeting_started, Toast.LENGTH_SHORT).show()
    }

    private fun changed() {
        if (activity.isFinishing || activity.isDestroyed) return
        if (MeetingRecorderService.takeFailed()) Toast.makeText(activity, R.string.meeting_mic_failed, Toast.LENGTH_LONG).show()
        MeetingRecorderService.takeFinished()?.let(onFinished)
        handler.removeCallbacks(tick)
        tick.run()
    }

    private fun render() {
        button.text = if (MeetingRecorderService.recording) {
            activity.getString(R.string.meeting_stop_with_time, MeetingRecorderService.elapsed())
        } else {
            activity.getString(R.string.meeting_record)
        }
    }

    private companion object {
        const val TICK_MS = 1_000L
    }
}
