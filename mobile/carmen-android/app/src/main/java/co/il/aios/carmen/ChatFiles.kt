package co.il.aios.carmen

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.provider.OpenableColumns
import java.io.File
import java.io.IOException

/**
 * Files picked from the attach menu that the brain reads as pictures or words: a PDF's first
 * pages and a video's frames become pictures, and a recording becomes its transcript. Blocking:
 * callers run them off the main thread.
 */
object ChatFiles {

    /** The longest side a rendered page or frame is drawn at, before the picture rules shrink it. */
    const val RENDER_SIDE = 1600

    /** The PDF is over [MAX_PDF_BYTES], so trying again won't help. */
    class PdfTooLarge(bytes: Long) : IOException("the PDF is $bytes bytes, over the limit")

    /** The largest PDF kept whole: the site's own limit for a chat file. */
    private const val MAX_PDF_BYTES = 15L * 1024 * 1024

    /**
     * Uploads the PDF at [uri] itself, which its page pictures can't replace: a document put up
     * for signature is made from it. Throws [PdfTooLarge], or another exception when the upload fails.
     */
    fun uploadOriginal(context: Context, account: AiosAccount, uri: Uri) {
        val name = displayName(context, uri, "document.pdf")
        val copy = File.createTempFile("attached", ".pdf", context.cacheDir)
        try {
            val input = context.contentResolver.openInputStream(uri) ?: throw IOException("cannot open $name")
            input.use { source -> copy.outputStream().use { source.copyTo(it) } }
            if (copy.length() > MAX_PDF_BYTES) throw PdfTooLarge(copy.length())
            account.uploadChatPdf(name, copy)
        } finally {
            copy.delete()
        }
    }

    /** The first [max] pages of the PDF at [uri], on white, named after the file. */
    fun pdfPages(context: Context, uri: Uri, max: Int): List<Pair<String, Bitmap>> {
        val name = displayName(context, uri, "document.pdf")
        val descriptor = context.contentResolver.openFileDescriptor(uri, "r") ?: throw IOException("cannot open $name")
        return descriptor.use { fd ->
            PdfRenderer(fd).use { renderer ->
                (0 until minOf(max, renderer.pageCount)).map { index ->
                    renderer.openPage(index).use { page ->
                        val (width, height) = ChatPictures.targetSize(page.width * 3, page.height * 3, RENDER_SIDE)
                        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
                        bitmap.eraseColor(Color.WHITE)
                        page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                        pageName(name, index) to bitmap
                    }
                }
            }
        }
    }

    /** [count] frames spread over the video at [uri]. */
    fun videoFrames(context: Context, uri: Uri, count: Int): List<Pair<String, Bitmap>> {
        val name = displayName(context, uri, "video.mp4")
        val retriever = MediaMetadataRetriever()
        try {
            retriever.setDataSource(context, uri)
            val durationMs = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0L
            return frameTimesUs(durationMs, count).mapIndexedNotNull { index, timeUs ->
                retriever.getScaledFrameAtTime(timeUs, MediaMetadataRetriever.OPTION_CLOSEST_SYNC, RENDER_SIDE, RENDER_SIDE)
                    ?.let { pageName(name, index) to it }
            }
        } finally {
            retriever.release()
        }
    }

    /** The transcript of the recording at [uri], or null when it is larger than transcription takes. */
    fun transcript(context: Context, account: AiosAccount, uri: Uri, maxBytes: Long): String? {
        val name = displayName(context, uri, "audio.m4a")
        val type = context.contentResolver.getType(uri) ?: "audio/mp4"
        val copy = File(context.cacheDir, "attached-audio")
        try {
            val input = context.contentResolver.openInputStream(uri) ?: throw IOException("cannot open $name")
            val copied = input.use { source -> copy.outputStream().use { source.copyTo(it) } }
            if (copied > maxBytes) return null
            return account.transcribe(copy, name, type)
        } finally {
            copy.delete()
        }
    }

    /**
     * The moments, in microseconds, of [count] frames spread evenly inside a video of
     * [durationMs], skipping its very first and last moments (often black).
     */
    fun frameTimesUs(durationMs: Long, count: Int): List<Long> {
        if (count <= 0) return emptyList()
        if (durationMs <= 0) return listOf(0L)
        return (1..count).map { durationMs * 1000 * it / (count + 1) }
    }

    /** "report.pdf" page 2 as "report-2.jpg". */
    fun pageName(fileName: String, index: Int): String = "${fileName.substringBeforeLast('.')}-${index + 1}.jpg"

    fun displayName(context: Context, uri: Uri, fallback: String): String =
        context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) cursor.getString(0) else null
        }?.ifBlank { null } ?: fallback
}
