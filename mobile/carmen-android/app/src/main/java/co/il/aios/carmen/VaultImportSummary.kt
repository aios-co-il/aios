package co.il.aios.carmen

import android.content.Context
import androidx.annotation.StringRes

/** How an imported file was understood, for the user to check before it is saved. Never a password. */
object VaultImportSummary {
    private const val MAX_TITLES = 6
    private const val MAX_LENGTH = 40

    fun text(context: Context, imported: VaultImported): String {
        val matches = imported.matches
        val lines = if (matches.fields.isEmpty()) {
            listOf(context.getString(R.string.vault_import_no_titles))
        } else {
            listOf(context.getString(R.string.vault_import_matched)) +
                matches.fields.map { (field, title) ->
                    context.getString(R.string.vault_import_match, context.getString(label(field)), isolated(title))
                }
        }
        val leftOut = matches.leftOut.take(MAX_TITLES).joinToString(", ") { isolated(it) }
        val first = imported.entries.first()
        val example = listOf(first.name, first.user, first.site).filter(String::isNotEmpty).distinct()
            .joinToString(" · ") { isolated(it) }

        return listOfNotNull(
            lines.joinToString("\n"),
            if (leftOut.isEmpty()) null else context.getString(R.string.vault_import_left_out, leftOut),
            context.getString(R.string.vault_import_example, example),
        ).joinToString("\n\n")
    }

    /** Keeps a text's own direction, so Hebrew and English beside each other are not mixed up. */
    private fun isolated(text: String) = "\u2068${text.take(MAX_LENGTH)}\u2069"

    @StringRes
    private fun label(field: VaultField): Int = when (field) {
        VaultField.NAME -> R.string.vault_import_name
        VaultField.USER -> R.string.vault_field_user
        VaultField.PASSWORD -> R.string.vault_field_password
        VaultField.SITE -> R.string.vault_import_site
        VaultField.NOTES -> R.string.vault_import_notes
    }
}
