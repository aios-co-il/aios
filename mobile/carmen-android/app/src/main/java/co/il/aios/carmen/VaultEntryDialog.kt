package co.il.aios.carmen

import android.app.Activity
import android.text.InputType
import android.view.View
import android.view.WindowManager
import android.view.inputmethod.EditorInfo
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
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
        val name = field(entry?.name).apply { setHint(R.string.vault_field_name_hint) }
        val user = field(entry?.user)
        // Shown as typed: the vault is open, and a hidden typing mistake would lock the user out.
        val password = field(entry?.password, InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD).leftToRight()
        val site = field(entry?.site, InputType.TYPE_TEXT_VARIATION_URI).leftToRight()
        val notes = field(entry?.notes, InputType.TYPE_TEXT_FLAG_MULTI_LINE)
        val labelled = listOf(
            R.string.vault_field_name to name,
            R.string.vault_field_user to user,
            R.string.vault_field_password to password,
            R.string.vault_field_site to site,
            R.string.vault_field_notes to notes,
        )
        val dialog = AlertDialog.Builder(activity)
            .setTitle(if (entry == null) R.string.vault_add else R.string.vault_edit_title)
            .setView(content(labelled))
            .setPositiveButton(R.string.vault_save, null)
            .setNegativeButton(R.string.recordings_cancel, null)
            .apply { if (entry != null) setNeutralButton(R.string.vault_delete, null) }
            .create()
        // A dialog is a window of its own, so the screen's flag does not cover it.
        dialog.window?.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        dialog.setCanceledOnTouchOutside(false)
        dialog.show()

        val save = dialog.getButton(AlertDialog.BUTTON_POSITIVE)
        fun savedName() = VaultEntries.nameOf(name.trimmed(), site.trimmed(), user.trimmed())
        fun render() {
            save.isEnabled = savedName() != null && password.text.isNotBlank()
        }
        listOf(name, user, password, site).forEach { field -> field.doAfterTextChanged { render() } }
        save.setOnClickListener {
            val savedAs = savedName() ?: return@setOnClickListener
            val edited = VaultEntry(savedAs, password.text.toString(), user.trimmed(), site.trimmed(), notes.trimmed())
            if (onSave(edited)) dialog.dismiss()
        }
        if (entry != null) {
            dialog.getButton(AlertDialog.BUTTON_NEUTRAL).setOnClickListener { onDelete(entry, dialog::dismiss) }
        }
        render()
        return dialog
    }

    private fun field(value: String?, type: Int = 0) = EditText(activity).apply {
        id = View.generateViewId()
        inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS or type
        imeOptions = EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING
        // Its state holds the password, and the activity's would be written down by Android.
        isSaveEnabled = false
        setText(value.orEmpty())
    }

    /** Signs at the ends of a password or an address keep their place, at the screen's own side. */
    private fun EditText.leftToRight() = apply {
        textDirection = View.TEXT_DIRECTION_LTR
        textAlignment = View.TEXT_ALIGNMENT_VIEW_START
    }

    /** The label stays above its field also once the field is filled. */
    private fun label(@StringRes text: Int, field: EditText) = TextView(activity).apply {
        setText(text)
        labelFor = field.id
    }

    private fun content(fields: List<Pair<Int, EditText>>) = ScrollView(activity).apply {
        importantForAutofill = View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS
        val side = (SIDE_DP * resources.displayMetrics.density).toInt()
        val column = LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(side, side / 2, side, 0)
        }
        fields.forEach { (text, field) ->
            column.addView(label(text, field))
            column.addView(field)
        }
        addView(column)
    }

    private fun EditText.trimmed(): String = text.toString().trim()

    private companion object {
        const val SIDE_DP = 20
    }
}
