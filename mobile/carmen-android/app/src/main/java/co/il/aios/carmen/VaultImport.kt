package co.il.aios.carmen

import java.io.IOException
import java.nio.ByteBuffer
import java.nio.charset.CharacterCodingException
import java.nio.charset.Charset

/** Why a picked file gives no passwords. */
enum class VaultImportProblem { OLD_OR_LOCKED_EXCEL, NOT_A_TABLE, UNCLEAR_SEPARATOR, NO_PASSWORDS }

/** Carries no file content, so it is safe to log. */
class VaultImportRefused(val problem: VaultImportProblem) : IOException(problem.name)

/**
 * What a file held: its passwords, how many rows were left out, and whether it has more sheets that
 * were not read. [savedBefore] is how older app versions saved the same rows: with only a name and a
 * password (before 0.9.55), or named by the site in a file titled "שם הסיסמה" (before 0.9.64).
 * [matches] is how its columns were understood.
 */
class VaultImported(
    val entries: List<VaultEntry>,
    val skipped: Int,
    val hasMoreSheets: Boolean,
    val savedBefore: Set<VaultEntry> = emptySet(),
    val matches: VaultMatches = VaultMatches(emptyMap(), emptyList()),
) {
    /** Every row was saved, so the file is not the only place that holds a password. */
    val complete get() = skipped == 0 && !hasMoreSheets
}

/**
 * Reads names and passwords, with their users, sites and notes, from a CSV or an Excel (xlsx) file.
 * The columns are found by their titles ([VaultColumns]); without titles, the first column is the
 * name and the second the password. Passwords are kept exactly as written.
 */
object VaultImport {
    /** The largest file read. */
    const val MAX_BYTES = 5L * 1024 * 1024

    private val ZIP_START = byteArrayOf(0x50, 0x4B, 0x03, 0x04)

    /** An xls file, and also an xlsx that Excel locked with a password. */
    private val OLD_EXCEL_START = byteArrayOf(0xD0.toByte(), 0xCF.toByte(), 0x11, 0xE0.toByte())

    fun read(file: ByteArray): VaultImported {
        val table = when {
            file.startsWith(ZIP_START) -> VaultSpreadsheet.read(file)
            file.startsWith(OLD_EXCEL_START) -> throw VaultImportRefused(VaultImportProblem.OLD_OR_LOCKED_EXCEL)
            else -> VaultTable(VaultCsv.rows(decode(file)))
        }

        return fromTable(table)
    }

    private fun fromTable(table: VaultTable): VaultImported {
        val rows = table.rows.filter { row -> row.any(String::isNotBlank) }
        val titles = rows.firstOrNull().orEmpty()
        val columns = VaultColumns.find(titles)

        val body = if (columns.titled) rows.drop(1) else rows
        val savedBefore = mutableSetOf<VaultEntry>()
        val entries = body.mapNotNull { row ->
            fun cell(column: Int) = row.getOrNull(column).orEmpty().trim()

            val name = VaultEntries.nameOf(cell(columns.name), cell(columns.site), cell(columns.user))
            val secret = row.getOrNull(columns.password).orEmpty()
            if (name == null || secret.isBlank()) {
                null
            } else {
                val oldName = columns.oldName.map(::cell).filter(String::isNotEmpty).joinToString(" · ")
                savedBefore.add(VaultEntry(oldName, secret))
                val entry = VaultEntry(name, secret, cell(columns.user), cell(columns.site), cell(columns.notes))
                VaultEntries.nameOf("", entry.site, entry.user)?.let { savedBefore.add(entry.copy(name = it)) }
                entry
            }
        }
        if (entries.isEmpty()) throw VaultImportRefused(VaultImportProblem.NO_PASSWORDS)

        // "Dana,password" with no known title beside it can be a password that is a common word: the
        // row still serves as titles, but counts as left out.
        val skipped = body.size - entries.size + if (columns.titled && !columns.clear) 1 else 0
        return VaultImported(entries.distinct(), skipped, table.hasMore, savedBefore, columns.matches(titles))
    }

    /** UTF-8, or what Excel writes: UTF-16 with its mark, and windows-1255 for a Hebrew CSV. */
    private fun decode(file: ByteArray): String {
        if (file.startsWith(byteArrayOf(0xFF.toByte(), 0xFE.toByte())) || file.startsWith(byteArrayOf(0xFE.toByte(), 0xFF.toByte()))) {
            return String(file, Charsets.UTF_16)
        }
        if (0.toByte() in file) throw VaultImportRefused(VaultImportProblem.NOT_A_TABLE)

        val text = try {
            Charsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(file)).toString()
        } catch (_: CharacterCodingException) {
            String(file, Charset.forName("windows-1255"))
        }
        return text.removePrefix("\uFEFF")
    }

    private fun ByteArray.startsWith(start: ByteArray): Boolean =
        size >= start.size && start.indices.all { this[it] == start[it] }
}

/** Rows of a CSV file, separated by commas, semicolons or tabs. */
object VaultCsv {
    private val SEPARATORS = listOf(',', ';', '\t')

    /** Excel's own first line naming the separator ("sep=;"). */
    private val SEPARATOR_LINE = Regex("""^sep=(.)\r?\n""", RegexOption.IGNORE_CASE)

    fun rows(text: String): List<List<String>> {
        val named = SEPARATOR_LINE.find(text)
        if (named != null) return split(text.substring(named.range.last + 1), named.groupValues[1].single())

        val tables = SEPARATORS.map { split(text, it) }.filter { regularRows(it) > 0 }
        tables.firstOrNull { VaultColumns.hasPasswordTitle(it.first()) }?.let { return it }

        val best = tables.filter { table -> regularRows(table) == tables.maxOf(::regularRows) }
        // Two separators fit equally well: a guess could save half a password.
        if (best.size > 1) throw VaultImportRefused(VaultImportProblem.UNCLEAR_SEPARATOR)
        return best.firstOrNull().orEmpty()
    }

    /** How many rows share the most common width: the real separator cuts every row alike. */
    private fun regularRows(rows: List<List<String>>): Int =
        rows.map { it.size }.filter { it > 1 }.groupingBy { it }.eachCount().values.maxOrNull() ?: 0

    /** Quoted fields may hold separators, line breaks and doubled quotes (RFC 4180). */
    private fun split(text: String, separator: Char): List<List<String>> {
        val rows = mutableListOf<List<String>>()
        var row = mutableListOf<String>()
        val field = StringBuilder()
        var quoted = false
        var index = 0

        fun endRow() {
            row.add(field.toString())
            field.clear()
            rows.add(row)
            row = mutableListOf()
        }

        while (index < text.length) {
            val char = text[index]
            when {
                quoted && char == '"' && text.getOrNull(index + 1) == '"' -> {
                    field.append('"')
                    index++
                }
                quoted && char == '"' -> quoted = false
                quoted -> field.append(char)
                char == '"' && field.isEmpty() -> quoted = true
                char == separator -> {
                    row.add(field.toString())
                    field.clear()
                }
                char == '\n' -> endRow()
                char == '\r' -> if (text.getOrNull(index + 1) != '\n') endRow()
                else -> field.append(char)
            }
            index++
        }
        if (field.isNotEmpty() || row.isNotEmpty()) endRow()

        return rows
    }
}
