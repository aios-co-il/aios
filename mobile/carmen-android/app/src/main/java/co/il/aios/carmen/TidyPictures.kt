package co.il.aios.carmen

import android.graphics.Bitmap
import android.net.Uri
import android.util.LruCache
import android.util.Size
import android.view.View
import android.widget.ImageView
import java.util.concurrent.Executors

/** Small pictures for the rows of [TidyActivity], read from the phone off the main thread. */
class TidyPictures {
    private val loading = Executors.newFixedThreadPool(2)
    private val loaded = LruCache<Uri, Bitmap>(MAX_KEPT)

    /** Shows [picture] in [view] once it is read; a row without one leaves no room for it. */
    fun show(picture: Uri?, view: ImageView) {
        view.visibility = if (picture == null) View.GONE else View.VISIBLE
        view.tag = picture
        val ready = picture?.let(loaded::get)
        view.setImageBitmap(ready)
        if (picture == null || ready != null || loading.isShutdown) return
        loading.execute {
            // A file that can't be drawn keeps an empty frame; its name still tells what it is.
            val bitmap = runCatching { view.context.contentResolver.loadThumbnail(picture, SIZE, null) }.getOrNull() ?: return@execute
            loaded.put(picture, bitmap)
            // The row may have moved on to another group meanwhile.
            view.post { if (view.tag == picture) view.setImageBitmap(bitmap) }
        }
    }

    fun stop() {
        loading.shutdownNow()
    }

    private companion object {
        val SIZE = Size(192, 192)
        const val MAX_KEPT = 120
    }
}
