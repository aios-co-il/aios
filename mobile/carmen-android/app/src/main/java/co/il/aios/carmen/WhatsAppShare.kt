package co.il.aios.carmen

import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.widget.Toast
import androidx.appcompat.app.AlertDialog

/**
 * Opens the phone's WhatsApp with a text ready to send: the user picks the chat and sends it
 * there. The text goes straight to WhatsApp, past the app's server and other apps.
 */
object WhatsAppShare {
    /** The two WhatsApp apps; the manifest's `queries` lists them too. */
    private val APPS = listOf("com.whatsapp" to R.string.whatsapp, "com.whatsapp.w4b" to R.string.whatsapp_business)

    /** With both apps installed asks which one, in the dialog returned; otherwise returns null. */
    fun open(activity: Activity, text: String): AlertDialog? {
        val installed = APPS.filter { (app, _) -> isInstalled(activity, app) }
        return when (installed.size) {
            0 -> null.also { Toast.makeText(activity, R.string.whatsapp_missing, Toast.LENGTH_LONG).show() }
            1 -> null.also { start(activity, installed.single().first, text) }
            else -> AlertDialog.Builder(activity)
                .setItems(installed.map { activity.getString(it.second) }.toTypedArray()) { _, which ->
                    start(activity, installed[which].first, text)
                }
                .show()
        }
    }

    private fun isInstalled(activity: Activity, app: String): Boolean = try {
        activity.packageManager.getApplicationInfo(app, 0).enabled
    } catch (_: PackageManager.NameNotFoundException) {
        false
    }

    private fun start(activity: Activity, app: String, text: String) {
        activity.startActivity(
            Intent(Intent.ACTION_SEND).setType("text/plain").setPackage(app).putExtra(Intent.EXTRA_TEXT, text),
        )
    }
}
