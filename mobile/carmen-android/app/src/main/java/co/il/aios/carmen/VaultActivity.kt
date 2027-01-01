package co.il.aios.carmen

import android.app.KeyguardManager
import android.content.Intent
import android.hardware.biometrics.BiometricManager.Authenticators
import android.hardware.biometrics.BiometricPrompt
import android.net.Uri
import android.os.Bundle
import android.os.CancellationSignal
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.provider.DocumentsContract
import android.provider.Settings
import android.util.Log
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.EditText
import android.widget.ListView
import android.widget.PopupMenu
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.annotation.StringRes
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.widget.doAfterTextChanged
import androidx.lifecycle.Lifecycle
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.security.MessageDigest
import javax.crypto.Cipher
import kotlin.concurrent.thread

/**
 * The password vault, opened from the settings: add, edit or import from a CSV or Excel file, search,
 * and hand a password to WhatsApp. It opens with the phone's own lock and closes [LOCK_AFTER_MS]
 * after leaving the screen. Passwords stay on the phone ([VaultStore]) and out of logs, screenshots
 * and the recent apps' previews.
 */
class VaultActivity : AppCompatActivity() {

    private val handler = Handler(Looper.getMainLooper())
    private val lockLater = Runnable { lock() }
    private lateinit var store: VaultStore
    private lateinit var search: EditText
    private lateinit var rows: VaultRows

    /** The open vault, null while locked. */
    private var vault: VaultFile? = null
    private var entries: List<VaultEntry> = emptyList()

    private var askOnResume = true
    private var asking = false
    private var leftAt = 0L

    /** The file picked for import, waiting when the vault locked while the picker was open. */
    private var picked: Uri? = null

    /** The open dialogs, one above the other. Locking closes them all: any of them can show a password. */
    private val dialogs = mutableListOf<AlertDialog>()

    private val pick = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri == null) return@registerForActivityResult
        picked = uri
        if (vault != null) importPicked()
    }

    /** Writes the sample file ([VaultTemplate]) where the user chose. It holds no saved password. */
    private val saveTemplate = registerForActivityResult(ActivityResultContracts.CreateDocument(XLSX)) { uri ->
        if (uri == null) return@registerForActivityResult
        thread(name = "carmen-vault-template") {
            val written = runCatching {
                val target = contentResolver.openOutputStream(uri) ?: throw IOException("No file at the chosen address")
                target.use(VaultTemplate::write)
            }.onFailure { logFailure(it) }
            runOnUiThread {
                val message = if (written.isSuccess) R.string.vault_template_saved else R.string.vault_template_failed
                Toast.makeText(applicationContext, message, Toast.LENGTH_LONG).show()
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE)
        setContentView(R.layout.activity_vault)
        keepClearOfSystemBars(withKeyboard = true)

        store = VaultStore(applicationContext)
        rows = VaultRows(onSend = { closeOnLock(WhatsAppShare.open(this, it.password)) }, onEdit = ::edit)
        findViewById<ListView>(R.id.vault_list).adapter = rows
        search = findViewById(R.id.vault_search)
        search.doAfterTextChanged { showEntries() }

        findViewById<Button>(R.id.vault_add).setOnClickListener { edit(null) }
        // Any type: phones name a CSV's type in many ways, and the content decides (VaultImport).
        findViewById<Button>(R.id.vault_import).setOnClickListener { pick.launch(arrayOf("*/*")) }
        findViewById<Button>(R.id.vault_template).setOnClickListener { downloadTemplate() }
        findViewById<View>(R.id.vault_more).setOnClickListener(::showMore)
        findViewById<Button>(R.id.vault_lock).setOnClickListener { lock() }
        render()
    }

    override fun onStart() {
        super.onStart()
        handler.removeCallbacks(lockLater)
        // The handler's clock stops while the phone sleeps; this one does not.
        if (vault != null && SystemClock.elapsedRealtime() - leftAt >= LOCK_AFTER_MS) lock()
    }

    override fun onResume() {
        super.onResume()
        if (askOnResume) {
            askOnResume = false
            unlock()
        } else {
            render()
        }
    }

    override fun onStop() {
        lockAfterLeaving()
        super.onStop()
    }

    override fun onDestroy() {
        handler.removeCallbacks(lockLater)
        lock()
        super.onDestroy()
    }

    private fun lockAfterLeaving() {
        if (vault == null) return
        leftAt = SystemClock.elapsedRealtime()
        handler.postDelayed(lockLater, LOCK_AFTER_MS)
    }

    private fun lock() {
        vault?.forget()
        vault = null
        entries = emptyList()
        dialogs.forEach(AlertDialog::dismiss)
        dialogs.clear()
        search.setText("")
        render()
    }

    private fun closeOnLock(opened: AlertDialog?) {
        dialogs.removeAll { !it.isShowing }
        opened?.let(dialogs::add)
    }

    private fun unlock() {
        if (vault != null || asking) return
        if (!phoneHasLock()) return render()

        val cipher = try {
            store.lockedCipher()
        } catch (error: VaultKeyLost) {
            return askStartOver(error)
        } catch (error: VaultDamaged) {
            return askStartOver(error)
        } catch (error: Exception) {
            return fail(R.string.vault_open_failed, error)
        }

        asking = true
        BiometricPrompt.Builder(this)
            .setTitle(getString(R.string.vault_title))
            .setSubtitle(getString(R.string.vault_unlock_hint))
            .setAllowedAuthenticators(Authenticators.BIOMETRIC_STRONG or Authenticators.DEVICE_CREDENTIAL)
            .build()
            .authenticate(BiometricPrompt.CryptoObject(cipher), CancellationSignal(), mainExecutor, unlockAnswer)
    }

    private val unlockAnswer = object : BiometricPrompt.AuthenticationCallback() {
        override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
            asking = false
            if (isDestroyed) return
            val cipher = result.cryptoObject?.cipher
                ?: return fail(R.string.vault_open_failed, IllegalStateException("The approval came without its cipher"))
            open(cipher)
        }

        override fun onAuthenticationError(errorCode: Int, message: CharSequence) {
            asking = false
            val cancelled = errorCode == BiometricPrompt.BIOMETRIC_ERROR_USER_CANCELED ||
                errorCode == BiometricPrompt.BIOMETRIC_ERROR_CANCELED
            if (!cancelled && !isDestroyed) Toast.makeText(this@VaultActivity, message, Toast.LENGTH_LONG).show()
        }
    }

    private fun open(cipher: Cipher) {
        val opened = try {
            store.open(cipher)
        } catch (error: VaultDamaged) {
            return askStartOver(error)
        } catch (error: Exception) {
            return fail(R.string.vault_open_failed, error)
        }

        vault = opened.first
        entries = opened.second
        render()
        // The phone's code screen can cover this one, and the user can leave from there.
        if (!lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)) lockAfterLeaving()
        importPicked()
    }

    private fun phoneHasLock() = getSystemService(KeyguardManager::class.java).isDeviceSecure

    private fun render() {
        val open = vault != null
        findViewById<View>(R.id.vault_locked).visibility = if (open) View.GONE else View.VISIBLE
        findViewById<View>(R.id.vault_open).visibility = if (open) View.VISIBLE else View.GONE
        findViewById<View>(R.id.vault_lock).visibility = if (open) View.VISIBLE else View.GONE

        val hasLock = phoneHasLock()
        findViewById<TextView>(R.id.vault_locked_note).setText(if (hasLock) R.string.vault_locked else R.string.vault_needs_lock)
        findViewById<Button>(R.id.vault_unlock).apply {
            setText(if (hasLock) R.string.vault_unlock else R.string.vault_set_lock)
            setOnClickListener { if (hasLock) unlock() else startActivity(Intent(Settings.ACTION_SECURITY_SETTINGS)) }
        }
        showEntries()
    }

    private fun showEntries() {
        val query = search.text.toString()
        val found = VaultEntries.search(entries, query)
        rows.show(found)
        findViewById<View>(R.id.vault_actions).visibility = if (query.isBlank()) View.VISIBLE else View.GONE
        // Once there are passwords the list needs the room, and the same two actions are in the menu.
        findViewById<View>(R.id.vault_template).visibility = if (entries.isEmpty()) View.VISIBLE else View.GONE
        findViewById<View>(R.id.vault_more).visibility = if (entries.isEmpty()) View.GONE else View.VISIBLE
        findViewById<TextView>(R.id.vault_note).apply {
            visibility = if (found.isEmpty()) View.VISIBLE else View.GONE
            setText(if (entries.isEmpty()) R.string.vault_empty else R.string.vault_none_found)
        }
    }

    /** Reads the picked file in memory only, off the main thread. */
    private fun importPicked() {
        val uri = picked ?: return
        picked = null
        // One file at a time: a second one could take the first one's place while the vault is locked.
        val button = findViewById<Button>(R.id.vault_import)
        button.isEnabled = false
        thread(name = "carmen-vault-import") {
            val imported = runCatching {
                val content = readFile(uri)
                VaultImport.read(content) to Source(uri, digest(content))
            }
            runOnUiThread {
                if (isDestroyed) return@runOnUiThread
                button.isEnabled = true
                imported.onSuccess { (found, source) -> if (vault == null) picked = uri else askHowToAdd(found, source) }
                    .onFailure { fail(importProblem(it), it) }
            }
        }
    }

    private fun readFile(uri: Uri): ByteArray {
        val input = contentResolver.openInputStream(uri) ?: throw IOException("No content at the picked address")
        return ByteArrayOutputStream()
            .also { target -> input.use { RecordingList.copyUpTo(VaultImport.MAX_BYTES, it, target) } }
            .toByteArray()
    }

    /** The imported file, and the content it had then. */
    private class Source(val uri: Uri, val digest: ByteArray)

    private fun digest(content: ByteArray): ByteArray = MessageDigest.getInstance("SHA-256").digest(content)

    @StringRes
    private fun importProblem(error: Throwable): Int = when {
        (error as? PickRefused)?.reason == PickRefusal.TOO_LARGE -> R.string.vault_import_too_large
        error !is VaultImportRefused -> R.string.vault_import_unreadable
        else -> when (error.problem) {
            VaultImportProblem.OLD_OR_LOCKED_EXCEL -> R.string.vault_import_old_excel
            VaultImportProblem.NOT_A_TABLE -> R.string.vault_import_unreadable
            VaultImportProblem.UNCLEAR_SEPARATOR -> R.string.vault_import_unclear
            VaultImportProblem.NO_PASSWORDS -> R.string.vault_import_nothing
        }
    }

    /** Shows how the file's columns were understood, and saves nothing before the user's choice. */
    private fun askHowToAdd(imported: VaultImported, source: Source) {
        val count = imported.entries.size
        val understood = VaultImportSummary.text(this, imported)
        val question = AlertDialog.Builder(this)
            .setTitle(resources.getQuantityString(R.plurals.vault_import_found, count, count))
            .setMessage(if (entries.isEmpty()) understood else understood + "\n\n" + resources.getQuantityString(R.plurals.vault_import_how, count))
            .setPositiveButton(R.string.vault_import_add) { _, _ ->
                finishImport(VaultEntries.add(entries, imported.entries, imported.savedBefore), imported, source)
            }
            .setNeutralButton(R.string.recordings_cancel, null)
            .apply {
                if (entries.isNotEmpty()) {
                    setNegativeButton(R.string.vault_import_replace) { _, _ -> finishImport(imported.entries, imported, source) }
                }
            }
            .showForVault()
        closeOnLock(question)
    }

    /** Saves first, and only then offers to delete the file, when all its rows were saved. */
    private fun finishImport(updated: List<VaultEntry>, imported: VaultImported, source: Source) {
        if (!save(updated)) return

        val count = imported.entries.size
        val done = AlertDialog.Builder(this).setTitle(resources.getQuantityString(R.plurals.vault_import_done, count, count))
        if (imported.complete) {
            done.setMessage(R.string.vault_delete_source)
                .setPositiveButton(R.string.vault_delete_source_yes) { _, _ -> deleteSource(source) }
                .setNegativeButton(R.string.vault_delete_source_no, null)
        } else {
            val leftOut = listOfNotNull(
                if (imported.skipped > 0) getString(R.string.vault_import_skipped, imported.skipped) else null,
                if (imported.hasMoreSheets) getString(R.string.vault_import_more_sheets) else null,
                getString(R.string.vault_import_check_file),
            )
            done.setMessage(leftOut.joinToString("\n")).setPositiveButton(R.string.close, null)
        }
        closeOnLock(done.showForVault())
    }

    /** Deletes the file only while it still holds what was imported. */
    private fun deleteSource(source: Source) {
        thread(name = "carmen-vault-source") {
            val deleted = runCatching {
                digest(readFile(source.uri)).contentEquals(source.digest) &&
                    DocumentsContract.deleteDocument(contentResolver, source.uri)
            }
                .onFailure { logFailure(it) }
                .getOrDefault(false)
            runOnUiThread {
                val message = if (deleted) R.string.vault_source_deleted else R.string.vault_source_not_deleted
                Toast.makeText(applicationContext, message, Toast.LENGTH_LONG).show()
            }
        }
    }

    /** Whether [updated] was stored; a failed write says so and keeps the vault as it was. */
    private fun save(updated: List<VaultEntry>): Boolean {
        val open = vault ?: return false
        try {
            store.save(open, updated)
        } catch (error: IOException) {
            fail(R.string.vault_save_failed, error)
            return false
        }

        entries = updated
        showEntries()
        return true
    }

    /** Opens the entry's fields, or empty ones for a new password. */
    private fun edit(entry: VaultEntry?) {
        val editor = VaultEntryDialog(
            this,
            entry,
            onSave = { edited -> save(VaultEntries.put(entries, entry, edited)) },
            onDelete = ::askDelete,
        ).show()
        closeOnLock(editor)
    }

    /** [onDeleted] runs only once the entry is out of the vault. */
    private fun askDelete(entry: VaultEntry, onDeleted: () -> Unit) {
        val question = AlertDialog.Builder(this)
            .setMessage(getString(R.string.vault_delete_ask, entry.name))
            .setPositiveButton(R.string.vault_delete) { _, _ -> if (save(entries - entry)) onDeleted() }
            .setNegativeButton(R.string.recordings_cancel, null)
            .showForVault()
        closeOnLock(question)
    }

    private fun downloadTemplate() = saveTemplate.launch(getString(R.string.vault_template_file))

    private fun showMore(anchor: View) {
        PopupMenu(this, anchor).apply {
            menu.add(R.string.vault_template).setOnMenuItemClickListener {
                downloadTemplate()
                true
            }
            menu.add(R.string.vault_clear).setOnMenuItemClickListener {
                // The menu can stay open while the vault locks.
                if (vault != null) askClear()
                true
            }
        }.show()
    }

    private fun askClear() {
        val question = AlertDialog.Builder(this)
            .setMessage(resources.getQuantityString(R.plurals.vault_clear_ask, entries.size, entries.size))
            .setPositiveButton(R.string.vault_clear) { _, _ -> save(emptyList()) }
            .setNegativeButton(R.string.recordings_cancel, null)
            .showForVault()
        closeOnLock(question)
    }

    /** The saved passwords can no longer be read: only the user deletes them to start over. */
    private fun askStartOver(error: Exception) {
        logFailure(error)
        val question = AlertDialog.Builder(this)
            .setTitle(R.string.vault_lost_title)
            .setMessage(R.string.vault_lost)
            .setPositiveButton(R.string.vault_start_over) { _, _ ->
                store.delete()
                unlock()
            }
            .setNegativeButton(R.string.recordings_cancel, null)
            .showForVault()
        closeOnLock(question)
    }

    private fun fail(@StringRes message: Int, error: Throwable) {
        logFailure(error)
        Toast.makeText(this, message, Toast.LENGTH_LONG).show()
    }

    /** The error's type only: its message could quote the file or a password. */
    private fun logFailure(error: Throwable) {
        Log.w(TAG, "The vault failed: ${error.javaClass.simpleName}")
    }

    private companion object {
        const val TAG = "VaultActivity"
        const val XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        const val LOCK_AFTER_MS = 30_000L
    }
}
