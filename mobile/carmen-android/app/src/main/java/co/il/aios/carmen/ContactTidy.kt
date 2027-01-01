package co.il.aios.carmen

import android.Manifest
import android.content.ContentProviderOperation
import android.content.ContentValues
import android.content.Context
import android.net.Uri
import android.os.Environment
import android.provider.ContactsContract
import android.provider.ContactsContract.AggregationExceptions
import android.provider.ContactsContract.CommonDataKinds.Email
import android.provider.ContactsContract.CommonDataKinds.Phone
import android.provider.ContactsContract.CommonDataKinds.StructuredName
import android.provider.ContactsContract.Contacts
import android.provider.ContactsContract.Data
import android.provider.ContactsContract.RawContacts
import android.provider.MediaStore
import java.io.IOException
import java.time.LocalDateTime
import java.time.format.DateTimeFormatter

/**
 * Duplicate contacts. Merging links the saved entries into one contact, the way the phone's own
 * contacts app does: nothing is deleted, each account keeps its entry, and it can be taken back.
 * The contacts are first saved to a file in Downloads; without it nothing is merged.
 */
class ContactTidy(private val context: Context) : TidyJob {
    private val resolver = context.contentResolver
    private val prefs = context.getSharedPreferences("contact_tidy", Context.MODE_PRIVATE)
    private var found: List<ContactGroup> = emptyList()

    override val permissions = listOf(Manifest.permission.READ_CONTACTS, Manifest.permission.WRITE_CONTACTS)

    override fun scan(progress: (Int, Int) -> Unit, stopped: () -> Boolean): List<TidyGroup> {
        found = ContactDuplicates.find(contacts())
        return found.map { group ->
            TidyGroup(
                title = group.contacts.map { it.name }.distinct().joinToString(" · "),
                details = group.contacts.joinToString("\n") { contact ->
                    "${contact.name}: " + (contact.numbers + contact.emails).joinToString(", ").ifEmpty { context.getString(R.string.tidy_contact_empty) }
                },
                sure = group.sure,
            )
        }
    }

    override fun apply(picked: List<Int>): TidyOutcome {
        val groups = picked.map { found[it].contacts }
        val backup = backUp(groups.flatten().distinctBy { it.id })
        val links = groups.flatMap(::links).distinct()
        // Kept before the change, so a merge that broke off halfway can be taken back too.
        prefs.edit().putString(LINKS, links.joinToString(";") { "${it.first},${it.second}" }).commit()
        relate(links, AggregationExceptions.TYPE_KEEP_TOGETHER)
        val merged = groups.count { group -> contactIds(group.flatMap { it.rawIds }).size == 1 }
        return TidyOutcome.Done(context.getString(R.string.tidy_contacts_done, merged, groups.size, backup))
    }

    override fun canUndo(): Boolean = prefs.contains(LINKS)

    override fun undo(): TidyOutcome {
        val links = prefs.getString(LINKS, null).orEmpty().split(';').filter { it.isNotEmpty() }
            .map { link -> link.split(',').let { it[0].toLong() to it[1].toLong() } }
        relate(links, AggregationExceptions.TYPE_KEEP_SEPARATE)
        prefs.edit().remove(LINKS).commit()
        return TidyOutcome.Done(context.getString(R.string.tidy_contacts_undone))
    }

    /** Every entry of each contact with every entry of the others, as Android asks for a lasting link. */
    private fun links(group: List<SavedContact>): List<Pair<Long, Long>> =
        group.indices.flatMap { i ->
            (i + 1 until group.size).flatMap { j -> group[i].rawIds.flatMap { a -> group[j].rawIds.map { b -> a to b } } }
        }

    private fun relate(links: List<Pair<Long, Long>>, type: Int) = links.chunked(MAX_OPERATIONS).forEach { part ->
        resolver.applyBatch(
            ContactsContract.AUTHORITY,
            ArrayList(
                part.map { (first, second) ->
                    ContentProviderOperation.newUpdate(AggregationExceptions.CONTENT_URI)
                        .withValue(AggregationExceptions.TYPE, type)
                        .withValue(AggregationExceptions.RAW_CONTACT_ID1, first)
                        .withValue(AggregationExceptions.RAW_CONTACT_ID2, second)
                        .build()
                },
            ),
        )
    }

    /** The contacts that the entries [rawIds] belong to now. */
    private fun contactIds(rawIds: List<Long>): Set<Long> {
        val ids = mutableSetOf<Long>()
        resolver.query(
            RawContacts.CONTENT_URI,
            arrayOf(RawContacts.CONTACT_ID),
            "${RawContacts._ID} IN (${rawIds.joinToString(",")})",
            null,
            null,
        )?.use { row -> while (row.moveToNext()) ids += row.getLong(0) }
        return ids
    }

    private fun contacts(): List<SavedContact> {
        class Entry(val lookupKey: String, val name: String) {
            val numbers = linkedSetOf<String>()
            val emails = linkedSetOf<String>()
            val rawIds = linkedSetOf<Long>()
        }
        val entries = LinkedHashMap<Long, Entry>()
        val rows = resolver.query(
            Data.CONTENT_URI,
            arrayOf(Data.CONTACT_ID, Data.LOOKUP_KEY, Data.DISPLAY_NAME_PRIMARY, Data.RAW_CONTACT_ID, Data.MIMETYPE, Data.DATA1),
            "${Data.MIMETYPE} IN (?, ?, ?)",
            arrayOf(StructuredName.CONTENT_ITEM_TYPE, Phone.CONTENT_ITEM_TYPE, Email.CONTENT_ITEM_TYPE),
            Data.DISPLAY_NAME_PRIMARY,
        ) ?: throw IOException("The phone's contacts did not answer")
        rows.use { row ->
            while (row.moveToNext()) {
                val entry = entries.getOrPut(row.getLong(0)) { Entry(row.getString(1).orEmpty(), row.getString(2).orEmpty()) }
                entry.rawIds += row.getLong(3)
                val value = row.getString(5)?.trim().orEmpty()
                if (value.isEmpty()) continue
                when (row.getString(4)) {
                    Phone.CONTENT_ITEM_TYPE -> entry.numbers += value
                    Email.CONTENT_ITEM_TYPE -> entry.emails += value
                }
            }
        }
        return entries.map { (id, entry) ->
            SavedContact(id, entry.lookupKey, entry.name, entry.numbers.toList(), entry.emails.toList(), entry.rawIds.toList())
        }
    }

    /** Saves [contacts] as a vCard file in Downloads, which any contacts app can import. Returns its name. */
    private fun backUp(contacts: List<SavedContact>): String {
        val name = "contacts-${LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd-HHmmss"))}.vcf"
        val file = resolver.insert(
            MediaStore.Downloads.EXTERNAL_CONTENT_URI,
            ContentValues().apply {
                put(MediaStore.Downloads.DISPLAY_NAME, name)
                put(MediaStore.Downloads.MIME_TYPE, "text/x-vcard")
                put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
            },
        ) ?: throw IOException("No backup file")
        runCatching {
            resolver.openOutputStream(file)?.use { out ->
                contacts.chunked(MAX_CARDS).forEach { part ->
                    val keys = Uri.encode(part.joinToString(":") { it.lookupKey })
                    val source = Uri.withAppendedPath(Contacts.CONTENT_MULTI_VCARD_URI, keys)
                    val saved = resolver.openAssetFileDescriptor(source, "r")?.createInputStream()?.use { it.copyTo(out) } ?: 0L
                    if (saved == 0L) throw IOException("Some contacts are missing from the backup")
                }
            } ?: throw IOException("The backup file did not open")
        }.onFailure {
            resolver.delete(file, null, null)
            throw it
        }
        return name
    }

    private companion object {
        const val LINKS = "links"

        /** Android refuses a batch of more than 500 changes. */
        const val MAX_OPERATIONS = 400
        const val MAX_CARDS = 40
    }
}
