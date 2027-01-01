package co.il.aios.carmen

import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.BaseAdapter
import android.widget.TextView

/**
 * The vault's list: each row's name, user and site. A tap shows its password and notes, one row at a
 * time, and another tap hides them.
 */
class VaultRows(private val onSend: (VaultEntry) -> Unit, private val onEdit: (VaultEntry) -> Unit) : BaseAdapter() {
    private var entries: List<VaultEntry> = emptyList()
    private var shown: VaultEntry? = null

    fun show(found: List<VaultEntry>) {
        entries = found
        if (shown !in found) shown = null
        notifyDataSetChanged()
    }

    override fun getCount(): Int = entries.size

    override fun getItem(position: Int): VaultEntry = entries[position]

    override fun getItemId(position: Int): Long = position.toLong()

    override fun getView(position: Int, recycled: View?, parent: ViewGroup): View {
        val entry = entries[position]
        val row = recycled ?: LayoutInflater.from(parent.context).inflate(R.layout.vault_row, parent, false)

        row.findViewById<TextView>(R.id.vault_row_name).text = entry.name
        row.findViewById<TextView>(R.id.vault_row_password).apply {
            val password = if (entry == shown) entry.password else context.getString(R.string.vault_password_hidden)
            text = context.getString(R.string.vault_row_password, password)
        }
        // Shown also when empty, so an entry saved before users were kept says what it lacks.
        row.findViewById<TextView>(R.id.vault_row_user).apply {
            text = context.getString(R.string.vault_row_user, entry.user.ifEmpty { "—" })
        }
        row.showText(R.id.vault_row_site, if (entry.site.isEmpty()) "" else row.context.getString(R.string.vault_row_site, entry.site))
        row.showText(R.id.vault_row_notes, if (entry == shown) entry.notes else "")
        row.findViewById<View>(R.id.vault_row_edit).apply {
            visibility = if (entry == shown) View.VISIBLE else View.GONE
            setOnClickListener { onEdit(entry) }
        }
        row.setOnClickListener {
            shown = entry.takeIf { it != shown }
            notifyDataSetChanged()
        }
        row.findViewById<View>(R.id.vault_row_send).setOnClickListener { onSend(entry) }

        return row
    }

    /** An empty [text] takes no room. */
    private fun View.showText(id: Int, text: String) = findViewById<TextView>(id).let {
        it.text = text
        it.visibility = if (text.isEmpty()) View.GONE else View.VISIBLE
    }
}
