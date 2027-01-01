package co.il.aios.carmen

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.print.PrintAttributes
import android.print.PrintManager
import android.util.Log
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.print.PrintHelper

/**
 * Has nothing of its own to show: lets the user pick a photo or a PDF when none was named
 * ([PrintFile]), and opens Android's print screen with it. It stays underneath until that screen
 * closes, because Android drops a print whose activity is gone.
 */
class PrintActivity : ComponentActivity() {
    private val photo = registerForActivityResult(ActivityResultContracts.PickVisualMedia()) { picked ->
        if (picked == null) finish() else attempt { printPhoto(picked) }
    }
    private val document = registerForActivityResult(ActivityResultContracts.OpenDocument()) { picked ->
        if (picked == null) finish() else attempt { printPdf(picked, getString(R.string.print_document)) }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Made again under an open picker or print screen: the first one's answer still comes here.
        if (savedInstanceState != null) return
        val file = intent.data
        when {
            file != null -> attempt { printPdf(file, intent.getStringExtra(NAME).orEmpty()) }
            intent.getBooleanExtra(PHOTO, false) ->
                photo.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
            else -> document.launch(arrayOf(PDF))
        }
    }

    private fun printPhoto(file: Uri) = PrintHelper(this).run {
        scaleMode = PrintHelper.SCALE_MODE_FIT
        printBitmap(getString(R.string.print_photo), file) { finish() }
    }

    private fun printPdf(file: Uri, name: String) {
        val pages = PdfPrint(name, open = { contentResolver.openInputStream(file) }, finished = ::finish)
        getSystemService(PrintManager::class.java).print(name, pages, PrintAttributes.Builder().build())
    }

    private fun attempt(print: () -> Unit) {
        runCatching(print).onFailure {
            Log.w(TAG, "Opening the print screen failed", it)
            Toast.makeText(this, R.string.print_failed, Toast.LENGTH_LONG).show()
            finish()
        }
    }

    companion object {
        private const val TAG = "PrintActivity"
        private const val PHOTO = "photo"
        private const val NAME = "name"
        private const val PDF = "application/pdf"

        fun pickPhoto(context: Context): Intent = Intent(context, PrintActivity::class.java).putExtra(PHOTO, true)

        fun pickDocument(context: Context): Intent = Intent(context, PrintActivity::class.java)

        fun document(context: Context, file: Uri, name: String): Intent =
            Intent(context, PrintActivity::class.java).setData(file).putExtra(NAME, name)
    }
}
