package co.il.aios.carmen

import android.view.View
import android.view.WindowManager
import androidx.appcompat.app.AlertDialog

/**
 * A dialog of the vault. It is a window of its own, so the screen's block on screenshots and its
 * right-to-left layout do not reach it by themselves.
 */
fun AlertDialog.Builder.createForVault(): AlertDialog = create().apply {
    window?.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
    window?.decorView?.layoutDirection = View.LAYOUT_DIRECTION_RTL
}

/** See [createForVault]. */
fun AlertDialog.Builder.showForVault(): AlertDialog = createForVault().apply { show() }
