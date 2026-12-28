package co.il.aios.carmen

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.MediaRecorder
import android.os.Build
import android.os.IBinder
import android.os.SystemClock
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import java.io.File
import java.util.UUID

/**
 * Records a meeting in the room from the recordings tab ("הקלט שיחה"), with the screen off or
 * another app open, until the user stops it: no time limit of its own, only the upload's size
 * ([RecordingList.MAX_BYTES], about ten hours at [BIT_RATE]). Wake word listening lends it the
 * microphone meanwhile. A stopped recording waits in [finished] for the tab, which asks its name
 * and sends it like a picked file ([RecordingUploads.start]), so it is transcribed at the end.
 */
class MeetingRecorderService : Service() {

    private var recorder: MediaRecorder? = null
    private var file: File? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_START -> begin()
            ACTION_STOP -> finish()
        }
        return START_NOT_STICKY
    }

    private fun begin() {
        if (recorder != null) return
        createChannel(this)
        ServiceCompat.startForeground(
            this, NOTIFICATION_ID, notification(this),
            if (Build.VERSION.SDK_INT >= 30) ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE else 0,
        )
        WakeWordService.send(this, WakeWordService.ACTION_APP_MIC)
        val target = File(File(cacheDir, FOLDER).apply { mkdirs() }, "${UUID.randomUUID()}.m4a")
        val started = runCatching {
            newRecorder().apply {
                setAudioSource(MediaRecorder.AudioSource.MIC)
                setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
                setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
                setAudioChannels(1)
                setAudioSamplingRate(SAMPLE_RATE)
                setAudioEncodingBitRate(BIT_RATE)
                setMaxFileSize(RecordingList.MAX_BYTES)
                setOutputFile(target.absolutePath)
                setOnInfoListener { _, what, _ ->
                    if (what == MediaRecorder.MEDIA_RECORDER_INFO_MAX_FILESIZE_REACHED) finish()
                }
                prepare()
                start()
            }
        }
        started.onSuccess {
            recorder = it
            file = target
            startedAt = SystemClock.elapsedRealtime()
            onChanged?.invoke()
        }.onFailure {
            Log.w(TAG, "Opening the microphone for a meeting failed", it)
            target.delete()
            failed = true
            stopService()
        }
    }

    /** Ends the recording and leaves the file for the tab; a recording with no audio is dropped. */
    private fun finish() {
        val active = recorder ?: return stopService()
        recorder = null
        val stopped = runCatching { active.stop() }
        active.release()
        val recorded = file?.takeIf { stopped.isSuccess && it.length() > 0 }
        if (recorded == null) file?.delete()
        file = null
        finished = recorded?.let { PickedRecording(it, getString(R.string.meeting_recording_name, stamp()), CONTENT_TYPE) }
        stopService()
    }

    private fun stopService() {
        startedAt = null
        WakeWordService.send(this, WakeWordService.ACTION_APP_MIC_DONE)
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        stopSelf()
        onChanged?.invoke()
    }

    override fun onDestroy() {
        // The system ends the service: keep what was recorded so far.
        if (recorder != null) finish()
        super.onDestroy()
    }

    private fun stamp(): String =
        java.time.LocalDateTime.now().format(java.time.format.DateTimeFormatter.ofPattern("dd.MM HH:mm"))

    private fun newRecorder(): MediaRecorder =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) MediaRecorder(this) else @Suppress("DEPRECATION") MediaRecorder()

    companion object {
        private const val TAG = "CarmenMeeting"
        private const val ACTION_START = "co.il.aios.carmen.MEETING_START"
        private const val ACTION_STOP = "co.il.aios.carmen.MEETING_STOP"
        private const val CHANNEL = "meeting"
        private const val NOTIFICATION_ID = 4
        private const val FOLDER = "meetings"
        private const val CONTENT_TYPE = "audio/mp4"
        private const val SAMPLE_RATE = 16_000
        const val BIT_RATE = 32_000

        /** When the recording in progress started (elapsed realtime), or null when none runs. */
        @Volatile var startedAt: Long? = null
            private set

        /** A stopped recording the tab has not taken yet. */
        @Volatile private var finished: PickedRecording? = null

        /** The microphone could not be opened; the tab says so once. */
        @Volatile private var failed = false

        /** Called on the main thread or the service's whenever recording starts or stops. */
        @Volatile var onChanged: (() -> Unit)? = null

        val recording: Boolean get() = startedAt != null

        fun start(context: Context) =
            ContextCompat.startForegroundService(context, Intent(context, MeetingRecorderService::class.java).setAction(ACTION_START))

        fun stop(context: Context) {
            context.startService(Intent(context, MeetingRecorderService::class.java).setAction(ACTION_STOP))
        }

        /** The stopped recording, once: the tab sends it or drops it. */
        fun takeFinished(): PickedRecording? = finished.also { finished = null }

        fun takeFailed(): Boolean = failed.also { failed = false }

        /** "12:05" or "1:02:05" since [startedAt]. */
        fun elapsed(nowMs: Long = SystemClock.elapsedRealtime()): String {
            val seconds = ((nowMs - (startedAt ?: nowMs)) / 1000).coerceAtLeast(0)
            return clock(seconds)
        }

        fun clock(seconds: Long): String {
            val h = seconds / 3600
            val m = seconds % 3600 / 60
            val s = seconds % 60
            return if (h > 0) "%d:%02d:%02d".format(h, m, s) else "%d:%02d".format(m, s)
        }

        private fun createChannel(context: Context) {
            context.getSystemService(NotificationManager::class.java).createNotificationChannel(
                NotificationChannel(CHANNEL, context.getString(R.string.meeting_channel), NotificationManager.IMPORTANCE_LOW),
            )
        }

        private fun notification(context: Context): Notification {
            val stop = PendingIntent.getService(
                context, 5, Intent(context, MeetingRecorderService::class.java).setAction(ACTION_STOP),
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
            )
            val open = PendingIntent.getActivity(
                context, 6, Intent(context, RecordingsActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
            )
            return NotificationCompat.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.ic_carmen)
                .setContentTitle(context.getString(R.string.meeting_recording_now))
                .setUsesChronometer(true)
                .setOngoing(true)
                .setContentIntent(open)
                .addAction(0, context.getString(R.string.meeting_stop), stop)
                .build()
        }
    }
}
