package co.il.aios.carmen

import android.app.Activity
import android.text.InputType
import android.view.View
import android.view.WindowManager
import android.view.inputmethod.EditorInfo
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import androidx.annotation.StringRes
import androidx.appcompat.app.AlertDialog
import androidx.core.widget.doAfterTextChanged

/**
 * Adds a password to the open vault, or edits or deletes [entry]. Like the vault's screen it is
 * kept out of screenshots, autofill and the keyboard's learning. [onSave] says whether it was
 * stored, and [onDelete] calls back once it was deleted; until then the dialog stays with what was
 * typed.
 */
class VaultEntryDialog(
    private val activity: Activity,
    private val entry: VaultEntry?,
    private val onSave: (VaultEntry) -> Boolean,
    private val onDelete: (VaultEntry, onDeleted: () -> Unit) -> Unit,
) {

    fun show(): AlertDialog {
        val name = field(R.string.vault_field_name, entry?.name)
        val user = field(R.string.vault_field_user, entry?.user)
        // Shown as typed: the vault is open, and a hidden typing mistake would lock the user out.
        val password = field(R.string.vault_field_password, entry?.password, InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD)
        val site = field(R.string.vault_field_site, entry?.site, InputType.TYPE_TEXT_VARIATION_URI)
        val notes = field(R.string.vault_field_notes, entry?.notes, InputType.TYPE_TEXT_FLAG_MULTI_LINE)
        val dialog = AlertDialog.Builder(activity)
            .setTitle(if (entry == null) R.string.vault_add else R.string.vault_edit_title)
            .setView(content(listOf(name, user, password, site, notes)))
            .setPositiveButton(R.string.vault_save, null)
            .setNegativeButton(R.string.recordings_cancel, null)
            .apply { if (entry != null) setNeutralButton(R.string.vault_delete, null) }
            .create()
        // A dialog is a window of its own, so the screen's flag does not cover it.
        dialog.window?.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        dialog.setCanceledOnTouchOutside(false)
        dialog.show()

        val save = dialog.getButton(AlertDialog.BUTTON_POSITIVE)
        fun render() {
            save.isEnabled = name.text.isNotBlank() && password.text.isNotBlank()
        }
        name.doAfterTextChanged { render() }
        password.doAfterTextChanged { render() }
        save.setOnClickListener {
            val edited = VaultEntry(name.trimmed(), password.text.toString(), user.trimmed(), site.trimmed(), notes.trimmed())
            if (onSave(edited)) dialog.dismiss()
        }
        if (entry != null) {
            dialog.getButton(AlertDialog.BUTTON_NEUTRAL).setOnClickListener { onDelete(entry, dialog::dismiss) }
        }
        render()
        return dialog
    }

    private fun field(@StringRes label: Int, value: String?, type: Int = 0) = EditText(activity).apply {
        setHint(label)
        inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS or type
        imeOptions = EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING
        // Its state holds the password, and the activity's would be written down by Android.
        isSaveEnabled = false
        setText(value.orEmpty())
    }

    private fun content(fields: List<EditText>) = ScrollView(activity).apply {
        importantForAutofill = View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS
        val side = (SIDE_DP * resources.displayMetrics.density).toInt()
        val column = LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(side, side / 2, side, 0)
        }
        fields.forEach(column::addView)
        addView(column)
    }

    private fun EditText.trimmed(): String = text.toString().trim()

    private companion object {
        const val SIDE_DP = 20
    }
}
