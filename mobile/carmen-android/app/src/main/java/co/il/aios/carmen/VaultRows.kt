package co.il.aios.carmen

import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.BaseAdapter
import android.widget.TextView

/** The vault's list. A tap shows a row's password, one at a time, and another tap hides it. */
class VaultRows(private val onSend: (VaultEntry) -> Unit) : BaseAdapter() {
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
            if (entry == shown) text = entry.password else setText(R.string.vault_password_hidden)
        }
        row.setOnClickListener {
            shown = entry.takeIf { it != shown }
            notifyDataSetChanged()
        }
        row.findViewById<View>(R.id.vault_row_send).setOnClickListener { onSend(entry) }

        return row
    }
}
