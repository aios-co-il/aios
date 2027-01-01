package co.il.aios.carmen

import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.core.content.FileProvider
import java.io.File
import java.util.UUID

/** Where a call recording goes. The WhatsApp apps are also in the manifest's `queries`, and so is `mailto:`. */
enum class CallRecordingVia(val apiName: String, val spoken: String, val app: String? = null) {
    WHATSAPP("whatsapp", "וואטסאפ", "com.whatsapp"),
    WHATSAPP_BUSINESS("whatsapp_business", "וואטסאפ עסקי", "com.whatsapp.w4b"),
    EMAIL("email", "אפליקציית מייל"),
    ;

    companion object {
        fun fromApiName(name: String?): CallRecordingVia? = entries.firstOrNull { it.apiName == name }
    }
}

/** Who gets it: the number for WhatsApp, or the mail address, empty when the user fills it in the mail app. */
data class CallRecordingTarget(val via: CallRecordingVia, val address: String)

/** Builds the WhatsApp or mail message with a call in it. Opening one never sends it: the user presses send there. */
class CallRecordingMessage(private val context: Context) {

    fun recording(file: Uri, target: CallRecordingTarget): Intent = when (target.via) {
        CallRecordingVia.EMAIL -> mail(target.address).attach(file)
        else -> whatsApp(target).setType(context.contentResolver.getType(file) ?: "audio/*").attach(file)
    }

    /** The recording with its [transcript]: in the mail's text, and as a file of its own in WhatsApp, which shows no text beside a recording. */
    fun recordingWithTranscript(file: Uri, transcript: String, target: CallRecordingTarget): Intent = when (target.via) {
        CallRecordingVia.EMAIL -> mail(target.address).putExtra(Intent.EXTRA_TEXT, transcript).attach(file)
        else -> {
            val files = arrayListOf(file, transcriptFile(transcript))
            whatsApp(target).setAction(Intent.ACTION_SEND_MULTIPLE).setType("*/*")
                .putParcelableArrayListExtra(Intent.EXTRA_STREAM, files)
                .readable(files)
        }
    }

    fun transcript(text: String, target: CallRecordingTarget): Intent = when (target.via) {
        CallRecordingVia.EMAIL -> mail(target.address)
        else -> whatsApp(target).setType("text/plain")
    }.putExtra(Intent.EXTRA_TEXT, text)

    /** WhatsApp opens the chat of `jid`; a version that ignores it asks the user to pick the chat. */
    private fun whatsApp(target: CallRecordingTarget): Intent = Intent(Intent.ACTION_SEND)
        .setPackage(target.via.app)
        .putExtra("jid", "${PhoneNumber.international(target.address)}@s.whatsapp.net")

    /**
     * The selector keeps apps that are not mail apps out. The message has no type: Android matches
     * the selector together with it, and no app takes a `mailto:` of an audio type.
     */
    private fun mail(address: String): Intent = Intent(Intent.ACTION_SEND).apply {
        selector = Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:"))
        putExtra(Intent.EXTRA_SUBJECT, context.getString(R.string.call_recording_subject))
        if (address.isNotEmpty()) putExtra(Intent.EXTRA_EMAIL, arrayOf(address))
    }

    private fun Intent.attach(file: Uri): Intent = putExtra(Intent.EXTRA_STREAM, file).readable(listOf(file))

    private fun Intent.readable(files: List<Uri>): Intent = addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION).apply {
        clipData = ClipData.newRawUri(null, files.first()).apply { files.drop(1).forEach { addItem(ClipData.Item(it)) } }
    }

    /** In the folder that signing out empties ([RecordingMenu.SHARED_FOLDER]); yesterday's texts go now. */
    private fun transcriptFile(text: String): Uri {
        val folder = File(File(context.cacheDir, RecordingMenu.SHARED_FOLDER), FOLDER)
        folder.listFiles()?.filter { it.lastModified() < System.currentTimeMillis() - KEEP_MS }?.forEach { it.deleteRecursively() }
        // A folder for each, so that whoever gets the file sees a plain name.
        val file = File(File(folder, UUID.randomUUID().toString()).apply { mkdirs() }, context.getString(R.string.call_transcript_file))
        file.writeText(text)
        return FileProvider.getUriForFile(context, "${context.packageName}.files", file)
    }

    private companion object {
        const val FOLDER = "transcripts"
        const val KEEP_MS = 24 * 60 * 60_000L
    }
}
