package co.il.aios.carmen

import org.xml.sax.Attributes
import org.xml.sax.SAXException
import org.xml.sax.helpers.DefaultHandler
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.math.BigDecimal
import java.util.zip.ZipInputStream
import javax.xml.parsers.SAXParserFactory

/** Rows of the first sheet of an Excel (xlsx) file, which is a zip of XML files. */
object VaultSpreadsheet {
    private const val WORKBOOK = "xl/workbook.xml"
    private const val RELATIONS = "xl/_rels/workbook.xml.rels"
    private const val STRINGS = "xl/sharedStrings.xml"
    private const val SHEETS = "xl/worksheets/"

    /** The most XML read from one file, so a small zip cannot unpack to fill the memory. */
    private const val MAX_XML_BYTES = 40L * 1024 * 1024

    /** Excel's last column; a cell past it is not a real one. */
    private const val MAX_COLUMNS = 16_384

    fun rows(file: ByteArray): List<List<String>> {
        try {
            val parts = unzip(file)
            val sheet = parts[firstSheetPath(parts)] ?: throw VaultImportRefused(VaultImportProblem.NOT_A_TABLE)
            val strings = parts[STRINGS]?.let { StringsReader().also { reader -> parse(it, reader) }.strings }.orEmpty()

            return SheetReader(strings).also { parse(sheet, it) }.rows
        } catch (_: SAXException) {
            // The parser's message can quote the file, so it goes no further.
            throw VaultImportRefused(VaultImportProblem.NOT_A_TABLE)
        }
    }

    private fun unzip(file: ByteArray): Map<String, ByteArray> {
        val parts = mutableMapOf<String, ByteArray>()
        var left = MAX_XML_BYTES
        ZipInputStream(ByteArrayInputStream(file)).use { zip ->
            generateSequence { zip.nextEntry }.forEach { entry ->
                val name = entry.name.removePrefix("/")
                if (name != WORKBOOK && name != RELATIONS && name != STRINGS && !name.startsWith(SHEETS)) return@forEach
                val content = ByteArrayOutputStream()
                RecordingList.copyUpTo(left, zip, content)
                left -= content.size()
                parts[name] = content.toByteArray()
            }
        }
        return parts
    }

    private fun firstSheetPath(parts: Map<String, ByteArray>): String? {
        val sheetId = parts[WORKBOOK]?.let { firstAttribute(it, "sheet", "id") { true } }
        val target = parts[RELATIONS]?.takeIf { sheetId != null }
            ?.let { firstAttribute(it, "Relationship", "Target") { row -> row["Id"] == sheetId } }
        if (target != null) return if (target.startsWith("/")) target.drop(1) else "xl/$target"

        return parts.keys.filter { it.startsWith(SHEETS) && it.endsWith(".xml") }.minOrNull()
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

        open fun open(name: String, attributes: Map<String, String>) = Unit

        open fun close(name: String) = Unit

        final override fun startElement(uri: String?, localName: String?, qName: String?, attributes: Attributes) {
            text.clear()
            val values = (0 until attributes.length).associate {
                plain(attributes.getLocalName(it), attributes.getQName(it)) to attributes.getValue(it)
            }
            open(plain(localName, qName), values)
        }

        final override fun endElement(uri: String?, localName: String?, qName: String?) {
            close(plain(localName, qName))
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
        private var phonetic = false

        override fun open(name: String, attributes: Map<String, String>) {
            when (name) {
                "si" -> item.clear()
                "rPh" -> phonetic = true
            }
        }

        override fun close(name: String) {
            when (name) {
                "t" -> if (!phonetic) item.append(unescape(text.toString()))
                "rPh" -> phonetic = false
                "si" -> strings.add(item.toString())
            }
        }
    }

    private class SheetReader(private val strings: List<String>) : PlainNames() {
        val rows = mutableListOf<List<String>>()
        private val row = mutableListOf<String>()
        private val inline = StringBuilder()
        private var column = 0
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
                "t" -> inline.append(unescape(text.toString()))
                "c" -> addCell()
                "row" -> rows.add(row.toList())
            }
        }

        private fun addCell() {
            if (column !in 0 until MAX_COLUMNS) return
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
        private fun number(value: String): String =
            if ('E' in value) value.toBigDecimalOrNull()?.let(BigDecimal::toPlainString) ?: value else value
    }

    /** Excel writes a character XML cannot hold as "_x000D_", and a literal "_x" as "_x005F_x". */
    private val ESCAPED = Regex("_x([0-9A-Fa-f]{4})_")

    private fun unescape(text: String): String =
        if ("_x" in text) ESCAPED.replace(text) { it.groupValues[1].toInt(16).toChar().toString() } else text
}
