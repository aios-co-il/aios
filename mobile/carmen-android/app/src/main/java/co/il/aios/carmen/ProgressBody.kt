package co.il.aios.carmen

import okhttp3.MediaType
import okhttp3.RequestBody
import okio.BufferedSink
import java.io.File

/** [file] as a request body that reports how much of it was sent, once per percent. */
class ProgressBody(
    private val file: File,
    private val type: MediaType,
    private val onPercent: (Int) -> Unit,
) : RequestBody() {

    override fun contentType(): MediaType = type

    override fun contentLength(): Long = file.length()

    override fun writeTo(sink: BufferedSink) {
        val total = contentLength()
        val buffer = ByteArray(64 * 1024)
        var sent = 0L
        var reported = -1
        file.inputStream().use { source ->
            while (true) {
                val read = source.read(buffer)
                if (read < 0) return
                sink.write(buffer, 0, read)
                sent += read
                val percent = (sent * 100 / total).toInt()
                if (percent != reported) {
                    reported = percent
                    onPercent(percent)
                }
            }
        }
    }
}
