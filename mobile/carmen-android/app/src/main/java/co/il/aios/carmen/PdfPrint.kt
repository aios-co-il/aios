package co.il.aios.carmen

import android.os.Bundle
import android.os.CancellationSignal
import android.os.ParcelFileDescriptor
import android.print.PageRange
import android.print.PrintAttributes
import android.print.PrintDocumentAdapter
import android.print.PrintDocumentInfo
import android.util.Log
import java.io.IOException
import java.io.InputStream
import kotlin.concurrent.thread

/** Hands a PDF to Android's print screen as it is. [finished] runs once that screen needs it no more. */
class PdfPrint(
    private val name: String,
    private val open: () -> InputStream?,
    private val finished: () -> Unit,
) : PrintDocumentAdapter() {

    override fun onLayout(
        old: PrintAttributes?,
        new: PrintAttributes,
        cancel: CancellationSignal,
        answer: LayoutResultCallback,
        extras: Bundle?,
    ) {
        if (cancel.isCanceled) return answer.onLayoutCancelled()
        val info = PrintDocumentInfo.Builder(name).setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT).build()
        // The file is laid out already, so another paper changes nothing in it; the screen still redraws.
        answer.onLayoutFinished(info, old != new)
    }

    override fun onWrite(pages: Array<out PageRange>, target: ParcelFileDescriptor, cancel: CancellationSignal, answer: WriteResultCallback) {
        thread(name = "carmen-print") {
            runCatching {
                val file = open() ?: throw IOException("The file did not open")
                file.use { from -> ParcelFileDescriptor.AutoCloseOutputStream(target).use { from.copyTo(it) } }
            }.onSuccess {
                if (cancel.isCanceled) answer.onWriteCancelled() else answer.onWriteFinished(arrayOf(PageRange.ALL_PAGES))
            }.onFailure {
                Log.w("PdfPrint", "Reading the document to print failed", it)
                answer.onWriteFailed(null)
            }
        }
    }

    override fun onFinish() = finished()
}
