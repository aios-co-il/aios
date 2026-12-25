package co.il.aios.carmen

import org.xml.sax.Attributes
import org.xml.sax.SAXException
import org.xml.sax.helpers.DefaultHandler
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.OutputStream
import java.net.URI
import java.net.URISyntaxException
import java.util.zip.ZipInputStream
import javax.xml.parsers.SAXParserFactory
import kotlin.math.abs

/** The [rows] of a table, and whether its file holds more of them that were not read. */
class VaultTable(val rows: List<List<String>>, val hasMore: Boolean = false)

/** Reads the first sheet of an Excel (xlsx) file, which is a zip of XML files. */
object VaultSpreadsheet {
    private const val WORKBOOK = "xl/workbook.xml"
    private const val RELATIONS = "xl/_rels/workbook.xml.rels"
    private const val STRINGS = "xl/sharedStrings.xml"
    private const val SHEETS = "xl/worksheets/"

    /** The most one file may unpack to, so a small zip cannot fill the memory. */
    private const val MAX_UNPACKED_BYTES = 40L * 1024 * 1024

    /** Excel's last column; a cell past it is not a real one. */
    private const val MAX_COLUMNS = 16_384

    /** The most cells of all rows together, counting the empty ones before a filled one. */
    private const val MAX_CELLS = 1_000_000

    /** Longer than any number Excel holds, written out in full. */
    private const val MAX_NUMBER_LENGTH = 400L

    fun read(file: ByteArray): VaultTable {
        try {
            val parts = unzip(file)
            val path = firstSheetPath(parts)
            val sheet = parts[path] ?: throw VaultImportRefused(VaultImportProblem.NOT_A_TABLE)
            val strings = parts[STRINGS]?.let { StringsReader().also { reader -> parse(it, reader) }.strings }.orEmpty()

            fun rowsOf(xml: ByteArray) = SheetReader(strings).also { parse(xml, it) }.rows

            val others = parts.filterKeys { it.startsWith(SHEETS) && it.endsWith(".xml") && it != path }.values
            return VaultTable(rowsOf(sheet), hasMore = others.any { rowsOf(it).flatten().any(String::isNotBlank) })
        } catch (_: SAXException) {
            // The parser's message can quote the file, so it goes no further.
            throw VaultImportRefused(VaultImportProblem.NOT_A_TABLE)
        }
    }

    private fun unzip(file: ByteArray): Map<String, ByteArray> {
        val parts = mutableMapOf<String, ByteArray>()
        var left = MAX_UNPACKED_BYTES
        ZipInputStream(ByteArrayInputStream(file)).use { zip ->
            generateSequence { zip.nextEntry }.forEach { entry ->
                val name = entry.name.removePrefix("/")
                val wanted = name == WORKBOOK || name == RELATIONS || name == STRINGS || name.startsWith(SHEETS)
                // A part left out is unpacked too on the way to the next one, so it counts.
                val part = Part(wanted)
                RecordingList.copyUpTo(left, zip, part)
                left -= part.size
                if (wanted) parts[name] = part.content.toByteArray()
            }
        }
        return parts
    }

    /** Counts one unpacked part, and holds it when [keep]. */
    private class Part(private val keep: Boolean) : OutputStream() {
        val content = ByteArrayOutputStream()
        var size = 0L
            private set

        override fun write(byte: Int) = write(byteArrayOf(byte.toByte()), 0, 1)

        override fun write(bytes: ByteArray, offset: Int, length: Int) {
            size += length
            if (keep) content.write(bytes, offset, length)
        }
    }

    private fun firstSheetPath(parts: Map<String, ByteArray>): String? {
        val sheetId = parts[WORKBOOK]?.let { firstAttribute(it, "sheet", "id") { true } }
        val target = parts[RELATIONS]?.takeIf { sheetId != null }
            ?.let { firstAttribute(it, "Relationship", "Target") { row -> row["Id"] == sheetId } }
        if (target != null) return resolve(target)

        return parts.keys.filter { it.startsWith(SHEETS) && it.endsWith(".xml") }.minOrNull()
    }

    /** The zip path of a [target] written relative to the workbook, as "./worksheets/sheet1.xml" can be. */
    private fun resolve(target: String): String? = try {
        URI("/$WORKBOOK").resolve(URI(target)).normalize().path?.removePrefix("/")
    } catch (_: URISyntaxException) {
        null
    }

    private fun firstAttribute(
        xml: ByteArray,
        element: String,
        attribute: String,
        matches: (Map<String, String>) -> Boolean,
    ): String? {
        var found: String? = null
        parse(xml, object : PlainNames() {
            override fun open(name: String, attributes: Map<String, String>) {
                if (found == null && name == element && matches(attributes)) found = attributes[attribute]
            }
        })
        return found
    }

    /** Excel writes no document type, and one could name other files or expand without end. */
    private fun parse(xml: ByteArray, reader: DefaultHandler) {
        if ("<!DOCTYPE" in String(xml, Charsets.ISO_8859_1).filter { it != '\u0000' }) {
            throw VaultImportRefused(VaultImportProblem.NOT_A_TABLE)
        }
        SAXParserFactory.newInstance().newSAXParser().parse(ByteArrayInputStream(xml), reader)
    }

    /** Element and attribute names without their namespace prefix, which differs between writers. */
    private abstract class PlainNames : DefaultHandler() {
        protected val text = StringBuilder()

        /** Inside a pronunciation note (rPh), which Excel keeps beside a cell's own text. */
        protected var phonetic = false
            private set

        open fun open(name: String, attributes: Map<String, String>) = Unit

        open fun close(name: String) = Unit

        final override fun startElement(uri: String?, localName: String?, qName: String?, attributes: Attributes) {
            text.clear()
            if (plain(localName, qName) == "rPh") phonetic = true
            val values = (0 until attributes.length).associate {
                plain(attributes.getLocalName(it), attributes.getQName(it)) to attributes.getValue(it)
            }
            open(plain(localName, qName), values)
        }

        final override fun endElement(uri: String?, localName: String?, qName: String?) {
            close(plain(localName, qName))
            if (plain(localName, qName) == "rPh") phonetic = false
            text.clear()
        }

        final override fun characters(chars: CharArray, start: Int, length: Int) {
            text.append(chars, start, length)
        }

        private fun plain(localName: String?, qName: String?): String =
            (if (localName.isNullOrEmpty()) qName.orEmpty() else localName).substringAfter(':')
    }

    /** The texts cells point to by number. A text can be cut into styled runs. */
    private class StringsReader : PlainNames() {
        val strings = mutableListOf<String>()
        private val item = StringBuilder()

        override fun open(name: String, attributes: Map<String, String>) {
            if (name == "si") item.clear()
        }

        override fun close(name: String) {
            when (name) {
                "t" -> if (!phonetic) item.append(unescape(text.toString()))
                "si" -> strings.add(item.toString())
            }
        }
    }

    private class SheetReader(private val strings: List<String>) : PlainNames() {
        val rows = mutableListOf<List<String>>()
        private val row = mutableListOf<String>()
        private val inline = StringBuilder()
        private var column = 0
        private var cells = 0
        private var type = ""
        private var value = ""

        override fun open(name: String, attributes: Map<String, String>) {
            when (name) {
                "row" -> row.clear()
                "c" -> {
                    column = attributes["r"]?.let(::columnOf) ?: row.size
                    type = attributes["t"].orEmpty()
                    value = ""
                    inline.clear()
                }
            }
        }

        override fun close(name: String) {
            when (name) {
                "v" -> value = text.toString()
                "t" -> if (!phonetic) inline.append(unescape(text.toString()))
                "c" -> addCell()
                "row" -> rows.add(row.toList())
            }
        }

        private fun addCell() {
            if (column !in 0 until MAX_COLUMNS) return
            cells += (column + 1 - row.size).coerceAtLeast(0)
            if (cells > MAX_CELLS) throw PickRefused(PickRefusal.TOO_LARGE)
            while (row.size <= column) row.add("")
            row[column] = when (type) {
                "s" -> value.trim().toIntOrNull()?.let(strings::getOrNull).orEmpty()
                "inlineStr" -> inline.toString()
                "str" -> unescape(value)
                "e" -> ""
                else -> number(value.trim())
            }
        }

        /** "B7" is column 1. */
        private fun columnOf(reference: String): Int =
            reference.takeWhile { it in 'A'..'Z' }.take(4).fold(0) { column, letter -> column * 26 + (letter - 'A' + 1) } - 1

        /** A password of digits only is stored as a number, a long one as "1.23E+14". */
        private fun number(value: String): String {
            if (!value.contains('E', ignoreCase = true)) return value
            val number = value.toBigDecimalOrNull() ?: return value
            val length = number.precision() + abs(number.scale().toLong())
            return if (length > MAX_NUMBER_LENGTH) value else number.toPlainString()
        }
    }

    /** Excel writes a character XML cannot hold as "_x000D_", and a literal "_x" as "_x005F_x". */
    private val ESCAPED = Regex("_x([0-9A-Fa-f]{4})_")

    private fun unescape(text: String): String =
        if ("_x" in text) ESCAPED.replace(text) { it.groupValues[1].toInt(16).toChar().toString() } else text
}
