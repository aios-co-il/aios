package co.il.aios.carmen

import android.os.Bundle
import android.util.Log
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import java.time.LocalDate
import kotlin.concurrent.thread

/**
 * The tasks tab: the user's AIOS tasks in the app's organization (TaskList), under today, open
 * and done. A tap on a task's circle marks it done, or open again; "+" adds one (NewTaskDialog).
 */
class TasksActivity : AppCompatActivity() {

    private lateinit var list: LinearLayout
    private lateinit var note: TextView
    private lateinit var organizationPicker: OrganizationPicker
    private val chips = mutableMapOf<TaskFilter, Button>()
    private var filter = TaskFilter.TODAY
    private var loading = 0

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_tasks)
        keepClearOfSystemBars()
        bindTabs(AppTab.TASKS)
        backToChat()
        list = findViewById(R.id.tasks_list)
        note = findViewById(R.id.tasks_note)
        organizationPicker = OrganizationPicker(this, findViewById(R.id.tasks_organization_button), onLookChanged = ::load, nameOnly = true)
        findViewById<Button>(R.id.tasks_add_button).setOnClickListener {
            NewTaskDialog(this, AiosAccount(applicationContext), onCreated = ::load).show()
        }
        chips[TaskFilter.TODAY] = findViewById(R.id.tasks_chip_today)
        chips[TaskFilter.OPEN] = findViewById(R.id.tasks_chip_open)
        chips[TaskFilter.DONE] = findViewById(R.id.tasks_chip_done)
        chips.forEach { (chipFilter, chip) ->
            chip.setOnClickListener {
                filter = chipFilter
                load()
            }
        }
    }

    override fun onResume() {
        super.onResume()
        organizationPicker.render()
        load()
    }

    /** Reads the picked chip's tasks; an older read that ends later is dropped. */
    private fun load() {
        chips.forEach { (chipFilter, chip) -> chip.isSelected = chipFilter == filter }
        val read = ++loading
        val reading = filter
        if (list.childCount == 0) showNote(R.string.tasks_loading)
        val account = AiosAccount(applicationContext)
        val today = LocalDate.now()
        thread(name = "carmen-tasks") {
            val tasks = runCatching { account.tasks(reading, today) }
            runOnUiThread {
                if (isDestroyed || read != loading) return@runOnUiThread
                tasks.onSuccess { show(it, today) }.onFailure {
                    Log.w(TAG, "Loading the tasks failed", it)
                    list.removeAllViews()
                    showNote(R.string.tasks_load_failed)
                }
            }
        }
    }

    private fun show(tasks: List<AppTask>, today: LocalDate) {
        list.removeAllViews()
        if (tasks.isEmpty()) {
            showNote(if (filter == TaskFilter.DONE) R.string.tasks_none_done else R.string.tasks_none)
            return
        }
        note.visibility = View.GONE
        TaskList.grouped(tasks, today).forEach { (group, inGroup) ->
            val title = TextView(this, null, 0, R.style.Carmen_SectionTitle).apply { setText(groupTitle(group)) }
            list.addView(title, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(12)
                bottomMargin = dp(6)
            })
            inGroup.forEach { list.addView(taskRow(it, group), rowParams()) }
        }
    }

    private fun groupTitle(group: TaskList.Group): Int = when (group) {
        TaskList.Group.LATE -> R.string.tasks_group_late
        TaskList.Group.TODAY -> R.string.tasks_group_today
        TaskList.Group.LATER -> R.string.tasks_group_later
        TaskList.Group.UNDATED -> R.string.tasks_group_undated
        TaskList.Group.DONE -> R.string.tasks_group_done
    }

    /** A task's card: its circle, its title, and when and for whom (late dates in the alert colour). */
    private fun taskRow(task: AppTask, group: TaskList.Group): View {
        val circle = ImageView(this).apply {
            setImageResource(if (task.done) R.drawable.task_done else R.drawable.task_open)
            contentDescription = getString(if (task.done) R.string.tasks_mark_open else R.string.tasks_mark_done)
            setOnClickListener { toggle(task) }
        }
        val title = TextView(this).apply {
            text = task.title
            textSize = 15f
            setTextColor(getColor(if (task.done) R.color.carmen_muted else R.color.carmen_text))
            if (task.done) paintFlags = paintFlags or android.graphics.Paint.STRIKE_THRU_TEXT_FLAG
        }
        val details = TextView(this).apply {
            text = listOfNotNull(dueLabel(task), task.clientName).joinToString(" · ")
            textSize = 13f
            setTextColor(getColor(if (group == TaskList.Group.LATE) R.color.carmen_alert else R.color.carmen_muted))
            visibility = if (text.isEmpty()) View.GONE else View.VISIBLE
        }
        val texts = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            addView(title)
            addView(details)
        }
        return LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundResource(R.drawable.group_card)
            setPadding(dp(12), dp(12), dp(12), dp(12))
            addView(circle, LinearLayout.LayoutParams(dp(28), dp(28)).apply { marginEnd = dp(12) })
            addView(texts, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
        }
    }

    /** The task's date (short, day/month) and time, when it has them. */
    private fun dueLabel(task: AppTask): String? {
        val date = task.dueDate?.let { "${it.dayOfMonth}/${it.monthValue}" }
        return listOfNotNull(date, task.dueTime).joinToString(" ").ifEmpty { null }
    }

    private fun toggle(task: AppTask) {
        val account = AiosAccount(applicationContext)
        thread(name = "carmen-task-status") {
            val saved = runCatching { account.setTaskDone(task.id, !task.done) }
            runOnUiThread {
                if (isDestroyed) return@runOnUiThread
                saved.onSuccess {
                    if (!task.done) Toast.makeText(this, R.string.tasks_marked_done, Toast.LENGTH_SHORT).show()
                    load()
                }.onFailure {
                    Log.w(TAG, "Updating the task failed", it)
                    Toast.makeText(this, R.string.tasks_update_failed, Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    private fun showNote(text: Int) {
        note.setText(text)
        note.visibility = View.VISIBLE
    }

    private fun rowParams() = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT,
    ).apply { bottomMargin = dp(8) }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    private companion object {
        const val TAG = "TasksActivity"
    }
}
