package co.il.aios.carmen

import android.app.DatePickerDialog
import android.util.Log
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.widget.doAfterTextChanged
import java.time.LocalDate
import kotlin.concurrent.thread

/**
 * The tasks tab's "+" dialog: a title, a client (searched on the server, by the user's role),
 * an optional campaigner and an optional due date. [onCreated] runs after the server added it.
 */
class NewTaskDialog(
    private val activity: AppCompatActivity,
    private val account: AiosAccount,
    private val onCreated: () -> Unit,
) {

    private var task = NewTask("", null, null, null)

    fun show() {
        val title = EditText(activity).apply { setHint(R.string.task_new_title_hint) }
        val client = Button(activity)
        val campaigner = Button(activity)
        val due = Button(activity)
        val content = LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(8), dp(20), 0)
            listOf(title, client, campaigner, due).forEach { addView(it) }
        }
        val dialog = AlertDialog.Builder(activity)
            .setTitle(R.string.task_new)
            .setView(content)
            .setPositiveButton(R.string.task_new_save, null)
            .setNegativeButton(R.string.recordings_cancel, null)
            .show()
        val save = dialog.getButton(AlertDialog.BUTTON_POSITIVE)

        fun render() {
            client.text = task.client?.name ?: activity.getString(R.string.task_new_pick_client)
            campaigner.text = task.campaigner?.name ?: activity.getString(R.string.task_new_pick_campaigner)
            due.text = task.dueDate?.let { "${it.dayOfMonth}/${it.monthValue}/${it.year}" }
                ?: activity.getString(R.string.task_new_pick_date)
            save.isEnabled = task.ready
        }

        title.doAfterTextChanged {
            task = task.copy(title = it?.toString().orEmpty())
            render()
        }
        client.setOnClickListener {
            RecordingTargetPicker(activity, account, TargetKind.CLIENT) { picked ->
                task = task.copy(client = picked)
                render()
            }.show()
        }
        campaigner.setOnClickListener { pickCampaigner(::render) }
        due.setOnClickListener {
            val start = task.dueDate ?: LocalDate.now()
            DatePickerDialog(activity, { _, year, month, day ->
                task = task.copy(dueDate = LocalDate.of(year, month + 1, day))
                render()
            }, start.year, start.monthValue - 1, start.dayOfMonth).show()
        }
        save.setOnClickListener { create(dialog) }
        render()
    }

    /** Lists the organization's campaigners; the first row leaves the task unassigned. */
    private fun pickCampaigner(render: () -> Unit) {
        thread(name = "carmen-task-campaigners") {
            val found = runCatching { account.taskCampaigners() }
            activity.runOnUiThread {
                if (activity.isDestroyed) return@runOnUiThread
                val campaigners = found.getOrElse {
                    Log.w(TAG, "Loading the campaigners failed", it)
                    Toast.makeText(activity, R.string.recording_targets_failed, Toast.LENGTH_LONG).show()
                    return@runOnUiThread
                }
                val names = listOf(activity.getString(R.string.task_new_no_campaigner)) + campaigners.map { it.name }
                AlertDialog.Builder(activity)
                    .setTitle(R.string.task_new_pick_campaigner)
                    .setItems(names.toTypedArray()) { _, index ->
                        task = task.copy(campaigner = campaigners.getOrNull(index - 1))
                        render()
                    }
                    .show()
            }
        }
    }

    private fun create(dialog: AlertDialog) {
        val sending = task
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).isEnabled = false
        thread(name = "carmen-task-create") {
            val created = runCatching { account.createTask(sending) }
            activity.runOnUiThread {
                if (activity.isDestroyed) return@runOnUiThread
                created.onSuccess {
                    dialog.dismiss()
                    Toast.makeText(activity, R.string.task_new_saved, Toast.LENGTH_SHORT).show()
                    onCreated()
                }.onFailure {
                    Log.w(TAG, "Creating the task failed", it)
                    dialog.getButton(AlertDialog.BUTTON_POSITIVE).isEnabled = task.ready
                    Toast.makeText(activity, R.string.task_new_failed, Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    private fun dp(value: Int): Int = (value * activity.resources.displayMetrics.density).toInt()

    private companion object {
        const val TAG = "NewTaskDialog"
    }
}
