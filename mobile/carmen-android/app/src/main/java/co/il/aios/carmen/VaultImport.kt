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
 * were not read.
 */
class VaultImported(val entries: List<VaultEntry>, val skipped: Int, val hasMoreSheets: Boolean) {
    /** Every row was saved, so the file is not the only place that holds a password. */
    val complete get() = skipped == 0 && !hasMoreSheets
}

/**
 * Reads names and passwords from a CSV or an Excel (xlsx) file. The columns are found by their
 * titles, in Hebrew or English; without titles, the first column is the name and the second the
 * password. Passwords are kept exactly as written.
 */
object VaultImport {
    /** The largest file read. */
    const val MAX_BYTES = 5L * 1024 * 1024

    private val ZIP_START = byteArrayOf(0x50, 0x4B, 0x03, 0x04)

    /** An xls file, and also an xlsx that Excel locked with a password. */
    private val OLD_EXCEL_START = byteArrayOf(0xD0.toByte(), 0xCF.toByte(), 0x11, 0xE0.toByte())

    private val PASSWORD_TITLES = setOf("password", "pass", "סיסמה", "ססמה", "סיסמא", "ססמא")
    private val NAME_TITLES = setOf(
        "name", "title", "site", "website", "url", "service", "account", "client", "customer",
        "שם", "אתר", "שירות", "חשבון", "לקוח", "שם האתר", "שם השירות", "שם הלקוח",
    )
    private val USER_TITLES = setOf("username", "user", "login", "email", "שם משתמש", "משתמש", "אימייל", "מייל")

    fun read(file: ByteArray): VaultImported {
        val table = when {
            file.startsWith(ZIP_START) -> VaultSpreadsheet.read(file)
            file.startsWith(OLD_EXCEL_START) -> throw VaultImportRefused(VaultImportProblem.OLD_OR_LOCKED_EXCEL)
            else -> VaultTable(VaultCsv.rows(decode(file)))
        }

        return fromTable(table)
    }

    /** Whether [row] titles a password column. */
    fun hasPasswordTitle(row: List<String>): Boolean = row.any { it.trim().lowercase() in PASSWORD_TITLES }

    private fun fromTable(table: VaultTable): VaultImported {
        val rows = table.rows.filter { row -> row.any(String::isNotBlank) }
        val titles = rows.firstOrNull()?.map { it.trim().lowercase() }.orEmpty()
        val titled = titles.indexOfFirst { it in PASSWORD_TITLES }
        val password = if (titled >= 0) titled else 1
        val user = if (titled >= 0) titles.indexOfFirst { it in USER_TITLES } else -1
        val name = if (titled >= 0) nameColumn(titles, password, user) else 0

        val body = if (titled >= 0) rows.drop(1) else rows
        val entries = body.mapNotNull { row ->
            // A browser's export holds several users of one site: the user tells them apart.
            val label = listOf(name, user).distinct().map { row.getOrNull(it).orEmpty().trim() }.filter(String::isNotEmpty)
            val secret = row.getOrNull(password).orEmpty()
            if (label.isEmpty() || secret.isBlank()) null else VaultEntry(label.joinToString(" · "), secret)
        }
        if (entries.isEmpty()) throw VaultImportRefused(VaultImportProblem.NO_PASSWORDS)

        // "Dana,password" with no known title beside it can be a password that is a common word: the
        // row still serves as titles, but counts as left out.
        val unclearTitles = titled >= 0 && titles.none { it in NAME_TITLES || it in USER_TITLES }
        val skipped = body.size - entries.size + if (unclearTitles) 1 else 0
        return VaultImported(entries.distinct(), skipped, table.hasMore)
    }

    /** The titled name column, or else the first one that is not the password or the user. */
    private fun nameColumn(titles: List<String>, password: Int, user: Int): Int {
        val titled = titles.indexOfFirst { it in NAME_TITLES }
        return if (titled >= 0) titled else titles.indices.firstOrNull { it != password && it != user } ?: user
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
        tables.firstOrNull { VaultImport.hasPasswordTitle(it.first()) }?.let { return it }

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
