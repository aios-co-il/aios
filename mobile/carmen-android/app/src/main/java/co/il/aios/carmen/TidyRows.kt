package co.il.aios.carmen

import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.BaseAdapter
import android.widget.CheckBox
import android.widget.ImageView
import android.widget.TextView

/** The groups on [TidyActivity]; a tap ticks one or clears it. [onTicked] runs after each change. */
class TidyRows(private val pictures: TidyPictures, private val onTicked: () -> Unit) : BaseAdapter() {
    private var groups: List<TidyGroup> = emptyList()
    private val ticked = sortedSetOf<Int>()

    /** The places of the ticked groups. */
    fun picked(): List<Int> = ticked.toList()

    fun show(found: List<TidyGroup>) {
        groups = found
        ticked.clear()
        found.forEachIndexed { index, group -> if (group.sure) ticked += index }
        changed()
    }

    fun tickAll(all: Boolean) {
        ticked.clear()
        if (all) ticked += groups.indices
        changed()
    }

    private fun changed() {
        notifyDataSetChanged()
        onTicked()
    }

    override fun getCount(): Int = groups.size

    override fun getItem(position: Int): TidyGroup = groups[position]

    override fun getItemId(position: Int): Long = position.toLong()

    override fun getView(position: Int, recycled: View?, parent: ViewGroup): View {
        val group = groups[position]
        val row = recycled ?: LayoutInflater.from(parent.context).inflate(R.layout.tidy_row, parent, false)
        row.findViewById<TextView>(R.id.tidy_row_title).text = group.title
        row.findViewById<TextView>(R.id.tidy_row_details).text = group.details
        row.findViewById<CheckBox>(R.id.tidy_row_check).isChecked = position in ticked
        pictures.show(group.picture, row.findViewById<ImageView>(R.id.tidy_row_picture))
        row.setOnClickListener {
            if (!ticked.remove(position)) ticked += position
            changed()
        }
        return row
    }
}
